import type { SchemxFactoryFormConfig } from '../factory'
import type { DeprecatedSchemxRegistryApi } from './deprecated.types'

/**
 * 将 Form 的注册表作为旧工厂顶层属性保留。
 *
 * @param form - 工厂当前共享的 Form 配置及注册表。
 * @returns 包含顶层 `rendererRegistry` 和 `presetRuleRegistry` 的兼容对象。
 *
 * @example
 * const aliases = createDeprecatedRegistryAliases(factory.getSchemxFormConfig())
 */
export function createDeprecatedRegistryAliases(
  form: SchemxFactoryFormConfig
): DeprecatedSchemxRegistryApi {
  return {
    rendererRegistry: form.rendererRegistry,
    presetRuleRegistry: form.presetRuleRegistry,
  }
}
