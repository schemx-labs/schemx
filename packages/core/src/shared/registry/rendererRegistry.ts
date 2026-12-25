import { createSignal } from '../reactivity'

import { RENDERER_DESCRIPTOR_OPTION_KEYS } from './rendererDescriptor'

import type {
  RendererComponentOnly,
  RendererRegistrationInput,
} from './rendererDescriptor'
import type { RegistryOptions } from './types'

/**
 * 注册表内部存储的规范化条目基座。
 */
interface StoredRenderer {
  readonly component: unknown
  readonly transformProps?: unknown
  readonly dictionary?: unknown
}

/**
 * 各注册键对应的描述输入与存储条目类型映射。
 */
type RendererTypes<TKey extends string> = Record<
  TKey,
  { descriptor: unknown; entry: StoredRenderer }
>

type RendererDescriptorMap<TKey extends string, TTypes extends RendererTypes<TKey>> = {
  [TType in TKey]?: TTypes[TType]['descriptor']
}

/**
 * 共享 Renderer 注册表的构造与工厂选项。
 *
 * @typeParam TKey - 注册键类型。
 */
export interface BaseRendererRegistryOptions<TKey extends string> {
  /**
   * 规范化描述对象中的 dictionary 字段；仅在该字段值不为 undefined 时调用。
   * 校验失败抛出的异常会直接中断注册，不会写入或覆盖条目。
   */
  readonly normalizeDictionary: (type: string, dictionary: unknown) => unknown
  /**
   * 回退配置；传入时启用回退解析与回退生命周期联动，缺省时为纯精确查询注册表。
   */
  readonly fallback?:
    | {
        /** 初始回退键；创建后无需已注册，未命中时按当前值尝试精确读取。 */
        readonly initialKey?: TKey | undefined
      }
    | undefined
}

/**
 * 根据注册键推导描述对象；裸组件与描述对象的联合也走同一校验。
 *
 * @typeParam TKey - 注册键类型。
 * @typeParam TTypes - 各键对应的描述与条目类型映射。
 * @typeParam TOptions - 注册方法的可选参数元组，默认为可选的覆盖策略选项。
 */
export interface RendererRegistrationApi<
  TKey extends string,
  TTypes extends RendererTypes<TKey>,
  TOptions extends [options?: RegistryOptions] = [options?: RegistryOptions],
> {
  /**
   * 按描述对象注册渲染器，保留键对应的描述类型校验。
   *
   * @param type - 注册键。
   * @param renderer - 当前键对应的渲染器描述对象。
   * @param options - 同名条目的覆盖策略。
   */
  register<TType extends TKey>(
    type: TType,
    renderer: TTypes[NoInfer<TType>]['descriptor'],
    ...options: TOptions
  ): void
  /**
   * 按裸组件或描述输入注册渲染器，并校验转换器 Props 与描述字段。
   *
   * @param type - 注册键。
   * @param renderer - 裸组件或带显式配置字段的描述对象。
   * @param options - 同名条目的覆盖策略。
   */
  register<TRenderer, TType extends TKey = TKey>(
    type: TType,
    renderer: RendererRegistrationInput<TRenderer, TTypes[NoInfer<TType>]['descriptor']>,
    ...options: TOptions
  ): void
}

/**
 * Renderer 的共享注册、精确查询及条目操作。
 *
 * @typeParam TKey - 注册键类型。
 * @typeParam TTypes - 各键对应的描述与条目类型映射。
 */
export interface RendererRegistryCore<
  TKey extends string,
  TTypes extends RendererTypes<TKey>,
> extends RendererRegistrationApi<TKey, TTypes> {
  /**
   * 批量注册描述对象，按键提供 Props 转换器的上下文类型。
   *
   * @param renderers - 注册键到描述对象的映射。
   */
  registerAll<TRenderers extends RendererDescriptorMap<TKey, TTypes>>(
    renderers: RendererDescriptorMap<TKey, TTypes> &
      TRenderers &
      Record<Exclude<keyof TRenderers, TKey>, never>
  ): void
  /**
   * 原子提交混合的裸组件和描述对象，同名条目覆盖。
   *
   * @param renderers - 注册键到裸组件或描述对象的映射。
   */
  registerAll<TRenderers extends Partial<Record<TKey, unknown>>>(
    renderers: TRenderers & {
      [TType in keyof TRenderers]: TType extends TKey
        ? RendererComponentOnly<TRenderers[TType]> | TTypes[TType]['descriptor']
        : never
    }
  ): void
  /**
   * 精确读取条目，保留键对应的 Props 类型。
   *
   * @param type - 注册键。
   * @returns 已存储的条目，未注册时返回 undefined。
   */
  getEntry<TType extends TKey>(type: TType): TTypes[TType]['entry'] | undefined
  /**
   * 精确读取组件。
   *
   * @param type - 注册键。
   * @returns 已注册的组件，未注册时返回 undefined。
   */
  get(type: TKey): unknown
  /**
   * 检查指定键是否已注册。
   *
   * @param type - 注册键。
   * @returns 已注册时返回 true。
   */
  has(type: TKey): boolean
  /**
   * 删除条目并返回是否发生变更。
   *
   * @param type - 待移除的注册键。
   * @returns 实际移除条目时返回 true。
   */
  unregister(type: TKey): boolean
  /**
   * 按注册顺序读取键。
   *
   * @returns 当前全部注册键。
   */
  keys(): TKey[]
  /**
   * 清空注册表。
   */
  clear(): void
  /**
   * 读取当前条目数量。
   *
   * @returns 当前已注册条目数量。
   */
  size(): number
}

/**
 * Renderer 条目回退解析选项。
 */
export interface ResolveEntryOptions {
  /**
   * 精确未命中时是否发出警告，默认发出警告。
   */
  warn?: boolean
}

/**
 * 启用回退时由共享工厂提供的解析和状态操作。
 *
 * @typeParam TKey - 注册键类型。
 * @typeParam TEntry - 回退解析返回的条目类型。
 */
export interface RendererRegistryFallback<
  TKey extends string,
  TEntry extends StoredRenderer,
> {
  /**
   * 读取当前生效条目，返回类型也容纳其他键的回退条目。
   *
   * @param type - 待查找的注册键。
   * @param options - 未命中警告配置。
   * @returns 精确或回退命中的条目，均不存在时返回 undefined。
   */
  resolveEntry(type: TKey, options?: ResolveEntryOptions): TEntry | undefined
  /**
   * 读取当前生效组件。
   *
   * @param type - 待查找的注册键。
   * @returns 精确或回退命中的组件，均不存在时返回 undefined。
   */
  resolve(type: TKey): unknown
  /**
   * 将已注册的键设为回退。
   *
   * @param type - 已注册的渲染器键。
   */
  setFallback(type: TKey): void
  /**
   * 响应式读取当前回退键。
   *
   * @returns 当前回退键，未设置时返回 undefined。
   */
  getFallback(): TKey | undefined
}

/**
 * 共享 Renderer 注册表实现：统一管理条目存储、回退状态与响应式版本。
 *
 * 裸组件与描述对象的判别、`transformProps` 校验以及回退生命周期由本类统一实现；
 * 领域差异仅通过 `normalizeDictionary` 和可选的初始回退键注入。
 *
 * @typeParam TKey - 注册键类型。
 * @typeParam TTypes - 各键对应的描述与条目类型映射。
 * @typeParam TResolvedEntry - 回退解析对外声明的条目类型。
 */
class BaseRendererRegistry<
  TKey extends string,
  TTypes extends RendererTypes<TKey>,
  TResolvedEntry extends StoredRenderer = TTypes[TKey]['entry'],
>
  implements
    RendererRegistryCore<TKey, TTypes>,
    RendererRegistryFallback<TKey, TResolvedEntry>
{
  /**
   * 按注册顺序保存规范化条目。
   */
  private readonly entries = new Map<TKey, StoredRenderer>()

  /**
   * 供条目查询与回退读取共同追踪的变更版本。
   */
  private readonly revision = createSignal(0)

  private readonly normalizeDictionary: (type: string, dictionary: unknown) => unknown

  private fallbackType: TKey | undefined

  /**
   * 创建共享 Renderer 注册表实例。
   *
   * @param options - 字典规范化规则与可选回退配置。
   */
  constructor(options: BaseRendererRegistryOptions<TKey>) {
    this.normalizeDictionary = options.normalizeDictionary
    this.fallbackType = options.fallback?.initialKey
  }

  /**
   * 按描述对象注册渲染器，默认替换同名条目。
   *
   * @param type - 注册键。
   * @param renderer - 当前键对应的渲染器描述对象。
   * @param options - 同名条目的覆盖策略；`override: false` 时保留旧条目。
   *
   * @example
   * registry.register('input', { component: InputRenderer, transformProps })
   */
  register<TType extends TKey>(
    type: TType,
    renderer: TTypes[NoInfer<TType>]['descriptor'],
    options?: RegistryOptions
  ): void

  /**
   * 按裸组件或描述输入注册渲染器，默认替换同名条目。
   *
   * @param type - 注册键。
   * @param renderer - 裸组件或带显式配置字段的描述对象。
   * @param options - 同名条目的覆盖策略；`override: false` 时保留旧条目。
   *
   * @example
   * registry.register('input', InputRenderer)
   */
  register<TRenderer, TType extends TKey = TKey>(
    type: TType,
    renderer: RendererRegistrationInput<TRenderer, TTypes[NoInfer<TType>]['descriptor']>,
    options?: RegistryOptions
  ): void

  /**
   * 注册方法实现：所有重载输入统一交由 normalizeEntry 分派规范化。
   *
   * @param type - 注册键。
   * @param registration - 未收窄的裸组件或描述对象输入。
   * @param options - 同名条目的覆盖策略。
   */
  register(type: TKey, registration: unknown, options?: RegistryOptions): void {
    if (this.entries.has(type) && options?.override === false) {
      console.warn(`[schemx] 渲染器 "${type}" 已存在，跳过注册`)

      return
    }

    // 先完成规范化再写入，规范化抛错时保留旧条目且不通知。
    const entry = this.normalizeEntry(type, registration)

    this.entries.set(type, entry)
    this.notify()
  }

  /**
   * 批量注册描述对象，按键提供 Props 转换器的上下文类型。
   *
   * @param renderers - 注册键到描述对象的映射。
   *
   * @example
   * registry.registerAll({ input: { component: InputRenderer } })
   */
  registerAll<TRenderers extends RendererDescriptorMap<TKey, TTypes>>(
    renderers: RendererDescriptorMap<TKey, TTypes> &
      TRenderers &
      Record<Exclude<keyof TRenderers, TKey>, never>
  ): void

  /**
   * 原子提交混合的裸组件和描述对象，同名条目覆盖。
   *
   * @param renderers - 注册键到裸组件或描述对象的映射。
   *
   * @example
   * registry.registerAll({ input: InputRenderer, select: { component: SelectRenderer } })
   */
  registerAll<TRenderers extends Partial<Record<TKey, unknown>>>(
    renderers: TRenderers & {
      [TType in keyof TRenderers]: TType extends TKey
        ? RendererComponentOnly<TRenderers[TType]> | TTypes[TType]['descriptor']
        : never
    }
  ): void

  /**
   * 批量注册实现：公开重载已约束键属于 TKey，整批规范化成功后一次性写入并通知。
   *
   * @param renderers - 注册键到未收窄注册输入的映射。
   */
  registerAll(renderers: Record<string, unknown>): void {
    // Object.entries 将键拓宽为 string，公开重载已保证它们都属于 TKey。
    const inputs = Object.entries(renderers) as [TKey, unknown][]

    // 全部输入先完成规范化，避免中途抛错时提交部分条目。
    const nextEntries = inputs.map(
      ([type, registration]) => [type, this.normalizeEntry(type, registration)] as const
    )

    for (const [type, entry] of nextEntries) {
      this.entries.set(type, entry)
    }

    if (nextEntries.length > 0) {
      this.notify()
    }
  }

  /**
   * 精确读取条目；在响应式副作用中读取会追踪后续变更。
   *
   * @param type - 注册键。
   * @returns 已存储的条目，未注册时返回 undefined。
   */
  getEntry<TType extends TKey>(type: TType): TTypes[TType]['entry'] | undefined {
    return this.findEntry(type) as TTypes[TType]['entry'] | undefined
  }

  /**
   * 精确读取组件，不回退；在响应式副作用中读取会追踪后续变更。
   *
   * @param type - 注册键。
   * @returns 已注册的组件，未注册时返回 undefined。
   */
  get(type: TKey): unknown {
    return this.getEntry(type)?.component
  }

  /**
   * 检查指定键是否已注册；在响应式副作用中读取会追踪后续变更。
   *
   * @param type - 注册键。
   * @returns 已注册时返回 true。
   */
  has(type: TKey): boolean {
    void this.revision.value

    return this.entries.has(type)
  }

  /**
   * 移除注册条目；实际发生移除时通知一次。
   *
   * 若移除的是当前回退键且仍有剩余条目，自动切换为首个剩余键并发出警告；
   * 若移除后已无任何条目，保留原回退键不变。
   *
   * @param type - 待移除的注册键。
   * @returns 是否确实移除了条目。
   */
  unregister(type: TKey): boolean {
    if (!this.entries.delete(type)) {
      return false
    }

    if (type === this.fallbackType) {
      const firstKey = this.entries.keys().next().value

      if (firstKey !== undefined) {
        this.fallbackType = firstKey
        console.warn(`[schemx] 回退渲染器已移除，已自动重置为 "${firstKey}"`)
      }
    }

    // 条目与回退键均已更新后再统一通知，订阅者一次读取到一致状态。
    this.notify()

    return true
  }

  /**
   * 按注册顺序返回全部键；在响应式副作用中读取会追踪后续变更。
   *
   * @returns 当前注册键数组。
   */
  keys(): TKey[] {
    void this.revision.value

    return Array.from(this.entries.keys())
  }

  /**
   * 清空全部条目与回退键；实际清除状态（含仅有回退键）时通知一次。
   */
  clear(): void {
    if (this.entries.size === 0 && this.fallbackType === undefined) {
      return
    }

    this.entries.clear()
    this.fallbackType = undefined
    this.notify()
  }

  /**
   * 读取已注册条目数量；在响应式副作用中读取会追踪后续变更。
   *
   * @returns 当前条目数量。
   */
  size(): number {
    void this.revision.value

    return this.entries.size
  }

  /**
   * 读取当前生效条目：优先精确命中，未命中时按配置警告并回退到当前回退键。
   * 在响应式副作用中读取会追踪条目与回退键的后续变更。
   *
   * @param type - 待查找的注册键。
   * @param options - 未命中警告配置。
   * @returns 精确或回退命中的条目，均不存在时返回 undefined。
   */
  resolveEntry(type: TKey, options?: ResolveEntryOptions): TResolvedEntry | undefined {
    const entry = this.findEntry(type)

    if (entry !== undefined) {
      return entry as TResolvedEntry
    }

    if (options?.warn !== false) {
      console.warn(
        `[schemx] 未找到渲染器 "${type}"，回退到 "${String(this.fallbackType)}"`
      )
    }

    if (this.fallbackType === undefined) {
      return undefined
    }

    return this.findEntry(this.fallbackType) as TResolvedEntry | undefined
  }

  /**
   * 读取当前生效组件：优先精确命中，未命中时回退到当前回退键组件。
   * 在响应式副作用中读取会追踪条目与回退键的后续变更。
   *
   * @param type - 待查找的注册键。
   * @returns 精确或回退命中的组件，均不存在时返回 undefined。
   */
  resolve(type: TKey): unknown {
    return this.resolveEntry(type)?.component
  }

  /**
   * 将已注册的键设为回退；仅在回退键实际变化时通知订阅者。
   *
   * @param type - 待设为回退的注册键。
   */
  setFallback(type: TKey): void {
    if (!this.has(type)) {
      console.warn(`[schemx] 无法将未注册的渲染器 "${type}" 设为回退渲染器`)

      return
    }

    if (this.fallbackType !== type) {
      this.fallbackType = type
      this.notify()
    }
  }

  /**
   * 响应式读取当前回退键；在响应式副作用中读取会追踪后续变更。
   *
   * @returns 当前回退键，未设置时返回 undefined。
   */
  getFallback(): TKey | undefined {
    void this.revision.value

    return this.fallbackType
  }

  /**
   * 精确读取内部存储条目，并建立对变更版本的响应式依赖。
   *
   * @param type - 注册键。
   * @returns 内部存储的基座条目，未注册时返回 undefined。
   */
  private findEntry(type: TKey): StoredRenderer | undefined {
    void this.revision.value

    return this.entries.get(type)
  }

  /**
   * 将裸组件或描述对象规范化为存储条目。
   *
   * 仅含 `component` 而无显式配置字段的输入视为裸组件；
   * 显式带有 `transformProps` 或 `dictionary` 字段的输入按描述对象处理并丢弃未声明的附加属性。
   *
   * @param type - 注册键，用于错误与警告消息定位。
   * @param registration - 外部传入的原始注册输入。
   * @returns 规范化后的存储条目。
   * @throws TypeError `transformProps` 存在但非函数，或 `normalizeDictionary` 校验失败时抛出。
   */
  private normalizeEntry(type: TKey, registration: unknown): StoredRenderer {
    if (
      registration === null ||
      (typeof registration !== 'object' && typeof registration !== 'function') ||
      !('component' in registration) ||
      !RENDERER_DESCRIPTOR_OPTION_KEYS.some((key) => key in registration)
    ) {
      return { component: registration }
    }

    const descriptor = registration as Record<string, unknown>

    const { component, transformProps } = descriptor

    if (transformProps !== undefined && typeof transformProps !== 'function') {
      throw new TypeError(`[schemx] Renderer "${type}" 的 transformProps 必须为函数。`)
    }

    const dictionary = descriptor.dictionary

    return dictionary === undefined
      ? { component, transformProps }
      : {
          component,
          transformProps,
          dictionary: this.normalizeDictionary(type, dictionary),
        }
  }

  /**
   * 递增内部变更版本，使订阅了条目或回退读取的响应式副作用重新执行。
   */
  private notify(): void {
    this.revision.value = this.revision.peek() + 1
  }
}

/**
 * 创建独立的共享 Renderer 注册表（启用回退能力）。
 *
 * @typeParam TKey - 注册键类型。
 * @typeParam TTypes - 各键对应的描述与条目类型映射。
 * @typeParam TResolvedEntry - 回退解析对外声明的条目类型。
 * @param options - 字典规范化规则与回退初始配置。
 * @returns 带精确查询与回退操作的独立注册表实例。
 * @throws TypeError 注册或批量注册时 `transformProps` 非函数、字典规范化失败均可能抛错。
 *
 * @example
 * const registry = createBaseRendererRegistry({
 *   normalizeDictionary: (_type, value) => value,
 *   fallback: { initialKey: 'input' },
 * })
 */
export function createBaseRendererRegistry<
  TKey extends string,
  TTypes extends RendererTypes<TKey>,
  TResolvedEntry extends StoredRenderer,
>(
  options: BaseRendererRegistryOptions<TKey> & {
    fallback: { initialKey?: TKey | undefined }
  }
): RendererRegistryCore<TKey, TTypes> & RendererRegistryFallback<TKey, TResolvedEntry>

/**
 * 创建独立的共享 Renderer 注册表（纯精确查询，不启用回退）。
 *
 * @typeParam TKey - 注册键类型。
 * @typeParam TTypes - 各键对应的描述与条目类型映射。
 * @param options - 字典规范化规则，不提供回退配置。
 * @returns 仅提供精确注册与查询操作的独立注册表实例。
 *
 * @example
 * const registry = createBaseRendererRegistry<string>({
 *   normalizeDictionary: (_type, value) => value,
 * })
 */
export function createBaseRendererRegistry<
  TKey extends string,
  TTypes extends RendererTypes<TKey> = RendererTypes<TKey>,
>(
  options: BaseRendererRegistryOptions<TKey> & {
    fallback?: never
  }
): RendererRegistryCore<TKey, TTypes>

/**
 * 创建工厂实现：重载按是否传入 fallback 决定公开类型，运行时统一返回类实例。
 *
 * @param options - 字典规范化规则与可选回退配置。
 * @returns 共享注册表类实例。
 */
export function createBaseRendererRegistry<
  TKey extends string,
  TTypes extends RendererTypes<TKey>,
>(options: BaseRendererRegistryOptions<TKey>): RendererRegistryCore<TKey, TTypes> {
  return new BaseRendererRegistry<TKey, TTypes>(options)
}
