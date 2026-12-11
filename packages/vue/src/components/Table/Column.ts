import { h, toRaw } from "vue"
import type { Component, FunctionalComponent, ThHTMLAttributes } from "vue"

import type { SchemxTableLayoutProps } from "./TableLayout"
import type { SchemxViewTableColumnNode, Values } from "@schemx/core"

/**
 * 按用途注册表格列组件。配置式表格可以省略全部组件。
 */
export interface SchemxTableColumnComponents {
  /** 组件式表格的默认列定义组件。 */
  readonly column?: Component
  /** 组件式表格的分组定义组件，缺省时使用 column。 */
  readonly group?: Component
  /** 内置 HTML 表格的表头组件，缺省时使用 th。 */
  readonly header?: Component
  /** 内置 HTML 表格的表体组件，缺省时使用 td。 */
  readonly cell?: Component
  /** 特殊列可使用 Schema type 对应的组件。 */
  readonly [type: string]: Component | undefined
}

/**
 * 注册的列组件接收当前列与表格上下文。分组的默认插槽包含子列。
 */
export interface SchemxTableColumnLayoutProps extends SchemxTableLayoutProps {
  /** 当前的分组或叶子列。 */
  readonly column: SchemxViewTableColumnNode<Values>
}

/**
 * Vue 层根据当前布局为 Column 选择注册组件和可用的原生回退。
 */
interface ColumnProps extends ThHTMLAttributes {
  /** 当前列使用的注册组件。 */
  readonly component?: Component
  /** HTML 布局的标签。组件式布局缺少注册项时可留空。 */
  readonly fallback?: "th" | "td"
}

/**
 * 根据注册配置渲染列功能组件或内置单元格。
 * @param props - 当前列的组件选择。
 * @param context - 透传属性及当前列的插槽。
 * @example h(Column, { fallback: "th" }, () => "金额")
 */
export const Column: FunctionalComponent<ColumnProps> = (props, { attrs, slots }) => {
  if (props.component) {
    return h(toRaw(props.component), attrs, slots)
  }

  return props.fallback ? h(props.fallback, attrs, slots.default?.()) : null
}

Column.props = ["component", "fallback"]
Column.inheritAttrs = false
