import { createSchemx as createCoreSchemx, mergeConfig } from "@schemx/core"

import { normalizeLegacyVueFactoryOptions } from "./compat/deprecated.factoryOptions"
import { createTableComponent } from "./components/Table"
import { defaultConfig } from "./config/defaultConfig"
import { presetRuleRegistry } from "./utils/presetRuleProvider"

import type { DeprecatedFlatVueFormOptions } from "./compat/deprecated.types"
import type { SchemxTableComponent } from "./components/Table"
import type { SchemxTableAdapter } from "./components/Table/adapter"
import type {
  CreateSchemxFactoryOptions,
  SchemxFactoryApi,
  SchemxFactoryConfig,
  SchemxTableFactoryOptions,
} from "@schemx/core"

/**
 * Vue 层可选择整套表格布局。
 */
export interface VueSchemxTableFactoryOptions extends SchemxTableFactoryOptions {
  /**
   * 工厂提供给新 Table 的布局适配器，未配置时采用原生 HTML 表格。
   */
  readonly adapter?: SchemxTableAdapter
}

/**
 * 带 Vue 表格布局配置的工厂选项。
 */
export interface CreateVueSchemxFactoryOptions
  extends DeprecatedFlatVueFormOptions, CreateSchemxFactoryOptions {
  /**
   * Vue 表格的默认设置和布局适配器。
   */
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
export interface VueSchemxFactoryApi extends SchemxFactoryApi {
  /**
   * 使用当前工厂配置和表格适配器的组件。
   */
  readonly SchemxTable: SchemxTableComponent
  /**
   * 读取当前工厂的 Form 和 Vue Table 配置。
   * @example const { form, table } = factory.getSchemxConfig()
   */
  getSchemxConfig(this: void): VueSchemxFactoryConfig
  /**
   * 读取带布局适配器的 Table 配置。
   * @example const { adapter } = factory.getSchemxTableConfig()
   */
  getSchemxTableConfig(this: void): Readonly<VueSchemxTableFactoryOptions>
}

/**
 * Vue 工厂创建签名。
 */
export type VueSchemxFactoryCreator = (
  config?: CreateVueSchemxFactoryOptions
) => VueSchemxFactoryApi

/**
 * 创建包含 Vue 默认设置和表格布局的独立工厂。
 *
 * @param config - 分域的 Form 和 Table 配置。
 * @returns 实例创建器及绑定工厂的 Table 组件。
 * @example const api = createSchemx({ form: { schemaConfig: { labelWidth: 140 } } })
 */
export const createSchemx: VueSchemxFactoryCreator = function createSchemx(
  config: CreateVueSchemxFactoryOptions = {}
): VueSchemxFactoryApi {
  // 表格组件配置留在 Vue，Core 只接收注册表等框架无关的配置。
  const { form, table } = normalizeLegacyVueFactoryOptions(config)

  const { adapter, ...coreTable } = table

  // 两个创建方法共享同一 Core 工厂。
  const factory = createCoreSchemx({
    form: mergeConfig(form, {
      schemaConfig: defaultConfig,
      presetRuleRegistry: form.presetRuleRegistry ?? presetRuleRegistry,
    }),
    table: coreTable,
  })

  /**
   * 读取 Table 的最新快照，包含工厂绑定的 Vue 适配器。
   */
  const getSchemxTableConfig = (): Readonly<VueSchemxTableFactoryOptions> => {
    // Core 提供框架无关的 Table 快照。
    const snapshot = factory.getSchemxTableConfig()

    return adapter === undefined ? snapshot : { ...snapshot, adapter }
  }

  /**
   * 汇总 Core 的当前 Form 配置及 Vue 的 Table 配置。
   */
  const getSchemxConfig = (): VueSchemxFactoryConfig => ({
    form: factory.getSchemxFormConfig(),
    table: getSchemxTableConfig(),
  })

  return {
    ...factory,
    getSchemxConfig,
    getSchemxTableConfig,
    SchemxTable: createTableComponent(factory.createTable, adapter?.renderTable),
  }
}
