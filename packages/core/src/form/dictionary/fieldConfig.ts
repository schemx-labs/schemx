/**
 * 根据已声明的 Renderer Props 推导字段字典的输出。
 */

import type { SchemxDictionary, SchemxDictionaryInput } from "./types"
import type { DictionaryKeyMap } from "../../shared/dictionary/keyMap"
import type { ArrayTarget, OptionOf } from "../../shared/dictionary/target"
import type { Values } from "../../shared/path/types"
import type { SchemxRendererDefinition } from "../../shared/registry/rendererDefinition"

/**
 * 默认目标可以省略，自定义目标需要显式配置。
 * @typeParam TTarget - 数组属性名。
 */
type Target<TTarget extends string> = TTarget extends "options"
  ? { targetKey?: TTarget }
  : { targetKey: TTarget }

/**
 * 直接加载的响应必须是最终选项。需要转换时允许任意原始响应。
 * @typeParam TValues - 完整表单值。
 * @typeParam TOption - 组件接收的单项类型。
 */
type DictionarySource<TValues extends Values, TOption> =
  | (Omit<
      SchemxDictionary<TValues, readonly TOption[], TOption>,
      "formatter" | "keys"
    > & {
      /** 直接加载不执行响应转换。 */
      formatter?: never
      /** 直接加载不需要字段映射。 */
      keys?: never
    })
  | (SchemxDictionary<TValues, unknown, TOption> &
      (
        | {
            formatter: NonNullable<
              SchemxDictionary<TValues, unknown, TOption>["formatter"]
            >
          }
        | { keys: DictionaryKeyMap }
      ))

/**
 * 已知组件的字典目标及选项类型。
 * @typeParam TValues - 完整表单值。
 * @typeParam TProps - 对应 Renderer 的 Props。
 */
type DictionaryForProps<TValues extends Values, TProps> =
  | {
      [TTarget in ArrayTarget<TProps>]: Target<TTarget> &
        DictionarySource<TValues, OptionOf<TProps[TTarget]>>
    }[ArrayTarget<TProps>]
  | ("options" extends ArrayTarget<TProps>
      ? SchemxDictionary<
          TValues,
          readonly OptionOf<TProps["options" & keyof TProps]>[]
        >["api"]
      : never)

/**
 * 字段字典配置，按组件类型关联选项。无 Props 声明时使用通用配置。
 * @typeParam TValues - 完整表单值。
 * @typeParam TKey - 当前 Renderer 类型。
 */
export type FieldDictionaryConfig<TValues extends Values, TKey extends string> =
  | false
  | (TKey extends keyof SchemxRendererDefinition<TValues>
      ? DictionaryForProps<TValues, SchemxRendererDefinition<TValues>[TKey]>
      : SchemxDictionaryInput<TValues>)
