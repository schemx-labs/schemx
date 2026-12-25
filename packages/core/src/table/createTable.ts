import { setTableCreationConfig } from './adapter'
import { createTableDictionaryApi, createTableRendererApi } from './api'
import { createTableConfig } from './config'
import { createTableRuntime } from './runtime'

import type { CreateTableOptions, SchemxTableInstance } from './types'
import type { SchemxTableConfig } from './types'
import type { Values } from '../shared/path'

/**
 * 使用实例配置及工厂默认值装配表格与公开 API。
 * @typeParam TRow - 行数据类型。
 * @param options - 初始列、行、行标识及可选的表格组件注册表。
 * @param defaults - 工厂提供的表格默认配置；实例选项优先，列与行数据不参与合并。
 * @example
 * const table = createTable({ rows: [{ id: 1 }], schemas: [] })
 */
export function createTable<TRow extends Values>(
  options: CreateTableOptions<TRow>,
  defaults?: SchemxTableConfig
): SchemxTableInstance<TRow> {
  // 由配置模块解析实例、工厂和内置默认值。
  const config = createTableConfig<TRow>(options, defaults)

  // 绑定当前表格的组件注册和查询方法。
  const renderer = createTableRendererApi(config.rendererRegistry)

  // 行、列和视图资源均由运行时装配与释放。
  const runtime = createTableRuntime<TRow>({
    rows: options.rows,
    schemas: options.schemas,
    resolveRowId: config.resolveRowId,
    getRendererEntry: renderer.getRendererEntry,
  })

  // 字典命令按已提交列访问运行时资源。
  const dictionary = createTableDictionaryApi({
    getChannel: runtime.getColumnDictionary,
    isDisposed: runtime.isDisposed,
  })

  const instance: SchemxTableInstance<TRow> = {
    ...runtime.api,
    ...dictionary,
    ...renderer,
  }

  setTableCreationConfig(instance, { config: config.sharedConfig })

  return instance
}
