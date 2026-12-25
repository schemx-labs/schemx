import type { Values } from '../../shared/path'
import type { SchemxTableConfig, SchemxTableInstance } from '../types'

const tableCreationConfigKey = Symbol('schemx:table-creation-config')

/**
 * Table 创建时捕获的固定共享配置快照；不随后续组件树覆盖而改变。
 *
 * @typeParam TRow - 行数据类型。
 */
export interface TableCreationSnapshot<TRow extends Values = Values> {
  /**
   * 合并实例选项与工厂默认后的共享配置，包含实际生效的注册表引用。
   */
  readonly config: Readonly<SchemxTableConfig<TRow>>
}

/**
 * 将只读创建记录附加到 Core Table 实例；可枚举 Symbol 保留展开复制语义。
 * @internal
 * @typeParam TRow - 行数据类型。
 * @param table - 新创建的 Core Table 实例。
 * @param snapshot - 固定的创建配置记录。
 */
export function setTableCreationConfig<TRow extends Values>(
  table: SchemxTableInstance<TRow>,
  snapshot: TableCreationSnapshot<TRow>
): void {
  Object.defineProperty(table, tableCreationConfigKey, {
    value: Object.freeze(snapshot),
    enumerable: true,
    configurable: true,
  })
}

/**
 * 读取适配层所需的 Table 创建配置快照；非 Core 创建的实例返回 undefined。
 * @typeParam TRow - 行数据类型。
 * @param table - Core Table 实例或保留其 Symbol 的桥接实例。
 */
export function getTableCreationConfig<TRow extends Values>(
  table: SchemxTableInstance<TRow>
): TableCreationSnapshot<TRow> | undefined {
  return Reflect.get(table, tableCreationConfigKey) as
    TableCreationSnapshot<TRow> | undefined
}
