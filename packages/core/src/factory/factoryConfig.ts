import { mergeFormConfig } from '../form/config'
import { createPresetRuleRegistry, createRendererRegistry } from '../form/registry'
import { assignDefined } from '../shared'
import { mergeConfig } from '../shared/config'

import type { DeprecatedFormConfig } from '../compat'
import type { SchemxFormConfig } from '../form/config'
import type { Values } from '../shared/path'
import type { SchemxTableConfig } from '../table'

/**
 * 工厂、全局、App、Provider 可继承的共享默认配置。
 *
 * 表单显式传入的同名字段覆盖继承值，多层工厂配置由 `createSchemx()` 合并。
 * 实例数据、字段规则、业务回调和生命周期仅由 `CreateFormOptions` 声明。
 *
 * @typeParam TValues - 当前表单值类型，关联 Schema 默认值、Renderer Props 和适配层选项。
 */
export interface SchemxConfig<
  TValues extends Values = Values,
> extends DeprecatedFormConfig {
  /**
   * 后续 Form 的共享默认值。
   */
  readonly form?: SchemxFormConfig<TValues>
  /**
   * 后续 Table 的共享默认值。
   */
  readonly table?: SchemxTableConfig
}

/**
 * 工厂共享的 Form 配置快照，包含固定共享的两个 Registry。
 */
export type SchemxFactoryFormConfig = Readonly<
  SchemxFormConfig &
    Required<Pick<SchemxFormConfig, 'rendererRegistry' | 'presetRuleRegistry'>>
>

/**
 * 工厂创建时捕获的 Form 与 Table 基线配置。
 */
export interface SchemxFactoryBaseline {
  readonly form: SchemxFactoryFormConfig
  readonly table: SchemxTableConfig
}

/**
 * 归一化单层新旧形状的工厂配置，提取其中的 Form 配置并以 `form` 分域优先。
 *
 * 旧版平铺字段作为同层低优先级值，通过 `mergeConfig` 与 `form` 合并；因此分域内显式
 * `undefined` 可清除同层平铺值。跨层继承时的顶层 `undefined` 跳过由 `mergeFormConfig` 处理。
 * `table` 不参与并会被忽略。
 *
 * @typeParam TValues - 用于关联 Schema 默认值与扩展配置的表单值类型。
 * @param options - 包含新形状 `form` 与旧版平铺字段的单层配置。
 * @returns 归一化后的新 Form 配置。
 *
 * @example
 * mergeFormDifferences({ debug: true, form: { debug: false } })
 * // { debug: false }
 */
export function mergeFormDifferences<TValues extends Values = Values>(
  options: SchemxConfig<TValues>
): SchemxFormConfig<TValues> {
  const { form, table: _table, ...legacyForm } = options

  return mergeConfig<SchemxFormConfig<TValues>>(
    form,
    legacyForm as SchemxFormConfig<TValues>
  )
}

/**
 * 合并多份工厂配置为 Form 与 Table 基线，并补齐工厂共享的 Registry。
 *
 * 每份配置先经 `mergeFormDifferences` 归一化为一份 Form 配置（分域 `form` 优先于旧平铺字段），
 * 再按配置参数优先级合并；Form 顶层 `undefined` 继续继承低优先级值，
 * Table 按顶层属性浅合并并跳过 `undefined`。
 *
 * @param configs - 按优先级从高到低排列的工厂配置。
 * @returns 工厂 Form 与 Table 基线配置。
 *
 * @example
 * const baseline = createFactoryConfig({ form: { debug: true } })
 */
export function createFactoryConfig(
  ...configs: readonly (SchemxConfig | undefined)[]
): SchemxFactoryBaseline {
  const formLayers: SchemxFormConfig[] = []

  for (const config of configs) {
    if (config !== undefined) {
      formLayers.push(mergeFormDifferences(config))
    }
  }

  const form = mergeFormConfig(formLayers)

  const table: Record<string, unknown> = {}

  // Table 从最低优先级向高优先级写入，跳过 undefined 并保留属性值引用。
  for (let index = configs.length - 1; index >= 0; index -= 1) {
    const tableLayer = configs[index]?.table

    if (tableLayer !== undefined) {
      assignDefined(table, tableLayer)
    }
  }

  return {
    form: {
      ...form,
      rendererRegistry:
        form.rendererRegistry ??
        createRendererRegistry(form.defaultRendererType ?? 'input'),
      presetRuleRegistry: form.presetRuleRegistry ?? createPresetRuleRegistry(),
    },
    table: table as SchemxTableConfig,
  }
}
