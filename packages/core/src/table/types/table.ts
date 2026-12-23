import { TableRendererRegistry } from '../registry'

/**
 * 由 UI 层通过声明合并扩展的表格工厂配置。
 */
export interface SchemxTableConfigDefinition {}

/**
 * 表格实例可继承的工厂默认配置。
 */
export interface SchemxTableConfig extends SchemxTableConfigDefinition {
  /**
   * 工厂提供给 Table 的默认注册表。省略时每个 Table 自建注册表。
   */
  readonly rendererRegistry?: TableRendererRegistry
}
