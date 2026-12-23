import type { SchemxConfigDefinition, SchemxFormConfig } from '../form/config'
import type { PresetRuleRegistry } from '../form/registry'
import type { RendererRegistry } from '../form/registry'
import type { Values } from '../shared/path'

/**
 * 旧的表单默认配置别名。
 * @deprecated 表单默认值请用 `SchemxFormConfig`，工厂入参请用 `SchemxConfig`。
 * @typeParam TValues - Schema 默认值和 Renderer 配置关联的表单值类型。
 */
export type CreateSchemxOptions<TValues extends Values = Values> =
  SchemxFormConfig<TValues>

/**
 * 替换 Form 业务覆盖层的平铺配置。
 * @deprecated 此类型供 `configureSchemx()` 使用，新代码请在 `createSchemx({ form })` 时提供默认值。
 */
export type SchemxConfigureOptions = Omit<
  SchemxFormConfig,
  'rendererRegistry' | 'presetRuleRegistry'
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
  schemaConfig?: SchemxFormConfig['schemaConfig']
  /**
   * @deprecated 请改用 `form.debug`。
   */
  debug?: SchemxFormConfig['debug']
  /**
   * @deprecated 请改用 `form.schedulerOptions`。
   */
  schedulerOptions?: SchemxFormConfig['schedulerOptions']
  /**
   * @deprecated 请改用 `form.validationConcurrency`。
   */
  validationConcurrency?: SchemxFormConfig['validationConcurrency']
  /**
   * @deprecated 请改用 `form.rendererProps`。
   */
  rendererProps?: SchemxFormConfig['rendererProps']
  /**
   * @deprecated 请改用 `form.validatorAdapters`。
   */
  validatorAdapters?: SchemxFormConfig['validatorAdapters']
  /**
   * @deprecated 请改用 `form.defaultRendererType`。
   */
  defaultRendererType?: SchemxFormConfig['defaultRendererType']
}

/**
 * 仅在创建工厂时兼容的平铺 Form 注册表。
 */
export interface DeprecatedFlatFormRegistryOptions {
  /**
   * @deprecated 请改用 `form.rendererRegistry`。
   */
  rendererRegistry?: SchemxFormConfig['rendererRegistry']
  /**
   * @deprecated 请改用 `form.presetRuleRegistry`。
   */
  presetRuleRegistry?: SchemxFormConfig['presetRuleRegistry']
}

/**
 * 旧平铺 Form 字段与注册表字段的合集，仅供工厂入参兼容类型继承。
 */
export interface DeprecatedFormConfig
  extends DeprecatedFlatFormOptions, DeprecatedFlatFormRegistryOptions {}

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
