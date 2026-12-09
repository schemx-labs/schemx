import { createSignal } from "./reactivity"

import type { ReadonlySignal } from "./reactivity"

/**
 * 接收数据源发布的下一版 Schema 列表。
 * @typeParam TSchema - Schema 条目类型。
 * @param schemas - 本次发布的完整列表。
 */
export type SchemaSourceListener<TSchema> = (schemas: readonly TSchema[]) => void

/**
 * 供消费者独立提交的响应式 Schema 数据源。
 * @typeParam TSchema - Schema 条目类型。
 */
export interface SchemaSource<TSchema> {
  /**
   * 当前列表的只读 signal。
   */
  readonly signal: ReadonlySignal<readonly TSchema[]>
  /**
   * 响应式读取当前列表。
   */
  readonly value: readonly TSchema[]
  /**
   * 无依赖追踪地读取当前列表。
   */
  peek: () => readonly TSchema[]
  /**
   * 用新列表替换当前输入，改动的条目应使用新对象。
   * @param schemas - 要发布的完整列表。
   */
  set: (schemas: readonly TSchema[]) => void
  /**
   * 用回调的结果替换当前输入。
   * @param updater - 接收当前列表并返回下一版列表的函数。
   */
  update: (updater: (schemas: readonly TSchema[]) => readonly TSchema[]) => void
  /**
   * 只订阅后续变更，返回取消订阅函数。
   * @param listener - 接收后续列表的回调。
   */
  subscribe: (listener: SchemaSourceListener<TSchema>) => () => void
}

/**
 * 创建响应式 Schema 数据源，保留调用方提供的列表和条目引用。
 * @typeParam TSchema - Schema 条目类型。
 * @param initial - 初始列表，缺省为空。
 * @param validate - 可选校验，在保存或发布列表前执行。
 * @example const source = createSchemaSource([{ key: "status" }])
 */
export function createSchemaSource<TSchema>(
  initial: readonly TSchema[] = [],
  validate?: (schemas: readonly TSchema[]) => void
): SchemaSource<TSchema> {
  validate?.(initial)

  // 存储调用方最新发布的列表，提交结果由各消费者维护。
  const signal = createSignal(initial)

  // 响应式读取当前列表。
  const getValue = (): readonly TSchema[] => signal.value

  // 无依赖追踪地读取当前列表。
  const peek = (): readonly TSchema[] => signal.peek()

  /**
   * 替换当前列表并通知订阅者。
   * @param schemas - 要发布的完整列表。
   */
  const set = (schemas: readonly TSchema[]): void => {
    validate?.(schemas)
    signal.value = schemas
  }

  /**
   * 根据当前列表发布下一版。
   * @param updater - 接收当前列表并返回下一版列表的函数。
   */
  const update: SchemaSource<TSchema>["update"] = (updater) => {
    set(updater(peek()))
  }

  /**
   * 跳过 signal 的首次同步通知，只把后续值交给订阅者。
   * @param listener - 接收数据源后续变化的回调。
   */
  const subscribe: SchemaSource<TSchema>["subscribe"] = (listener) => {
    // 每次订阅单独跳过首次通知。
    let initialNotify = true

    // schemas 是 signal 交付的当前完整列表。
    return signal.subscribe((schemas) => {
      if (initialNotify) {
        initialNotify = false

        return
      }

      listener(schemas)
    })
  }

  // 保留 value 的响应式 getter 及其可枚举性。
  const source = Object.defineProperty(
    { signal, peek, set, update, subscribe },
    "value",
    {
      configurable: true,
      enumerable: true,
      get: getValue,
    }
  ) as SchemaSource<TSchema>

  return source
}

/**
 * 判断输入是否提供 Schema 数据源所需的兼容方法。
 * @typeParam TSchema - Schema 条目类型。
 * @param input - Schema 列表或数据源。
 * @example isSchemaSource(createSchemaSource([{ key: "status" }])) // true
 */
export function isSchemaSource<TSchema>(
  input: readonly TSchema[] | SchemaSource<TSchema> | undefined
): input is SchemaSource<TSchema> {
  if (!input || Array.isArray(input)) {
    return false
  }

  // 结构化检查兼容调用方提供的数据源。
  const source = input as Partial<SchemaSource<TSchema>>

  return (
    typeof source.peek === "function" &&
    typeof source.set === "function" &&
    typeof source.update === "function" &&
    typeof source.subscribe === "function"
  )
}
