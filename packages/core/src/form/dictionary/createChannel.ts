/**
 * 字段字典适配层，管理表单上下文、字段依赖和首次加载策略。
 *
 * @module core/form/dictionary/createChannel
 */

import { createDictionaryChannel } from "../../shared/dictionary/createDictionaryChannel"
import { normalizeDictionaryOptions } from "../../shared/dictionary/normalizeOptions"
import { resolveDictionaryTarget } from "../../shared/dictionary/target"
import { runSignalUntracked } from "../../shared/reactivity"

import type {
  FieldDictionaryChannel,
  FieldDictionaryResult,
  SchemxDictionary,
} from "./types"
import type { DictionaryRequest } from "../../shared/dictionary/createDictionaryChannel"
import type { Scheduler } from "../../shared/scheduler"
import type { Scope } from "../../shared/scope"
import type { NamePath, SchemxInstance, Values } from "../types"

/**
 * 字段字典装配参数。
 * @typeParam TValues - 表单值类型。
 */
export interface FieldDictionaryChannelOptions<TValues extends Values = Values> {
  /**
   * 字典独占的节点子作用域，释放时同步清理请求与依赖监听。
   */
  scope: Scope
  /**
   * 将请求纳入 Core 的异步完成边界。
   */
  scheduler?: Scheduler
  /**
   * 读取字段当前路径，改名后自动跟随。
   */
  getName: () => NamePath<TValues>
  /**
   * 当前字段字典版本的配置。
   */
  config: SchemxDictionary<TValues>
  /**
   * 读取表单实例，用于获取值、监听依赖及清值。
   */
  getForm: () => SchemxInstance<TValues>
}

/**
 * 将表单字段的字典配置适配到共享字典通道。
 * @typeParam TValues - 表单值类型。
 * @param options - 字段路径、表单实例、字典配置和生命周期。
 * @example createFieldDictionaryChannel({ scope, getName: () => "city", config: { api: () => ["HZ"] }, getForm: () => form })
 */
export function createFieldDictionaryChannel<TValues extends Values = Values>(
  options: FieldDictionaryChannelOptions<TValues>
): FieldDictionaryChannel {
  // scope 约束字段资源，config 提供本版本的业务行为。
  const { config, scope } = options

  // 同一字典版本只安装一次依赖监听。
  let dependencyDispose: (() => void) | undefined

  /**
   * 按声明的字段路径监听值变化，并在替换请求前执行依赖回调和可选清值。
   */
  const ensureDependencyWatch = (): void => {
    if (dependencyDispose || !config.dependsOn?.length) {
      return
    }

    // 监听和联动发生在当前表单。
    const form = options.getForm()

    // 首次执行只记录依赖基线。
    let previous: readonly unknown[] | undefined

    // 订阅仅追踪显式声明的字段路径。
    const dispose = form.effect(() => {
      // 本轮依赖路径及其当前值。
      const next = config.dependsOn?.map((path) => form.getFieldValue(path)) ?? []

      if (!previous) {
        previous = next

        return
      }

      // 按依赖顺序比较值，与既有字典的联动语义保持一致。
      const changed =
        previous.length !== next.length ||
        previous.some((value, index) => !Object.is(value, next[index]))

      if (!changed) {
        return
      }

      previous = next

      runSignalUntracked(() => {
        config.onDepsChange?.(form.getFieldsSnapshot(), form)

        if (config.resetOnDepsChange) {
          form.setFieldValue(options.getName(), undefined)
        }

        void channel.refresh({ replace: true })
      })
    })

    dependencyDispose = dispose
    scope.add(dispose)
  }

  /**
   * 为本轮加载及重试捕获同一份表单快照。
   */
  const prepareRequest = (): DictionaryRequest<unknown, unknown> => {
    // 手动加载可能发生在首次调度启动之前。
    ensureDependencyWatch()

    // 供本轮业务回调使用的表单实例与值快照。
    const form = options.getForm()

    const values = form.getFieldsSnapshot()

    return {
      shouldFetch: () => config.shouldFetch?.(values) ?? true,
      // signal 是本轮共享通道提供的取消信号。
      fetch: (signal) => config.api(values, form, signal),
      // response 是 API 已完成的原始响应。
      format: (response) =>
        typeof config.formatter === "function"
          ? config.formatter(response, form)
          : normalizeDictionaryOptions(response, config.keys),
      // loadedOptions 是刚成功提交的选项。
      onSuccess: (loadedOptions) => config.onSuccess?.(loadedOptions, form),
      // cause 是刚提交到字典失败状态的错误。
      onError: (cause) => config.onError?.(cause, form),
    }
  }

  // 共享通道负责管理选项、请求状态和中止。
  const channel = createDictionaryChannel({
    scope,
    scheduler: options.scheduler,
    prepareRequest,
    retryCount: config.retryCount,
    retryInterval: config.retryInterval,
  })

  // 每个配置版本只处理一次自动加载。
  let started = false

  /**
   * 在字段挂载后的调度阶段安装监听并按配置加载。
   */
  const start = (): void => {
    if (started || scope.disposed) {
      return
    }

    started = true
    ensureDependencyWatch()

    if (config.immediate !== false) {
      void channel.load()
    }
  }

  /**
   * 按字段公开契约刷新，并复用同一通道的在途请求。
   */
  const refresh = (): Promise<FieldDictionaryResult> => channel.refresh()

  return {
    ...channel,
    start,
    refresh,
    targetKey: resolveDictionaryTarget(config.targetKey),
  }
}
