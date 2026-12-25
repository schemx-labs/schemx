/**
 * 类型定义统一导出
 *
 * @module types
 */

export type {
  SetValueAction,
  SetValuesAction,
  Dynamic,
  ValidationTrigger,
  SchemxFieldRulesMap,
  SchemxSchemaConfig,
  SchemxSchemaConfigDefinition,
} from './form'

export type { FieldValue, NamePath, Values } from '../../shared/path'

export type { SchemxInstance, SchemxFormApi, SchemxInstanceDefinition } from './instance'

export type {
  RequiredOptions,
  RequiredConfig,
  DefinedFieldValue,
  PresetRuleDefinition,
  PresetRuleName,
  FieldRule,
  FieldRules,
  ValidationAdapterObjectRule,
  DeclaredPresetRuleName,
} from './rule'

export type {
  SchemxRendererKey,
  SchemxRendererDefinition,
} from '../registry/rendererDefinition'

export type {
  SchemxCoreBaseComponentProps,
  SchemxBaseComponentProps,
  SchemxComponentPropsDefinition,
  SchemxComponentProps,
  SchemxFormItemProps,
  SchemxRendererPropsMap,
} from './componentProps'

export type {
  SchemxFieldDefinition,
  SchemxBase,
  SchemxBaseField,
  SchemxExactBaseField,
  SchemxBaseFieldByName,
} from './field'

export type { SchemxField } from './schema'

export type { SchemxGroupFieldDefinition, SchemxGroupField } from './group'

export type { SchemxDependencyRendererContext, SchemxDependencyField } from './dependency'

export type {
  FieldArrayItemValue,
  FieldArrayChange,
  FieldArrayRange,
  FieldArrayPath,
  SchemxDynamicDefinition,
  SchemxDynamicField,
  SchemxDynamicArrayPath,
  SchemxDynamicNamePath,
  SchemxDynamicItemGroup,
  SchemxDynamicItemSchema,
  SchemxDynamicItemDependency,
  SchemxDynamicItemDependencyRendererContext,
} from './dynamic'

export type {
  DisposeBag,
  DisposeCallback,
  DisposePhase,
  DisposeSubscription,
} from './dispose'

export type {
  DeepNamePath,
  PathValueByArray,
  PathValueByString,
  PathValue,
} from '../../shared/path'

export type { DeepReadonly, CSSProperties } from '../../shared/types'

export type {
  SchemxConditionFn,
  SchemxContainerDependencies,
  SchemxDependencyDependencies,
  SchemxDynamicDependencies,
  SchemxFieldDependencies,
  SchemxFieldDependenciesDefinition,
  SchemxFieldDependenciesConditionKey,
  SchemxFieldDependenciesStaticProps,
  SchemxGroupDependencies,
} from './dependencies'

export type { StandardSchemaV1 } from './standardSchema'

export type { AsyncValidatorRule, AsyncValidatorDescriptor } from './asyncValidator'

export type { ValidationAdapterV1 } from './validationAdapter'
