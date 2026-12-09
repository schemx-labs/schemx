import type { SchemxViewTableColumnNode, Values } from "@schemx/core"

/**
 * 原生表头单元格及其覆盖的叶子列数。
 */
interface TableHeaderCell {
  /** 分组或叶子列的视图。 */
  readonly column: SchemxViewTableColumnNode<Values>
  /** 分组覆盖的叶子列数，单列为 1。 */
  readonly colSpan: number
}

/**
 * 按深度组织原生表头，同时计算每个分组的列跨度。
 * @param columnTree - Core 视图的列树。
 * @example const headers = getTableHeaderRows(table.getView().columns)
 */
export function getTableHeaderRows(
  columnTree: readonly SchemxViewTableColumnNode<Values>[]
): readonly (readonly TableHeaderCell[])[] {
  // 每个深度对应一行，从左到右记录该层的节点。
  const rows: TableHeaderCell[][] = []

  /**
   * 收集当前层节点，返回该层所有子树的叶子数。
   * @param columns - 当前层的列节点。
   * @param depth - 从 0 开始的表头深度。
   */
  const collect = (
    columns: readonly SchemxViewTableColumnNode<Values>[],
    depth: number
  ): number => {
    // 同一深度的各分组共用一行。
    const row = (rows[depth] ??= [])

    let leafCount = 0

    for (const column of columns) {
      const colSpan = "children" in column ? collect(column.children, depth + 1) : 1

      row.push({ column, colSpan })
      leafCount += colSpan
    }

    return leafCount
  }

  collect(columnTree, 0)

  return rows
}
