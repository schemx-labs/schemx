import type { TableDictionaryOption } from "./types"

/**
 * 检查字典选项是否具备展示文本、可比较的值和合法的禁用标记。
 * @param option - 来自响应或组件 Props 的候选选项。
 * @example
 * isTableDictionaryOption({ label: "进行中", value: "active" }) // true
 */
export function isTableDictionaryOption(
  option: unknown
): option is TableDictionaryOption {
  if (option === null || (typeof option !== "object" && typeof option !== "function")) {
    return false
  }

  if (!("label" in option) || typeof option.label !== "string" || !("value" in option)) {
    return false
  }

  // 字典使用原始值匹配单元格，保留 0、false 和空字符串。
  const { value } = option

  return (
    (typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean") &&
    (!("disabled" in option) ||
      option.disabled === undefined ||
      typeof option.disabled === "boolean")
  )
}
