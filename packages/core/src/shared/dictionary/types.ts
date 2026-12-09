import type { RESERVED_TARGETS } from "./target"
import type { Values } from "../path/types"
import type { SchemxRendererDefinition } from "../registry/rendererDefinition"
import type { Scheduler } from "../scheduler"
import type { Scope } from "../scope"

/**
 * 将后端选项字段映射为 `label`、`value`、`children` 和 `disabled`，保留原字段。
 */
export interface DictionaryKeyMap {
  /**
   * 显示文本字段名，例如 `name`。
   */
  readonly labelKey?: string
  /**
   * 选项值字段名，例如 `code`。
   */
  readonly valueKey?: string
  /**
   * 子选项字段名，声明时递归映射子节点。
   */
  readonly childrenKey?: string
  /**
   * 禁用状态字段名，例如 `forbidden`。
   */
  readonly disabledKey?: string
}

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
 * 字典当前请求状态。成功状态也涵盖本地写入和按条件跳过请求。
 */
export type DictionaryStatus = "idle" | "loading" | "success" | "failed"

/**
 * 同一轮读取到的选项和请求状态。
 * @typeParam TOption - 格式化后的选项类型。
 */
export interface DictionarySnapshot<TOption> {
  /**
   * 当前生效的选项。
   */
  readonly options: readonly TOption[]
  /**
   * 当前请求状态。
   */
  readonly status: DictionaryStatus
  /**
   * 当前是否有请求正在加载或格式化。
   */
  readonly loading: boolean
  /**
   * 最近一次请求的错误。
   */
  readonly error: Error | undefined
  /**
   * 远端成功提交次数。
   */
  readonly version: number
}

/**
 * 一次加载、刷新或取消的结算结果。
 * @typeParam TOption - 格式化后的选项类型。
 */
export type DictionaryResult<TOption> =
  | {
      /**
       * 请求成功、复用已加载结果或按条件跳过。
       */
      readonly ok: true
      /**
       * 请求结算时的选项。
       */
      readonly options: readonly TOption[]
      /**
       * 请求结算时的成功版本。
       */
      readonly version: number
    }
  | {
      /**
       * 请求未产出成功结果。
       */
      readonly ok: false
      /**
       * 已释放通道拒绝新请求。在途请求失效时报告中止。
       */
      readonly reason: "disposed" | "aborted" | "failed"
      /**
       * 请求失败时的规范化错误。
       */
      readonly error?: Error
    }

/**
 * 本地选项的替换值或更新函数。
 * @typeParam TOption - 格式化后的选项类型。
 * @param options - 当前的只读选项列表。
 */
export type DictionaryOptionsAction<TOption> =
  readonly TOption[] | ((options: readonly TOption[]) => readonly TOption[])

/**
 * 同一轮加载及重试共用的请求行为。调用方可在这些函数中捕获本轮上下文。
 * @typeParam TResponse - 远端返回的原始响应。
 * @typeParam TOption - 格式化后的选项。
 */
export interface DictionaryRequest<TResponse, TOption> {
  /**
   * 决定本轮是否加载。跳过时清空选项并保留已有版本。
   */
  shouldFetch?(): boolean
  /**
   * 读取远端数据。
   * @param signal - 本轮请求和重试共用的取消信号。
   */
  fetch(signal: AbortSignal): TResponse | Promise<TResponse>
  /**
   * 将远端响应转换为选项。
   * @param response - 已完成的远端响应。
   */
  format(response: Awaited<TResponse>): TOption[] | Promise<TOption[]>
  /**
   * 成功提交选项后通知调用方。
   * @param options - 本轮提交的选项。
   */
  onSuccess?(options: TOption[]): void
  /**
   * 失败状态提交后通知调用方。
   * @param error - 本轮失败原因。
   */
  onError?(error: Error): void
}

/**
 * 共享字典通道的资源和加载配置。
 * @typeParam TResponse - 远端返回的原始响应。
 * @typeParam TOption - 格式化后的选项。
 */
export interface DictionaryChannelOptions<TResponse, TOption> {
  /**
   * 专属于该字典版本的作用域，释放通道时一起释放。
   */
  readonly scope: Scope
  /**
   * 可选的逻辑任务跟踪，使请求参与所属运行时的完成等待。
   */
  readonly scheduler?: Pick<Scheduler, "trackCancellable">
  /**
   * 每轮实际加载调用一次，用于捕获请求、格式化及回调所需的上下文。
   * @param signal - 本轮请求共用的取消信号。
   */
  prepareRequest(signal: AbortSignal): DictionaryRequest<TResponse, TOption>
  /**
   * 远端请求失败后的额外重试次数，默认 0。
   */
  readonly retryCount?: number
  /**
   * 两次请求尝试的间隔，单位为毫秒，默认 1000。
   */
  readonly retryInterval?: number
  /**
   * API 或格式化失败时保留当前选项，默认清空。
   */
  readonly retainOptionsOnFailure?: boolean
  /**
   * 请求取消时立即结算调用方，默认等待业务请求结束。
   */
  readonly settleOnAbort?: boolean
}

/**
 * 字典刷新时的在途处理策略。
 */
export interface DictionaryRefreshOptions {
  /**
   * 中止旧请求并启动新一轮。默认复用已有请求。
   */
  readonly replace?: boolean
}

/**
 * 可由字段或列持有的选项加载通道。
 * @typeParam TOption - 格式化后的选项类型。
 */
export interface DictionaryChannel<TOption> {
  /**
   * 读取当前选项。
   * @example channel.options()
   */
  options(): readonly TOption[]
  /**
   * 仅读取请求加载标记。
   * @example channel.isLoading()
   */
  isLoading(): boolean
  /**
   * 读取当前请求和选项快照。
   * @example channel.snapshot()
   */
  snapshot(): DictionarySnapshot<TOption>
  /**
   * 复用在途请求、成功结果，或按需启动请求。
   * @example await channel.load()
   */
  load(): Promise<DictionaryResult<TOption>>
  /**
   * 重新拉取选项，默认与在途刷新合并。
   * @param options - 在途请求的处理策略。
   * @example await channel.refresh({ replace: true })
   */
  refresh(options?: DictionaryRefreshOptions): Promise<DictionaryResult<TOption>>
  /**
   * 取消在途工作并保留当前选项。
   * @example channel.cancel()
   */
  cancel(): void
  /**
   * 写入本地选项，允许后续成功响应整体覆盖。
   * @param action - 替换列表或以当前列表为输入的 updater。
   * @example channel.setOptions([])
   */
  setOptions(action: DictionaryOptionsAction<TOption>): void
  /**
   * 释放字典的作用域并中止在途请求。
   * @example channel.dispose()
   */
  dispose(): void
}

/**
 * 当前可复用的请求及其取消资源。以对象身份判定请求是否仍有效。
 * @typeParam TOption - 格式化后的选项类型。
 */
export interface ActiveRequest<TOption> {
  /**
   * 请求执行期间的中止控制器，执行结束后清空。
   */
  controller: AbortController | undefined
  /**
   * 并发调用共享的结算 Promise。
   */
  readonly promise: Promise<DictionaryResult<TOption>>
  /**
   * 立即以中止结果结算等待本轮请求的调用方。
   */
  readonly settleAborted?: () => void
  /**
   * 提前结束调度器对本轮工作的跟踪。
   */
  readonly release?: () => void
}
