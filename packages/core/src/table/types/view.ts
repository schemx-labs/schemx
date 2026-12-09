import type { SchemxTableCell, SchemxTableCellFormatInput } from "./cell"
import type { SchemxTableGroupSchema } from "./group"
import type { SchemxTableBaseSchema } from "./leaf"
import type { SchemxTableSpecialSchema } from "./special"
import type { Values } from "../../shared/path/types"
import type { SchemxTableRendererKey } from "../registry"

/**
 * 叶子视图共用的布局信息和单元格渲染操作。
 * @typeParam TRow - 行数据类型。
 */
interface TableColumnViewBase<TRow extends Values> {
  /**
   * 解析后的列标识。
   */
  readonly key: string
  /**
   * Schema 声明的渲染器键。省略时由适配层选择组件。
   */
  readonly componentType: SchemxTableRendererKey | undefined
  /**
   * 单元格组件的生效 Props，包含字典写入目标属性的选项。
   */
  readonly componentProps: Readonly<Record<string, unknown>>
  /**
   * 对已知值应用当前快照的字典、空值占位和 formatCell。
   * @param input - 单元格所属行、原始值和可选的展示位置。
   * @example
   * const text = column.formatValue({ row, value: 1200 })
   */
  formatValue(input: SchemxTableCellFormatInput<TRow>): string
  /**
   * 从当前视图读取并格式化某一行的单元格。
   * @param row - 单元格所属行。
   * @param rowIndex - 当前展示范围内的位置，从 0 开始。
   * @example
   * column.getCell(row).text
   */
  getCell(row: TRow, rowIndex?: number): SchemxTableCell
}

/**
 * 从行字段读取原始值的列视图。
 * @typeParam TRow - 行数据类型。
 */
interface TableAccessorColumnView<TRow extends Values> extends TableColumnViewBase<TRow> {
  /**
   * 宿主可从该列读取业务值。
   */
  readonly kind: "accessor"
  /**
   * 对应的基础列 Schema。
   */
  readonly schema: SchemxTableBaseSchema<TRow>
  /**
   * 读取原始值，可供宿主排序、筛选或聚合。
   * @param row - 单元格所属行。
   * @example
   * const sortValue = column.getValue(row)
   */
  getValue(row: TRow): unknown
}

/**
 * 由格式化器或适配层生成展示内容的特殊列视图。
 * @typeParam TRow - 行数据类型。
 */
interface TableSpecialColumnView<TRow extends Values> extends TableColumnViewBase<TRow> {
  /**
   * 宿主可以照常渲染单元格，业务值固定为 undefined。
   */
  readonly kind: "display"
  /**
   * 适配层使用的原始特殊列 Schema。
   */
  readonly schema: SchemxTableSpecialSchema<TRow>
  /**
   * 通过统一的取值接口返回 undefined。
   * @param row - 单元格所属行，与数据列使用相同的调用签名。
   * @example
   * column.getValue(row) // undefined
   */
  getValue(row: TRow): undefined
}

/**
 * 已解析的叶子列，kind 对应不同的 Schema 和取值能力。
 * @typeParam TRow - 行数据类型。
 */
export type SchemxViewTableColumn<TRow extends Values> =
  TableAccessorColumnView<TRow> | TableSpecialColumnView<TRow>

/**
 * 已解析的表头分组。
 * @typeParam TRow - 子列使用的行数据类型。
 */
export interface SchemxViewTableColumnGroup<TRow extends Values> {
  /**
   * 仅负责组织表头的分组节点。
   */
  readonly kind: "group"
  /**
   * 原始分组 Schema。
   */
  readonly schema: SchemxTableGroupSchema<TRow>
  /**
   * 分组在整张表中的唯一标识。
   */
  readonly key: string
  /**
   * 按显示顺序排列的子节点。
   */
  readonly children: readonly SchemxViewTableColumnNode<TRow>[]
}

/**
 * 列视图中的叶子或分组节点。
 * @typeParam TRow - 叶子列使用的行数据类型。
 */
export type SchemxViewTableColumnNode<TRow extends Values> =
  SchemxViewTableColumn<TRow> | SchemxViewTableColumnGroup<TRow>

/**
 * 表格的行与列快照。
 * @typeParam TRow - 行数据类型。
 */
export interface SchemxTableView<TRow extends Values> {
  /**
   * 按输入顺序排列的行。
   */
  readonly rows: readonly TRow[]
  /**
   * 从左到右排列的列树。需平铺时可通过 getLeafColumns 读取叶子。
   */
  readonly columns: readonly SchemxViewTableColumnNode<TRow>[]
}
