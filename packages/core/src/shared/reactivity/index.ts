/**
 * 响应式模块。
 *
 * 提供细粒度响应式能力，包括 signal、effect、computed 和批量更新。
 * 这是 SchemaForm 的基础层，支撑字段状态、依赖追踪和动态属性计算。
 *
 * @module core/reactivity
 */

export { createSignal } from './signal'

export type { ReadonlySignal, Signal, SignalOptions } from './signal'

export { createSignalEffect, runSignalUntracked } from './effect'

export type { SignalEffectDispose, SignalEffectOptions } from './effect'

export { createSignalWatch, createDebouncedSignalWatch } from './watch'

export type {
  DebouncedSignalWatchControls,
  DebouncedSignalWatchOptions,
  SignalWatchOptions,
} from './watch'

export { batchUpdates } from './batch'

export { createComputed } from './computed'

export type { ComputedSignal } from './computed'

export { createReactiveScope } from './state'

export type { ReactiveScope, ReadonlyState } from './state'

export { createDebouncedFn } from './createDebouncedFn'

export type {
  DebouncedFnControls,
  DebouncedFnOptions,
  DebounceEdge,
} from './createDebouncedFn'
