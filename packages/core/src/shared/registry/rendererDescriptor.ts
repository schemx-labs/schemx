import { resolveDictionaryTarget } from "../dictionary/target"

import type { DictionaryKeyMap } from "../dictionary/types"

/**
 * 同步返回交给组件的最终 Props。
 * @typeParam TProps - 转换前的组件 Props。
 * @typeParam TContext - 当前渲染上下文。
 * @param props - 当前组件的只读 Props。
 * @param context - Form 或 Table 提供的渲染上下文。
 */
export type RendererPropsTransformer<TProps, TContext> = (
  props: Readonly<TProps>,
  context: TContext
) => Record<string, unknown>

/**
 * Renderer 提供的字典默认配置。
 * @typeParam TTarget - 接收选项数组的组件属性。
 */
export interface RendererDictionaryDescriptor<TTarget extends string = string> {
  /** 接收字典选项的默认组件属性。 */
  readonly targetKey: TTarget
  /** 省略 formatter 时使用的选项字段映射。 */
  readonly keys?: DictionaryKeyMap
}

/**
 * Form 和 Table 共用的 Renderer 注册描述。
 * @typeParam TRenderer - UI 框架组件类型。
 * @typeParam TProps - 转换前的组件 Props。
 * @typeParam TContext - 当前渲染上下文。
 * @typeParam TTarget - 可接收选项数组的组件属性。
 */
export interface RendererDescriptor<TRenderer, TProps, TContext, TTarget extends string> {
  /** 实际渲染的 UI 组件。 */
  component: TRenderer
  /** 返回最终传给组件的 Props。 */
  transformProps?: RendererPropsTransformer<TProps, TContext>
  /** 字典默认配置。true 使用 options，显式 undefined 表示不提供默认配置。 */
  dictionary?:
    | RendererDictionaryDescriptor<TTarget>
    | ("options" extends TTarget ? true : never)
    | undefined
}

/**
 * 已注册组件及规范化后的配置。
 * @typeParam TRenderer - UI 框架组件类型。
 * @typeParam TProps - 转换前的组件 Props。
 * @typeParam TContext - 当前渲染上下文。
 */
export interface RendererEntry<TRenderer, TProps, TContext> {
  /** 实际渲染的 UI 组件。 */
  readonly component: TRenderer
  /** 已注册的组件 Props 转换器。 */
  readonly transformProps?: RendererPropsTransformer<TProps, TContext>
  /** 已规范化的字典默认配置。 */
  readonly dictionary?: RendererDictionaryDescriptor
}

/**
 * 带 dictionary 的输入由描述对象重载校验。
 * @typeParam TRenderer - Renderer 注册输入。
 * @internal
 */
export type RendererComponentOnly<TRenderer> = TRenderer extends {
  component: unknown
  dictionary: unknown
}
  ? never
  : TRenderer

/**
 * 将组件或带附加配置的描述对象转换为注册条目。
 * @typeParam TRenderer - UI 框架组件类型。
 * @typeParam TProps - 转换前的组件 Props。
 * @typeParam TContext - 当前渲染上下文。
 * @param renderer - 要注册的组件或描述对象。
 * @example normalizeRenderer({ component: BadgeCell, dictionary: true })
 */
export function normalizeRenderer<TRenderer, TProps, TContext>(
  renderer: TRenderer | RendererDescriptor<TRenderer, TProps, TContext, string>
): RendererEntry<TRenderer, TProps, TContext> {
  // 组件对象也可能有 component 属性，通过附加配置区分描述对象。
  if (
    typeof renderer !== "object" ||
    renderer === null ||
    !("component" in renderer) ||
    !(
      ("transformProps" in renderer && typeof renderer.transformProps === "function") ||
      Object.hasOwn(renderer, "dictionary")
    )
  ) {
    return { component: renderer as TRenderer }
  }

  // 注册重载负责约束描述对象的组件和转换器类型。
  const { component, transformProps, dictionary } = renderer as RendererDescriptor<
    TRenderer,
    TProps,
    TContext,
    string
  >

  if (dictionary === undefined) {
    return { component, transformProps }
  }

  if (dictionary !== true && (dictionary === null || typeof dictionary !== "object")) {
    throw new TypeError("[schemx] Renderer dictionary 必须为 true 或字典默认配置对象。")
  }

  return {
    component,
    transformProps,
    dictionary:
      dictionary === true
        ? { targetKey: resolveDictionaryTarget(undefined) }
        : {
            targetKey: resolveDictionaryTarget(dictionary.targetKey),
            keys: dictionary.keys,
          },
  }
}
