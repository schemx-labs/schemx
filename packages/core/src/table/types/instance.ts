import type { SchemxTableSchema } from "./schema"
import type { SchemxTableView } from "./view"
import type { Values } from "../../shared/path/types"
import type { TableDictionaryApi } from "../api/dictionary"
import type { TableConfigOptions } from "../config/createTableConfig"
import type { SchemxTableSchemasInput } from "../createTableSchemas"
import type { TableRendererApi } from "../registry"

/**
 * 创建表格实例时使用的初始输入。
 * @typeParam TRow - 行数据类型。
 */
export interface CreateTableOptions<TRow extends Values> extends TableConfigOptions<
  NoInfer<TRow>
> {
  /**
   * 初始列定义，或随表格生命周期订阅的列数据源。
   */
  readonly schemas: SchemxTableSchemasInput<NoInfer<TRow>>
  /**
   * 初始行数据。传入空数组时可在 createTable 调用中显式指定行类型。
   */
  readonly rows: readonly TRow[]
}

/**
 * 由 Schemx 工厂创建的独立表格实例。
 * @typeParam TRow - 行数据类型。
 */
export interface SchemxTableInstance<TRow extends Values>
  extends TableDictionaryApi, TableRendererApi {
  /**
   * 替换列 Schema。有数据源时，向同一数据源发布列定义。
   * 重复列标识、无效分组或重复声明 rowId 会抛出 TypeError。
   * @param schemas - 新的列定义。
   * @example
   * table.setSchemas([{ name: "status", label: "状态" }])
   */
  setSchemas(schemas: readonly SchemxTableSchema<TRow>[]): void
  /**
   * 替换表格行。
   * @param rows - 本次要显示的行。
   * @example
   * table.setRows([{ id: 1, status: "active" }])
   */
  setRows(rows: readonly TRow[]): void
  /**
   * 按 rowId 配置查找当前数据中的原始行。未配置或无匹配时返回 undefined。
   * @param id - 待查找的行标识。字符串和数字分别匹配。
   * @example
   * const row = table.getRowById("SO-1001")
   */
  getRowById(id: string | number): TRow | undefined
  /**
   * 按当前数据顺序取得原始行。索引无效或超出范围时返回 undefined。
   * @param index - 从 0 开始的整数索引。
   * @example
   * const firstRow = table.getRowByIndex(0)
   */
  getRowByIndex(index: number): TRow | undefined
  /**
   * 读取当前视图。
   * @example
   * const columns = table.getView().columns
   */
  getView(): SchemxTableView<TRow>
  /**
   * 立即交付当前视图并监听后续更新。
   * 订阅回调的异常会记录到日志，表格继续发布视图。
   * @param listener - 接收视图快照的回调。
   * @example
   * const stop = table.subscribeView(console.log)
   */
  subscribeView(listener: (view: SchemxTableView<TRow>) => void): () => void
  /**
   * 释放视图订阅，取消在途列字典请求。
   * @example
   * table.destroy()
   */
  destroy(): void
}
