import type { Values } from "../../shared/path/types"
import type { SchemxTableGroupSchema } from "../types/group"
import type { SchemxTableBaseSchema } from "../types/leaf"
import type { SchemxTableSchema } from "../types/schema"
import type { SchemxTableSpecialSchema } from "../types/special"

/**
 * 判断表格 Schema 是否为绑定字段的基础列。
 * @typeParam TRow - 列关联的行数据类型。
 * @param schema - 待判断的表格 Schema。
 * @example isSchemaBase({ name: "status", label: "状态" })
 */
export function isSchemaBase<TRow extends Values>(
  schema: SchemxTableSchema<TRow>
): schema is SchemxTableBaseSchema<TRow> {
  return schema.name !== undefined
}

/**
 * 判断表格 Schema 是否为分组，空子列数组也属于分组。
 * @typeParam TRow - 子列关联的行数据类型。
 * @param schema - 待判断的表格 Schema。
 * @example isSchemaGroup({ key: "details", label: "详情", children: [] })
 */
export function isSchemaGroup<TRow extends Values>(
  schema: SchemxTableSchema<TRow>
): schema is SchemxTableGroupSchema<TRow> {
  return schema.children !== undefined
}

/**
 * 判断表格 Schema 是否为特殊展示列。
 * @typeParam TRow - 列关联的行数据类型。
 * @param schema - 待判断的表格 Schema。
 * @example isSchemaSpecial({ key: "sequence", label: "序号" })
 */
export function isSchemaSpecial<TRow extends Values>(
  schema: SchemxTableSchema<TRow>
): schema is SchemxTableSpecialSchema<TRow> {
  return !isSchemaGroup(schema) && !isSchemaBase(schema)
}
