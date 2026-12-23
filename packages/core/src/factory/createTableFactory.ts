import { createTable } from '../table'

import type { Values } from '../shared/path'
import type { CreateTableOptions, SchemxTableConfig, SchemxTableInstance } from '../table'

/**
 * 由 `createSchemx` 持有的内部 Table 工厂。
 *
 * @internal
 */
export interface TableFactory {
  readonly createTable: <TRow extends Values>(
    options: CreateTableOptions<TRow>
  ) => SchemxTableInstance<TRow>
  readonly getConfig: () => SchemxTableConfig
}

/**
 * 基于固定 Table 配置基线创建内部 Table 工厂。
 *
 * 只继承 `rendererRegistry` 等工厂配置项；`rows` 与 `schemas` 原样透传给底层装配，
 * 避免数据源引用被配置合并改写。
 *
 * @internal
 * @param defaults - 工厂捕获的 Table 默认配置。
 * @returns 内部 Table 工厂操作集合。
 *
 * @example
 * const factory = createTableFactory(baseline.table)
 */
export function createTableFactory(defaults: SchemxTableConfig): TableFactory {
  const createTableInstance = <TRow extends Values>(
    options: CreateTableOptions<TRow>
  ): SchemxTableInstance<TRow> => createTable<TRow>(options, defaults)

  const getConfig = (): SchemxTableConfig => ({ ...defaults })

  return { createTable: createTableInstance, getConfig }
}
