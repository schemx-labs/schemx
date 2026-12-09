import { createTableDictionary } from "./api/dictionary"
import { createTableConfig } from "./config/createTableConfig"
import { createTableRenderer } from "./registry"
import { createTableRuntime } from "./runtime/createTableRuntime"

import type { TableRendererRegistry } from "./registry"
import type { CreateTableOptions, SchemxTableInstance } from "./types/instance"
import type { Values } from "../shared/path/types"

/**
 * 使用实例配置及工厂默认值装配表格与公开 API。
 * @typeParam TRow - 行数据类型。
 * @param options - 初始列、行、行标识及可选的表格组件注册表。
 * @param defaultRendererRegistry - 工厂可提供的默认表格注册表。
 * @example
 * const table = createTableWithRegistry({ rows: [{ id: 1 }], schemas: [] })
 */
export function createTableWithRegistry<TRow extends Values>(
  options: CreateTableOptions<TRow>,
  defaultRendererRegistry?: TableRendererRegistry
): SchemxTableInstance<TRow> {
  // 由配置模块解析实例、工厂和内置默认值。
  const config = createTableConfig<TRow>(options, defaultRendererRegistry)

  // 绑定当前表格的组件注册和查询方法。
  const renderer = createTableRenderer(config.rendererRegistry)

  // 行、列和视图资源均由运行时装配与释放。
  const runtime = createTableRuntime<TRow>({
    rows: options.rows,
    schemas: options.schemas,
    config,
  })

  // 字典命令按已提交列访问运行时资源。
  const dictionary = createTableDictionary({
    getChannel: runtime.getColumnDictionary,
    isDisposed: runtime.isDisposed,
  })

  return { ...runtime.api, ...dictionary, ...renderer }
}
