import { createSchemaSource, isSchemaSource } from '../shared'

import type { SchemxField, Values } from './types'
import type { SchemaSource, SchemaSourceListener } from '../shared'

/**
 * 接收表单数据源发布的新字段列表。
 * @typeParam TValues - 表单值类型。
 */
export type SchemxFormSchemasListener<TValues extends Values = Values> =
  SchemaSourceListener<SchemxField<TValues>>

/**
 * 可响应式更新的表单根 Schema 数据源。
 * @typeParam TValues - 表单值类型。
 */
export interface SchemxFormSchemas<TValues extends Values = Values> extends SchemaSource<
  SchemxField<TValues>
> {}

/**
 * 表单可接收的字段列表或数据源。
 * @typeParam TValues - 表单值类型。
 */
export type SchemxFormSchemasInput<TValues extends Values = Values> =
  SchemxField<TValues>[] | SchemxFormSchemas<TValues>

/**
 * 创建空的表单根 Schema 数据源。
 * @typeParam TValues - 表单值类型。
 * @example const schemas = createFormSchemas<{ username: string }>()
 */
export function createFormSchemas<
  TValues extends Values = Values,
>(): SchemxFormSchemas<TValues>

/**
 * 创建可响应式更新的表单根 Schema 数据源。
 * @typeParam TValues - 表单值类型。
 * @param schemas - 初始字段列表，缺省为空。
 * @example
 * const schemas = createFormSchemas([{ name: "username", label: "用户名", componentType: "input" }])
 * const form = createForm({ schemas })
 */
export function createFormSchemas<TValues extends Values = Values>(
  schemas: readonly SchemxField<TValues>[]
): SchemxFormSchemas<TValues>

/**
 * 将初始字段列表交给共享数据源。
 * @typeParam TValues - 表单值类型。
 * @param schemas - 初始字段列表，缺省为空。
 * @example const schemas = createFormSchemas<{ username: string }>()
 */
export function createFormSchemas<TValues extends Values = Values>(
  schemas: readonly SchemxField<TValues>[] = []
): SchemxFormSchemas<TValues> {
  return createSchemaSource(schemas)
}

/**
 * 判断输入是否为表单 Schema 数据源。
 * @typeParam TValues - 表单值类型。
 * @param schemas - 表单接收的字段列表或数据源。
 * @example isSchemxFormSchemas(createFormSchemas()) // true
 */
export function isSchemxFormSchemas<TValues extends Values = Values>(
  schemas: SchemxFormSchemasInput<TValues> | undefined
): schemas is SchemxFormSchemas<TValues> {
  return isSchemaSource(schemas)
}
