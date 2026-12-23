import { defineMergedProperty } from '../../shared'

import { defaultSchemxConfig, defaultSchemxConfigKeys } from './defaultSchemxConfig'
import { formInstanceKeys } from './types'

import type { SchemxFormConfig } from './types'
import type { SchemxRendererPropsMap, SchemxSchemaConfig, Values } from '../types'

/**
 * Form 共享配置快照。
 *
 * 只读约束仅存在于类型层；属性值引用的对象保留原有引用与可变语义。
 *
 * @typeParam TValues - 用于关联 Schema 默认值、Renderer Props 与扩展配置的表单值类型。
 */
export interface SchemxConfigSnapshot<TValues extends Values = Values> extends Readonly<
  Omit<SchemxFormConfig<TValues>, 'schemaConfig' | 'rendererProps'>
> {
  readonly schemaConfig?: Readonly<Partial<SchemxSchemaConfig<TValues>>>
  readonly rendererProps?: {
    readonly [TKey in keyof SchemxRendererPropsMap<TValues>]: Readonly<
      SchemxRendererPropsMap<TValues>[TKey]
    >
  }
}

// 不参与 Form 共享配置合并的分域包装键。
const factoryDomainKeys = new Set(['form', 'table'])

/**
 * 合并 Form 共享配置层，按优先级从高到低排列。
 *
 * 顶层 `undefined` 视为未配置并继续继承低优先级值；`schemaConfig` 按属性合并，
 * 属性值保留原引用且显式 `undefined` 会被保留（解析阶段回退 Core 默认值）；
 * `rendererProps` 按渲染器类型与 Props 属性两层合并，Props 内部值保留原引用；
 * 数组与其他顶层值直接替换并保留引用。实例数据、回调及分域包装键不参与合并，
 * 输入对象不会被修改，结果容器的属性 getter 只求值一次。
 *
 * @typeParam TValues - 用于关联 Schema 默认值与扩展配置的表单值类型。
 * @param configs - 按优先级从高到低排列的 Form 配置层。
 * @returns 合并后的新 Form 配置。
 *
 * @example
 * mergeFormConfig([
 *   { schemaConfig: { readonly: false } },
 *   { schemaConfig: { readonly: true, disabled: true } },
 * ])
 */
export function mergeFormConfig<TValues extends Values = Values>(
  configs: readonly (SchemxFormConfig<TValues> | undefined)[]
): SchemxFormConfig<TValues> {
  const result: Record<string, unknown> = {}

  const schemaLayers: Partial<SchemxSchemaConfig<TValues>>[] = []

  const rendererPropsLayers: SchemxRendererPropsMap<TValues>[] = []

  // 从最低优先级向高优先级遍历，高优先级写入时自然覆盖已有属性。
  for (let index = configs.length - 1; index >= 0; index -= 1) {
    const layer = configs[index]

    if (layer === undefined) {
      continue
    }

    for (const key of Object.keys(layer)) {
      if (formInstanceKeys.has(key) || factoryDomainKeys.has(key)) {
        continue
      }

      const value = (layer as Record<string, unknown>)[key]

      if (value === undefined) {
        continue
      }

      if (key === 'schemaConfig') {
        schemaLayers.push(value as Partial<SchemxSchemaConfig<TValues>>)
      } else if (key === 'rendererProps') {
        rendererPropsLayers.push(value as SchemxRendererPropsMap<TValues>)
      } else if (key === 'schedulerOptions') {
        // 浅拷贝调度容器，避免创建后外部原地修改泄漏进配置快照。
        defineMergedProperty(result, key, {
          ...(value as Record<string, unknown>),
        })
      } else {
        defineMergedProperty(result, key, value)
      }
    }
  }

  if (schemaLayers.length > 0) {
    const schemaConfig: Record<string, unknown> = {}

    // schemaLayers 已按低优先级到高优先级排列，逐属性写入保留显式 undefined。
    for (const layer of schemaLayers) {
      for (const key of Object.keys(layer)) {
        defineMergedProperty(schemaConfig, key, (layer as Record<string, unknown>)[key])
      }
    }

    result.schemaConfig = schemaConfig
  }

  if (rendererPropsLayers.length > 0) {
    const rendererProps: Record<string, Record<string, unknown>> = {}

    for (const layer of rendererPropsLayers) {
      for (const type of Object.keys(layer)) {
        const props = (layer as Record<string, Record<string, unknown>>)[type]

        if (props !== undefined) {
          defineMergedProperty(rendererProps, type, {
            ...rendererProps[type],
            ...props,
          })
        }
      }
    }

    result.rendererProps = rendererProps
  }

  return result as SchemxFormConfig<TValues>
}

/**
 * 为单个已合并 Form 配置补齐 Schema 内置默认值。
 *
 * 仅补齐嵌套字段默认值，其他配置项保持原值；输入及嵌套配置不会被修改。
 * `schemaConfig` 中缺失或显式为 `undefined` 的字段均回退到 Core 内置默认值。
 *
 * @typeParam TValues - 用于关联 Schema 默认值与扩展配置的表单值类型。
 * @param config - 已合并或待解析的 Form 配置。
 * @returns 可直接供 Runtime 消费的完整 Form 配置。
 *
 * @example
 * resolveSchemxConfig({ schemaConfig: { readonly: true } })
 */
export function resolveSchemxConfig<TValues extends Values = Values>(
  config: SchemxFormConfig<TValues> = {}
): SchemxFormConfig<TValues> & { schemaConfig: SchemxSchemaConfig<TValues> } {
  const { schemaConfig, ...options } = config

  // Runtime 消费的完整 Schema 配置。
  const resolvedSchemaConfig: SchemxSchemaConfig<TValues> = {
    ...defaultSchemxConfig,
    ...schemaConfig,
  }

  // 将缺失或显式 undefined 的字段归一化为内置默认值。
  for (const key of defaultSchemxConfigKeys) {
    Object.assign(resolvedSchemaConfig, {
      [key]: resolvedSchemaConfig[key] ?? defaultSchemxConfig[key],
    })
  }

  return {
    ...options,
    schemaConfig: resolvedSchemaConfig,
  }
}
