import { createTableRendererRegistry } from "../registry"

import type { Values } from "../../shared/path/types"
import type { TableRendererRegistry } from "../registry"
import type { SchemxTableRowId } from "../types/rowId"

/**
 * 可在表格创建时覆盖的实例配置。
 * @typeParam TRow - 行标识所属的行数据类型。
 */
export interface TableConfigOptions<TRow extends Values> {
  /**
   * 用于 getRowById 的表格级行标识配置，优先于列 Schema 的声明。
   * 调用方负责为每一行提供稳定且唯一的标识。
   */
  readonly rowId?: SchemxTableRowId<TRow>
  /**
   * 当前表格使用的注册表，覆盖工厂提供的注册表。
   */
  readonly rendererRegistry?: TableRendererRegistry
}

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
   * 按实例配置优先的规则解析当前行标识。
   * @param columnRowId - 当前已提交的列级配置。
   */
  resolveRowId(
    columnRowId: SchemxTableRowId<TRow> | undefined
  ): SchemxTableRowId<TRow> | undefined
}

/**
 * 解析实例配置、工厂默认值和表格内置默认值。
 * @typeParam TRow - 行标识所属的行数据类型。
 * @param options - 实例级注册表和行标识配置。
 * @param defaultRendererRegistry - 工厂可提供的共享注册表。
 * @example
 * const config = createTableConfig<{ id: number }>({ rowId: "id" })
 */
export function createTableConfig<TRow extends Values>(
  options: TableConfigOptions<TRow>,
  defaultRendererRegistry?: TableRendererRegistry
): TableConfig<TRow> {
  // 实例指定的注册表优先，缺省时继承工厂或为当前表格新建。
  const rendererRegistry =
    options.rendererRegistry ?? defaultRendererRegistry ?? createTableRendererRegistry()

  // 实例级行标识在创建时捕获，列级配置可以随后替换。
  const rowId = options.rowId

  /**
   * 合并固定的表格级设置和当前列设置，保留数字 0 等有效值。
   * @param columnRowId - 已提交的列树提供的行标识配置。
   */
  const resolveRowId = (
    columnRowId: SchemxTableRowId<TRow> | undefined
  ): SchemxTableRowId<TRow> | undefined => rowId ?? columnRowId

  return { rendererRegistry, resolveRowId }
}
