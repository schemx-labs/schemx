import type { DictionaryRefreshOptions } from "../../shared/dictionary/types"
import type { ColumnDictionaryChannel, TableDictionaryResult } from "../dictionary/types"

/**
 * 表格实例上按列标识操作字典的方法。
 */
export interface TableDictionaryApi {
  /**
   * 加载列字典，复用在途请求与已加载结果。
   * 在途请求失效时立即返回中止结果。
   * @param key - 列标识，默认取列的 name。
   * @returns 请求、格式化或选项校验失败时返回失败结果。
   * @example
   * await table.loadColumnDict("status")
   */
  loadColumnDict(key: string): Promise<TableDictionaryResult>
  /**
   * 重新加载列字典。默认复用在途请求。
   * 加载失败时保留最近一次成功的选项。
   * 替换在途请求时，先以中止结果结算旧请求的调用方。
   * @param key - 列标识，默认取列的 name。
   * @param options - 是否取消在途请求并启动新一轮。
   * @example
   * await table.refreshColumnDict("status", { replace: true })
   */
  refreshColumnDict(
    key: string,
    options?: DictionaryRefreshOptions
  ): Promise<TableDictionaryResult>
}

/**
 * 组装列字典命令需要的列查询与生命周期。
 */
interface TableDictionaryAccess {
  /**
   * 查找当前列版本的字典。
   * @param key - 列标识。
   */
  getChannel(key: string): ColumnDictionaryChannel | undefined
  /**
   * 表格实例是否已销毁。
   */
  isDisposed(): boolean
}

/**
 * 创建表格实例上的列字典加载命令。
 * @param access - 当前列查询与表格终态。
 * @example
 * const { loadColumnDict } = createTableDictionary(access)
 */
export function createTableDictionary(access: TableDictionaryAccess): TableDictionaryApi {
  /**
   * 在表格仍然存活时执行匹配列的字典操作。
   * @param key - 列标识。
   * @param run - 本次字典操作。
   */
  const execute = (
    key: string,
    run: (channel: ColumnDictionaryChannel) => Promise<TableDictionaryResult>
  ): Promise<TableDictionaryResult> => {
    if (access.isDisposed()) {
      return Promise.resolve({ ok: false, reason: "disposed" })
    }

    // 只对已提交的列字典执行命令。
    const channel = access.getChannel(key)

    if (!channel) {
      return Promise.resolve({ ok: false, reason: "unregistered" })
    }

    return run(channel)
  }

  /**
   * 加载当前列字典。
   * @param key - 列标识。
   */
  const loadColumnDict = (key: string): Promise<TableDictionaryResult> =>
    // channel 是该列当前生效的字典通道。
    execute(key, (channel) => channel.load())

  /**
   * 刷新当前列字典。
   * @param key - 列标识。
   * @param options - 在途请求处理方式。
   */
  const refreshColumnDict = (
    key: string,
    options?: DictionaryRefreshOptions
  ): Promise<TableDictionaryResult> =>
    // channel 是该列当前生效的字典通道。
    execute(key, (channel) => channel.refresh(options))

  return { loadColumnDict, refreshColumnDict }
}
