import { createDeprecatedFormConfigAccessors } from "./compat/deprecated.configAccessors"
import { resolveDeprecatedFormOverride } from "./compat/deprecated.configureSchemx"
import { normalizeLegacyFactoryOptions } from "./compat/deprecated.factoryOptions"
import { createDeprecatedRegistryAliases } from "./compat/deprecated.registries"
import { createFormFactoryConfig } from "./form/config/factoryConfig"
import { createFormWithSnapshot } from "./form/createForm"
import { createTableWithRegistry } from "./table/createTable"

import type {
  DeprecatedFlatFormOptions,
  DeprecatedFlatFormRegistryOptions,
  DeprecatedSchemxConfigureApi,
  DeprecatedSchemxFormConfigApi,
  DeprecatedSchemxRegistryApi,
  SchemxConfigureOptions,
} from "./compat/deprecated.types"
import type { CreateFormOptions, SchemxConfig } from "./form/config"
import type { SchemxFactoryFormConfig } from "./form/config/factoryConfig"
import type { SchemxInstance, Values } from "./form/types"
import type {
  CreateTableOptions,
  SchemxTableInstance,
  TableRendererRegistry,
} from "./table"

/**
 * 由 UI 层通过声明合并扩展的表格工厂配置。
 */
export interface SchemxTableConfigDefinition {}

/**
 * 表格实例可继承的工厂默认配置。
 */
export interface SchemxTableFactoryOptions extends SchemxTableConfigDefinition {
  /**
   * 工厂提供给 Table 的默认注册表。省略时每个 Table 自建注册表。
   */
  readonly rendererRegistry?: TableRendererRegistry
}

/**
 * 创建同时提供 Form 和 Table 的工厂时使用的分域配置。
 */
export interface CreateSchemxFactoryOptions
  extends DeprecatedFlatFormOptions, DeprecatedFlatFormRegistryOptions {
  /**
   * 后续 Form 的共享默认值。
   */
  readonly form?: SchemxConfig
  /**
   * 后续 Table 的共享默认值。
   */
  readonly table?: SchemxTableFactoryOptions
}

/**
 * 当前工厂的配置快照，不含实例和 Vue 组件树级覆盖。
 */
export interface SchemxFactoryConfig {
  /**
   * 工厂当前的 Form 配置。
   */
  readonly form: SchemxFactoryFormConfig
  /**
   * 工厂当前的 Table 配置。
   */
  readonly table: Readonly<SchemxTableFactoryOptions>
}

/**
 * 独立的共享默认配置、Registry 与表单创建 API。
 */
export interface SchemxApi
  extends
    DeprecatedSchemxFormConfigApi,
    DeprecatedSchemxRegistryApi,
    DeprecatedSchemxConfigureApi {
  /**
   * 创建表格，优先使用实例提供的注册表，其次使用工厂提供的注册表。
   * @typeParam TRow - 本次调用的行数据类型。
   * @param options - 表格的初始列、行及可选的组件注册表。
   * @example const table = api.createTable({ schemas: [], rows: [{ id: 1 }] })
   */
  createTable<TRow extends Values>(
    this: void,
    options: CreateTableOptions<TRow>
  ): SchemxTableInstance<TRow>
  /**
   * 创建表单并捕获当前默认配置，由调用方负责销毁。
   * @typeParam TValues - 本次调用的表单值类型。
   * @param options - 实例数据、局部配置与回调。
   * @example const form = api.createForm({ initialValues: { name: "" } })
   */
  createForm<TValues extends Values = Values>(
    this: void,
    options?: CreateFormOptions<TValues>
  ): SchemxInstance<TValues>
}

/**
 * 读取当前工厂的配置，独立于实例选项和组件树覆盖。
 */
export interface SchemxConfigAccessors {
  /**
   * 读取 Form 和 Table 分域配置。
   * @example const { form, table } = api.getSchemxConfig()
   */
  getSchemxConfig(this: void): SchemxFactoryConfig
  /**
   * 读取工厂当前的 Form 默认配置，包括业务覆盖层。
   * @example const { schemaConfig } = api.getSchemxFormConfig()
   */
  getSchemxFormConfig(this: void): SchemxFactoryFormConfig
  /**
   * 读取当前工厂的 Table 配置快照。
   * @example const { rendererRegistry } = api.getSchemxTableConfig()
   */
  getSchemxTableConfig(this: void): Readonly<SchemxTableFactoryOptions>
}

/**
 * Core 工厂提供的完整 API。
 */
export interface SchemxFactoryApi extends SchemxApi, SchemxConfigAccessors {}

/**
 * Core 工厂创建签名。
 */
export type SchemxFactoryCreator = (
  config?: CreateSchemxFactoryOptions
) => SchemxFactoryApi

/**
 * 创建独立的 Form 和 Table 工厂。
 *
 * @param config - 分域的 Form 和 Table 默认配置。
 * @returns Form 和 Table 创建方法、表单默认配置及注册表。
 * @example
 * const api = createSchemx({ form: { debug: true, validationConcurrency: 2 } })
 * const form = api.createForm({ initialValues: { name: "" } })
 * form.destroy()
 */
export const createSchemx: SchemxFactoryCreator = function createSchemx(
  config: CreateSchemxFactoryOptions = {}
): SchemxFactoryApi {
  // 捕获工厂基线，Form 覆盖层始终基于同一基线计算。
  const { form, table } = normalizeLegacyFactoryOptions(config)

  const formBaseline = createFormFactoryConfig(form)

  const schemxConfig = { form: formBaseline, table }

  // 对外公开当前 Form 配置的读取方法。
  const getSchemxFormConfig = (): SchemxFactoryFormConfig => schemxConfig.form

  /**
   * 以当前 Form 快照创建实例。
   * @typeParam TValues - 本次调用的表单值类型。
   * @param options - 实例数据、局部配置与回调。
   */
  const createForm = <TValues extends Values = Values>(
    options: CreateFormOptions<TValues> = {}
  ): SchemxInstance<TValues> => {
    // 工厂不绑定业务值类型，创建边界关联本次调用的泛型。
    const defaults = getSchemxFormConfig() as SchemxConfig<TValues>

    return createFormWithSnapshot(options, defaults)
  }

  /**
   * 应用当前表格的注册表配置，表格自行持有列与字典生命周期。
   * @typeParam TRow - 行数据类型。
   * @param options - 初始列、行和可覆盖工厂默认值的注册表。
   */
  const createTable = <TRow extends Values>(
    options: CreateTableOptions<TRow>
  ): SchemxTableInstance<TRow> =>
    createTableWithRegistry(options, schemxConfig.table.rendererRegistry)

  /**
   * 替换 Form 的业务覆盖层。
   * @param options - 完整的平铺 Form 覆盖配置，省略时恢复创建基线。
   */
  const configureSchemx = (options?: SchemxConfigureOptions): void => {
    schemxConfig.form = resolveDeprecatedFormOverride(options, formBaseline)
  }

  /**
   * 复制当前工厂的 Table 默认值，保留 Registry 引用。
   */
  const getSchemxTableConfig = (): Readonly<SchemxTableFactoryOptions> => ({
    ...schemxConfig.table,
  })

  /**
   * 汇总当前工厂的 Form 和 Table 配置。
   */
  const getSchemxConfig = (): SchemxFactoryConfig => ({
    form: getSchemxFormConfig(),
    table: getSchemxTableConfig(),
  })

  // 拓展当前工厂的三个读取入口，旧名称由兼容层提供。
  const accessors = { getSchemxConfig, getSchemxFormConfig, getSchemxTableConfig }

  return {
    createForm,
    createTable,
    configureSchemx,
    ...accessors,
    ...createDeprecatedFormConfigAccessors(getSchemxFormConfig),
    ...createDeprecatedRegistryAliases(getSchemxFormConfig()),
  }
}
