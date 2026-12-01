/**
 * 字典与 Renderer 的属性边界。
 */

import type { Values } from "../path/types"
import type { SchemxRendererDefinition } from "../registry/rendererDefinition"

/**
 * 字典不得覆盖的字段控制与对象保留属性。
 */
const RESERVED_TARGETS = [
  "value",
  "modelValue",
  "onChange",
  "onBlur",
  "onUpdate:value",
  "onUpdate:modelValue",
  "disabled",
  "readonly",
  "placeholder",
  "readonlyPlaceholder",
  "loading",
  "formItemProps",
  "dict",
  "key",
  "ref",
  "__proto__",
  "constructor",
  "prototype",
] as const

/**
 * 声明推导中排除的字典目标。
 */
type ReservedDictionaryTarget = (typeof RESERVED_TARGETS)[number]

/**
 * 可接收字典选项的 Renderer 数组属性。
 * @typeParam TProps - 对应 Renderer 的 Props。
 */
export type ArrayTarget<TProps> = Exclude<
  {
    [TKey in keyof TProps]-?: [NonNullable<TProps[TKey]>] extends [never]
      ? never
      : NonNullable<TProps[TKey]> extends readonly unknown[]
        ? TKey
        : never
  }[keyof TProps] &
    string,
  ReservedDictionaryTarget
>

/**
 * 从 Renderer 的数组属性提取选项类型。
 * @typeParam TList - Renderer 支持的数组属性类型。
 */
export type OptionOf<TList> =
  NonNullable<TList> extends readonly (infer TOption)[] ? TOption : never

/**
 * 默认目标需能接收省略 `targetKey` 时推导出的选项。
 * @typeParam TProps - 对应 Renderer 的 Props。
 */
type DefaultTargetFor<TProps> =
  "options" extends ArrayTarget<TProps>
    ? {
        [TTarget in ArrayTarget<TProps>]: [
          OptionOf<TProps["options" & keyof TProps]>,
        ] extends [OptionOf<TProps[TTarget]>]
          ? TTarget
          : never
      }[ArrayTarget<TProps>]
    : ArrayTarget<TProps>

/**
 * 从 Renderer Props 推导字典的默认目标。没有 Props 声明时允许通用目标。
 * @typeParam TValues - Renderer 定义使用的值对象类型。
 * @typeParam TKey - 当前 Renderer 类型。
 */
export type RendererDictionaryTarget<
  TValues extends Values,
  TKey extends string,
> = TKey extends keyof SchemxRendererDefinition<TValues>
  ? DefaultTargetFor<SchemxRendererDefinition<TValues>[TKey]>
  : string

/**
 * 解析字典注入属性，并阻止运行时配置覆盖受控属性。
 * @param targetKey - 字段声明的目标，省略时写入 options。
 * @returns 可以写入 ViewSchema 的属性名。
 * @example resolveDictionaryTarget(undefined) // "options"
 */
export function resolveDictionaryTarget(targetKey: string | undefined): string {
  // 默认目标沿用所有内置选项组件的约定。
  const target = targetKey === undefined ? "options" : targetKey

  if (
    typeof target !== "string" ||
    !target.trim() ||
    RESERVED_TARGETS.some((key) => key === target)
  ) {
    throw new TypeError(`[schemx] 不能将字段字典注入组件属性 "${String(target)}"。`)
  }

  return target
}
