import {
  defineComponent,
  getCurrentScope,
  h,
  onScopeDispose,
  shallowRef,
  watch,
} from "vue"
import type { Component, PropType, PublicProps, ShallowRef, VNode, VNodeChild } from "vue"

import { createSignalEffect, getLeafColumns } from "@schemx/core"
import { get } from "es-toolkit/compat"

import { getTableHeaderRows } from "./headerRows"

import type {
  createSchemx,
  NamePath,
  SchemxTableCellContext,
  SchemxTableRendererKey,
  SchemxTableSchema,
  SchemxTableView,
  SchemxViewTableColumn,
  TableDictionaryApi,
  TableRendererEntry,
  Values,
} from "@schemx/core"

/**
 * UI 适配包共用的 Table 组件 Props。
 * @typeParam TRow - 行数据类型。
 */
export interface SchemxTableProps<TRow extends Values> {
  /** 根列 Schema，可以同时声明叶子和分组。 */
  schemas: readonly SchemxTableSchema<NoInfer<TRow>>[]
  /** 当前展示的行数据。 */
  rows: readonly TRow[]
  /** 行的唯一标识路径，缺省时 Vue 原生布局使用行索引。 */
  rowKey?: NamePath<NoInfer<TRow>>
  /** 空表提示。 */
  emptyText?: string
}

/**
 * cell 插槽的共用参数。
 * @typeParam TRow - 行数据类型。
 */
export interface SchemxTableCellSlot<
  TRow extends Values,
> extends SchemxTableCellContext<TRow> {
  /** 单元格所属列的 Schema。 */
  readonly column: SchemxViewTableColumn<TRow>["schema"]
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
 * 缺少适配包专用布局时，使用可在窄屏横向滚动的原生表格。
 * @param context - 当前视图、插槽和透传属性。
 */
function renderNativeTable(context: SchemxTableLayoutContext): VNode {
  const { view, attrs, emptyText, getRowKey, renderCell } = context

  // 表头需要分组层级，表体使用同一列树中的叶子。
  const headerRows = getTableHeaderRows(view.columns)

  // 每行及空态占位使用相同的叶子顺序和列数。
  const leafColumns = getLeafColumns(view.columns)

  return (
    <div class="schemx-table">
      <table {...attrs} class={["schemx-table__grid", attrs.class]}>
        <thead>
          {headerRows.map((cells, depth) => (
            <tr key={depth}>
              {cells.map(({ column, colSpan }) => {
                if ("children" in column) {
                  return (
                    <th key={column.key} colspan={colSpan}>
                      {column.schema.label}
                    </th>
                  )
                }

                // 叶子直接跨到表头最后一层，保留原有宽度配置。
                const rowSpan = headerRows.length - depth

                return (
                  <th
                    key={column.key}
                    scope="col"
                    rowspan={rowSpan > 1 ? rowSpan : undefined}
                    style={{
                      width: cssWidth(column.schema.width),
                      minWidth: cssWidth(column.schema.minWidth),
                    }}
                  >
                    {column.schema.label}
                  </th>
                )
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {view.rows.length > 0 ? (
            view.rows.map((row, index) => (
              <tr key={getRowKey(row, index)}>
                {leafColumns.map((column) => (
                  <td key={column.key}>{renderCell(row, column, index)}</td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td class="schemx-table__empty" colspan={Math.max(1, leafColumns.length)}>
                {emptyText}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

/**
 * 将数字列宽解释为像素。
 * @param width - Schema 中的宽度值。
 */
function cssWidth(width: number | string | undefined): string | undefined {
  return typeof width === "number" ? `${width}px` : width
}

/**
 * 将 Core Table 创建器绑定到 Vue 组件，并按组件作用域订阅和销毁实例。
 * @param createTable - 当前工厂的 Table 创建方法。
 * @param renderTable - 适配包的布局函数，缺省时使用语义化 HTML 表格。
 * @example const Table = createTableComponent(schemx.createTable)
 */
export function createTableComponent(
  createTable: ReturnType<typeof createSchemx>["createTable"],
  renderTable: (context: SchemxTableLayoutContext) => VNode = renderNativeTable
): SchemxTableComponent {
  const component = defineComponent({
    name: "SchemxTable",
    inheritAttrs: false,
    props: {
      schemas: {
        type: Array as PropType<SchemxTableProps<Values>["schemas"]>,
        required: true,
      },
      rows: {
        type: Array as PropType<SchemxTableProps<Values>["rows"]>,
        required: true,
      },
      rowKey: { type: String, default: undefined },
      emptyText: {
        type: String,
        default: "暂无数据",
      },
    },
    setup(props, { attrs, expose, slots }) {
      // 组件持有表格实例，只通过模板 ref 公开字典操作。
      const table = createTable<Values>({ schemas: props.schemas, rows: props.rows })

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
      const getRendererEntry: SchemxTableLayoutContext["getRendererEntry"] = (type) => {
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
      const getRowKey: SchemxTableLayoutContext["getRowKey"] = (row, index) => {
        const value: unknown =
          props.rowKey === undefined ? undefined : get(row, props.rowKey)

        return typeof value === "string" || typeof value === "number" ? value : index
      }

      /**
       * 使用同一份 Core 单元格结果渲染插槽、注册组件或默认文本。
       * @param row - 当前行。
       * @param column - 已解析的列。
       * @param rowIndex - 当前行在布局中的位置，从 0 开始。
       */
      const renderCell: SchemxTableLayoutContext["renderCell"] = (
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

      return () =>
        renderTable({
          // 嵌套列插槽也可以订阅当前快照，由适配层在实际渲染时读取。
          get view() {
            return view.value
          },
          rowKey: props.rowKey,
          emptyText: props.emptyText,
          attrs,
          getRendererEntry,
          getRowKey,
          renderCell,
        })
    },
  })

  // Vue 运行时按统一行对象处理，公开组件签名将行类型关联到 Schema 和插槽。
  return component as unknown as SchemxTableComponent
}
