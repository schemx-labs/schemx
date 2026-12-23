import { mergeWith } from 'es-toolkit'

/**
 * 按优先级合并多层通用配置，返回新对象。
 *
 * 参数靠前的配置优先级更高：普通对象递归深合并，数组与其他值（包括 `undefined`）
 * 直接覆盖低优先级值。值为 `undefined` 的配置层会被跳过。输入对象不会被修改，
 * 结果由本次合并新建。
 *
 * @typeParam T - 配置层类型。
 * @param configs - 按优先级从高到低排列的配置层。
 * @returns 合并后的新配置对象。
 *
 * @example
 * const config = mergeConfig(
 *   { schemaConfig: { readonly: true }, tags: ["submit"] },
 *   { schemaConfig: { disabled: true }, tags: ["blur"] },
 * )
 * // { schemaConfig: { readonly: true, disabled: true }, tags: ["submit"] }
 */
export function mergeConfig<T extends object>(...configs: readonly (T | undefined)[]): T {
  // 结果由本次调用持有，输入对象不会被修改。
  const result: Record<string, unknown> = {}

  // 从最低优先级（从后往前）开始合并，高优先级层随后覆盖。
  for (let index = configs.length - 1; index >= 0; index -= 1) {
    const config = configs[index]

    if (config !== undefined) {
      mergeWith(
        result,
        config,
        (
          _targetValue: unknown,
          sourceValue: unknown,
          key: string,
          target: Record<string, unknown>
        ) => {
          // 修正数组按下标合并与源值 `undefined` 被跳过两个默认行为。

          // 数组整体覆盖，避免 mergeWith 按下标合并。
          if (Array.isArray(sourceValue)) {
            return sourceValue
          }

          // customizer 返回 undefined 会被 mergeWith 视为“走默认逻辑”，因此直接写入目标后
          // 再返回 undefined，让回退分支不再覆盖这里写入的值。
          if (sourceValue === undefined) {
            target[key] = undefined

            return undefined
          }

          // 普通对象递归深合并，标量与其他值直接覆盖。
          return undefined
        }
      )
    }
  }

  return result as T
}
