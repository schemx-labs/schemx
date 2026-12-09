import { createDictionaryChannel } from "../../shared/dictionary/createDictionaryChannel"
import { createScope } from "../../shared/scope"

import { isTableDictionaryOption } from "./options"

import type {
  ColumnDictionaryChannel,
  TableDictionaryConfig,
  TableDictionaryContext,
  TableDictionaryOption,
} from "./types"

/**
 * 记录列字典的通知回调异常。
 * @param error - 回调抛出的异常或 Promise 拒绝原因。
 */
function reportCallbackError(error: unknown): void {
  console.error("[schemx] Table dictionary callback failed.", error)
}

/**
 * 创建列版本拥有的字典通道。
 * @param key - 该列的唯一标识。
 * @param config - 该版本的列字典配置。
 * @example
 * const dictionary = createColumnDictionaryChannel("status", { api: () => [] })
 */
export function createColumnDictionaryChannel(
  key: string,
  config: TableDictionaryConfig
): ColumnDictionaryChannel {
  // 列通道保留最近一次成功的选项，包括刷新失败时。
  const channel = createDictionaryChannel<unknown, TableDictionaryOption>({
    scope: createScope(),
    retryCount: config.retryCount,
    retryInterval: config.retryInterval,
    retainOptionsOnFailure: true,
    settleOnAbort: true,
    // signal 随同一轮请求及其重试传给业务回调。
    prepareRequest: (signal) => {
      // 回调共享列标识及本轮请求的中止信号。
      const context: TableDictionaryContext = { columnKey: key, signal }

      return {
        fetch: () => config.api(context),
        // response 是 API 完成后的原始响应。
        format: async (response) => {
          // API 直出和 formatter 输出都属于外部数据。
          const result: unknown = config.formatter
            ? await config.formatter(response, context)
            : response

          if (!Array.isArray(result)) {
            throw new TypeError("[schemx] Table dictionary must return an options array.")
          }

          // 逐项检查并将合格选项写入通道独立持有的列表。
          const candidates: readonly unknown[] = result

          const options: TableDictionaryOption[] = []

          for (const [index, option] of candidates.entries()) {
            if (!isTableDictionaryOption(option)) {
              throw new TypeError(
                `[schemx] Invalid table dictionary option at index ${index}.`
              )
            }

            options.push(option)
          }

          return options
        },
        // options 是刚写入通道的标准选项，通知异常与字典加载结果隔离。
        onSuccess: async (options) => {
          try {
            await config.onSuccess?.([...options], context)
          } catch (error) {
            reportCallbackError(error)
          }
        },
        // error 是请求或格式化的最终失败原因。
        onError: (error) => {
          void Promise.resolve(config.onError?.(error, context)).catch(
            reportCallbackError
          )
        },
      }
    },
  })

  /**
   * 自动发起加载，业务回调抛出的异常通过日志保留。
   */
  const start = (): void => {
    if (config.immediate !== false) {
      void channel.load().catch(reportCallbackError)
    }
  }

  return { ...channel, start }
}
