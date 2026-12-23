import {
  createDeprecatedFormConfigAccessors,
  createDeprecatedRegistryAliases,
} from './compat'
import { createFactoryConfig, createFormFactory, createTableFactory } from './factory'

import type {
  DeprecatedSchemxConfigureApi,
  DeprecatedSchemxFormConfigApi,
  DeprecatedSchemxRegistryApi,
} from './compat'
import type {
  SchemxConfig,
  SchemxFactoryBaseline,
  SchemxFactoryFormConfig,
} from './factory'
import type { CreateFormOptions, SchemxInstance, Values } from './form'
import type { CreateTableOptions, SchemxTableConfig, SchemxTableInstance } from './table'

/**
 * 工厂当前配置的读取快照，分域字段始终存在。
 */
export interface SchemxFactoryConfig {
  readonly form: SchemxFactoryFormConfig
  readonly table: SchemxTableConfig
}

/**
 * `createSchemx` 返回的工厂 API，负责创建 Form、Table 实例并读取工厂配置。
 */
export interface SchemxApi
  extends
    DeprecatedSchemxFormConfigApi,
    DeprecatedSchemxRegistryApi,
    DeprecatedSchemxConfigureApi {
  /**
   * 创建表格，优先使用实例提供的配置，其次使用工厂默认配置。
   * @typeParam TRow - 本次调用的行数据类型。
   * @param options - 表格的初始列、行及可选配置覆盖。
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
  /**
   * 读取 Form 和 Table 分域配置。
   * @example const { form, table } = api.getSchemxConfig()
   */
  getSchemxConfig(this: void): SchemxFactoryConfig
  /**
   * 读取当前工厂的 Form 默认配置，包括业务覆盖层。
   * @example const { schemaConfig } = api.getSchemxFormConfig()
   */
  getSchemxFormConfig(this: void): SchemxFactoryFormConfig
  /**
   * 读取当前工厂的 Table 配置快照。
   * @example const { rendererRegistry } = api.getSchemxTableConfig()
   */
  getSchemxTableConfig(this: void): SchemxTableConfig
}

/**
 * 使用默认配置创建独立的 Form 和 Table 工厂。
 *
 * @returns Form 和 Table 创建方法、配置读取与兼容配置入口。
 * @example
 * const api = createSchemx()
 */
export function createSchemx(): SchemxApi

/**
 * 按优先级从高到低合并多份配置后创建独立的 Form 和 Table 工厂。
 *
 * 每份配置可以是分域 `{ form, table }` 或旧平铺 Form 字段，也可混用；
 * 位于前面的配置优先级更高，`undefined` 项忽略。Form 域按共享配置规则合并，
 * Table 域按顶层属性浅合并并保留 Registry、组件等引用。
 *
 * @param configs - 按优先级从高到低排列的工厂配置。
 * @returns Form 和 Table 创建方法及配置入口。
 * @throws {TypeError} 配置不是对象，或数组形式与其他参数混用。
 * @example
 * const api = createSchemx(
 *   { form: { debug: true } },
 *   { form: { schemaConfig: { readonly: true } } },
 * )
 */
export function createSchemx(...configs: readonly (SchemxConfig | undefined)[]): SchemxApi

/**
 * 按优先级从高到低合并配置数组后创建独立的 Form 和 Table 工厂。
 *
 * @param configs - 按优先级从高到低排列的工厂配置数组。
 * @returns Form 和 Table 创建方法及配置入口。
 * @throws {TypeError} 配置项不是对象。
 * @example
 * const api = createSchemx([{ form: { debug: true } }, { table: { rendererRegistry } }])
 */
export function createSchemx(configs: readonly (SchemxConfig | undefined)[]): SchemxApi

/**
 * 归一化多份配置，内部创建 Form 与 Table 工厂并装配对外工厂对象。
 * @param args - 工厂配置变参，或配置数组作为唯一参数。
 * @returns Form 和 Table 创建方法及配置入口。
 */
export function createSchemx(
  ...args: readonly (SchemxConfig | undefined | readonly (SchemxConfig | undefined)[])[]
): SchemxApi {
  const [first] = args

  if (Array.isArray(first) && args.length !== 1) {
    throw new TypeError(
      '[schemx] A config array cannot be combined with other arguments.'
    )
  }

  const configs = (Array.isArray(first) ? first : args) as readonly (
    SchemxConfig | undefined
  )[]

  for (const [index, config] of configs.entries()) {
    if (
      config !== undefined &&
      (config === null || typeof config !== 'object' || Array.isArray(config))
    ) {
      throw new TypeError(
        `[schemx] createSchemx config at index ${index} must be an object.`
      )
    }
  }

  const baseline: SchemxFactoryBaseline = createFactoryConfig(...configs)

  const formFactory = createFormFactory(baseline.form)

  const tableFactory = createTableFactory(baseline.table)

  const getSchemxFormConfig = (): SchemxFactoryFormConfig => formFactory.getConfig()

  const getSchemxTableConfig = (): SchemxTableConfig => tableFactory.getConfig()

  const getSchemxConfig = (): SchemxFactoryConfig => ({
    form: getSchemxFormConfig(),
    table: getSchemxTableConfig(),
  })

  return {
    createForm: formFactory.createForm,
    createTable: tableFactory.createTable,
    configureSchemx: formFactory.configure,
    getSchemxConfig,
    getSchemxFormConfig,
    getSchemxTableConfig,
    ...createDeprecatedFormConfigAccessors(getSchemxFormConfig),
    ...createDeprecatedRegistryAliases(baseline.form),
  }
}
