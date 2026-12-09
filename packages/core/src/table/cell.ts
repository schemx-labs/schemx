import type { TableDictionaryOption } from "./dictionary/types"

/**
 * 字典值到展示标签的索引。
 */
type CellLabels = ReadonlyMap<TableDictionaryOption["value"], string>

/**
 * 格式化单个值，保留没有匹配到字典标签的值。
 * @param value - 待显示的值。
 * @param labels - 整列使用的字典标签索引。
 */
function formatValue(value: unknown, labels: CellLabels): string {
  if (value === null || value === undefined) {
    return ""
  }

  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return labels.get(value) ?? String(value)
  }

  return String(value)
}

/**
 * 生成单元格默认文本，数组的每一项分别查找字典标签。
 * @param value - 原始单元格值。
 * @param labels - 整列使用的字典标签索引。
 * @param emptyValueText - 整个值为 null 或 undefined 时的文本。
 * @example
 * getDefaultCellText(["active", "other"], new Map([["active", "进行中"]])) // "进行中,other"
 */
export function getDefaultCellText(
  value: unknown,
  labels: CellLabels,
  emptyValueText = ""
): string {
  if (value === null || value === undefined) {
    return emptyValueText
  }

  if (Array.isArray(value)) {
    // 数组项逐一应用同一套标签，保留原有顺序和空位。
    const items: readonly unknown[] = value

    // item 是当前待格式化的数组项。
    return items.map((item) => formatValue(item, labels)).join(",")
  }

  return formatValue(value, labels)
}
