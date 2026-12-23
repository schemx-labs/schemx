import type { SchemxFormConfig } from '@schemx/core'

/**
 * Vue 工厂创建时仍兼容的平铺展示配置。
 */
export interface DeprecatedFlatVueFormOptions {
  /**
   * @deprecated 请改用 `form.colComponent`。
   */
  colComponent?: SchemxFormConfig['colComponent']
  /**
   * @deprecated 请改用 `form.rowComponent`。
   */
  rowComponent?: SchemxFormConfig['rowComponent']
  /**
   * @deprecated 请改用 `form.buttonComponent`。
   */
  buttonComponent?: SchemxFormConfig['buttonComponent']
  /**
   * @deprecated 请改用 `form.iconComponent`。
   */
  iconComponent?: SchemxFormConfig['iconComponent']
  /**
   * @deprecated 请改用 `form.actionCol`。
   */
  actionCol?: SchemxFormConfig['actionCol']
  /**
   * @deprecated 请改用 `form.submitter`。
   */
  submitter?: SchemxFormConfig['submitter']
  /**
   * @deprecated 请改用 `form.resetter`。
   */
  resetter?: SchemxFormConfig['resetter']
}
