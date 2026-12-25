import { defineMergedProperty } from '../../shared'
import { createTableRendererRegistry } from '../registry'

import type { Values } from '../../shared/path'
import type { TableRendererRegistry } from '../registry'
import type { SchemxTableConfig, SchemxTableRowId } from '../types'

/**
 * 表格实例数据键，不参与共享配置合并。
 */
export const tableInstanceKeys = new Set<string>(['schemas', 'rows'])

// 不参与 Table 共享配置合并的分域包装键。
const factoryDomainKeys = new Set(['form', 'table'])

/**
 * 表格实例使用的配置及列级配置解析方法。
 * @typeParam TRow - 行标识所属的行数据类型。
 */
export interface TableConfig<TRow extends Values> {
  /**
   * 当前实例使用的注册表，保留共享注册表的原始引用。
   */
  readonly rendererRegistry: TableRendererRegistry
  /**
   * 实例与工厂默认合并后的共享配置快照，供适配层读取展示与布局默认值。
   */
  readonly sharedConfig: Readonly<SchemxTableConfig<TRow>>
  /**
   * 按实例配置、列声明、工厂默认的顺序解析当前行标识。
   * @param columnRowId - 当前已提交的列级配置。
   */
  resolveRowId(
    columnRowId: SchemxTableRowId<TRow> | undefined
  ): SchemxTableRowId<TRow> | undefined
}

/**
 * 合并多层 Table 共享配置，按优先级从高到低排列。
 *
 * 顶层 `undefined` 视为未配置并继续继承低优先级值；空字符串、`0` 等有效值保留。
 * 实例数据（`schemas`、`rows`）与分域包装键不参与合并，扩展字段保留原始引用。
 *
 * @typeParam TRow - 行标识所属的行数据类型。
 * @param configs - 按优先级从高到低排列的 Table 配置层。
 * @returns 合并后的新 Table 共享配置。
 * @example
 * mergeTableConfig([{ rowId: 'code' }, { rowId: 'id' }])
 */
export function mergeTableConfig<TRow extends Values = Values>(
  configs: readonly (SchemxTableConfig<TRow> | undefined)[]
): SchemxTableConfig<TRow> {
  const result: Record<string, unknown> = {}

  // 从最低优先级向高优先级遍历，高优先级写入时自然覆盖已有属性。
  for (let index = configs.length - 1; index >= 0; index -= 1) {
    const layer = configs[index]

    if (layer === undefined) {
      continue
    }

    for (const key of Object.keys(layer)) {
      if (tableInstanceKeys.has(key) || factoryDomainKeys.has(key)) {
        continue
      }

      const value = (layer as Record<string, unknown>)[key]

      if (value !== undefined) {
        defineMergedProperty(result, key, value)
      }
    }
  }

  return result as SchemxTableConfig<TRow>
}

/**
 * 解析实例配置、工厂默认值和表格内置默认值。
 * @typeParam TRow - 行标识所属的行数据类型。
 * @param options - 实例级共享配置；实例选项优先于工厂默认。
 * @param defaults - 工厂提供的 Table 默认配置。
 * @example
 * const config = createTableConfig({ rowId: "id" }, { rowId: "code" })
 */
export function createTableConfig<TRow extends Values>(
  options: SchemxTableConfig<TRow>,
  defaults?: SchemxTableConfig
): TableConfig<TRow> {
  // 合并实例与工厂共享配置，保留扩展字段和属性引用。
  const merged = mergeTableConfig<TRow>([options, defaults])

  // 实例指定的注册表优先，缺省时继承工厂或为当前表格新建。
  const rendererRegistry = merged.rendererRegistry ?? createTableRendererRegistry()

  // 实例级行标识与工厂默认行标识分层捕获，列级配置位于两者之间。
  const instanceRowId = options.rowId

  const defaultRowId = defaults?.rowId

  /**
   * 合并固定的表格级设置和当前列设置，保留数字 0 等有效值。
   * @param columnRowId - 已提交的列树提供的行标识配置。
   */
  const resolveRowId = (
    columnRowId: SchemxTableRowId<TRow> | undefined
  ): SchemxTableRowId<TRow> | undefined => instanceRowId ?? columnRowId ?? defaultRowId

  return {
    rendererRegistry,
    sharedConfig: { ...merged, rendererRegistry },
    resolveRowId,
  }
}
