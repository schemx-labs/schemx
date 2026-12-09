import { batchUpdates, createSignal } from "../reactivity"

import { normalizeRenderer } from "./rendererDescriptor"

import type { RendererEntry } from "./rendererDescriptor"
import type { RegistryOptions } from "./types"

/**
 * 管理独立注册表的条目、回退和响应式变更。
 * @typeParam TKey - 调用方接受的组件键。
 * @typeParam TProps - 组件接收的 Props。
 * @typeParam TContext - 调用 Props 转换器的上下文。
 */
class BaseRendererRegistry<TKey extends string, TProps, TContext> {
  /**
   * 按注册顺序保存组件条目。
   */
  private readonly entries = new Map<TKey, RendererEntry<unknown, TProps, TContext>>()

  /**
   * 供条目订阅者追踪的注册版本。
   */
  private readonly revision = createSignal(0)

  /**
   * 创建独立注册表。
   * @param fallbackType - 未命中时尝试查找的组件键。
   */
  constructor(private fallbackType?: TKey) {}

  /**
   * 注册条目，默认替换同名条目。
   * @param type - 组件键。
   * @param registration - 组件的注册输入。
   * @param options - 同名条目的覆盖策略。
   * @example registry.register("text", TextCell)
   */
  register(type: TKey, registration: unknown, options?: RegistryOptions): void {
    if (this.entries.has(type) && options?.override === false) {
      console.warn(`[schemx] 渲染器 "${type}" 已存在，跳过注册`)

      return
    }

    this.entries.set(type, normalizeRenderer<unknown, TProps, TContext>(registration))
    this.notify()
  }

  /**
   * 全部条目完成规范化后，一次性写入并通知订阅者。
   * @param registrations - 组件键到注册输入的映射。
   * @example registry.registerAll({ text: TextCell, badge: BadgeCell })
   */
  registerAll(registrations: Record<string, unknown>): void {
    // 公开注册接口约束映射的组件键，Object.entries 会将其拓宽为 string。
    const inputs = Object.entries(registrations) as [TKey, unknown][]

    // 整批规范化成功后再写入，避免提交部分条目。
    const entries = inputs.map(
      ([type, registration]) =>
        [type, normalizeRenderer<unknown, TProps, TContext>(registration)] as const
    )

    for (const [type, entry] of entries) {
      this.entries.set(type, entry)
    }

    if (entries.length > 0) {
      this.notify()
    }
  }

  /**
   * 精确查询条目并追踪后续注册变更。
   * @param type - 组件键。
   * @example const entry = registry.getEntry("text")
   */
  getEntry(type: TKey): RendererEntry<unknown, TProps, TContext> | undefined {
    void this.revision.value

    return this.entries.get(type)
  }

  /**
   * 精确读取当前组件，未命中时返回 undefined。
   * @param type - 组件键。
   * @example const component = registry.get("text")
   */
  get(type: TKey): unknown {
    return this.entries.get(type)?.component
  }

  /**
   * 读取指定组件，未命中时使用注册表的回退类型。
   * @param type - 待查找的组件键。
   * @example const component = registry.resolve("text")
   */
  resolve(type: TKey): unknown {
    return this.resolveEntry(type)?.component
  }

  /**
   * 读取指定条目，未命中时记录警告并尝试回退。
   * @param type - 待查找的组件键。
   * @example const entry = registry.resolveEntry("text")
   */
  resolveEntry(type: TKey): RendererEntry<unknown, TProps, TContext> | undefined {
    // 精确命中时直接返回已规范化的组件条目。
    const entry = this.entries.get(type)

    if (entry) {
      return entry
    }

    console.warn(`[schemx] 未找到渲染器 "${type}"，回退到 "${this.fallbackType}"`)

    return this.fallbackType ? this.entries.get(this.fallbackType) : undefined
  }

  /**
   * 检查指定组件键是否已注册。
   * @param type - 组件键。
   * @example const registered = registry.has("text")
   */
  has(type: TKey): boolean {
    return this.entries.has(type)
  }

  /**
   * 移除注册条目，返回是否确实发生移除。
   * @param type - 待移除的组件键。
   * @example registry.unregister("text")
   */
  unregister(type: TKey): boolean {
    if (!this.entries.delete(type)) {
      return false
    }

    batchUpdates(() => {
      if (type === this.fallbackType) {
        // 注册顺序中的首个剩余组件作为新回退项。
        const firstKey = this.entries.keys().next().value

        if (firstKey) {
          console.warn(`[schemx] 回退渲染器已移除，已自动重置为 "${String(firstKey)}"`)

          this.fallbackType = firstKey
        }
      }

      this.notify()
    })

    return true
  }

  /**
   * 按注册顺序返回组件键。
   * @example const firstKey = registry.keys()[0]
   */
  keys(): TKey[] {
    return Array.from(this.entries.keys())
  }

  /**
   * 将已注册的组件设置为回退项。
   * @param type - 已注册的组件键。
   * @example registry.setFallback("text")
   */
  setFallback(type: TKey): void {
    if (!this.entries.has(type)) {
      console.warn(`[schemx] 无法将未注册的渲染器 "${type}" 设为回退渲染器`)

      return
    }

    this.fallbackType = type
  }

  /**
   * 获取当前回退组件键。
   * @example const fallback = registry.getFallback()
   */
  getFallback(): TKey | undefined {
    return this.fallbackType
  }

  /**
   * 清空现有条目和回退配置。
   * @example registry.clear()
   */
  clear(): void {
    this.fallbackType = undefined

    if (this.entries.size > 0) {
      this.entries.clear()
      this.notify()
    }
  }

  /**
   * 读取已注册组件的数量。
   * @example const count = registry.size()
   */
  size(): number {
    return this.entries.size
  }

  /**
   * 发布条目变更。
   */
  private notify(): void {
    this.revision.value = this.revision.peek() + 1
  }
}

/**
 * 创建供 Form 或 Table 扩展的独立渲染器注册表。
 * @typeParam TKey - 调用方接受的组件键。
 * @typeParam TProps - 组件接收的 Props。
 * @typeParam TContext - 调用 Props 转换器的上下文。
 * @param fallbackType - 未命中时尝试查找的组件键。
 * @example
 * const registry = createBaseRendererRegistry<string, object, unknown>("text")
 * registry.register("text", TextCell)
 */
export function createBaseRendererRegistry<TKey extends string, TProps, TContext>(
  fallbackType?: NoInfer<TKey>
): BaseRendererRegistry<TKey, TProps, TContext> {
  return new BaseRendererRegistry(fallbackType)
}
