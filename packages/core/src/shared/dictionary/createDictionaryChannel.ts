import { batchUpdates, createSignal } from "../reactivity"

import type {
  DictionaryOptionsAction,
  DictionaryResult,
  DictionarySnapshot,
  DictionaryStatus,
} from "./types"
import type { Scheduler } from "../scheduler"
import type { Scope } from "../scope"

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
interface DictionaryChannelOptions<TResponse, TOption> {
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
   */
  prepareRequest(): DictionaryRequest<TResponse, TOption>
  /**
   * 远端请求失败后的额外重试次数，默认 0。
   */
  readonly retryCount?: number
  /**
   * 两次请求尝试的间隔，单位为毫秒，默认 1000。
   */
  readonly retryInterval?: number
}

/**
 * 字典刷新时的在途处理策略。
 */
interface DictionaryRefreshOptions {
  /**
   * 中止旧请求并启动新一轮。默认复用已有请求。
   */
  readonly replace?: boolean
}

/**
 * 可由字段或列持有的选项加载通道。
 * @typeParam TOption - 格式化后的选项类型。
 */
interface DictionaryChannel<TOption> {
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
interface ActiveRequest<TOption> {
  /**
   * 请求执行期间的中止控制器，执行结束后清空。
   */
  controller: AbortController | undefined
  /**
   * 并发调用共享的结算 Promise。
   */
  readonly promise: Promise<DictionaryResult<TOption>>
  /**
   * 提前结束调度器对本轮工作的跟踪。
   */
  readonly release?: () => void
}

/**
 * 默认重试间隔，单位为毫秒。
 */
const DEFAULT_RETRY_INTERVAL = 1000

/**
 * 把未知抛出值规范化为 Error。
 * @param cause - 捕获的异常。
 */
function toError(cause: unknown): Error {
  return cause instanceof Error ? cause : new Error(String(cause))
}

/**
 * 等待一次可被中止的重试间隔。
 * @param delay - 等待毫秒数。
 * @param signal - 当前请求信号。
 */
function waitForRetry(delay: number, signal: AbortSignal): Promise<void> {
  // resolve 和 reject 分别用于交付计时结束和取消结果。
  return new Promise((resolve, reject) => {
    // 定时结束时解除对信号的监听。
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort)
      resolve()
    }, delay)

    /**
     * 清除重试定时器并结束等待。
     */
    const onAbort = (): void => {
      clearTimeout(timer)
      reject(new Error("Dictionary request aborted"))
    }

    if (signal.aborted) {
      onAbort()

      return
    }

    signal.addEventListener("abort", onAbort, { once: true })
  })
}

/**
 * 提前释放调度器登记并中止仍在执行的远端工作。
 * @param request - 已失效的请求。
 */
function stopRequest<TOption>(request: ActiveRequest<TOption> | undefined): void {
  request?.release?.()
  request?.controller?.abort()
}

/**
 * 创建可复用选项、合并请求并隔离过期响应的字典通道。
 * @typeParam TResponse - 远端返回的原始响应。
 * @typeParam TOption - 格式化后的选项。
 * @param options - 通道作用域、调度器、请求工厂及重试策略。
 * @example
 * const channel = createDictionaryChannel({
 *   scope: createScope(),
 *   prepareRequest: () => ({ fetch: () => ["HZ"], format: (response) => response }),
 * })
 * await channel.load()
 * channel.dispose()
 */
export function createDictionaryChannel<TResponse, TOption>(
  options: DictionaryChannelOptions<TResponse, TOption>
): DictionaryChannel<TOption> {
  // 当前生效的选项，远端结果与本地修改共用此列表。
  const optionsSignal = createSignal<readonly TOption[]>([])

  // 独立的加载标记使视图只订阅所需状态。
  const loading = createSignal(false)

  // 最近一次请求的失败原因。
  const error = createSignal<Error | undefined>(undefined)

  // 当前请求状态。
  const status = createSignal<DictionaryStatus>("idle")

  // 远端成功提交的次数。
  const version = createSignal(0)

  // 唯一可以提交结果、且能被并发调用复用的请求。
  let active: ActiveRequest<TOption> | undefined

  /**
   * 读取当前选项。
   */
  const readOptions = (): readonly TOption[] => optionsSignal.value

  /**
   * 只读取加载标记。
   */
  const isLoading = (): boolean => loading.value

  /**
   * 读取单轮字典状态。
   */
  const snapshot = (): DictionarySnapshot<TOption> => ({
    options: optionsSignal.value,
    status: status.value,
    loading: loading.value,
    error: error.value,
    version: version.value,
  })

  /**
   * 结算为当前选项及成功版本。
   */
  const success = (): DictionaryResult<TOption> => ({
    ok: true,
    options: optionsSignal.value,
    version: version.value,
  })

  /**
   * 执行远端获取，重试沿用同一请求上下文。
   * @param request - 本轮捕获的请求行为。
   * @param signal - 本轮请求信号。
   */
  const fetchResponse = async (
    request: DictionaryRequest<TResponse, TOption>,
    signal: AbortSignal
  ): Promise<Awaited<TResponse>> => {
    // 本轮最多允许的额外重试次数和重试间隔。
    const retryCount = options.retryCount ?? 0

    const interval = options.retryInterval ?? DEFAULT_RETRY_INTERVAL

    // 重试耗尽时报告最近的一次失败。
    let lastError = new Error("Dictionary request failed")

    for (let attempt = 0; attempt <= retryCount; attempt++) {
      if (signal.aborted) {
        throw lastError
      }

      try {
        return await request.fetch(signal)
      } catch (cause) {
        lastError = toError(cause)

        if (attempt < retryCount && !signal.aborted) {
          await waitForRetry(interval, signal)
        }
      }
    }

    throw lastError
  }

  /**
   * 运行本轮请求并提交当前版本的结果。
   * @param current - 执行中的请求身份。
   * @param signal - 此轮在整个执行过程中使用的信号。
   */
  const run = async (
    current: ActiveRequest<TOption>,
    signal: AbortSignal
  ): Promise<DictionaryResult<TOption>> => {
    /**
     * 失效请求在执行回调以及提交状态前均可被识别。
     */
    const stale = (): boolean =>
      active !== current || signal.aborted || options.scope.disposed

    if (stale()) {
      return { ok: false, reason: "aborted" }
    }

    // 只在实际启动后捕获一次上下文，保留准备失败时的 Promise 拒绝语义。
    const request = options.prepareRequest()

    try {
      if (stale()) {
        return { ok: false, reason: "aborted" }
      }

      // shouldFetch 可能同步调用取消或替换，执行后需复核身份。
      const shouldFetch = request.shouldFetch?.() ?? true

      if (stale()) {
        return { ok: false, reason: "aborted" }
      }

      if (!shouldFetch) {
        batchUpdates(() => {
          optionsSignal.value = []
          error.value = undefined
          status.value = "success"
          loading.value = false
        })

        return success()
      }

      batchUpdates(() => {
        loading.value = true
        status.value = "loading"
        error.value = undefined
      })

      if (stale()) {
        return { ok: false, reason: "aborted" }
      }

      // 等待原始响应后才进入格式化。
      const response = await fetchResponse(request, signal)

      if (stale()) {
        return { ok: false, reason: "aborted" }
      }

      // 异步格式化与网络请求一样可能在被替换后才完成。
      const formatted = await request.format(response)

      if (stale()) {
        return { ok: false, reason: "aborted" }
      }

      if (!Array.isArray(formatted)) {
        throw new Error("[schemx] Dictionary formatter must return an array.")
      }

      batchUpdates(() => {
        optionsSignal.value = formatted
        version.value += 1
        loading.value = false
        status.value = "success"
      })

      if (stale()) {
        return { ok: false, reason: "aborted" }
      }

      request.onSuccess?.(formatted)

      return success()
    } catch (cause) {
      if (stale()) {
        return { ok: false, reason: "aborted" }
      }

      // 错误对象同时用于状态、回调和请求结果。
      const normalized = toError(cause)

      batchUpdates(() => {
        error.value = normalized
        optionsSignal.value = []
        loading.value = false
        status.value = "failed"
      })

      if (!stale()) {
        request.onError?.(normalized)
      }

      return { ok: false, reason: "failed", error: normalized }
    } finally {
      current.controller = undefined
    }
  }

  /**
   * 发布新一轮请求，或复用在途 Promise。
   * @param refreshOptions - 是否替换已有请求。
   */
  const refresh = (
    refreshOptions: DictionaryRefreshOptions = {}
  ): Promise<DictionaryResult<TOption>> => {
    if (options.scope.disposed) {
      return Promise.resolve({ ok: false, reason: "disposed" })
    }

    // 替换前保留旧资源，便于在新请求发布后再释放。
    const previous = active

    if (previous && !refreshOptions.replace) {
      return previous.promise
    }

    // 新请求拥有独立的取消域与结果。
    const controller = new AbortController()

    // 创建 Promise 时先保留启动函数，发布请求身份后再执行用户代码。
    let start = (): void => {}

    // resolve 和 reject 用于交付本轮请求的执行结果。
    const promise = new Promise<DictionaryResult<TOption>>((resolve, reject) => {
      start = () => {
        void run(current, controller.signal).then(resolve, reject)
      }
    }).finally(() => {
      if (active === current) {
        active = undefined
      }
    })

    // 先跟踪新请求再释放旧登记，等待者不会观察到两轮之间的空隙。
    const current: ActiveRequest<TOption> = {
      controller,
      promise,
      release: options.scheduler?.trackCancellable(promise).cancel,
    }

    active = current
    stopRequest(previous)
    start()

    return promise
  }

  /**
   * 复用在途请求或已成功加载的列表。
   */
  const load = (): Promise<DictionaryResult<TOption>> => {
    if (options.scope.disposed) {
      return Promise.resolve({ ok: false, reason: "disposed" })
    }

    if (active) {
      return active.promise
    }

    if (status.peek() === "success") {
      return Promise.resolve(success())
    }

    return refresh()
  }

  /**
   * 先清除旧请求的身份与加载状态，再触发可以同步重入的取消监听器。
   */
  const cancel = (): void => {
    // 仅清理进入本次取消时正在运行的请求。
    const previous = active

    active = undefined

    try {
      batchUpdates(() => {
        loading.value = false
        status.value =
          version.peek() > 0 || optionsSignal.peek().length > 0 ? "success" : "idle"
      })
    } finally {
      stopRequest(previous)
    }
  }

  /**
   * 同步写入选项并保留在途请求。
   * @param action - 替换列表或选项 updater。
   */
  const setOptions = (action: DictionaryOptionsAction<TOption>): void => {
    // updater 抛错时保持原有选项。
    const next = typeof action === "function" ? action(optionsSignal.peek()) : action

    batchUpdates(() => {
      optionsSignal.value = next
      error.value = undefined

      if (!loading.peek()) {
        status.value = "success"
      }
    })
  }

  // 作用域进入释放状态后，回调重入也不能创建新任务。
  options.scope.add(() => {
    // 先解绑身份，再释放调度器登记和中止远端调用。
    const previous = active

    active = undefined
    stopRequest(previous)
  })

  return {
    options: readOptions,
    isLoading,
    snapshot,
    load,
    refresh,
    cancel,
    setOptions,
    dispose: options.scope.dispose,
  }
}
