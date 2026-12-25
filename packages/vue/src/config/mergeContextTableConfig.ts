import { omitBy } from 'es-toolkit'

import type { VueSchemxTableConfig } from './tableDisplayOptions'

// 实例数据、分域包装键与原型键不参与组件树共享配置合并。
const excludedKeys = new Set(['__proto__', 'schemas', 'rows', 'form', 'table'])

/**
 * 按优先级从高到低合并 Vue Table 配置层，跳过 undefined 并保留扩展字段与引用。
 * @param layers - 按优先级从高到低排列的 Table 配置来源。
 */
export function mergeContextTableConfig(
  layers: readonly (VueSchemxTableConfig | undefined)[]
): VueSchemxTableConfig {
  const result: VueSchemxTableConfig = {}

  // 数组从高到低排列，反转后从低优先级向高优先级写入，使靠前的层覆盖靠后的层。
  for (const layer of [...layers].reverse()) {
    if (layer !== undefined) {
      Object.assign(
        result,
        omitBy(layer, (value, key) => value === undefined || excludedKeys.has(key))
      )
    }
  }

  return result
}
