import {
  createPresetRuleRegistry,
  createSchemx as createVueSchemx,
  useForm as useVueForm,
} from '@schemx/vue'

import { uiConfig } from './config/defaultConfig'
import { defaultRenderers } from './form-renderers/defaultRenderers'
import {
  createDefaultTableRendererRegistry,
  ElementPlusColumn,
  ElementPlusTable,
} from './table-renderers'

import type { Values } from '@schemx/core'
import type {
  CreateVueSchemxFactoryOptions,
  SchemxInstance,
  UseFormOptions,
  VueSchemxFactoryApi,
} from '@schemx/vue'

/**
 * 创建带本包默认配置和 Renderer 的独立工厂。
 * @param config - 分域的 Form 和 Table 配置。
 * @example const { createForm, createTable } = createSchemx()
 */
export function createSchemx(
  config: CreateVueSchemxFactoryOptions = {}
): VueSchemxFactoryApi {
  const factory = createVueSchemx(config, {
    form: { ...uiConfig, presetRuleRegistry: createPresetRuleRegistry() },
    table: {
      rendererRegistry: createDefaultTableRendererRegistry(),
      tableComponent: ElementPlusTable,
      columnComponents:
        config.table?.tableComponent === undefined
          ? { column: ElementPlusColumn }
          : undefined,
    },
  })

  const { rendererRegistry } = factory.getSchemxFormConfig()

  if (
    rendererRegistry !== config.form?.rendererRegistry &&
    rendererRegistry !== config.rendererRegistry
  ) {
    rendererRegistry.registerAll(defaultRenderers)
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
