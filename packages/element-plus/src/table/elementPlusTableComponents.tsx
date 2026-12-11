import { Fragment, h } from "vue"
import type { FunctionalComponent } from "vue"

import { ElTable, ElTableColumn } from "element-plus"

import type { Values } from "@schemx/core"
import type { SchemxTableColumnLayoutProps, SchemxTableLayoutProps } from "@schemx/vue"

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
 * 将 SchemX 表格属性映射到 ElTable，保留 Vue 层生成的列插槽。
 * @param props - 表格的行数据、空态和透传属性。
 * @param setupContext - Vue 层生成的列定义。
 * @example h(ElementPlusTable, { context }, { default: () => columns })
 */
export const ElementPlusTable: FunctionalComponent<SchemxTableLayoutProps> = (
  { context },
  { slots }
) => (
  <ElTable
    {...context.attrs}
    data={[...context.view.rows]}
    rowKey={context.rowKey}
    emptyText={context.emptyText}
    v-slots={slots}
  />
)

ElementPlusTable.props = ["context"]
ElementPlusTable.inheritAttrs = false

/**
 * 将 SchemX 单列映射到 ElTableColumn。分组沿用 Vue 层提供的子列。
 * @param props - 当前列及共享的单元格渲染入口。
 * @param setupContext - 分组的子列插槽。
 * @example h(ElementPlusColumn, { context, column })
 */
export const ElementPlusColumn: FunctionalComponent<SchemxTableColumnLayoutProps> = (
  { column, context },
  { slots }
) => {
  if ("children" in column) {
    return (
      <ElTableColumn columnKey={column.key} label={column.schema.label} v-slots={slots} />
    )
  }

  // 普通列仍由 SchemX 解析单元格内容，Element Plus 管理列布局。
  const { schema } = column

  return (
    <ElTableColumn
      columnKey={column.key}
      prop={schema.name}
      label={schema.label}
      width={schema.width}
      minWidth={schema.minWidth}
      align={schema.elementPlus?.align}
      headerAlign={schema.elementPlus?.headerAlign}
      fixed={schema.elementPlus?.fixed}
      showOverflowTooltip={schema.elementPlus?.showOverflowTooltip}
      v-slots={{
        // row 是当前行，负数 $index 表示 Element Plus 正在探测子列。
        default: ({ row, $index }: ElementTableCellScope) => {
          if ($index < 0) {
            return null
          }

          // 显式空内容使用 Fragment，避免 Element Plus 回退到原始字段值。
          return h(Fragment, null, [context.renderCell(row, column, $index)])
        },
      }}
    />
  )
}

ElementPlusColumn.props = ["column", "context"]
ElementPlusColumn.inheritAttrs = false
