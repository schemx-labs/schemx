import { batchUpdates, createSignal } from '../reactivity'

import type {
  ActiveRequest,
  DictionaryChannel,
  DictionaryChannelOptions,
  DictionaryOptionsAction,
  DictionaryRefreshOptions,
  DictionaryRequest,
  DictionaryResult,
  DictionarySnapshot,
  DictionaryStatus,
} from './types'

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
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, delay)

    /**
     * 清除重试定时器并结束等待。
     */
    const onAbort = (): void => {
      clearTimeout(timer)
      reject(new Error('Dictionary request aborted'))
    }

    if (signal.aborted) {
      onAbort()

      return
    }

    signal.addEventListener('abort', onAbort, { once: true })
  })
}

/**
 * 释放调度器登记、结算调用方并通知业务请求中止。
 * @param request - 已失效的请求。
 */
function stopRequest<TOption>(request: ActiveRequest<TOption> | undefined): void {
  request?.release?.()

  if (request?.controller) {
    request.settleAborted?.()
    request.controller.abort()
  }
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
  const status = createSignal<DictionaryStatus>('idle')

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
    let lastError = new Error('Dictionary request failed')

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
      return { ok: false, reason: 'aborted' }
    }

    // 只在实际启动后捕获一次上下文，保留准备失败时的 Promise 拒绝语义。
    const request = options.prepareRequest(signal)

    try {
      if (stale()) {
        return { ok: false, reason: 'aborted' }
      }

      // shouldFetch 可能同步调用取消或替换，执行后需复核身份。
      const shouldFetch = request.shouldFetch?.() ?? true

      if (stale()) {
        return { ok: false, reason: 'aborted' }
      }

      if (!shouldFetch) {
        batchUpdates(() => {
          optionsSignal.value = []
          error.value = undefined
          status.value = 'success'
          loading.value = false
        })

        return success()
      }

      batchUpdates(() => {
        loading.value = true
        status.value = 'loading'
        error.value = undefined
      })

      if (stale()) {
        return { ok: false, reason: 'aborted' }
      }

      // 等待原始响应后才进入格式化。
      const response = await fetchResponse(request, signal)

      if (stale()) {
        return { ok: false, reason: 'aborted' }
      }

      // 异步格式化与网络请求一样可能在被替换后才完成。
      const formatted = await request.format(response)

      if (stale()) {
        return { ok: false, reason: 'aborted' }
      }

      if (!Array.isArray(formatted)) {
        throw new Error('[schemx] Dictionary formatter must return an array.')
      }

      batchUpdates(() => {
        optionsSignal.value = formatted
        version.value += 1
        loading.value = false
        status.value = 'success'
      })

      if (stale()) {
        return { ok: false, reason: 'aborted' }
      }

      request.onSuccess?.(formatted)

      return success()
    } catch (cause) {
      if (stale()) {
        return { ok: false, reason: 'aborted' }
      }

      // 错误对象同时用于状态、回调和请求结果。
      const normalized = toError(cause)

      batchUpdates(() => {
        error.value = normalized

        if (!options.retainOptionsOnFailure) {
          optionsSignal.value = []
        }

        loading.value = false
        status.value = 'failed'
      })

      if (!stale()) {
        request.onError?.(normalized)
      }

      return { ok: false, reason: 'failed', error: normalized }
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
      return Promise.resolve({ ok: false, reason: 'disposed' })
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

    // 业务请求可能忽略中止信号，对外结果可独立结算。
    let settleAborted = (): void => {}

    // resolve 和 reject 用于交付本轮请求的执行结果。
    const promise = new Promise<DictionaryResult<TOption>>((resolve, reject) => {
      settleAborted = () => resolve({ ok: false, reason: 'aborted' })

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
      settleAborted: options.settleOnAbort ? settleAborted : undefined,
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
      return Promise.resolve({ ok: false, reason: 'disposed' })
    }

    if (active) {
      return active.promise
    }

    if (status.peek() === 'success') {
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
          version.peek() > 0 || optionsSignal.peek().length > 0 ? 'success' : 'idle'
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
    const next = typeof action === 'function' ? action(optionsSignal.peek()) : action

    batchUpdates(() => {
      optionsSignal.value = next
      error.value = undefined

      if (!loading.peek()) {
        status.value = 'success'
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
