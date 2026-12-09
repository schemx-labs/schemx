import type { DictionaryChannel, DictionaryResult } from "../../shared/dictionary/types"

/**
 * 表格字典用于将单元格原始值映射为展示文本的选项。
 */
export interface TableDictionaryOption {
  /**
   * 选项的展示文本。
   */
  readonly label: string
  /**
   * 与行字段值比较的选项值。
   */
  readonly value: string | number | boolean
  /**
   * 是否禁止选择。
   */
  readonly disabled?: boolean
}

/**
 * 同一次列字典请求及其重试共用的上下文。
 */
export interface TableDictionaryContext {
  /**
   * 列在当前表格的标识，默认取列的 name。
   */
  readonly columnKey: string
  /**
   * 请求被替换、列被移除或表格销毁时中止。
   */
  readonly signal: AbortSignal
}

/**
 * 整列共用的加载策略及通知回调。
 * @typeParam TTarget - 可注入选项的组件属性。
 */
interface TableDictionaryOptions<TTarget extends string> {
  /**
   * 选项注入的组件属性，优先于 renderer 的字典默认目标。
   */
  targetKey?: TTarget
  /**
   * 提交列后自动加载，默认 true。
   */
  immediate?: boolean
  /**
   * API 失败后的额外尝试次数，默认 0。
   */
  retryCount?: number
  /**
   * API 失败后的重试间隔，单位为毫秒，默认 1000。
   */
  retryInterval?: number
  /**
   * 请求失败回调。异步回调拒绝时记录异常。
   *
   * @param error - API 或选项格式化的失败原因。
   * @param context - 本轮列字典的请求上下文。
   * @example
   * onError: (error, { columnKey }) => reportError(columnKey, error)
   */
  onError?(error: Error, context: TableDictionaryContext): void
  /**
   * 选项提交后的通知回调。回调异常记录到日志，已提交的选项继续生效。
   *
   * @param options - 本轮提交的选项。
   * @param context - 本轮列字典的请求上下文。
   * @example
   * onSuccess: (options) => console.log(options.length)
   */
  onSuccess?(
    options: readonly TableDictionaryOption[],
    context: TableDictionaryContext
  ): void
}

/**
 * 字典标准选项列表。
 */
type TableDictionaryOptionList = readonly TableDictionaryOption[]

/**
 * 加载标准选项或待转换的原始响应。
 * @typeParam TResponse - API 返回的原始数据类型。
 * @param context - 当前列及请求的中止信号。
 * @example
 * api: () => [{ label: "进行中", value: "active" }]
 */
type TableDictionaryLoader<TResponse> = (
  context: TableDictionaryContext
) => TResponse | Promise<TResponse>

/**
 * 直接提供标准选项的字典配置。
 * @typeParam TResponse - API 返回的标准选项列表类型。
 * @typeParam TTarget - 可注入选项的组件属性。
 */
interface DirectTableDictionaryConfig<
  TResponse,
  TTarget extends string,
> extends TableDictionaryOptions<TTarget> {
  /**
   * 直接加载标准选项。
   */
  api: TableDictionaryLoader<TResponse>
  /**
   * 直接返回标准选项时可省略转换。
   */
  formatter?: never
}

/**
 * 转换 API 响应后再提交选项的字典配置。
 * @typeParam TResponse - API 返回的原始数据类型。
 * @typeParam TTarget - 可注入选项的组件属性。
 */
interface FormattedTableDictionaryConfig<
  TResponse,
  TTarget extends string,
> extends TableDictionaryOptions<TTarget> {
  /**
   * 加载待转换的原始响应。
   */
  api: TableDictionaryLoader<TResponse>
  /**
   * 将原始响应转换为标准选项。
   * @param res - API 完成后的响应。
   * @param context - 本轮列字典的请求上下文。
   * @example
   * formatter: (res) => res.items.map(({ code, name }) => ({ label: name, value: code }))
   */
  formatter(
    res: Awaited<TResponse>,
    context: TableDictionaryContext
  ): TableDictionaryOptionList | Promise<TableDictionaryOptionList>
}

/**
 * 未指定原始响应类型时，API 可以直接返回标准选项。
 * @typeParam TResponse - API 返回的原始数据类型。
 * @typeParam TTarget - 可注入选项的组件属性。
 */
type DefaultDirectTableDictionaryConfig<TResponse, TTarget extends string> = [
  unknown,
] extends [TResponse]
  ? DirectTableDictionaryConfig<TableDictionaryOptionList, TTarget>
  : never

/**
 * 列字典的完整配置。API 直接返回标准选项时可省略 formatter。
 * @typeParam TResponse - API 返回的原始数据类型，默认 unknown。
 */
export type TableDictionaryConfig<TResponse = unknown, TTarget extends string = string> =
  | FormattedTableDictionaryConfig<TResponse, TTarget>
  | ([Awaited<TResponse>] extends [TableDictionaryOptionList]
      ? DirectTableDictionaryConfig<TResponse, TTarget>
      : DefaultDirectTableDictionaryConfig<TResponse, TTarget>)

/**
 * 列字典配置、直接返回标准选项的 API 简写，或用于关闭字典的 false。
 * @typeParam TResponse - API 返回的原始数据类型。
 * @typeParam TTarget - 可注入选项的组件属性。
 */
export type TableDictionaryInput<TResponse = unknown, TTarget extends string = string> =
  | TableDictionaryConfig<TResponse, TTarget>
  | TableDictionaryLoader<TableDictionaryOptionList>
  | false

/**
 * 列字典操作结果，包含找不到对应列字典的情况。
 */
export type TableDictionaryResult =
  | DictionaryResult<TableDictionaryOption>
  | { readonly ok: false; readonly reason: "unregistered" }

/**
 * 随列配置创建和释放的字典通道。
 */
export interface ColumnDictionaryChannel extends DictionaryChannel<TableDictionaryOption> {
  /**
   * 列提交后按 immediate 启动首次加载。
   * @example
   * dictionary.start()
   */
  start(): void
}
