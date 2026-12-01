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
