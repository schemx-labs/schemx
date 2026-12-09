import { batchUpdates } from "../../shared/reactivity"

import { createColumnDictionaryChannel } from "./createChannel"

import type { ColumnDictionaryChannel, TableDictionaryInput } from "./types"
import type { Values } from "../../shared/path/types"
import type { ResolvedLeafColumn } from "../columns/resolveColumnSchemas"

/**
 * 列的当前配置引用及其请求通道。
 */
interface ColumnDictionaryBinding {
  /**
   * 用于判断下一版列是否可以复用该通道。
   */
  readonly input: TableDictionaryInput
  /**
   * 该配置版本拥有的通道。
   */
  readonly channel: ColumnDictionaryChannel
}

/**
 * 判断列字典的请求配置是否可复用。只变更注入目标时沿用通道。
 * @param previous - 上一版列字典配置。
 * @param next - 下一版列字典配置。
 */
function canReuseChannel(
  previous: TableDictionaryInput,
  next: TableDictionaryInput
): boolean {
  if (previous === next) {
    return true
  }

  return (
    typeof previous === "object" &&
    typeof next === "object" &&
    previous.targetKey !== next.targetKey &&
    previous.api === next.api &&
    previous.formatter === next.formatter &&
    previous.immediate === next.immediate &&
    previous.retryCount === next.retryCount &&
    previous.retryInterval === next.retryInterval &&
    previous.onSuccess === next.onSuccess &&
    previous.onError === next.onError
  )
}

/**
 * 每张表独立持有的列字典资源。
 * @typeParam TRow - 行数据类型。
 */
interface ColumnDictionaryChannels<TRow extends Values> {
  /**
   * 更新已校验列的通道，并在发布列树后释放旧通道和启动新通道。
   * @param leaves - 下一版列树的叶子。
   * @param publishColumns - 发布同一版列树的同步操作。
   */
  reconcile(leaves: readonly ResolvedLeafColumn<TRow>[], publishColumns: () => void): void
  /**
   * 读取当前列字典通道。
   * @param key - 已解析的列标识。
   */
  getChannel(key: string): ColumnDictionaryChannel | undefined
  /**
   * 取消全部列请求，已提交的选项仍可供最终的列快照读取。
   */
  dispose(): void
}

/**
 * 为一个表格管理可按列标识及配置引用复用的字典通道。
 * @typeParam TRow - 行数据类型。
 * @example
 * const dictionary = createColumnDictionaryChannels<{ status: string }>()
 */
export function createColumnDictionaryChannels<
  TRow extends Values,
>(): ColumnDictionaryChannels<TRow> {
  // 列视图和实例命令读取同一版通道绑定。
  let bindings = new Map<string, ColumnDictionaryBinding>()

  /**
   * 将新通道和列树一并发布，再运行可能同步进入实例 API 的取消及加载回调。
   * @param leaves - 已通过校验的叶子列。
   * @param publishColumns - 提交与这些叶子对应的列树。
   */
  const reconcile = (
    leaves: readonly ResolvedLeafColumn<TRow>[],
    publishColumns: () => void
  ): void => {
    // 保留进入本轮提交时的绑定，取消回调可能再次提交列树。
    const previous = bindings

    // 仅登记配置开启字典的列。
    const next = new Map<string, ColumnDictionaryBinding>()

    // 复用的通道继续使用已有请求和结果，只启动本轮新建的通道。
    const added: ColumnDictionaryChannel[] = []

    for (const { key, schema } of leaves) {
      // 函数简写仍以原函数作为配置身份。
      const input = schema.dict

      if (!input) {
        continue
      }

      // 同一列跨组移动时沿用原通道。
      const existing = previous.get(key)

      if (existing && canReuseChannel(existing.input, input)) {
        next.set(key, { input, channel: existing.channel })

        continue
      }

      // 为本配置版本创建通道，待列树提交后启动。
      const channel = createColumnDictionaryChannel(
        key,
        typeof input === "function" ? { api: input } : input
      )

      next.set(key, { input, channel })
      added.push(channel)
    }

    try {
      batchUpdates(() => {
        bindings = next
        publishColumns()

        for (const [key, binding] of previous) {
          if (next.get(key)?.channel !== binding.channel) {
            binding.channel.dispose()
          }
        }
      })
    } finally {
      // 视图订阅者抛错时列已提交。重入中被移除的新通道会自行跳过启动。
      for (const channel of added) {
        channel.start()
      }
    }
  }

  /**
   * 读取已提交列的当前字典。
   * @param key - 已解析的列标识。
   */
  const getChannel = (key: string): ColumnDictionaryChannel | undefined =>
    bindings.get(key)?.channel

  // 释放当前全部请求，保留最终列视图所需的状态。
  const dispose = (): void => {
    for (const { channel } of bindings.values()) {
      channel.dispose()
    }
  }

  return { reconcile, getChannel, dispose }
}
