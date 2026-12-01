import { isDescendantFieldPath, toNamePathSegments } from "../../shared/path"

import type { NamePath, Values } from "../../shared/path/types"
import type { FieldArrayChange } from "../types"

/**
 * 判断数组字段的后代路径是否落在本次数组结构变更的影响范围内。
 *
 * @typeParam TValues - 表单值类型。
 * @param fieldPath - 要检查的字段路径。
 * @param arrayPath - 发生结构变化的数组根路径。
 * @param change - 数组结构变更及受影响的行范围。
 * @returns 字段路径对应的数组索引受本次变更影响时返回 `true`。
 *
 * @example
 * ```ts
 * isFieldArrayDescendantAffected("users.1.name", "users", {
 *   previousLength: 2,
 *   nextLength: 1,
 *   ranges: [{ start: 1, end: 1 }],
 * }) // => true
 * ```
 */
export function isFieldArrayDescendantAffected<TValues extends Values>(
  fieldPath: NamePath<TValues>,
  arrayPath: NamePath<TValues>,
  change: FieldArrayChange
): boolean {
  if (!isDescendantFieldPath(fieldPath, arrayPath)) return false

  const fieldSegments = toNamePathSegments(fieldPath)

  const arrayLength = toNamePathSegments(arrayPath).length

  const index = Number(fieldSegments[arrayLength])

  if (!Number.isInteger(index)) return false

  return change.ranges.some((range) => index >= range.start && index <= range.end)
}

/**
 * 判断数组字段的后代路径是否超出新的数组长度。
 *
 * @typeParam TValues - 表单值类型。
 * @param fieldPath - 要检查的字段路径。
 * @param arrayPath - 数组根路径。
 * @param nextLength - 结构变更后的数组长度。
 * @returns 字段路径对应的数组索引超出新长度时返回 `true`。
 *
 * @example
 * ```ts
 * isFieldArrayDescendantOutOfRange("users.2.name", "users", 2) // => true
 * ```
 */
export function isFieldArrayDescendantOutOfRange<TValues extends Values>(
  fieldPath: NamePath<TValues>,
  arrayPath: NamePath<TValues>,
  nextLength: number
): boolean {
  if (!isDescendantFieldPath(fieldPath, arrayPath)) return false

  const fieldSegments = toNamePathSegments(fieldPath)

  const arrayLength = toNamePathSegments(arrayPath).length

  const index = Number(fieldSegments[arrayLength])

  return Number.isInteger(index) && index >= nextLength
}
