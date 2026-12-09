import { Fragment, h } from "vue"
import type { VNode } from "vue"

import { createTableAdapter } from "@schemx/vue"
import { ElTable, ElTableColumn } from "element-plus"

import type { SchemxViewTableColumnNode, Values } from "@schemx/core"
import type { SchemxTableAdapter, SchemxTableLayoutContext } from "@schemx/vue"

/**
 * Element Plus 的表格和列组件配对。
 */
interface ElementTableComponents {
  /**
   * Element Plus 表格根组件。
   */
  readonly tableComponent: typeof ElTable
  /**
   * Element Plus 表格列组件。
   */
  readonly columnComponents: { readonly column: typeof ElTableColumn }
}

/**
 * Element Plus 默认列插槽提供的行信息。
 */
interface ElementTableCellScope {
  /** 当前数据行。 */
  readonly row: Values
  /** 此行在 Element Plus 布局中的位置。 */
  readonly $index: number
}

/**
 * 读取当前层的列视图，供 Element Plus 的嵌套插槽订阅。
 */
type ReadColumns = () => readonly SchemxViewTableColumnNode<Values>[]

/**
 * 使用 Element Plus 的表头、空态和单元格布局。
 * @param context - Core 视图及 Vue 单元格渲染入口。
 * @param components - 同一适配器中登记的表格和列组件。
 */
function renderElementTable(
  context: SchemxTableLayoutContext,
  components: ElementTableComponents
): VNode {
  // 读取已登记的组件，用于表格及其嵌套列。
  const {
    tableComponent: Table,
    columnComponents: { column: TableColumn },
  } = components

  const { view, attrs, rowKey, emptyText, renderCell } = context

  /**
   * 将分组映射到嵌套表头，叶子接入单元格内容。
   * @param column - 当前分组或叶子列的视图。
   * @param readColumns - 读取该节点所在层的当前视图。
   */
  const renderColumn = (
    column: SchemxViewTableColumnNode<Values>,
    readColumns: ReadColumns
  ): VNode => {
    if ("children" in column) {
      /**
       * Element Plus 在内部组件中调用分组默认插槽，此处读取最新子节点。
       */
      const readChildren: ReadColumns = () => {
        const current = readColumns().find(({ key }) => key === column.key)

        return current && "children" in current ? current.children : []
      }

      return (
        <TableColumn
          key={`group:${column.key}`}
          columnKey={column.key}
          label={column.schema.label}
          v-slots={{ default: () => renderColumns(readChildren) }}
        />
      )
    }

    return (
      <TableColumn
        key={`leaf:${column.key}`}
        columnKey={column.key}
        prop={column.schema.name}
        label={column.schema.label}
        width={column.schema.width}
        minWidth={column.schema.minWidth}
        align={column.schema.elementPlus?.align}
        headerAlign={column.schema.elementPlus?.headerAlign}
        fixed={column.schema.elementPlus?.fixed}
        showOverflowTooltip={column.schema.elementPlus?.showOverflowTooltip}
        v-slots={{
          // row 和 $index 来自 Element Plus，负数行位置表示探测子列。
          default: ({ row, $index }: ElementTableCellScope) => {
            if ($index < 0) {
              return null
            }

            // 保留显式空内容，避免 Element Plus 回退到原始字段值。
            return h(Fragment, null, [renderCell(row, column, $index)])
          },
        }}
      />
    )
  }

  /**
   * 渲染一层列，为分组保留同层节点的响应式读取入口。
   * @param readColumns - 读取当前层的最新列视图。
   */
  const renderColumns = (readColumns: ReadColumns): VNode[] =>
    readColumns().map((column) => renderColumn(column, readColumns))

  return (
    <Table {...attrs} data={[...view.rows]} rowKey={rowKey} emptyText={emptyText}>
      {renderColumns(() => context.view.columns)}
    </Table>
  )
}

/**
 * 本包工厂默认使用的整表适配器。
 */
export const elementPlusTableAdapter: SchemxTableAdapter = createTableAdapter({
  components: { tableComponent: ElTable, columnComponents: { column: ElTableColumn } },
  renderTable: renderElementTable,
})
