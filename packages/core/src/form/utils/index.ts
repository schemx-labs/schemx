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
} from "./schema"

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
} from "../../shared/path"

export {
  isFieldArrayDescendantAffected,
  isFieldArrayDescendantOutOfRange,
} from "./fieldArrayPath"

export { withLock } from "../../shared/async"

export { diff } from "../../shared/diff"

export {
  type TriggerConfig,
  type NormalizedTrigger,
  shouldValidateOn,
  isFieldInteractive,
} from "./validation"

export {
  type DebounceEdge,
  type DebouncedFnOptions,
  type DebouncedFnControls,
  createDebouncedFn,
} from "../../shared/reactivity/createDebouncedFn"
