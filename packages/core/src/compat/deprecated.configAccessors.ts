import type { DeprecatedSchemxFormConfigApi } from "./deprecated.types"
import type { SchemxConfigAccessors } from "../createSchemx"

/**
 * 为原有 Form 配置读取方法保留别名。
 * @param getSchemxFormConfig - 当前工厂的 Form 配置读取方法。
 * @example const aliases = createDeprecatedFormConfigAccessors(factory.getSchemxFormConfig)
 */
export function createDeprecatedFormConfigAccessors(
  getSchemxFormConfig: SchemxConfigAccessors["getSchemxFormConfig"]
): DeprecatedSchemxFormConfigApi {
  return { getConfig: getSchemxFormConfig }
}
