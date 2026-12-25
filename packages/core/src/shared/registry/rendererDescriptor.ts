/**
 * 注册描述与条目的最小公共结构，字典等领域扩展字段由调用方继承补充。
 */

/**
 * 同步返回交给组件的最终 Props。
 *
 * @typeParam TProps - 转换前的组件 Props。
 * @typeParam TContext - 当前渲染上下文。
 * @param props - 当前组件的只读 Props。
 * @param context - 调用方提供的渲染上下文。
 */
export type RendererPropsTransformer<TProps, TContext> = (
  props: Readonly<TProps>,
  context: TContext
) => Record<string, unknown>

/**
 * 最小 Renderer 注册描述基座，领域字段（如 dictionary）由 Form 或 Table 扩展。
 *
 * @typeParam TRenderer - UI 框架组件类型。
 * @typeParam TProps - 转换前的组件 Props。
 * @typeParam TContext - 当前渲染上下文。
 */
export interface BaseRendererDescriptor<TRenderer, TProps, TContext> {
  /** 实际渲染的 UI 组件。 */
  component: TRenderer
  /** 返回最终传给组件的 Props。 */
  transformProps?: RendererPropsTransformer<TProps, TContext> | undefined
}

/**
 * 最小规范化 Renderer 条目基座，领域字段由 Form 或 Table 扩展。
 *
 * @typeParam TRenderer - UI 框架组件类型。
 * @typeParam TProps - 转换前的组件 Props。
 * @typeParam TContext - 当前渲染上下文。
 */
export interface BaseRendererEntry<TRenderer, TProps, TContext> {
  /** 实际渲染的 UI 组件。 */
  readonly component: TRenderer
  /** 已注册的组件 Props 转换器。 */
  readonly transformProps?: RendererPropsTransformer<TProps, TContext>
}

/**
 * 描述对象至少显式声明一个配置字段，字段值可以为 undefined。
 */
export type RendererDescriptorWithOptions<
  TDescriptor,
  TOption extends keyof TDescriptor,
> = TDescriptor &
  { [TKey in TOption]: Readonly<Record<TKey, TDescriptor[TKey]>> }[TOption]

/**
 * 用于区分描述对象与裸组件的配置字段，类型排除与运行时判别共用同一来源。
 */
export const RENDERER_DESCRIPTOR_OPTION_KEYS = ['transformProps', 'dictionary'] as const

/**
 * 描述对象的配置字段键联合。
 */
export type RendererDescriptorOptionKey = (typeof RENDERER_DESCRIPTOR_OPTION_KEYS)[number]

/**
 * 将带描述字段的输入交给描述对象重载校验。
 */
export type RendererComponentOnly<TRenderer> = TRenderer extends {
  component: unknown
}
  ? Extract<RendererDescriptorOptionKey, keyof TRenderer> extends never
    ? TRenderer
    : never
  : TRenderer

/**
 * 先推导整个输入，再校验联合中的每一项。
 */
export type RendererRegistrationInput<TRenderer, TDescriptor> = TRenderer &
  NoInfer<RendererComponentOnly<TRenderer> | TDescriptor>
