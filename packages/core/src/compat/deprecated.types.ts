import type { SchemxConfig, SchemxConfigDefinition } from "../form/config/types"
import type { PresetRuleRegistry } from "../form/registry/presetRuleRegistry"
import type { RendererRegistry } from "../form/registry/rendererRegistry"
import type { Values } from "../shared/path/types"

/**
 * 旧的表单默认配置别名。
 * @deprecated 表单默认值请用 `SchemxConfig`，工厂入参请用 `CreateSchemxFactoryOptions`。
 * @typeParam TValues - Schema 默认值和 Renderer 配置关联的表单值类型。
 */
export type CreateSchemxOptions<TValues extends Values = Values> = SchemxConfig<TValues>

/**
 * 替换 Form 业务覆盖层的平铺配置。
 * @deprecated 此类型供 `configureSchemx()` 使用，新代码请在 `createSchemx({ form })` 时提供默认值。
 */
export type SchemxConfigureOptions = Omit<
  SchemxConfig,
  "rendererRegistry" | "presetRuleRegistry"
> & {
  /**
   * Registry 通过注册方法修改，或在单个表单中覆盖。
   */
  rendererRegistry?: never
  /**
   * 工厂的预设规则注册表引用固定。
   */
  presetRuleRegistry?: never
}

/**
 * 创建工厂时仍兼容的平铺 Form 默认值。
 */
export interface DeprecatedFlatFormOptions extends SchemxConfigDefinition {
  /**
   * @deprecated 请改用 `form.schemaConfig`。
   */
  schemaConfig?: SchemxConfig["schemaConfig"]
  /**
   * @deprecated 请改用 `form.debug`。
   */
  debug?: SchemxConfig["debug"]
  /**
   * @deprecated 请改用 `form.schedulerOptions`。
   */
  schedulerOptions?: SchemxConfig["schedulerOptions"]
  /**
   * @deprecated 请改用 `form.validationConcurrency`。
   */
  validationConcurrency?: SchemxConfig["validationConcurrency"]
  /**
   * @deprecated 请改用 `form.rendererProps`。
   */
  rendererProps?: SchemxConfig["rendererProps"]
  /**
   * @deprecated 请改用 `form.validatorAdapters`。
   */
  validatorAdapters?: SchemxConfig["validatorAdapters"]
  /**
   * @deprecated 请改用 `form.defaultRendererType`。
   */
  defaultRendererType?: SchemxConfig["defaultRendererType"]
}

/**
 * 仅在创建工厂时兼容的平铺 Form 注册表。
 */
export interface DeprecatedFlatFormRegistryOptions {
  /**
   * @deprecated 请改用 `form.rendererRegistry`。
   */
  rendererRegistry?: SchemxConfig["rendererRegistry"]
  /**
   * @deprecated 请改用 `form.presetRuleRegistry`。
   */
  presetRuleRegistry?: SchemxConfig["presetRuleRegistry"]
}

/**
 * 原有 Form 配置读取入口。
 */
export interface DeprecatedSchemxFormConfigApi {
  /**
   * 读取工厂的 Form 默认配置。
   * @deprecated 请改用 `getSchemxFormConfig()`，下一个大版本移除。
   * @example const defaults = api.getConfig()
   */
  getConfig(this: void): Readonly<CreateSchemxOptions>
}

/**
 * 工厂创建后的配置更新入口。
 */
export interface DeprecatedSchemxConfigureApi {
  /**
   * 替换 Form 的业务覆盖层，省略参数时恢复创建基线，仅影响后续创建的表单。
   * @deprecated 请在 `createSchemx({ form })` 时提供表单默认配置。
   * @param options - 本次完整的平铺 Form 覆盖配置。
   * @throws TypeError 试图替换 Form 工厂的 Registry。
   * @example factory.configureSchemx({ debug: true })
   */
  configureSchemx(this: void, options?: SchemxConfigureOptions): void
}

/**
 * 原有工厂顶层的 Form 注册表引用。
 */
export interface DeprecatedSchemxRegistryApi {
  /**
   * 工厂共享的表单 Renderer Registry。
   * @deprecated 请改用 `factory.getSchemxFormConfig().rendererRegistry`，下一个大版本移除。
   */
  readonly rendererRegistry: RendererRegistry
  /**
   * 工厂共享的表单预设规则 Registry。
   * @deprecated 请改用 `factory.getSchemxFormConfig().presetRuleRegistry`，下一个大版本移除。
   */
  readonly presetRuleRegistry: PresetRuleRegistry
}
