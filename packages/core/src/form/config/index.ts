/**
 * 配置模块统一入口。
 *
 * 提供配置合并、默认值解析与实例配置管理。
 */

export { defaultSchemxConfig } from './defaultSchemxConfig'

export type { SchemxConfigKey } from './defaultSchemxConfig'

export { mergeFormConfig, resolveSchemxConfig } from './mergeFormConfig'

export type { SchemxConfigSnapshot } from './mergeFormConfig'

export type {
  SchemxFormConfig,
  SchemxConfigDefinition,
  FormCallbackOptions,
  FormLifecycleOptions,
  FormPerformanceOptions,
  FormRegistryOptions,
  FormSchemaOptions,
} from './types'

export { formInstanceKeys } from './types'

export { createFormConfig } from './createFormConfig'

export type { FormConfig, ApplyFormConfig, FormConfigModel } from './createFormConfig'

export { defaultSchemxConfigKeys } from './defaultSchemxConfig'
