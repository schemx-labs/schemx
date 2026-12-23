/**
 * Element Plus 适配包的默认 Registry 与局部配置。
 *
 * 默认配置由本包表单组件和 Hook 提供，不写入 Core 或 Vue 全局。
 *
 * @module config/defaultConfig
 */

import { ElementPlusButton } from '../components/Button'
import { ElementPlusCol } from '../layout/defaultCol'
import { ElementPlusRow } from '../layout/defaultRow'

import type { SchemxFormConfig } from '@schemx/core'

/**
 * 本包的表单展示基线。
 */
export const uiConfig: SchemxFormConfig = {
  colComponent: ElementPlusCol,
  rowComponent: ElementPlusRow,
  buttonComponent: ElementPlusButton,
  schemaConfig: {
    col: { span: 12 },
    row: { gutter: [14, 0] },
    labelAlign: 'right',
    labelWidth: 120,
    labelPosition: 'left',
    contentAlign: 'left',
    bordered: false,
  },
  actionCol: {
    offset: 7,
    span: 10,
  },
  submitter: {
    buttonProps: {
      type: 'primary',
      class: 'schemx-element-plus-button',
    },
  },
  resetter: {
    buttonProps: {
      class: 'schemx-element-plus-button',
    },
  },
}
