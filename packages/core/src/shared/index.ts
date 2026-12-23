export { withLock } from './async'

export {
  createDictionaryChannel,
  normalizeDictionaryOptions,
  RESERVED_TARGETS,
  resolveDictionaryTarget,
} from './dictionary'

export type {
  ActiveRequest,
  ArrayTarget,
  DictionaryChannel,
  DictionaryChannelOptions,
  DictionaryKeyMap,
  DictionaryOptionsAction,
  DictionaryRefreshOptions,
  DictionaryRequest,
  DictionaryResult,
  DictionarySnapshot,
  DictionaryStatus,
  OptionOf,
  RendererDictionaryTarget,
} from './dictionary'

export { diff } from './diff'

export { assignDefined, defineMergedProperty, mergeDeep, mergeShallow } from './merge'

export { mergeConfig } from './config'

export {
  areNamePathListsEqual,
  areOverlappingFieldPaths,
  areSameOrOverlappingFieldPaths,
  collectObjectPathsByLeaf,
  createFieldKey,
  deleteInWithStructuralSharing,
  getByPath,
  isDescendantFieldPath,
  normalizeNamePath,
  setByPath,
  setInWithStructuralSharing,
  toNamePathSegments,
  toStructuralPathSegments,
  visitObjectLeaves,
} from './path'

export type { FieldKey, FieldValue, NamePath, Values } from './path'

export type {
  DeepNamePath,
  DeepNamePathArray,
  PathValue,
  PathValueByArray,
  PathValueByString,
} from './path'

export {
  batchUpdates,
  createComputed,
  createDebouncedFn,
  createDebouncedSignalWatch,
  createReactiveScope,
  createSignal,
  createSignalEffect,
  createSignalWatch,
  runSignalUntracked,
} from './reactivity'

export type {
  ComputedSignal,
  DebounceEdge,
  DebouncedFnControls,
  DebouncedFnOptions,
  DebouncedSignalWatchControls,
  DebouncedSignalWatchOptions,
  ReadonlySignal,
  ReadonlyState,
  ReactiveScope,
  Signal,
  SignalEffectDispose,
  SignalEffectOptions,
  SignalOptions,
  SignalWatchOptions,
} from './reactivity'

export { createBaseRendererRegistry, normalizeRenderer } from './registry'

export type {
  RegistryOptions,
  RendererComponentOnly,
  RendererDescriptor,
  RendererDictionaryDescriptor,
  RendererEntry,
  RendererPropsTransformer,
  SchemxRendererDefinition,
  SchemxRendererKey,
} from './registry'

export { createAbortableTaskRunner, createScheduler, yieldToHost } from './scheduler'

export type {
  AbortableTaskRunner,
  AbortableTaskRunnerOptions,
  CancellableTask,
  ScheduledTask,
  Scheduler,
  SchedulerDiagnostics,
  SchedulerOptions,
  SchedulerTaskPriority,
} from './scheduler'

export { createScope, reportCleanupError } from './scope'

export type { Cleanup, CleanupHandle, Scope } from './scope'

export { createSchemaSource, isSchemaSource } from './createSchemaSource'

export type { SchemaSource, SchemaSourceListener } from './createSchemaSource'

export type { CSSProperties, DeepReadonly } from './types'
