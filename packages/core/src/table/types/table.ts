import type { TableRendererRegistry } from '../registry'
import type { SchemxTableRowId } from './rowId'
import type { Values } from '../../shared/path'

/**
 * 由 UI 层通过声明合并扩展的表格共享配置。
 */
export interface SchemxTableConfigDefinition {}

/**
 * 工厂、App、Provider 和表格实例可继承的共享默认配置。
 *
 * 实例显式传入的同名字段覆盖继承值，顶层 `undefined` 继续沿用下层默认。
 * @typeParam TRow - 行标识关联的行数据类型。
 */
export interface SchemxTableConfig<
  TRow extends Values = Values,
> extends SchemxTableConfigDefinition {
  /**
   * 表格级行标识，优先于列 Schema 的行标识；工厂默认作为实例与列都未声明时的兜底。
   */
  readonly rowId?: SchemxTableRowId<TRow>
  /**
   * 工厂提供给 Table 的默认注册表。省略时每个 Table 自建注册表。
   */
  readonly rendererRegistry?: TableRendererRegistry
}
