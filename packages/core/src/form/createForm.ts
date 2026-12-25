/**
 * 表单实例工厂 - 框架无关的核心装配入口。
 *
 * `createForm` 根据继承配置来源装配配置、运行模块和公开实例。
 *
 * @module core/createForm
 */

import { omitBy } from 'es-toolkit'

import { createScope } from '../shared'
import { batchUpdates, createReactiveScope, createSignal } from '../shared/reactivity'

import { setFormCreationConfig } from './adapter'
import { setFormStateAdapterContext } from './adapter/formStateAdapter'
import { createFormDictionaryApi } from './api'
import { createFormObserverApi } from './api'
import { createFormRendererApi } from './api'
import { createFormSchemasApi } from './api'
import { createFormStoreApi } from './api'
import { createFormValidationApi } from './api'
import { createFormConfig, formInstanceKeys, resolveSchemxConfig } from './config'
import { createFormSchemas, isSchemxFormSchemas } from './createFormSchemas'
import { createPresetRuleRegistry, createRendererRegistry } from './registry'
import { createSchemaRuntime } from './runtime'
import { createStore } from './store'

import type {
  FormCallbackOptions,
  FormLifecycleOptions,
  FormSchemaOptions,
  SchemxFormConfig,
} from './config'
import type { PresetRuleRegistry, RendererRegistry } from './registry'
import type {
  NamePath,
  SchemxFormApi,
  SchemxInstance,
  SchemxSchemaConfig,
  Values,
} from './types'

export type {
  FormCallbackOptions,
  FormLifecycleOptions,
  FormPerformanceOptions,
  FormRegistryOptions,
  FormSchemaOptions,
} from './config'

/**
 * `createForm` 的公开配置。
 *
 * 在共享默认配置 `SchemxFormConfig` 上增加实例数据、回调和生命周期。
 *
 * @typeParam TValues - 表单值对象类型。
 * @typeParam TName - 字段路径类型。
 */
export interface CreateFormOptions<
  TValues extends Values = Values,
  TName extends NamePath<TValues> = NamePath<TValues>,
>
  extends
    SchemxFormConfig<TValues>,
    FormSchemaOptions<TValues>,
    FormCallbackOptions<TValues, TName>,
    FormLifecycleOptions<TValues> {}

/**
 * `createForm` 的已归一化配置。
 *
 * 描述共享配置解析完成后的创建选项，保留现有类型引用。
 *
 * @typeParam TValues - 表单值对象类型。
 * @typeParam TName - 字段路径类型。
 */
export interface ResolvedCreateFormOptions<
  TValues extends Values = Values,
  TName extends NamePath<TValues> = NamePath<TValues>,
> extends Omit<
  CreateFormOptions<TValues, TName>,
  'initialValues' | 'schemaConfig' | 'rendererRegistry' | 'presetRuleRegistry'
> {
  /**
   * 已完成默认值合并的初始表单值。
   */
  initialValues: TValues
  /**
   * 已完成配置层合并并补齐 Core 默认值的字段默认配置。
   * 保留当前表单的 `TValues`；适配层扩展属性仍可省略。
   */
  schemaConfig: SchemxSchemaConfig<TValues>
  /**
   * 已解析的 Renderer Registry。
   */
  rendererRegistry: RendererRegistry
  /**
   * 已解析的预设规则 Registry。
   */
  presetRuleRegistry: PresetRuleRegistry
}

/**
 * 使用给定选项创建 Schemx 表单实例并装配运行模块与公开实例。
 *
 * 对外创建入口为 `createSchemx`；本函数为内部装配入口，不从包根导出。`options` 中的
 * 共享配置与实例配置合并解析后的初始结果会固定为运行期 `setConfig` 的回退基线。
 *
 * @typeParam TValues - 表单值对象类型。
 * @param options - 表单配置与实例选项；Core 在选项基础上补齐内置默认值。
 * @param defaults - 工厂继承默认快照，随创建记录提供给适配层做分层回退。
 * @returns 可用于读取、更新、校验和销毁表单的稳定实例。
 *
 * @remarks
 * 初始化失败时会按逆序释放已创建资源，并重新抛出原始错误。
 *
 * @example
 * const form = createForm({ schemaConfig: { readonly: true }, initialValues: { name: "" } })
 */
export function createForm<TValues extends Values>(
  options: CreateFormOptions<TValues> = {},
  defaults?: SchemxFormConfig<TValues>
): SchemxInstance<TValues> {
  // 所有表单资源只登记到此清单，销毁及初始化失败均按逆序清理。
  const scope = createScope()

  const destroy = scope.dispose

  try {
    const sharedConfig = omitBy(options, (_value, key) => formInstanceKeys.has(key))

    const resolved = resolveSchemxConfig(sharedConfig)

    const config = {
      ...resolved,
      rendererRegistry:
        resolved.rendererRegistry ?? createRendererRegistry(resolved.defaultRendererType),
      presetRuleRegistry: resolved.presetRuleRegistry ?? createPresetRuleRegistry(),
      validatorAdapters: resolved.validatorAdapters ?? [],
      schedulerOptions: {
        ...resolved.schedulerOptions,
        collectDiagnostics:
          resolved.schedulerOptions?.collectDiagnostics ?? resolved.debug ?? false,
      },
    }

    const configuration = createFormConfig<TValues>(config)

    scope.add(configuration.dispose)

    // Form 持有 Schema source，实例数据和回调不参与共享配置合并。
    const schemaInput = options.schemas

    const schemas = isSchemxFormSchemas(schemaInput)
      ? schemaInput
      : createFormSchemas<TValues>(schemaInput ?? [])

    // 表单操作和提交、重置事件共享同一份回调。
    const callbacks = {
      onFinish: options.onFinish,
      onFinishFailed: options.onFinishFailed,
      onReset: options.onReset,
      onLoadingChange: options.onLoadingChange,
    }

    // Store 由 Form 创建，并在校验域及其他运行资源之后释放。
    const store = createStore<TValues>({
      initialValues: options.initialValues ?? ({} as TValues),
    })

    scope.add(store.destroy.bind(store))

    // 校验域稍后创建；清理位置提前确定，保证它晚于 effect、早于 Store 释放。
    let disposeValidation: (() => void) | undefined

    scope.add(() => {
      disposeValidation?.()
      disposeValidation = undefined
    })

    // 公开 effect 在节点和调度器释放后停止。
    const effectScope = createReactiveScope()

    scope.add(effectScope.dispose)

    // 公开实例及 observer 使用同一副作用注册入口。
    const effect = effectScope.effect

    // Runtime 先提供校验、字典和 adapter 所需的读取接口。
    const runtime = createSchemaRuntime({
      config,
      lifecycleHooks: options.lifecycleHooks,
    })

    scope.add(runtime.dispose)

    // 表单域和节点域共享这些运行资源。
    const { disposed, fields, waitForDependencies } = runtime

    // 提交状态只由公开校验流程更新。
    const loading = createSignal(false)

    // 校验和 adapter 共用同一表单级终态。
    const isDisposed = (): boolean => disposed.value

    // 域内回调只在完整实例就绪后执行。
    const getInstance = (): SchemxInstance<TValues> => instance

    /**
     * 更新表单提交状态并通知业务回调。
     * @param value - 当前是否正在提交。
     */
    const setLoading = (value: boolean): void => {
      loading.value = value
      callbacks.onLoadingChange?.(value)
    }

    /**
     * 合并当前 Form 的一组响应式更新。
     * @param fn - 本批次执行的操作。
     */
    const batch: SchemxInstance<TValues>['batch'] = (fn) => {
      batchUpdates(fn)
    }

    // 数据和校验域直接消费已创建的基础资源。
    const storeApi = createFormStoreApi({ store, onReset: callbacks.onReset })

    const {
      validator,
      dispose: disposeFormValidation,
      ...validationApi
    } = createFormValidationApi({
      store,
      configuration,
      onRuleError: options.onRuleError,
      fields,
      waitForRuntimeIdle: waitForDependencies,
      isDisposed,
      loading,
      setLoading,
      callbacks,
      getInstance,
    })

    disposeValidation = disposeFormValidation

    const renderer = createFormRendererApi<TValues>(config.rendererRegistry)

    // 消费端 API 复用同一方法和锁，显式排除提交、交互及注册表能力。
    const formApi: SchemxFormApi<TValues> = {
      ...storeApi,
      setFieldRules: validationApi.setFieldRules,
      setFieldsRules: validationApi.setFieldsRules,
      removeFieldRules: validationApi.removeFieldRules,
      removeFieldsRules: validationApi.removeFieldsRules,
      validateField: validationApi.validateField,
      validate: validationApi.validate,
      isLoading: validationApi.isLoading,
    }

    // 校验域就绪后连接运行时，首次业务挂载在公开实例组装之后。
    const tree = runtime.connect({
      getInstance,
      // 与 UI 的 form.getRendererEntry 一致按生效（含回退）条目读取；字典计算不重复打印缺失警告。
      getRendererDictionary: (type) =>
        config.rendererRegistry.resolveEntry(type, { warn: false })?.dictionary,
      fieldRules: options.fieldRules ?? {},
      store,
      validator,
      formApi,
    })

    // Schema 域负责首次提交和后续输入。
    const {
      mount: mountSchemas,
      dispose: disposeSchemas,
      ...schemasApi
    } = createFormSchemasApi({
      disposed,
      tree,
      schemas,
      configuration,
    })

    scope.add(disposeSchemas)
    scope.add(runtime.markDisposed)

    // 字典方法按路径解析字段节点，不持有字段身份。
    const dictionary = createFormDictionaryApi({ fields, isDisposed })

    // 实例仅组合各域明确提供的公开 API。
    const instance: SchemxInstance<TValues> = {
      ...storeApi,
      ...validationApi,
      ...schemasApi,
      ...dictionary,
      ...renderer,
      effect,
      batch,
      waitForDependencies,
      destroy,
    }

    setFormStateAdapterContext(instance, { store, configuration, disposed, loading })

    setFormCreationConfig(instance, {
      config,
      defaults: config,
      ...(defaults === undefined ? {} : { factoryDefaults: defaults }),
    })

    // 完整实例就绪后才挂载节点，初值写入不触发 observer。
    mountSchemas()

    scope.add(
      createFormObserverApi(
        store,
        {
          onValuesChange: options.onValuesChange,
          onFieldsChange: options.onFieldsChange,
        },
        effect
      )
    )

    return instance
  } catch (error) {
    destroy()

    throw error
  }
}

export default createForm
