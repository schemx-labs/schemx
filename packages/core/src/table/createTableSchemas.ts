import { createSchemaSource } from "../shared/createSchemaSource"

import { resolveColumnSchemas } from "./columns/resolveColumnSchemas"

import type { SchemxTableSchema } from "./types/schema"
import type { SchemaSource } from "../shared/createSchemaSource"
import type { Values } from "../shared/path/types"

/**
 * 可在表格实例之间共享的列 Schema 数据源。
 * @typeParam TRow - 列字段路径和回调对应的行数据类型。
 */
export type SchemxTableSchemas<TRow extends Values = Values> = SchemaSource<
  SchemxTableSchema<TRow>
>

/**
 * 表格可接收的列 Schema 列表或数据源。
 * @typeParam TRow - 列字段路径和回调对应的行数据类型。
 */
export type SchemxTableSchemasInput<TRow extends Values = Values> =
  readonly SchemxTableSchema<TRow>[] | SchemxTableSchemas<TRow>

/**
 * 创建可响应式更新的列 Schema 数据源，无效列表在发布前被拒绝。
 * @typeParam TRow - 列字段路径和回调对应的行数据类型。
 * @param schemas - 初始列列表，缺省为空。
 * @example
 * const columns = createTableSchemas<{ status: string }>([{ name: "status", label: "状态" }])
 */
export function createTableSchemas<TRow extends Values = Values>(
  schemas: readonly SchemxTableSchema<TRow>[] = []
): SchemxTableSchemas<TRow> {
  return createSchemaSource(schemas, resolveColumnSchemas<TRow>)
}
