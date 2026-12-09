import type { Values } from "../../shared/path/types"

/**
 * 单元格的原始值和展示文本。
 */
export interface SchemxTableCell {
  /**
   * 从行字段路径读取的原始值。
   */
  readonly value: unknown
  /**
   * 单元格的最终展示文本。
   */
  readonly text: string
}

/**
 * 单元格格式化可读取的行、原始值和默认文本。
 * @typeParam TRow - 行数据类型。
 */
export interface SchemxTableCellContext<TRow extends Values> extends SchemxTableCell {
  /**
   * 单元格所属行。
   */
  readonly row: TRow
  /**
   * 调用方传入的当前展示范围内的位置，从 0 开始。
   */
  readonly rowIndex: number | undefined
}

/**
 * 将调用方已取得的值格式化为展示文本时使用的输入。
 * @typeParam TRow - 单元格所属的行数据类型。
 */
export interface SchemxTableCellFormatInput<TRow extends Values> {
  /**
   * 单元格所属行。
   */
  readonly row: TRow
  /**
   * 字段或宿主表格提供的原始值。
   */
  readonly value: unknown
  /**
   * 调用方传入的当前展示范围内的位置，从 0 开始。
   */
  readonly rowIndex?: number | undefined
}
