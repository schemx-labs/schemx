import {
  computed,
  defineComponent,
  getCurrentScope,
  h,
  onScopeDispose,
  shallowRef,
  watch,
} from 'vue'
import type { Component, PropType, PublicProps, ShallowRef, VNode, VNodeChild } from 'vue'

import { createSignalEffect, getTableCreationConfig } from '@schemx/core'
import { get } from 'es-toolkit/compat'

import { mergeContextTableConfig } from '../../config/mergeContextTableConfig'
import { defaultTableDisplayOptions } from '../../config/tableDisplayOptions'
import { useTableConfigContextRef } from '../../context'

import { Table } from './TableLayout'

import type { SchemxTableColumnComponents } from './Column'
import type { VueSchemxTableConfig } from '../../config/tableDisplayOptions'
import type {
  createSchemx,
  NamePath,
  SchemxTableCellContext,
  SchemxTableRendererKey,
  SchemxTableRowId,
  SchemxTableSchema,
  SchemxTableView,
  SchemxViewTableColumn,
  TableDictionaryApi,
  TableRendererEntry,
  TableRendererRegistry,
  Values,
} from '@schemx/core'

/**
 * UI 适配包共用的 Table 组件 Props。
 * @typeParam TRow - 行数据类型。
 */
export interface SchemxTableProps<TRow extends Values> {
  /** 根列 Schema，可以同时声明叶子和分组。 */
  schemas: readonly SchemxTableSchema<NoInfer<TRow>>[]
  /** 当前展示的行数据。 */
  rows: readonly TRow[]
  /** 布局使用的行标识路径，缺省时使用字符串形式的 rowId 或行索引。 */
  rowKey?: NamePath<NoInfer<TRow>>
  /** Core 表格行标识，实例传入时优先于列声明与工厂默认。 */
  rowId?: SchemxTableRowId<NoInfer<TRow>>
  /** 当前表格使用的单元格注册表，创建时生效，优先于 Provider 和工厂注册表。 */
  rendererRegistry?: TableRendererRegistry
  /** 空表提示，优先于 Provider、App 和工厂默认值。 */
  emptyText?: string
  /** 表格布局组件，优先于 Provider 和工厂默认布局。 */
  tableComponent?: Component
  /** 按列用途选择的列组件，优先于 Provider 和工厂默认列组件。 */
  columnComponents?: SchemxTableColumnComponents
}

/**
 * cell 插槽的共用参数。
 * @typeParam TRow - 行数据类型。
 */
export interface SchemxTableCellSlot<
  TRow extends Values,
> extends SchemxTableCellContext<TRow> {
  /** 单元格所属列的 Schema。 */
  readonly column: SchemxViewTableColumn<TRow>['schema']
  /** 已解析的列标识，可用于加载或刷新该列字典。 */
  readonly columnKey: string
}

/**
 * 全局及按叶子列标识注册的单元格插槽。
 * @typeParam TRow - 行数据类型。
 */
type SchemxTableSlots<TRow extends Values> = {
  /** 未配置专用插槽的单元格可使用此插槽。 */
  cell?: (props: SchemxTableCellSlot<TRow>) => VNodeChild
} & Partial<Record<`cell-${string}`, (props: SchemxTableCellSlot<TRow>) => VNodeChild>>

/**
 * 通过行 Prop 推导 Schema 和插槽参数的 Vue 组件。
 */
export type SchemxTableComponent = new <TRow extends Values>() => TableDictionaryApi & {
  /** 表格公开属性。 */
  $props: PublicProps & SchemxTableProps<TRow>
  /** 表格公开插槽。 */
  $slots: SchemxTableSlots<TRow>
}

/**
 * 表格布局所需的已解析输入。
 */
export interface SchemxTableLayoutContext {
  /** 表格的当前快照。 */
  readonly view: SchemxTableView<Values>
  /** 提供给 UI 表格的行标识路径。 */
  readonly rowKey: string | undefined
  /** 没有行时的提示文本。 */
  readonly emptyText: string
  /** 透传给布局根节点的属性和监听器。 */
  readonly attrs: Readonly<Record<string, unknown>>
  /**
   * 通过当前表格实例读取组件条目，并追踪该条目的注册变更。
   * @param type - 列视图提供的组件键。
   * @example context.getRendererEntry(column.componentType)?.component
   */
  readonly getRendererEntry: (
    type: SchemxTableRendererKey
  ) => TableRendererEntry | undefined
  /**
   * 解析 Vue 行标识。
   * @param row - 当前行。
   * @param index - 没有有效标识时使用的行位置。
   * @example getRowKey(row, index)
   */
  getRowKey(row: Values, index: number): string | number
  /**
   * 读取 Core 单元格并调用公开插槽。
   * @param row - 当前行。
   * @param column - 已解析的列。
   * @param rowIndex - 当前行在布局中的位置，从 0 开始。
   * @example renderCell(row, column, index)
   */
  renderCell(
    row: Values,
    column: SchemxViewTableColumn<Values>,
    rowIndex?: number
  ): VNodeChild
}

/**
 * 将 Core Table 创建器绑定到 Vue 组件，并按组件作用域订阅和销毁实例。
 * @param createTable - 当前工厂的 Table 创建方法。
 * @param renderTable - 兼容的整表渲染函数，显式传入时优先于配置的 adapter 和布局组件。
 * @param defaults - 兼容旧调用的组件级默认配置；低于实例 Props 与 Provider，高于工厂快照。
 * @example const Table = createTableComponent(schemx.createTable)
 */
export function createTableComponent(
  createTable: ReturnType<typeof createSchemx>['createTable'],
  renderTable?: (context: SchemxTableLayoutContext) => VNode,
  defaults: VueSchemxTableConfig = {}
): SchemxTableComponent {
  const component = defineComponent({
    name: 'SchemxTable',
    inheritAttrs: false,
    props: {
      schemas: {
        type: Array as PropType<SchemxTableProps<Values>['schemas']>,
        required: true,
      },
      rows: {
        type: Array as PropType<SchemxTableProps<Values>['rows']>,
        required: true,
      },
      rowKey: { type: String, default: undefined },
      rowId: {
        type: [String, Number, Function] as PropType<SchemxTableRowId<Values>>,
        default: undefined,
      },
      rendererRegistry: {
        type: Object as PropType<TableRendererRegistry>,
        default: undefined,
      },
      emptyText: {
        type: String,
        default: undefined,
      },
      tableComponent: {
        type: [Object, Function] as PropType<Component>,
        default: undefined,
      },
      columnComponents: {
        type: Object as PropType<SchemxTableColumnComponents>,
        default: undefined,
      },
    },
    setup(props, { attrs, expose, slots }) {
      // 组件树提供的 Table 共享默认值，与工厂快照一起参与继承。
      const contextTableConfig = useTableConfigContextRef()

      const localTableConfig = computed(() =>
        mergeContextTableConfig([
          {
            rowId: props.rowId ?? props.rowKey,
            rendererRegistry: props.rendererRegistry,
            emptyText: props.emptyText,
            tableComponent: props.tableComponent,
            columnComponents: props.columnComponents,
          },
        ])
      )

      // 仅把 Core 创建键交给实例；emptyText 等展示默认值留在 Vue 层响应式合并。
      const initialSharedConfig = mergeContextTableConfig([
        localTableConfig.value,
        contextTableConfig?.value ?? {},
      ])

      const table = createTable<Values>({
        schemas: props.schemas,
        rows: props.rows,
        rowId: initialSharedConfig.rowId,
        rendererRegistry: initialSharedConfig.rendererRegistry,
      })

      const creationTableConfig = getTableCreationConfig(table)?.config ?? {}

      const effectiveTableConfig = computed(() =>
        mergeContextTableConfig([
          // 注册表在实例创建时固定，不随 Props 或 Provider 后续更新而伪装替换。
          creationTableConfig.rendererRegistry === undefined
            ? undefined
            : { rendererRegistry: creationTableConfig.rendererRegistry },
          localTableConfig.value,
          contextTableConfig?.value ?? {},
          defaults,
          creationTableConfig,
          defaultTableDisplayOptions,
        ])
      )

      // 布局使用的字符串行标识路径：显式 rowKey 优先，其次字符串形式的 rowId。
      const resolvedRowKey = computed(() => {
        if (props.rowKey !== undefined) {
          return props.rowKey
        }

        const rowId = effectiveTableConfig.value.rowId

        return typeof rowId === 'string' ? rowId : undefined
      })

      expose({
        loadColumnDict: table.loadColumnDict,
        refreshColumnDict: table.refreshColumnDict,
      } satisfies TableDictionaryApi)

      const view = shallowRef(table.getView())

      const stop = table.subscribeView((snapshot) => {
        view.value = snapshot
      })

      // 使用组件作用域判断布局能否再建立订阅。
      const layoutScope = getCurrentScope()

      // 每个被查询的组件键对应一个 Vue 浅引用。
      const rendererEntries = new Map<
        SchemxTableRendererKey,
        ShallowRef<TableRendererEntry | undefined>
      >()

      // 卸载时释放注册表条目的 Core 订阅。
      const stopRendererEffects: Array<() => void> = []

      /**
       * 从实例查询指定组件条目，使使用它的布局响应注册变更。
       * @param type - 要读取的表格组件键。
       */
      const getRendererEntry: SchemxTableLayoutContext['getRendererEntry'] = (type) => {
        if (!layoutScope?.active) {
          return table.getRendererEntry(type)
        }

        // 同一个组件键只桥接一次。
        let entry = rendererEntries.get(type)

        if (!entry) {
          // Core effect 同步交付当前条目，后续登记变化时更新此引用。
          const current = shallowRef<TableRendererEntry>()

          stopRendererEffects.push(
            createSignalEffect(() => {
              current.value = table.getRendererEntry(type)
            })
          )

          rendererEntries.set(type, current)
          entry = current
        }

        return entry.value
      }

      // 嵌套列变更时由调用方替换顶层分组，避免追踪字典与渲染配置内部。
      watch(() => [...props.schemas], table.setSchemas)
      watch(() => [...props.rows], table.setRows)

      onScopeDispose(() => {
        stop()

        for (const stopRendererEffect of stopRendererEffects) {
          stopRendererEffect()
        }

        stopRendererEffects.length = 0
        rendererEntries.clear()
        table.destroy()
      })

      /**
       * 读取行标识，找不到时保留布局的行位置。
       * @param row - 当前行。
       * @param index - 行在当前视图中的位置。
       */
      const getRowKey: SchemxTableLayoutContext['getRowKey'] = (row, index) => {
        const keyPath = resolvedRowKey.value

        const value: unknown = keyPath === undefined ? undefined : get(row, keyPath)

        return typeof value === 'string' || typeof value === 'number' ? value : index
      }

      /**
       * 使用同一份 Core 单元格结果渲染插槽、注册组件或默认文本。
       * @param row - 当前行。
       * @param column - 已解析的列。
       * @param rowIndex - 当前行在布局中的位置，从 0 开始。
       */
      const renderCell: SchemxTableLayoutContext['renderCell'] = (
        row,
        column,
        rowIndex
      ) => {
        const cell = column.getCell(row, rowIndex)

        // 专用插槽可以显式返回空内容，回退只取决于插槽是否存在。
        const slot = slots[`cell-${column.key}`] ?? slots.cell

        if (slot) {
          return slot({
            row,
            rowIndex,
            column: column.schema,
            columnKey: column.key,
            ...cell,
          })
        }

        const entry =
          column.componentType === undefined
            ? undefined
            : getRendererEntry(column.componentType)

        if (!entry?.component) {
          return cell.text
        }

        const componentProps = entry.transformProps?.(column.componentProps, {
          ...cell,
          row,
          rowIndex,
          columnKey: column.key,
        })

        return h(entry.component as Component, componentProps ?? column.componentProps)
      }

      return () => {
        const tableConfig = effectiveTableConfig.value

        // 嵌套列插槽可以在实际渲染时读取最新快照。
        const context: SchemxTableLayoutContext = {
          get view() {
            return view.value
          },
          rowKey: resolvedRowKey.value,
          emptyText: tableConfig.emptyText ?? defaultTableDisplayOptions.emptyText,
          attrs,
          getRendererEntry,
          getRowKey,
          renderCell,
        }

        if (renderTable) {
          return renderTable(context)
        }

        if (tableConfig.adapter) {
          return tableConfig.adapter.renderTable(context)
        }

        return h(Table, {
          context,
          tableComponent: tableConfig.tableComponent,
          columnComponents: tableConfig.columnComponents,
        })
      }
    },
  })

  // Vue 运行时按统一行对象处理，公开组件签名将行类型关联到 Schema 和插槽。
  return component as unknown as SchemxTableComponent
}
