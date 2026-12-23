/**
 * 工具函数统一导出
 *
 * @module utils
 */

export {
  isFieldSchema,
  isGroupSchema,
  isDependencySchema,
  isDynamicSchema,
  isValidSchema,
  getSchemaKind,
} from './schema'

export type { SchemaKind } from './schema'

export {
  getByPath,
  setByPath,
  collectObjectPathsByLeaf,
  normalizeNamePath,
  toNamePathSegments,
  toStructuralPathSegments,
  setInWithStructuralSharing,
  deleteInWithStructuralSharing,
  isDescendantFieldPath,
  areSameOrOverlappingFieldPaths,
  areOverlappingFieldPaths,
  createFieldKey,
  type FieldKey,
  areNamePathListsEqual,
} from '../../shared/path'

export {
  isFieldArrayDescendantAffected,
  isFieldArrayDescendantOutOfRange,
} from './fieldArrayPath'

export { withLock } from '../../shared'

export { diff } from '../../shared'

export {
  type TriggerConfig,
  type NormalizedTrigger,
  shouldValidateOn,
  isFieldInteractive,
} from './validation'

export {
  type DebounceEdge,
  type DebouncedFnOptions,
  type DebouncedFnControls,
  createDebouncedFn,
} from '../../shared/reactivity'
