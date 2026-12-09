import type { DeprecatedSchemxRegistryApi } from "./deprecated.types"
import type { SchemxFactoryFormConfig } from "../form/config/factoryConfig"

/**
 * 将 Form 的注册表作为旧工厂顶层属性保留。
 * @param form - 工厂当前共享的 Form 注册表。
 * @example const aliases = createDeprecatedRegistryAliases(factory.getSchemxFormConfig())
 */
export function createDeprecatedRegistryAliases(
  form: SchemxFactoryFormConfig
): DeprecatedSchemxRegistryApi {
  return {
    rendererRegistry: form.rendererRegistry,
    presetRuleRegistry: form.presetRuleRegistry,
  }
}
