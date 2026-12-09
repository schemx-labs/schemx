import type { SchemxConfig } from "@schemx/core"

/**
 * Vue 工厂创建时仍兼容的平铺展示配置。
 */
export interface DeprecatedFlatVueFormOptions {
  /**
   * @deprecated 请改用 `form.colComponent`。
   */
  colComponent?: SchemxConfig["colComponent"]
  /**
   * @deprecated 请改用 `form.rowComponent`。
   */
  rowComponent?: SchemxConfig["rowComponent"]
  /**
   * @deprecated 请改用 `form.buttonComponent`。
   */
  buttonComponent?: SchemxConfig["buttonComponent"]
  /**
   * @deprecated 请改用 `form.iconComponent`。
   */
  iconComponent?: SchemxConfig["iconComponent"]
  /**
   * @deprecated 请改用 `form.actionCol`。
   */
  actionCol?: SchemxConfig["actionCol"]
  /**
   * @deprecated 请改用 `form.submitter`。
   */
  submitter?: SchemxConfig["submitter"]
  /**
   * @deprecated 请改用 `form.resetter`。
   */
  resetter?: SchemxConfig["resetter"]
}
