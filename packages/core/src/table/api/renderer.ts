import type { SchemxTableRendererKey, TableRendererRegistry } from '../registry'

/**
 * Table 实例公开的渲染器操作。
 */
export interface TableRendererApi {
  /**
   * 注册表格单元格组件，同名注册将替换已有条目。
   * @param type - 表格组件键。
   * @param renderer - 交给适配层的组件或注册描述。
   * @example
   * table.registerRenderer("badge", BadgeCell)
   */
  registerRenderer: TableRendererRegistry['register']
  /**
   * 读取已注册的组件。指定键未注册时返回 undefined。
   * @param type - 表格组件键。
   * @example
   * const renderer = table.getRenderer("badge")
   */
  getRenderer(type: SchemxTableRendererKey): unknown
  /**
   * 按显式组件键查询注册条目，供适配层消费。
   * @param type - 表格组件键。
   * @example
   * const component = table.getRendererEntry("badge")?.component
   */
  getRendererEntry: NonNullable<TableRendererRegistry['getEntry']>
  /**
   * 检查指定键是否有注册条目。
   * @param type - 表格组件键。
   * @example
   * const registered = table.hasRenderer("badge")
   */
  hasRenderer(type: SchemxTableRendererKey): boolean
}

/**
 * 绑定当前 Table 的注册表并提供实例方法。
 * @param rendererRegistry - 当前生效的表格渲染器注册表。
 * @example
 * const renderer = createTableRendererApi(rendererRegistry)
 */
export function createTableRendererApi(
  rendererRegistry: TableRendererRegistry
): TableRendererApi {
  // 绑定注册表接收者，实例方法可以安全地解构调用。
  const registerRenderer = rendererRegistry.register.bind(rendererRegistry)

  // 在实例边界兼容旧自定义注册表，两种查询都保留接收者。
  const getRendererEntry = (rendererRegistry.getEntry ?? rendererRegistry.get).bind(
    rendererRegistry
  )

  /**
   * 读取指定条目的组件。
   * @param type - 表格组件键。
   */
  const getRenderer = (type: SchemxTableRendererKey): unknown =>
    getRendererEntry(type)?.component

  /**
   * 按注册条目是否存在判断命中。
   * @param type - 表格组件键。
   */
  const hasRenderer =
    rendererRegistry.has?.bind(rendererRegistry) ??
    ((type: SchemxTableRendererKey): boolean => getRendererEntry(type) !== undefined)

  return { registerRenderer, getRenderer, getRendererEntry, hasRenderer }
}
