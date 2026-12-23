/**
 * Vue 组件树级 Schemx 配置的 provide/inject 适配。
 *
 * @module context/configProviderContext
 */

import { computed, getCurrentInstance, inject, provide } from 'vue'
import type { App, ComputedRef, InjectionKey } from 'vue'

import { mergeContextFormConfig } from '../config/mergeContextFormConfig'

import type { SchemxTableDisplayOptions } from '../config/tableDisplayOptions'
import type { SchemxFormConfig, Values } from '@schemx/core'

/**
 * App 和 ConfigProvider 共享的配置选项，兼容平铺 Form 默认值。
 * @typeParam TValues - Form 默认值关联的表单值类型。
 */
export interface SchemxConfigProviderOptions<
  TValues extends Values = Values,
> extends SchemxFormConfig<TValues> {
  /**
   * Form 默认值，优先于同层的平铺配置。
   */
  readonly form?: SchemxFormConfig<TValues>
  /**
   * Table 展示默认值。
   */
  readonly table?: SchemxTableDisplayOptions
}

/**
 * 最近 Provider 与 App 合并后的配置。
 */
export interface SchemxConfigContextValue {
  /**
   * Form 默认值。
   */
  readonly form: SchemxFormConfig
  /**
   * Table 展示默认值。
   */
  readonly table: SchemxTableDisplayOptions
}

// 保留原有 Form 上下文引用，并用独立的键注入 Table 配置。
const FORM_CONFIG_KEY: InjectionKey<ComputedRef<SchemxFormConfig>> = Symbol(
  'schemx:config-provider'
)

const TABLE_CONFIG_KEY: InjectionKey<ComputedRef<SchemxTableDisplayOptions>> = Symbol(
  'schemx:table-config-provider'
)

/**
 * 冻结合并快照的受管层级；Registry、组件及嵌套引用保持原样，不被递归冻结。
 * @param config - 由合并过程新建的配置快照。
 * @returns 同一快照，受管层级已冻结。
 */
function freezeManagedLevels<TConfig extends SchemxFormConfig>(config: TConfig): TConfig {
  if (config.schemaConfig !== undefined) {
    Object.freeze(config.schemaConfig)
  }

  if (config.rendererProps !== undefined) {
    for (const props of Object.values(config.rendererProps)) {
      if (props !== undefined) {
        Object.freeze(props)
      }
    }

    Object.freeze(config.rendererProps)
  }

  if (config.validatorAdapters !== undefined) {
    Object.freeze(config.validatorAdapters)
  }

  return Object.freeze(config) as TConfig
}

/**
 * 合并 Table 展示默认值，仅复制支持的字段。
 * @param options - 当前层的 Table 展示选项。
 * @param defaults - 祖先提供的 Table 展示默认值。
 */
function mergeTableDisplayOptions(
  options: SchemxTableDisplayOptions | undefined,
  defaults?: SchemxTableDisplayOptions
): SchemxTableDisplayOptions {
  // 省略时向上继承。空字符串仍是有效配置。
  const emptyText = options?.emptyText ?? defaults?.emptyText

  return emptyText === undefined ? {} : { emptyText }
}

/**
 * 为当前 Vue App 提供 Form 和 Table 根配置，按提交的域替换已有值。
 *
 * `schemaConfig`、`rendererProps` 和 adapter 列表会复制并冻结受管层级。
 * 扩展字段与 Registry 实例保留原引用。
 *
 * @param app - 要提供配置的 Vue App。
 * @param config - App 默认配置。平铺参数作为 Form 配置，省略参数时清空 Form 配置。
 *
 * @example
 * ```ts
 * const app = createApp(App)
 * provideSchemxAppConfig(app, {
 *   form: { schemaConfig: { readonly: true } },
 *   table: { emptyText: "暂无记录" },
 * })
 * app.mount("#app")
 * ```
 */
export function provideSchemxAppConfig(
  app: App,
  config: SchemxConfigProviderOptions = {}
): void {
  // 平铺字段只参与 Form 的配置合并。
  const { form, table, ...flatForm } = config

  // 只提交 Table 时保留 Form；旧的空调用仍清空 Form 覆盖。
  const tableOnly =
    table !== undefined && form === undefined && Object.keys(flatForm).length === 0

  // 分别生成快照，完成合并后再安装，避免留下一半更新的配置。
  const formDefaults = tableOnly
    ? undefined
    : freezeManagedLevels(mergeContextFormConfig([form ?? {}, flatForm]))

  const tableDefaults = table === undefined ? undefined : mergeTableDisplayOptions(table)

  if (formDefaults !== undefined) {
    app.provide(
      FORM_CONFIG_KEY,
      computed(() => formDefaults)
    )
  }

  if (tableDefaults !== undefined) {
    app.provide(
      TABLE_CONFIG_KEY,
      computed(() => tableDefaults)
    )
  }
}

/**
 * 创建并注入合并后的组件树级配置上下文。
 *
 * 子级提供的配置优先于父级；省略的配置项沿用最近祖先的值。
 * 此处仅合并 Provider/App 来源，其余默认值在组件和工厂边界处理。
 *
 * @param config - 当前 ConfigProvider 的响应式配置。
 *
 * @example
 * ```ts
 * setup() {
 *   const config = computed(() => ({ form: { schemaConfig: { readonly: true } } }))
 *   provideConfigProviderContext(config)
 * }
 * ```
 */
export function provideConfigProviderContext(
  config: ComputedRef<SchemxConfigProviderOptions>
): void {
  const parentForm = inject(FORM_CONFIG_KEY, undefined)

  const parentTable = inject(TABLE_CONFIG_KEY, undefined)

  // Form 的分域值优先于平铺值，再沿用父级默认值。
  const form = computed(() => {
    const { form, table: _table, ...flatForm } = config.value

    return freezeManagedLevels(
      mergeContextFormConfig([form ?? {}, flatForm, parentForm?.value ?? {}])
    )
  })

  const table = computed(() =>
    mergeTableDisplayOptions(config.value.table, parentTable?.value)
  )

  provide(FORM_CONFIG_KEY, form)
  provide(TABLE_CONFIG_KEY, table)
}

/**
 * 提供配置的旧入口。
 * @deprecated 业务侧请使用 ConfigProvider 组件。
 * @param config - 当前组件的响应式配置。
 * @example createConfigProviderContext(computed(() => ({ schemaConfig: {} })))
 */
export function createConfigProviderContext(config: ComputedRef<SchemxFormConfig>): void {
  provideConfigProviderContext(config)
}

/**
 * 获取最近祖先 ConfigProvider 的当前配置。
 * @deprecated 请改用 useConfigProviderContextRef()?.value。
 *
 * @returns 最近 Provider 的配置；没有 Provider 时返回 `undefined`。
 *
 * @example
 * ```ts
 * setup() {
 *   const config = useConfigProviderContext()
 *   return { config }
 * }
 * ```
 */
export function useConfigProviderContext(): SchemxFormConfig | undefined {
  return useConfigProviderContextRef()?.value
}

/**
 * 获取最近祖先 ConfigProvider 的平铺 Form 配置引用。
 *
 * 只能在 Vue 组件实例中读取；其他调用位置返回 `undefined`。
 *
 * @returns 最近 Provider 的响应式配置；没有组件实例或 Provider 时返回 `undefined`。
 *
 * @example
 * ```ts
 * setup() {
 *   const config = useConfigProviderContextRef()
 *   return { config }
 * }
 * ```
 */
export function useConfigProviderContextRef(): ComputedRef<SchemxFormConfig> | undefined {
  return injectConfigContext(FORM_CONFIG_KEY)
}

/**
 * 读取最近 Provider 或 App 的 Form 和 Table 配置引用。
 * @returns 当前可继承的配置引用。组件树未提供配置时返回 `undefined`。
 * @example const config = useSchemxConfigContextRef()?.value
 */
export function useSchemxConfigContextRef():
  ComputedRef<SchemxConfigContextValue> | undefined {
  // 各域独立继承，可能只存在其中一个注入值。
  const form = useConfigProviderContextRef()

  const table = useTableConfigContextRef()

  if (form === undefined && table === undefined) {
    return undefined
  }

  return computed(() => ({ form: form?.value ?? {}, table: table?.value ?? {} }))
}

/**
 * 读取最近 Provider 或 App 的 Table 展示配置引用。
 * @example const emptyText = useTableConfigContextRef()?.value.emptyText
 */
export function useTableConfigContextRef():
  ComputedRef<SchemxTableDisplayOptions> | undefined {
  return injectConfigContext(TABLE_CONFIG_KEY)
}

/**
 * 在组件实例中查找对应域的配置。
 * @typeParam TConfig - 注入的配置类型。
 * @param key - 对应域的注入键。
 */
function injectConfigContext<TConfig>(
  key: InjectionKey<ComputedRef<TConfig>>
): ComputedRef<TConfig> | undefined {
  if (getCurrentInstance() === null) {
    return undefined
  }

  return inject(key, undefined)
}
