import type { Values } from "../../shared/path/types"

/**
 * 行标识的字段路径、数字属性键或行取值函数。
 * @typeParam TRow - 行数据类型。
 * @param row - 使用回调时传入的业务行。
 * @example
 * const rowId: SchemxTableRowId<{ id: string }> = (row) => row.id
 */
export type SchemxTableRowId<TRow extends Values> =
  string | number | ((row: TRow) => string | number)
