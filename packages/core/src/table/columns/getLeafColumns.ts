import type { Values } from "../../shared/path/types"
import type { SchemxViewTableColumn, SchemxViewTableColumnNode } from "../types/view"

/**
 * 按显示顺序读取列树中的叶子，返回树中原有的叶子对象。
 * @typeParam TRow - 行数据类型。
 * @param columns - 表格视图的列树，也可传入某个分组的 children。
 * @example
 * const leaves = getLeafColumns(table.getView().columns)
 */
export function getLeafColumns<TRow extends Values>(
  columns: readonly SchemxViewTableColumnNode<TRow>[]
): readonly SchemxViewTableColumn<TRow>[] {
  // 按深度优先顺序加入叶子，保留列在表体中的排列。
  const leaves: SchemxViewTableColumn<TRow>[] = []

  /**
   * 收集一层节点及其子树中的叶子。
   * @param nodes - 当前层的列节点。
   */
  const collect = (nodes: readonly SchemxViewTableColumnNode<TRow>[]): void => {
    for (const node of nodes) {
      if (node.kind === "group") {
        collect(node.children)
      } else {
        leaves.push(node)
      }
    }
  }

  collect(columns)

  return leaves
}
