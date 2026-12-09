import { resolveDictionaryTarget } from "../../../shared/dictionary/target"
import { getByPath } from "../../../shared/path"
import { createComputed } from "../../../shared/reactivity"
import { getDefaultCellText } from "../../cell"
import { isSchemaBase } from "../../columns/schemaGuards"
import { isTableDictionaryOption } from "../../dictionary/options"

import type { Values } from "../../../shared/path/types"
import type { ComputedSignal } from "../../../shared/reactivity"
import type { RendererDictionaryDescriptor } from "../../../shared/registry"
import type {
  ResolvedColumnGroup,
  ResolvedColumnNode,
  ResolvedLeafColumn,
} from "../../columns/resolveColumnSchemas"
import type {
  ColumnDictionaryChannel,
  TableDictionaryOption,
} from "../../dictionary/types"
import type { SchemxTableRendererKey } from "../../registry"
import type { SchemxTableCell, SchemxTableCellFormatInput } from "../../types/cell"
import type {
  SchemxViewTableColumn,
  SchemxViewTableColumnGroup,
  SchemxViewTableColumnNode,
} from "../../types/view"

/**
 * 将已提交的列树投影为列视图。
 * @typeParam TRow - 行数据类型。
 * @param columns - 当前列树。
 */
type ColumnViewProjector<TRow extends Values> = (
  columns: readonly ResolvedColumnNode<TRow>[]
) => readonly SchemxViewTableColumnNode<TRow>[]

/**
 * 按显式组件键读取 renderer 的字典默认值。
 * @param type - 当前列声明的组件键。
 */
type ReadRendererDictionary = (
  type: SchemxTableRendererKey
) => RendererDictionaryDescriptor | undefined

/**
 * 列视图使用的字典快照读取入口。
 */
type ColumnDictionarySnapshot = Pick<ColumnDictionaryChannel, "snapshot">

/**
 * 按列标识读取已提交的字典。
 * @param key - 当前列的解析标识。
 */
type ReadColumnDictionary = (key: string) => ColumnDictionarySnapshot | undefined

/**
 * 为单个叶子缓存取值、格式化及生效组件 Props。
 * @typeParam TRow - 行数据类型。
 * @param column - 当前版的叶子列。
 * @param dictionary - 当前叶子可订阅的字典快照。
 * @param readRendererDictionary - 按组件键读取字典默认值。
 */
function createLeafColumnView<TRow extends Values>(
  column: ResolvedLeafColumn<TRow>,
  dictionary: ColumnDictionarySnapshot | undefined,
  readRendererDictionary: ReadRendererDictionary
): ComputedSignal<SchemxViewTableColumn<TRow>> {
  // 同一叶子版本固定其 Schema 和列标识。
  const { schema, key } = column

  // 根据取值来源建立 Schema 与列视图的对应关系。
  const isAccessor = isSchemaBase(schema)

  // 保留 Schema 声明，组件的缺省选择由适配层处理。
  const componentType = schema.componentType

  /**
   * 根据字段路径读取数据列的原始值。
   * @param row - 单元格所属行。
   */
  const getValue = (row: TRow): unknown =>
    isAccessor ? getByPath<TRow>(row, schema.name) : undefined

  /**
   * 通过统一入口读取特殊列的原始值。
   * @param _row - 单元格所属行，保持和数据列一致的调用签名。
   */
  const getDisplayValue = (_row: TRow): undefined => undefined

  // 同一叶子版本固定 Schema 和原始取值入口。
  const valueAccess = isAccessor
    ? { kind: "accessor" as const, schema, getValue }
    : { kind: "display" as const, schema, getValue: getDisplayValue }

  // 提供稳定的空列表，避免仅加载状态变化时重新生成列视图。
  const fallbackOptions: readonly unknown[] | undefined = dictionary ? [] : undefined

  // 列目标优先，其次使用 renderer 显式声明的目标。
  const targetKey = createComputed(() => {
    const explicitTarget =
      schema.dict && typeof schema.dict !== "function" ? schema.dict.targetKey : undefined

    if (explicitTarget !== undefined) {
      return explicitTarget
    }

    // 只有列显式声明组件时才读取注册表。
    const rendererTarget =
      componentType === undefined
        ? undefined
        : readRendererDictionary(componentType)?.targetKey

    if (rendererTarget === undefined) {
      return undefined
    }

    const target = resolveDictionaryTarget(rendererTarget)

    const staticValue =
      schema.componentProps && Reflect.get(schema.componentProps, target)

    // renderer 可在列提交后替换，默认目标不得覆盖现有的非数组 Props。
    return staticValue === undefined || Array.isArray(staticValue) ? target : undefined
  })

  // loading 或 error 改变而选项引用未变时，复用下游的标签索引。
  const options = createComputed<readonly unknown[] | undefined>(() => {
    // 当前通道的选项与成功版本。
    const snapshot = dictionary?.snapshot()

    if (snapshot && snapshot.version > 0) {
      return snapshot.options
    }

    // 自定义目标的静态列表在首次远程成功前参与格式化。
    const target = targetKey.value

    const staticOptions: unknown =
      target !== undefined && schema.componentProps
        ? Reflect.get(schema.componentProps, target)
        : undefined

    return Array.isArray(staticOptions) ? staticOptions : fallbackOptions
  })

  // 选项有新版本时，生成与这一版快照对应的格式化方法。
  return createComputed<SchemxViewTableColumn<TRow>>(() => {
    // 生效选项进入组件 Props，也用于单元格格式化。
    const effectiveOptions = options.value

    const target = targetKey.value

    // 复制选项列表，保留单项引用并隔离视图 Props 与字典通道。
    const componentProps: SchemxViewTableColumn<TRow>["componentProps"] = {
      ...schema.componentProps,
      ...(target !== undefined && effectiveOptions !== undefined
        ? { [target]: [...effectiveOptions] }
        : {}),
    }

    // 列级空值文本优先于组件的占位配置。
    const emptyValueText =
      schema.emptyValueText ?? schema.componentProps?.readonlyPlaceholder

    // 自定义目标可以承载组件自己的数据，只有标准选项参与文本映射。
    const labels = new Map<TableDictionaryOption["value"], string>()

    if (effectiveOptions) {
      for (const option of effectiveOptions) {
        if (isTableDictionaryOption(option)) {
          labels.set(option.value, option.label)
        }
      }
    }

    /**
     * 应用列字典、空值占位和自定义格式。
     * @param input - 已取得的值、所属行和可选的展示位置。
     */
    const formatValue = (input: SchemxTableCellFormatInput<TRow>): string => {
      // 格式化需要原始值，行和位置会原样转交给列回调。
      const { row, value, rowIndex } = input

      // 自定义格式可以继续使用字典映射和空值处理后的文本。
      const text = getDefaultCellText(value, labels, emptyValueText)

      return schema.formatCell?.({ row, rowIndex, value, text }) ?? text
    }

    /**
     * 一次读取并格式化同一个原始值。
     * @param row - 单元格所属行。
     * @param rowIndex - 当前展示范围内的位置。
     */
    const getCell = (row: TRow, rowIndex?: number): SchemxTableCell => {
      const value = valueAccess.getValue(row)

      return { value, text: formatValue({ row, value, rowIndex }) }
    }

    return {
      ...valueAccess,
      key,
      componentType,
      componentProps,
      formatValue,
      getCell,
    }
  })
}

/**
 * 创建按节点缓存的列视图投影。单列更新只使该叶子及其上级分组失效。
 * @typeParam TRow - 行数据类型。
 * @param getDictionary - 按列标识读取已提交的字典资源。
 * @param readRendererDictionary - 按组件键读取字典默认值。
 * @example
 * const project = createColumnViewProjector<{ id: number }>(() => undefined, () => undefined)
 * const columns = project([])
 */
export function createColumnViewProjector<TRow extends Values>(
  getDictionary: ReadColumnDictionary,
  readRendererDictionary: ReadRendererDictionary
): ColumnViewProjector<TRow> {
  // 叶子缓存随解析节点释放。
  const leaves = new WeakMap<
    ResolvedLeafColumn<TRow>,
    ComputedSignal<SchemxViewTableColumn<TRow>>
  >()

  // 每个分组只跟踪自己的子节点，兄弟分组可以保留引用。
  const groups = new WeakMap<
    ResolvedColumnGroup<TRow>,
    ComputedSignal<SchemxViewTableColumnGroup<TRow>>
  >()

  /**
   * 读取叶子的当前投影。
   * @param column - 已提交的叶子节点。
   */
  const projectLeaf = (column: ResolvedLeafColumn<TRow>): SchemxViewTableColumn<TRow> => {
    // 首次读取时建立叶子所需的依赖。
    let view = leaves.get(column)

    if (!view) {
      view = createLeafColumnView(
        column,
        getDictionary(column.key),
        readRendererDictionary
      )
      leaves.set(column, view)
    }

    return view.value
  }

  /**
   * 读取叶子或分组的当前投影。
   * @param node - 已提交的列节点。
   */
  const projectNode = (
    node: ResolvedColumnNode<TRow>
  ): SchemxViewTableColumnNode<TRow> => {
    if (!("children" in node)) {
      return projectLeaf(node)
    }

    // 分组按其子节点的投影版本重新计算。
    let view = groups.get(node)

    if (!view) {
      view = createComputed(() => ({
        kind: "group",
        key: node.key,
        schema: node.schema,
        children: node.children.map(projectNode),
      }))
      groups.set(node, view)
    }

    return view.value
  }

  /**
   * 保留当前列树的顶层顺序。
   * @param columns - 已提交的顶级列节点。
   */
  const projectColumns: ColumnViewProjector<TRow> = (columns) => columns.map(projectNode)

  return projectColumns
}
