/**
 * 渲染器类型体系。
 *
 * 定义渲染器类型和对应的 Props 映射。
 * 用户可通过声明合并扩展 {@link SchemxRendererDefinition} 来注册自定义渲染器类型。
 *
 * @module core/shared/registry/rendererDefinition
 */

// 有意保留声明合并能力，以支持渲染器专属的扩展接口。

import type { Values } from "../path/types"

/**
 * 渲染器 Props 映射扩展接口。
 *
 * 用户通过声明合并（declaration merging）扩展此接口，
 * 将自定义渲染器类型字符串映射到其对应的 Props 接口，
 * 从而实现 `componentType` 与 `componentProps` 之间的严格类型关联。
 *
 * @typeParam TValues - 渲染器配置使用的值对象类型。
 *
 * @module types/rendererPropsMap
 *
 * @example
 * ```ts
 * // 在项目中创建 schemx.d.ts
 * declare module '@schemx/core' {
 *   interface SchemxRendererDefinition {
 *     'my-input': MyInputProps
 *     'rich-editor': RichEditorProps
 *   }
 * }
 * ```
 *
 * @remarks
 * 扩展后，`SchemxRendererKey` 会自动推导出所有已注册的渲染器类型字符串，
 * `SchemxBase` 的 `componentProps` 也会根据 `componentType` 自动关联对应的 Props 类型。
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export interface SchemxRendererDefinition<TValues extends Values> {}

/**
 * 渲染器注册 key 类型
 *
 * 由指定表单值类型对应 {@link SchemxRendererDefinition} 的键自动推导，
 * 用户通过声明合并扩展 `SchemxRendererDefinition` 后，此类型会自动包含所有已注册的渲染器类型字符串。
 * 当 SchemxRendererDefinition 为空时，退化为 `string`。
 *
 * @typeParam TValues - 用于解析 Renderer 声明合并的表单值类型。
 *
 * @example
 * ```ts
 * // 扩展 SchemxRendererDefinition 后自动可用
 * const type: SchemxRendererKey<MyFormValues> = 'my-input'
 * ```
 */
export type SchemxRendererKey<TValues extends Values = Values> = [
  Extract<keyof SchemxRendererDefinition<TValues>, string>,
] extends [never]
  ? string
  : Extract<keyof SchemxRendererDefinition<TValues>, string>
