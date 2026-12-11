import type { Component, VNode } from "vue"

import type { SchemxTableLayoutContext } from "./index"

/**
 * 同一表格布局使用的原生 UI 组件。
 */
export interface SchemxTableAdapterComponents {
  /**
   * 渲染表格的 UI 组件。
   */
  readonly tableComponent: Component
  /**
   * 适配器按用途使用的列组件，配置式表格可以省略。
   */
  readonly columnComponents?: Readonly<Record<string, Component>>
}

/**
 * 一套表格组件及对应的 Schema 映射。
 * @typeParam TComponents - 保留具体组件及列组件键的类型。
 */
export interface SchemxTableAdapterOptions<
  TComponents extends SchemxTableAdapterComponents,
> {
  /**
   * 与当前布局绑定的组件集合。
   */
  readonly components: TComponents
  /**
   * 使用该套组件渲染表头、表体和单元格。方法形式的 this 指向注册选项。
   * @param context - SchemX 的表格视图和单元格渲染入口。
   * @param components - 当前适配器登记的组件。
   * @example renderTable(context, { tableComponent, columnComponents })
   */
  readonly renderTable: (
    context: SchemxTableLayoutContext,
    components: TComponents
  ) => VNode
}

/**
 * 可整体绑定到 Vue 工厂的表格布局。
 */
export interface SchemxTableAdapter {
  /**
   * 渲染当前表格。方法形式的 this 指向当前适配器。
   * @param context - 当前表格的视图和单元格渲染入口。
   * @example adapter.renderTable(context)
   */
  renderTable(context: SchemxTableLayoutContext): VNode
}

/**
 * 将 UI 组件和对应的渲染函数绑定成一个适配器。
 * @typeParam TComponents - 当前库的表格与列组件类型。
 * @param options - 组件集合及对应的 Schema 映射函数。
 * @example
 * const adapter = createTableAdapter({
 *   components: { tableComponent: ElTable, columnComponents: { column: ElTableColumn } },
 *   renderTable: renderElementTable,
 * })
 */
export function createTableAdapter<TComponents extends SchemxTableAdapterComponents>(
  options: SchemxTableAdapterOptions<TComponents>
): SchemxTableAdapter {
  // 从同一份登记中捕获组件引用和布局函数。
  const { components, renderTable } = options

  return {
    /**
     * 使用当前登记的组件渲染表格。
     * @param context - 当前表格视图。
     * @example adapter.renderTable(context)
     */
    renderTable: (context) => renderTable.call(options, context, components),
  }
}
