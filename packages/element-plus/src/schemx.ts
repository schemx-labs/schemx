import {
  createPresetRuleRegistry,
  createSchemx as createVueSchemx,
  mergeConfig,
  normalizeLegacyVueFactoryOptions,
  useForm as useVueForm,
} from "@schemx/vue"

import { uiConfig } from "./config/defaultConfig"
import { defaultRenderers } from "./renderers/defaultRenderers"
import { ElementPlusColumn, ElementPlusTable } from "./table/elementPlusTableComponents"

import type { Values } from "@schemx/core"
import type {
  CreateVueSchemxFactoryOptions,
  SchemxInstance,
  UseFormOptions,
  VueSchemxFactoryApi,
} from "@schemx/vue"

/**
 * 创建带本包默认配置和 Renderer 的独立工厂。
 * @param config - 分域的 Form 和 Table 配置。
 * @example const { createForm, createTable } = createSchemx()
 */
export const createSchemx: typeof createVueSchemx = function createSchemx(
  config: CreateVueSchemxFactoryOptions = {}
): VueSchemxFactoryApi {
  // 只将 Form 配置合并进表单默认值。
  const { form, table } = normalizeLegacyVueFactoryOptions(config)

  const defaults = mergeConfig(form, uiConfig)

  // 自定义表格只接收同一次配置提供的列，默认表格使用 Element Plus 的列。
  const columnComponents =
    table.columnComponents ??
    (table.tableComponent === undefined ? { column: ElementPlusColumn } : undefined)

  // 当前工厂承接本包默认值和调用方的分域覆盖。
  const factory = createVueSchemx({
    form: {
      ...defaults,
      presetRuleRegistry: defaults.presetRuleRegistry ?? createPresetRuleRegistry(),
    },
    table: {
      ...table,
      tableComponent: table.tableComponent ?? ElementPlusTable,
      columnComponents,
    },
  })

  if (defaults.rendererRegistry === undefined) {
    factory.getSchemxFormConfig().rendererRegistry.registerAll(defaultRenderers)
  }

  return factory
}

// 本包入口共享该工厂，独立创建的工厂持有自己的 Registry。
export const schemx: ReturnType<typeof createSchemx> = createSchemx()
export const {
  createForm,
  createTable,
  getSchemxConfig,
  getSchemxFormConfig,
  getSchemxTableConfig,
} = schemx

// 包级兼容导出直接引用默认工厂的 Form 注册表。
export const { rendererRegistry, presetRuleRegistry } = getSchemxFormConfig()

/**
 * 供 App 安装复用的本包基线和默认 Registry。
 */
export const defaultConfig = {
  ...uiConfig,
  rendererRegistry,
  presetRuleRegistry,
}

/**
 * 使用本包创建器创建 Vue scope 所有的表单。
 * @typeParam TValues - 本次表单值类型。
 * @param options - 实例选项与局部配置。
 * @example const form = useForm({ initialValues: { name: "" } })
 */
export function useForm<TValues extends Values = Values>(
  options: UseFormOptions<TValues> = {}
): SchemxInstance<TValues> {
  return useVueForm(options, createForm)
}
