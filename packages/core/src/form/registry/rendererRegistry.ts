/**
 * 为共享 Renderer 注册表提供 Form 的键、Props 和上下文类型。
 *
 * @module core/form/registry/rendererRegistry
 *
 * @example
 * ```ts
 * import { createRendererRegistry, type RendererMap } from '@schemx/core'
 *
 * // 定义渲染器组件
 * const InputRenderer = (props) => <input {...props} />
 * const SelectRenderer = (props) => <select {...props} />
 * const TextRenderer = (props) => <span>{props.value}</span>
 *
 * // 创建注册中心，带默认渲染器
 * const registry = createRendererRegistry('text')
 *
 * // 单个注册
 * registry.register('input', InputRenderer)
 * registry.register('select', SelectRenderer)
 *
 * // 批量注册
 * const renderers: RendererMap = {
 *   text: TextRenderer,
 *   number: InputRenderer,
 *   date: InputRenderer
 * }
 * registry.registerAll(renderers)
 *
 * // 获取渲染器（纯查询，未注册返回 undefined）
 * const exact = registry.get('input')
 * const missing = registry.get('unknown') // => undefined
 *
 * // 解析渲染器（未注册时回退到默认类型）
 * const fallback = registry.resolve('unknown') // => 默认的 'text'
 *
 * // 检查是否存在
 * registry.has('input') // => true
 *
 * // 获取所有类型
 * registry.keys() // => ['input', 'select', 'text', 'number', 'date']
 *
 * // 设置回退渲染器
 * registry.setFallback('input')
 * registry.getFallback() // => 'input'
 *
 * // 取消注册
 * registry.unregister('date')
 *
 * // 清空所有
 * registry.clear()
 * ```
 *
 * @example
 * ```ts
 * // 在 createForm 中使用
 * const rendererRegistry = createRendererRegistry()
 * rendererRegistry.registerAll(customRenderers)
 *
 * const form = createForm({
 *   schemas: [...],
 *   rendererRegistry // 使用自定义渲染器注册中心
 * })
 * ```
 */

import { createBaseRendererRegistry } from "../../shared/registry"

import type { RendererDictionaryTarget } from "../../shared/dictionary/types"
import type { Values } from "../../shared/path/types"
import type { RegistryOptions, SchemxRendererKey } from "../../shared/registry"
import type {
  RendererComponentOnly,
  RendererDescriptor as SharedRendererDescriptor,
  RendererEntry as SharedRendererEntry,
  RendererPropsTransformer as SharedRendererPropsTransformer,
} from "../../shared/registry/rendererDescriptor"
import type { SchemxViewFieldSchema } from "../runtime/view"
import type { SchemxComponentProps, SchemxInstance } from "../types"

/** 阻止 fallbackType 反向推断 Registry 的表单值泛型。 */
type RendererRegistryNoInfer<TValues> = [TValues][TValues extends unknown ? 0 : never]

/**
 * Renderer Props 转换器执行时可读取的当前表单上下文。
 *
 * @typeParam TValues - 表单值对象类型。
 */
export interface RendererTransformContext<TValues extends Values = Values> {
  /** 当前字段的最终 ViewSchema。 */
  readonly schema: SchemxViewFieldSchema<TValues>
  /** 当前表单实例。 */
  readonly form: SchemxInstance<TValues>
}

/**
 * Renderer Props 转换器。
 *
 * 转换器必须同步返回最终传给 Renderer 的 Props；返回值不会再与输入 Props 合并。
 *
 * @typeParam TValues - 表单值对象类型。
 * @typeParam TKey - Renderer 类型标识。
 * @param props - 按当前 Renderer 类型推导的只读 Props。
 * @param context - 当前字段的 ViewSchema 与 Form 实例。
 * @returns 最终传给 Renderer 组件的 Props。
 *
 * @example
 * ```ts
 * const transformProps: RendererPropsTransformer = (props, { schema }) => ({
 *   ...props,
 *   placeholder: schema.placeholder,
 * })
 * ```
 */
export type RendererPropsTransformer<
  TValues extends Values = Values,
  TKey extends string = SchemxRendererKey<TValues>,
> = SharedRendererPropsTransformer<
  SchemxComponentProps<TValues, TKey>,
  RendererTransformContext<TValues>
>

/**
 * 表单 Renderer 注册描述。
 * @typeParam TRenderer - UI 框架 Renderer 组件类型。
 * @typeParam TValues - 表单值对象类型。
 * @typeParam TKey - Renderer 类型标识。
 */
export interface RendererDescriptor<
  TRenderer = unknown,
  TValues extends Values = Values,
  TKey extends string = SchemxRendererKey<TValues>,
> extends SharedRendererDescriptor<
  TRenderer,
  SchemxComponentProps<TValues, TKey>,
  RendererTransformContext<TValues>,
  RendererDictionaryTarget<TValues, TKey>
> {}

/**
 * Renderer 注册输入：直接传组件或传入带 Props 转换器的描述对象。
 *
 * @typeParam TRenderer - UI 框架 Renderer 组件类型。
 * @typeParam TValues - 表单值对象类型。
 * @typeParam TKey - Renderer 类型标识。
 */
export type RendererRegistration<
  TRenderer = unknown,
  TValues extends Values = Values,
  TKey extends string = SchemxRendererKey<TValues>,
> = TRenderer | RendererDescriptor<TRenderer, TValues, TKey>

/**
 * Registry 中规范化后的 Renderer 条目。
 *
 * @typeParam TRenderer - UI 框架 Renderer 组件类型。
 * @typeParam TValues - 表单值对象类型。
 * @typeParam TKey - Renderer 类型标识。
 */
export interface RendererEntry<
  TRenderer = unknown,
  TValues extends Values = Values,
  TKey extends string = SchemxRendererKey<TValues>,
> extends SharedRendererEntry<
  TRenderer,
  SchemxComponentProps<TValues, TKey>,
  RendererTransformContext<TValues>
> {}

/**
 * 渲染器映射类型，值可以是组件或带 Props 转换器的描述对象。
 *
 * key 为渲染器类型字符串，value 为对应的 Renderer 注册输入。
 *
 * @typeParam TValues - 表单值对象类型。
 */
export type RendererMap<TValues extends Values = Values> = {
  [TKey in SchemxRendererKey<TValues>]?: RendererRegistration<unknown, TValues, TKey>
}

/**
 * 共享 Renderer 注册表在 Form 中使用的类型。
 * @typeParam TValues - 用来解析组件键和 Props 的表单值类型。
 */
type FormRendererRegistryBase<TValues extends Values> = ReturnType<
  typeof createBaseRendererRegistry<
    SchemxRendererKey<TValues>,
    SchemxComponentProps<TValues>,
    RendererTransformContext<TValues>
  >
>

/**
 * 由 createRendererRegistry 创建的 Form Renderer 注册表。
 * @typeParam TValues - 表单值对象类型。
 */
export interface RendererRegistry<TValues extends Values = Values> extends Pick<
  FormRendererRegistryBase<TValues>,
  | "get"
  | "resolve"
  | "has"
  | "unregister"
  | "keys"
  | "setFallback"
  | "getFallback"
  | "clear"
  | "size"
> {
  /**
   * 注册带 Props 转换器或字典默认配置的 Renderer。
   *
   * 默认覆盖同名项；可通过 `options.override` 禁止覆盖。
   *
   * @typeParam TKey - 当前 Renderer key 类型。
   * @param type - Renderer 类型标识。
   * @param renderer - 组件与其可选的注册配置。
   * @param options - 同名项的覆盖策略。
   *
   * @example
   * ```ts
   * registry.register("input", {
   *   component: InputRenderer,
   *   transformProps: (props) => ({ ...props, disabled: true }),
   * })
   * ```
   */
  register<TKey extends SchemxRendererKey<TValues>>(
    type: TKey,
    renderer: RendererDescriptor<unknown, TValues, TKey>,
    options?: RegistryOptions
  ): void

  /**
   * 注册组件本身作为 Renderer。
   *
   * 默认覆盖同名项；可通过 `options.override` 禁止覆盖。
   *
   * @param type - Renderer 类型标识。
   * @param renderer - 要注册的 UI 组件。
   * @param options - 同名项的覆盖策略。
   *
   * @example
   * ```ts
   * registry.register("input", InputRenderer)
   * ```
   */
  register<TRenderer>(
    type: SchemxRendererKey<TValues>,
    renderer: TRenderer & RendererComponentOnly<TRenderer>,
    options?: RegistryOptions
  ): void

  /**
   * 批量注册带 Props 转换器或字典默认配置的 Renderer。
   *
   * 同名项会被覆盖。
   *
   * @param renderers - Renderer 类型到描述对象的映射。
   *
   * @example
   * ```ts
   * registry.registerAll({
   *   input: {
   *     component: InputRenderer,
   *     transformProps: (props) => ({ ...props, disabled: true }),
   *   },
   * })
   * ```
   */
  registerAll(renderers: {
    [TKey in SchemxRendererKey<TValues>]?: RendererDescriptor<unknown, TValues, TKey>
  }): void

  /**
   * 批量注册组件或 Renderer 描述对象。
   *
   * 同名项会被覆盖。
   *
   * @param renderers - Renderer 类型到组件或描述对象的映射。
   *
   * @example
   * ```ts
   * registry.registerAll({
   *   input: InputRenderer,
   *   custom: {
   *     component: CustomRenderer,
   *     transformProps: (props) => ({ ...props, disabled: true }),
   *   },
   * })
   * ```
   */
  registerAll<TRenderers extends RendererMap<TValues>>(
    renderers: TRenderers & {
      [TKey in keyof TRenderers]: TKey extends SchemxRendererKey<TValues>
        ? | RendererComponentOnly<TRenderers[TKey]>
          | RendererDescriptor<unknown, TValues, TKey>
        : TRenderers[TKey]
    }
  ): void

  /**
   * 纯查询：获取指定类型的规范化 Renderer 条目。
   *
   * 未找到时返回 `undefined`，不触发回退、不发出警告。
   *
   * @typeParam TKey - 查询的 Renderer key 类型。
   * @param type - 渲染器类型标识
   * @returns Renderer 组件、可选的 Props 转换器与字典默认配置。
   *
   * @example
   * ```ts
   * const entry = registry.getEntry("input")
   * ```
   */
  getEntry<TKey extends SchemxRendererKey<TValues>>(
    type: TKey
  ): RendererEntry<unknown, TValues, TKey> | undefined

  /**
   * 解析 Renderer 条目：未命中时回退到回退类型。
   * 未命中时会发出警告；没有可用回退项时返回 `undefined`。
   *
   * @param type - 渲染器类型标识
   * @returns 对应的 Renderer 条目，未找到且无回退时返回 undefined
   *
   * @example
   * ```ts
   * const entry = registry.resolveEntry("input")
   * ```
   */
  resolveEntry(
    type: SchemxRendererKey<TValues>
  ): RendererEntry<unknown, TValues> | undefined
}

/**
 * 创建独立的渲染器注册中心实例。
 *
 * @param fallbackType - 回退渲染器类型
 * @returns 新的 Registry 实例
 *
 * @remarks
 * 调用方可以通过 `fallbackType` 配置未命中时使用的回退类型。
 *
 * @typeParam TValues - 表单值对象类型。
 *
 * @example
 * ```ts
 * const registry = createRendererRegistry("input")
 * registry.register("input", InputRenderer)
 * ```
 */
export function createRendererRegistry<TValues extends Values = Values>(
  fallbackType?: SchemxRendererKey<RendererRegistryNoInfer<TValues>>
): RendererRegistry<TValues> {
  // 共享实现按键存取条目，Form 在这里恢复每个键对应的 Props 类型。
  return createBaseRendererRegistry<
    SchemxRendererKey<TValues>,
    SchemxComponentProps<TValues>,
    RendererTransformContext<TValues>
  >(fallbackType) as RendererRegistry<TValues>
}
