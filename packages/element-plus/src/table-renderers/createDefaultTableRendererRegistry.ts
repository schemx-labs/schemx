import { createTableRendererRegistry } from '@schemx/core'

import { TagRenderer } from './TagRenderer'

/**
 * 创建 Element Plus 默认表格子渲染器注册表。
 */
export function createDefaultTableRendererRegistry() {
  const registry = createTableRendererRegistry()

  registry.register('tag', {
    component: TagRenderer,
    transformProps: (props, { text }) => ({ ...props, text }),
  })

  return registry
}
