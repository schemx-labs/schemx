import { h, toRaw } from "vue"
import type { FunctionalComponent, VNode } from "vue"

import { getLeafColumns } from "@schemx/core"

import { Column } from "./Column"
import { getTableHeaderRows } from "./headerRows"

import type { SchemxTableColumnComponents } from "./Column"
import type { SchemxTableLayoutContext } from "./index"
import type {
  SchemxTableConfigDefinition,
  SchemxViewTableColumnNode,
  Values,
} from "@schemx/core"

/**
 * 注册的表格组件接收布局上下文。组件式表格从默认插槽读取列。
 */
export interface SchemxTableLayoutProps {
  /** 当前的行、列、表格属性和单元格渲染入口。 */
  readonly context: SchemxTableLayoutContext
}

/**
 * Table 分派器的上下文和布局配置。
 */
interface TableProps
  extends
    SchemxTableLayoutProps,
    Pick<SchemxTableConfigDefinition, "tableComponent" | "columnComponents"> {}

/**
 * 读取一层最新的列视图，供延迟执行的分组插槽使用。
 */
type ReadColumns = () => readonly SchemxViewTableColumnNode<Values>[]

/**
 * 渲染交给组件式表格的列定义。配置式表格直接读取 context.view.columns。
 * @param context - 当前表格视图和单元格渲染入口。
 * @param components - 按列用途注册的组件。
 * @param readColumns - 读取当前层的最新列。
 */
function renderColumns(
  context: SchemxTableLayoutContext,
  components: SchemxTableColumnComponents,
  readColumns: ReadColumns
): VNode[] {
  // 保持 Schema 顺序，分组和叶子之间切换时重建对应列实例。
  return readColumns().map((column) => {
    if ("children" in column) {
      return h(
        Column,
        {
          key: `group:${column.key}`,
          component: components.group ?? components.column,
          column,
          context,
        },
        {
          default: () =>
            renderColumns(context, components, () => {
              const current = readColumns().find(({ key }) => key === column.key)

              return current && "children" in current ? current.children : []
            }),
        }
      )
    }

    // 特殊列可按 Schema type 查找专属组件，缺省时沿用普通列。
    const type = column.schema.type

    const special =
      type !== undefined && Object.hasOwn(components, type) ? components[type] : undefined

    return h(Column, {
      key: `leaf:${column.key}`,
      component: special ?? components.column,
      column,
      context,
    })
  })
}

/**
 * 使用注册的表格组件或 Vue 内置 HTML 表格。
 * @param props - 当前布局上下文及注册组件。
 * @example h(Table, { context, tableComponent, columnComponents })
 */
export const Table: FunctionalComponent<TableProps> = ({
  context,
  tableComponent,
  columnComponents,
}) => {
  if (!tableComponent) {
    return renderNativeTable(context, columnComponents)
  }

  return h(
    toRaw(tableComponent),
    { context },
    columnComponents && {
      default: () => renderColumns(context, columnComponents, () => context.view.columns),
    }
  )
}

Table.props = ["context", "tableComponent", "columnComponents"]
Table.inheritAttrs = false

/**
 * 缺少适配包专用布局时，使用可在窄屏横向滚动的原生表格。
 * @param context - 当前视图、插槽和透传属性。
 * @param columns - 可替换原生表头和表体单元格的组件。
 */
function renderNativeTable(
  context: SchemxTableLayoutContext,
  columns: SchemxTableColumnComponents | undefined
): VNode {
  const { view, attrs, emptyText, getRowKey, renderCell } = context

  // 表头需要分组层级，表体使用同一列树中的叶子。
  const headerRows = getTableHeaderRows(view.columns)

  // 每行及空态占位使用相同的叶子顺序和列数。
  const leafColumns = getLeafColumns(view.columns)

  return (
    <div class="schemx-table">
      <table {...attrs} class={["schemx-table__grid", attrs.class]}>
        <thead>
          {headerRows.map((cells, depth) => (
            <tr key={depth}>
              {cells.map(({ column, colSpan }) => {
                if ("children" in column) {
                  return (
                    <Column
                      key={column.key}
                      component={columns?.header}
                      fallback="th"
                      colspan={colSpan}
                    >
                      {column.schema.label}
                    </Column>
                  )
                }

                // 叶子直接跨到表头最后一层，保留原有宽度配置。
                const rowSpan = headerRows.length - depth

                return (
                  <Column
                    key={column.key}
                    component={columns?.header}
                    fallback="th"
                    scope="col"
                    rowspan={rowSpan > 1 ? rowSpan : undefined}
                    style={{
                      width: cssWidth(column.schema.width),
                      minWidth: cssWidth(column.schema.minWidth),
                    }}
                  >
                    {column.schema.label}
                  </Column>
                )
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {view.rows.length > 0 ? (
            view.rows.map((row, index) => (
              <tr key={getRowKey(row, index)}>
                {leafColumns.map((column) => (
                  <Column key={column.key} component={columns?.cell} fallback="td">
                    {renderCell(row, column, index)}
                  </Column>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td class="schemx-table__empty" colspan={Math.max(1, leafColumns.length)}>
                {emptyText}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

/**
 * 将数字列宽解释为像素。
 * @param width - Schema 中的宽度值。
 */
function cssWidth(width: number | string | undefined): string | undefined {
  return typeof width === "number" ? `${width}px` : width
}
