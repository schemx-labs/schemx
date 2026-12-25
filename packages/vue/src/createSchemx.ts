import { createSchemx as createCoreSchemx } from '@schemx/core'

import { createTableComponent } from './components/Table'
import { defaultConfig } from './config/defaultConfig'
import { presetRuleRegistry } from './utils/presetRuleProvider'

import type { SchemxTableComponent } from './components/Table'
import type { VueSchemxTableConfig } from './config/tableDisplayOptions'
import type {
  CreateFormOptions,
  SchemxApi,
  SchemxConfig,
  SchemxFactoryConfig,
  SchemxInstance,
  Values,
} from '@schemx/core'

/**
 * Vue 表格工厂选项，组合 Core Table 共享配置与 Vue 框架层展示默认值（如 emptyText）。
 */
export type VueSchemxTableFactoryOptions = VueSchemxTableConfig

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
   * 表格的共享配置。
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

  return {
    ...factory,
    SchemxTable: createTableComponent(factory.createTable),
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
