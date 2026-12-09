import type { SchemxTableGroupSchema } from "./group"
import type { SchemxTableBaseSchema } from "./leaf"
import type { SchemxTableSpecialSchema } from "./special"
import type { Values } from "../../shared/path/types"

/**
 * 可在表格根节点或分组下声明的列 Schema。
 * @typeParam TRow - 用于推导叶子列字段路径和配置的行数据。
 */
export type SchemxTableSchema<TRow extends Values = Values> =
  | SchemxTableBaseSchema<TRow>
  | SchemxTableGroupSchema<TRow>
  | SchemxTableSpecialSchema<TRow>
