import type { SchemxTableConfig } from '@schemx/core'

/**
 * Vue 框架层的 Table 展示默认值，由 Vue Table 组件消费，不进入 Core 配置契约。
 */
export interface SchemxTableDisplayOptions {
  /**
   * 没有行时显示的文字。空字符串用于隐藏提示文字。
   */
  readonly emptyText?: string
}

/**
 * Vue 框架层的 Table 共享配置，组合 Core Table 共享配置与 Vue 展示默认值。
 */
export type VueSchemxTableConfig = SchemxTableConfig & SchemxTableDisplayOptions

/**
 * Vue Table 内置展示默认值。
 */
export const defaultTableDisplayOptions: Required<SchemxTableDisplayOptions> =
  Object.freeze({ emptyText: '暂无数据' })
