import type { DictionaryKeyMap } from "./keyMap"

/**
 * 按显式映射补齐标准选项字段，并保留原字段。
 * @param list - 待映射的选项。
 * @param keys - 字段映射。
 */
function mapOptions(list: readonly unknown[], keys: DictionaryKeyMap): unknown[] {
  // item 是本轮正在转换的原始选项。
  return list.map((item) => {
    if (item === null || typeof item !== "object") {
      return item
    }

    // 当前选项的原字段与将要补齐的字段。
    const record = item as Record<string, unknown>

    const next: Record<string, unknown> = { ...record }

    if (keys.labelKey) {
      next.label = record[keys.labelKey]
    }

    if (keys.valueKey) {
      next.value = record[keys.valueKey]
    }

    if (keys.disabledKey) {
      next.disabled = record[keys.disabledKey]
    }

    if (keys.childrenKey) {
      // 只递归转换数组形式的子选项。
      const children = record[keys.childrenKey]

      if (Array.isArray(children)) {
        next.children = mapOptions(children, keys)
      }
    }

    return next
  })
}

/**
 * 在没有自定义 formatter 时验证远端列表并按配置映射选项。
 * @param response - 远端返回的选项列表。
 * @param keys - 可选的字段映射。
 * @example normalizeDictionaryOptions([{ name: "杭州", code: "HZ" }], { labelKey: "name", valueKey: "code" })
 */
export function normalizeDictionaryOptions(
  response: unknown,
  keys?: DictionaryKeyMap
): unknown[] {
  if (!Array.isArray(response)) {
    throw new Error(
      "[schemx] Dictionary api must return an array when formatter is not provided."
    )
  }

  if (keys?.labelKey || keys?.valueKey || keys?.childrenKey || keys?.disabledKey) {
    return mapOptions(response, keys)
  }

  return response
}
