import { createSchemx as createCoreSchemx } from '@schemx/core'

import { createTableComponent } from './components/Table'
import { defaultConfig } from './config/defaultConfig'
import { presetRuleRegistry } from './utils/presetRuleProvider'

import type { SchemxTableComponent } from './components/Table'
import type { SchemxTableAdapter } from './components/Table/adapter'
import type { SchemxTableDisplayOptions } from './config/tableDisplayOptions'
import type {
  CreateFormOptions,
  SchemxApi,
  SchemxConfig,
  SchemxFactoryConfig,
  SchemxInstance,
  SchemxTableConfig,
  Values,
} from '@schemx/core'

/**
 * Vue 层可选择整套表格布局。
 */
export interface VueSchemxTableFactoryOptions
  extends SchemxTableConfig, SchemxTableDisplayOptions {
  /**
   * 工厂提供给新 Table 的布局适配器，未配置时采用原生 HTML 表格。
   */
  readonly adapter?: SchemxTableAdapter
}

/**
 * 带 Vue 表格布局配置的工厂选项。
 */
export interface CreateVueSchemxFactoryOptions extends SchemxConfig {
  readonly table?: VueSchemxTableFactoryOptions
}

/**
 * Vue 工厂的分域配置快照。
 */
export interface VueSchemxFactoryConfig extends SchemxFactoryConfig {
  /**
   * 表格的 Vue 层配置。
   */
  readonly table: Readonly<VueSchemxTableFactoryOptions>
}

/**
 * Vue 工厂及其已绑定的表格组件。
 */
export interface VueSchemxFactoryApi extends SchemxApi {
  readonly SchemxTable: SchemxTableComponent
  getSchemxConfig(this: void): VueSchemxFactoryConfig
  getSchemxTableConfig(this: void): Readonly<VueSchemxTableFactoryOptions>
}

/**
 * Vue 工厂创建签名。
 */
export type VueSchemxFactoryCreator = (
  ...configs: readonly (CreateVueSchemxFactoryOptions | undefined)[]
) => VueSchemxFactoryApi

/**
 * 按优先级从高到低传递业务和适配器配置，再补入 Vue 默认值。
 *
 * @param configs - 分域的 Form 和 Table 配置。
 * @returns 实例创建器及绑定工厂的 Table 组件。
 * @example const api = createSchemx({ form: { schemaConfig: { labelWidth: 140 } } })
 */
export const createSchemx: VueSchemxFactoryCreator = function createSchemx(
  ...configs: readonly (CreateVueSchemxFactoryOptions | undefined)[]
): VueSchemxFactoryApi {
  const factory = createCoreSchemx(...configs, {
    form: { schemaConfig: defaultConfig, presetRuleRegistry },
  })

  const table: VueSchemxTableFactoryOptions = factory.getSchemxTableConfig()

  const { adapter, emptyText, tableComponent, columnComponents } = table

  const renderTable = adapter?.renderTable.bind(adapter)

  return {
    ...factory,
    SchemxTable: createTableComponent(factory.createTable, renderTable, {
      emptyText,
      tableComponent,
      columnComponents,
    }),
  }
}

/**
 * 保留 Vue 根入口的独立 Core 表单创建方式。
 * @param options - 本次实例选项。
 */
export function createStandaloneForm<TValues extends Values = Values>(
  options?: CreateFormOptions<TValues>
): SchemxInstance<TValues> {
  const localOptions = { ...options }

  return createCoreSchemx({
    form: { defaultRendererType: localOptions.defaultRendererType },
  }).createForm(localOptions)
}
