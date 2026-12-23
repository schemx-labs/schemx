/**
 * Vant 适配包的默认 Registry 与局部配置。
 *
 * 默认配置由本包表单组件和 Hook 提供，不写入 Core 或 Vue 全局。
 *
 * @module config/defaultConfig
 */

import { VantButton } from '../components/Button'
import { VantCol } from '../layout/defaultCol'
import { VantRow } from '../layout/defaultRow'

import type { SchemxFormConfig } from '@schemx/core'

/**
 * 本包的表单展示基线。
 */
export const uiConfig: Readonly<SchemxFormConfig> = Object.freeze<SchemxFormConfig>({
  colComponent: VantCol,
  rowComponent: VantRow,
  buttonComponent: VantButton,
  submitter: {
    buttonProps: {
      type: 'primary',
      class: 'schemx-vant-button',
    },
  },
  resetter: {
    buttonProps: {
      class: 'schemx-vant-button',
    },
  },
  schemaConfig: Object.freeze<NonNullable<SchemxFormConfig['schemaConfig']>>({
    col: { span: 24 },
    row: { gutter: [0, 0] },
    labelAlign: 'right',
    labelPosition: 'left',
    contentAlign: 'right',
    errorAlign: 'right',
    bordered: true,
  }),
})
