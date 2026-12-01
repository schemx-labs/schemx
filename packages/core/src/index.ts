/**
 * core 模块统一导出
 *
 * 聚合表单运行时、Registry 和校验相关的核心公开 API。
 * Validator 实现仅供 Core 内部运行模块与 facade 使用，不从根入口导出。
 *
 * @module core
 */

export { createRendererRegistry } from "./shared/registry"

export { createPresetRuleRegistry } from "./form/validator/presetRuleRegistry"

export type {
  PresetRuleRegistry,
  PresetRuleFactoryContext,
  PresetRuleFactory,
  PresetRuleEntry,
  PresetRuleMap,
  PresetRuleRegistryChange,
  PresetRuleRegistryListener,
} from "./form/validator/presetRuleRegistry"

export type {
  RendererRegistry,
  RegistryOptions,
  RendererDescriptor,
  RendererDictionaryDescriptor,
  RendererEntry,
  RendererMap,
  RendererPropsTransformer,
  RendererRegistration,
  RendererTransformContext,
  SchemxRendererKey,
  SchemxRendererDefinition,
} from "./shared/registry"

export {
  createForm,
  type CreateFormOptions,
  type FormCallbackOptions,
  type FormLifecycleOptions,
  type FormPerformanceOptions,
  type FormRegistryOptions,
  type FormSchemaOptions,
  type ResolvedCreateFormOptions,
} from "./form/createForm"

export {
  createFormStateAdapter,
  type FieldSnapshotSource,
  type FieldStateSnapshot,
  type FormStateAdapter,
  type SnapshotSource,
} from "./form/adapter/formStateAdapter"

export { getFormAdapter } from "./form/adapter/formAdapter"
export type { FormAdapter } from "./form/adapter/formAdapter"

export { isSchemxDictionary, normalizeSchemxDictionary } from "./form/dictionary"

export type { DictionaryKeyMap } from "./shared/dictionary/keyMap"

export type {
  FieldDictionaryChannel,
  FieldDictionaryFailureReason,
  FieldDictionaryOptionsAction,
  FieldDictionaryResult,
  FieldDictionarySnapshot,
  FieldDictionaryStatus,
  SchemxDictionary,
  SchemxDictionaryInput,
} from "./form/dictionary"

export { getFormCreationConfig, type FormCreationSnapshot } from "./form/adapter"

export type {
  SchedulerDiagnostics,
  SchedulerOptions,
  SchedulerTaskPriority,
} from "./shared/scheduler"

export {
  mergeConfig,
  resolveSchemxConfig,
  type MergedSchemxConfig,
  type MergeConfigOptions,
  type SchemxConfigSnapshot,
  defaultSchemxConfig,
  type SchemxConfig,
  type SchemxConfigDefinition,
} from "./form/config"

export {
  createSchemas,
  isSchemxSchemas,
  type SchemxSchemas,
  type SchemxSchemasInput,
  type SchemxSchemasListener,
} from "./form/createSchemas"

export type { NodeId } from "./form/runtime/node"

export type {
  SchemxViewDebugMeta,
  SchemxViewDynamicItem,
  SchemxViewDynamicSchema,
  SchemxViewFieldSchema,
  SchemxViewGroupSchema,
  SchemxViewSchema,
} from "./form/runtime/view"

export {
  isSchemxViewFieldSchema,
  isViewDynamicSchema,
  isViewGroupSchema,
} from "./form/runtime/view"

export type { FormConfig, ResolvedFormConfig } from "./form/config"

export type {
  RequiredOptions,
  RequiredConfig,
  DefinedFieldValue,
  PresetRuleDefinition,
  PresetRuleName,
  FieldRule,
  FieldRules,
  Dynamic,
  SetValueAction,
  SetValuesAction,
  ValidationTrigger,
  StandardSchemaV1,
  AsyncValidatorRule,
  AsyncValidatorDescriptor,
  SchemxInstance,
  SchemxFormApi,
  SchemxInstanceDefinition,
  SchemxFieldRulesMap,
  SchemxSchemaConfig,
  SchemxSchemaConfigDefinition,
  SchemxFieldDefinition,
  SchemxGroupFieldDefinition,
  SchemxBaseComponentProps,
  SchemxCoreBaseComponentProps,
  SchemxComponentPropsDefinition,
  SchemxComponentProps,
  SchemxRendererPropsMap,
  SchemxBase,
  SchemxGroupField,
  SchemxBaseField,
  SchemxExactBaseField,
  SchemxDependencyField,
  SchemxDynamicDefinition,
  SchemxDynamicField,
  SchemxDynamicArrayPath,
  SchemxDynamicNamePath,
  SchemxDynamicItemGroup,
  SchemxDynamicItemSchema,
  SchemxDynamicItemDependency,
  SchemxDynamicItemDependencyRendererContext,
  SchemxField,
  SchemxFormItemProps,
  SchemxFieldDependencies,
  SchemxFieldDependenciesDefinition,
  SchemxGroupDependencies,
  SchemxDependencyDependencies,
  SchemxDynamicDependencies,
  SchemxContainerDependencies,
  SchemxConditionFn,
  FieldArrayItemValue,
  FieldArrayChange,
  FieldArrayPath,
  ValidationAdapterV1,
} from "./form/types"
export type { FieldState, StoreState } from "./form/store"
export type { FieldValue, NamePath, Values } from "./shared/path/types"
export type { DeepReadonly, CSSProperties } from "./shared/types"
export type { ReadonlyState } from "./shared/reactivity"

export {
  createWatch,
  createWatchField,
  createWatchFields,
  createWatchAll,
  type WatchFieldCallback,
  type WatchFieldsCallback,
  type WatchAllCallback,
  type CreateWatchOptions,
  type CreateWatchReturn,
} from "./form/createWatch"

export {
  createSignalEffect,
  runSignalUntracked,
  createSignalWatch,
  createDebouncedSignalWatch,
  type SignalEffectOptions,
  type SignalEffectDispose,
  type SignalWatchOptions,
  type DebouncedSignalWatchOptions,
  type DebouncedSignalWatchControls,
} from "./shared/reactivity"

export {
  isFieldSchema,
  isGroupSchema,
  isDependencySchema,
  isDynamicSchema,
} from "./form/utils"

export {
  getByPath,
  setByPath,
  collectObjectPathsByLeaf,
  createFieldKey,
} from "./shared/path"

export type {
  ValidationRuleContext,
  ValidationRuleIssue,
  ValidationRuleResult,
  ValidationRule,
  AdapterRule,
  ValidationAdapterRule,
  ValidationAdapterID,
  ValidationAdapter,
  ValidationAdapterRegistration,
  ValidationAdapterOption,
  FieldValidationError,
  FormValidationError,
  ValidationError,
  ValidationSuccess,
  ValidationFailure,
  ValidationCancelled,
  ValidationResult,
} from "./form/validator"

export {
  createValidationSuccess,
  createValidationFailure,
  createValidationCancelled,
} from "./form/validator"

export {
  createSchemx,
  type SchemxApi,
  type SchemxConfigureOptions,
  type CreateSchemxOptions,
} from "./createSchemx"

export type { NodeSnapshot, NodeLifecycleHooks } from "./form/runtime/node/snapshot"
