/**
 * 将后端选项字段映射为 `label`、`value`、`children` 和 `disabled`，保留原字段。
 */
export interface DictionaryKeyMap {
  /**
   * 显示文本字段名，例如 `name`。
   */
  readonly labelKey?: string
  /**
   * 选项值字段名，例如 `code`。
   */
  readonly valueKey?: string
  /**
   * 子选项字段名，声明时递归映射子节点。
   */
  readonly childrenKey?: string
  /**
   * 禁用状态字段名，例如 `forbidden`。
   */
  readonly disabledKey?: string
}
