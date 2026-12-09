import { createSchemaSource, isSchemaSource } from "../shared/createSchemaSource"

import type { SchemxField, Values } from "./types"
import type { SchemaSource, SchemaSourceListener } from "../shared/createSchemaSource"

/**
 * 接收表单数据源发布的新字段列表。
 * @typeParam TValues - 表单值类型。
 */
export type SchemxSchemasListener<TValues extends Values = Values> = SchemaSourceListener<
  SchemxField<TValues>
>

/**
 * 可响应式更新的表单根 Schema 数据源。
 * @typeParam TValues - 表单值类型。
 */
export interface SchemxSchemas<TValues extends Values = Values> extends SchemaSource<
  SchemxField<TValues>
> {}

/**
 * 表单可接收的字段列表或数据源。
 * @typeParam TValues - 表单值类型。
 */
export type SchemxSchemasInput<TValues extends Values = Values> =
  SchemxField<TValues>[] | SchemxSchemas<TValues>

/**
 * 创建空的表单根 Schema 数据源。
 * @typeParam TValues - 表单值类型。
 * @example const schemas = createSchemas<{ username: string }>()
 */
export function createSchemas<TValues extends Values = Values>(): SchemxSchemas<TValues>

/**
 * 创建可响应式更新的表单根 Schema 数据源。
 * @typeParam TValues - 表单值类型。
 * @param schemas - 初始字段列表，缺省为空。
 * @example
 * const schemas = createSchemas([{ name: "username", label: "用户名", componentType: "input" }])
 * const form = createForm({ schemas })
 */
export function createSchemas<TValues extends Values = Values>(
  schemas: readonly SchemxField<TValues>[]
): SchemxSchemas<TValues>

/**
 * 将初始字段列表交给共享数据源。
 * @typeParam TValues - 表单值类型。
 * @param schemas - 初始字段列表，缺省为空。
 * @example const schemas = createSchemas<{ username: string }>()
 */
export function createSchemas<TValues extends Values = Values>(
  schemas: readonly SchemxField<TValues>[] = []
): SchemxSchemas<TValues> {
  return createSchemaSource(schemas)
}

/**
 * 判断输入是否为表单 Schema 数据源。
 * @typeParam TValues - 表单值类型。
 * @param schemas - 表单接收的字段列表或数据源。
 * @example isSchemxSchemas(createSchemas()) // true
 */
export function isSchemxSchemas<TValues extends Values = Values>(
  schemas: SchemxSchemasInput<TValues> | undefined
): schemas is SchemxSchemas<TValues> {
  return isSchemaSource(schemas)
}
