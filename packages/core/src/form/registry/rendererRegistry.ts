/**
 * 为共享 Renderer 注册表提供 Form 的键、Props、字典规则和初始回退配置。
 *
 * @module core/form/registry/rendererRegistry
 *
 * @example
 * ```ts
 * import { createRendererRegistry, type RendererMap } from '@schemx/core'
 *
 * // 定义渲染器组件
 * const InputRenderer = (props) => <input {...props} />
 * const SelectRenderer = (props) => <select {...props} />
 * const TextRenderer = (props) => <span>{props.value}</span>
 *
 * // 创建注册中心，带默认渲染器
 * const registry = createRendererRegistry('text')
 *
 * // 单个注册
 * registry.register('input', InputRenderer)
 * registry.register('select', SelectRenderer)
 *
 * // 批量注册
 * const renderers: RendererMap = {
 *   text: TextRenderer,
 *   number: InputRenderer,
 *   date: InputRenderer
 * }
 * registry.registerAll(renderers)
 *
 * // 获取渲染器（精确查询，未注册返回 undefined）
 * const exact = registry.get('input')
 * const missing = registry.get('unknown') // => undefined
 *
 * // 解析渲染器（未注册时回退到默认类型）
 * const fallback = registry.resolve('unknown') // => 默认的 'text'
 *
 * // 检查是否存在
 * registry.has('input') // => true
 *
 * // 获取所有类型
 * registry.keys() // => ['input', 'select', 'text', 'number', 'date']
 *
 * // 设置回退渲染器
 * registry.setFallback('input')
 * registry.getFallback() // => 'input'
 *
 * // 取消注册
 * registry.unregister('date')
 *
 * // 清空所有
 * registry.clear()
 * ```
 */

import {
  type ArrayTarget,
  type OptionOf,
  resolveDictionaryTarget,
} from '../../shared/dictionary'
import {
  type BaseRendererDescriptor,
  type BaseRendererEntry,
  createBaseRendererRegistry,
  type RendererDescriptorWithOptions,
  type RendererRegistryCore,
  type RendererRegistryFallback,
  type RendererPropsTransformer as SharedRendererPropsTransformer,
} from '../../shared/registry'

import type { Values } from '../../shared/path'
import type { DictionaryKeyMap } from '../dictionary'
import type { SchemxRendererDefinition, SchemxRendererKey } from './rendererDefinition'
import type { SchemxViewFieldSchema } from '../runtime/view'
import type { SchemxComponentProps, SchemxInstance } from '../types'

/** 阻止 fallbackType 反向推断 Registry 的表单值泛型。 */
type RendererRegistryNoInfer<TValues> = [TValues][TValues extends unknown ? 0 : never]

/**
 * 默认目标需能接收省略 `targetKey` 时推导出的选项。
 *
 * @typeParam TProps - 对应 Renderer 的 Props。
 */
type DefaultTargetFor<TProps> =
  'options' extends ArrayTarget<TProps>
    ? {
        [TTarget in ArrayTarget<TProps>]: [
          OptionOf<TProps['options' & keyof TProps]>,
        ] extends [OptionOf<TProps[TTarget]>]
          ? TTarget
          : never
      }[ArrayTarget<TProps>]
    : ArrayTarget<TProps>

/**
 * 从 Form Renderer Props 推导字典的默认目标；没有 Props 声明时允许通用目标。
 *
 * @typeParam TValues - Renderer 定义使用的表单值类型。
 * @typeParam TKey - 当前 Renderer 类型。
 */
type RendererDictionaryTarget<
  TValues extends Values,
  TKey extends string,
> = TKey extends keyof SchemxRendererDefinition<TValues>
  ? DefaultTargetFor<SchemxRendererDefinition<TValues>[TKey]>
  : string

/**
 * Form Renderer Props 转换器执行时可读取的当前表单上下文。
 *
 * @typeParam TValues - 表单值对象类型。
 */
export interface RendererTransformContext<TValues extends Values = Values> {
  /** 当前字段的最终 ViewSchema。 */
  readonly schema: SchemxViewFieldSchema<TValues>
  /** 当前表单实例。 */
  readonly form: SchemxInstance<TValues>
}

/**
 * Form Renderer Props 转换器。
 *
 * 转换器必须同步返回最终传给 Renderer 的 Props；返回值不会再与输入 Props 合并。
 *
 * @typeParam TValues - 表单值对象类型。
 * @typeParam TKey - Renderer 类型标识。
 * @param props - 按当前 Renderer 类型推导的只读 Props。
 * @param context - 当前字段的 ViewSchema 与 Form 实例。
 * @returns 最终传给 Renderer 组件的 Props。
 *
 * @example
 * ```ts
 * const transformProps: RendererPropsTransformer = (props, { schema }) => ({
 *   ...props,
 *   placeholder: schema.placeholder,
 * })
 * ```
 */
export type RendererPropsTransformer<
  TValues extends Values = Values,
  TKey extends string = SchemxRendererKey<TValues>,
> = SharedRendererPropsTransformer<
  SchemxComponentProps<TValues, TKey>,
  RendererTransformContext<TValues>
>

/**
 * Form Renderer 提供的字典默认配置。
 *
 * @typeParam TTarget - 接收选项数组的组件属性。
 */
export interface RendererDictionaryDescriptor<TTarget extends string = string> {
  /** 接收字典选项的默认组件属性。 */
  readonly targetKey: TTarget
  /** 省略 formatter 时使用的选项字段映射。 */
  readonly keys?: DictionaryKeyMap
}

/**
 * 表单 Renderer 注册描述。
 *
 * @typeParam TRenderer - UI 框架 Renderer 组件类型。
 * @typeParam TValues - 表单值对象类型。
 * @typeParam TKey - Renderer 类型标识。
 */
export type RendererDescriptor<
  TRenderer = unknown,
  TValues extends Values = Values,
  TKey extends string = SchemxRendererKey<TValues>,
> = RendererDescriptorWithOptions<
  BaseRendererDescriptor<
    TRenderer,
    SchemxComponentProps<TValues, TKey>,
    RendererTransformContext<TValues>
  > & {
    /** 字段字典默认配置；true 使用 options，显式 undefined 表示不提供默认配置。 */
    dictionary?:
      | RendererDictionaryDescriptor<RendererDictionaryTarget<TValues, TKey>>
      | ('options' extends RendererDictionaryTarget<TValues, TKey> ? true : never)
      | undefined
  },
  'transformProps' | 'dictionary'
>

/**
 * Renderer 注册输入：直接传组件或传入带 Props 转换器的描述对象。
 *
 * @typeParam TRenderer - UI 框架 Renderer 组件类型。
 * @typeParam TValues - 表单值对象类型。
 * @typeParam TKey - Renderer 类型标识。
 */
export type RendererRegistration<
  TRenderer = unknown,
  TValues extends Values = Values,
  TKey extends string = SchemxRendererKey<TValues>,
> = TRenderer | RendererDescriptor<TRenderer, TValues, TKey>

/**
 * Registry 中规范化后的 Form Renderer 条目。
 *
 * @typeParam TRenderer - UI 框架 Renderer 组件类型。
 * @typeParam TValues - 表单值对象类型。
 * @typeParam TKey - Renderer 类型标识。
 */
export interface RendererEntry<
  TRenderer = unknown,
  TValues extends Values = Values,
  TKey extends string = SchemxRendererKey<TValues>,
> extends BaseRendererEntry<
  TRenderer,
  SchemxComponentProps<TValues, TKey>,
  RendererTransformContext<TValues>
> {
  /** 已规范化的字典默认配置。 */
  readonly dictionary?: RendererDictionaryDescriptor
}

/**
 * 渲染器映射类型，值可以是组件或带 Props 转换器的描述对象。
 *
 * key 为渲染器类型字符串，value 为对应的 Renderer 注册输入。
 *
 * @typeParam TValues - 表单值对象类型。
 */
export type RendererMap<TValues extends Values = Values> = {
  [TKey in SchemxRendererKey<TValues>]?: RendererRegistration<unknown, TValues, TKey>
}

type FormRendererTypes<TValues extends Values> = {
  [TKey in SchemxRendererKey<TValues>]: {
    descriptor: RendererDescriptor<unknown, TValues, TKey>
    entry: RendererEntry<unknown, TValues, TKey>
  }
}

export type { ResolveEntryOptions } from '../../shared/registry'

/** 使用 Form 的键、Props 和回退解析的 Renderer 注册表。 */
export interface RendererRegistry<TValues extends Values = Values>
  extends
    RendererRegistryCore<SchemxRendererKey<TValues>, FormRendererTypes<TValues>>,
    RendererRegistryFallback<
      SchemxRendererKey<TValues>,
      RendererEntry<unknown, TValues>
    > {}

/** 解析 Form Renderer 的字典简写和选项字段映射。 */
function normalizeFormRendererDictionary(
  _type: string,
  dictionary: unknown
): RendererDictionaryDescriptor {
  if (dictionary === true) {
    return { targetKey: resolveDictionaryTarget(undefined) }
  }

  if (dictionary === null || typeof dictionary !== 'object') {
    throw new TypeError('[schemx] Renderer dictionary 必须为 true 或字典默认配置对象。')
  }

  const config = dictionary as {
    targetKey?: string
    keys?: DictionaryKeyMap
  }

  return {
    targetKey: resolveDictionaryTarget(config.targetKey),
    keys: config.keys,
  }
}

/**
 * 创建独立的 Form 渲染器注册中心实例。
 *
 * @param fallbackType - 回退渲染器类型。
 * @returns 新的 Form Renderer Registry 实例。
 *
 * @remarks
 * 调用方可以通过 `fallbackType` 配置未命中时使用的初始回退键。
 * 共享工厂管理条目与回退状态的响应式更新。
 *
 * @typeParam TValues - 表单值对象类型。
 *
 * @example
 * const registry = createRendererRegistry("input")
 * registry.register("input", InputRenderer)
 */
export function createRendererRegistry<TValues extends Values = Values>(
  fallbackType?: SchemxRendererKey<RendererRegistryNoInfer<TValues>>
): RendererRegistry<TValues> {
  return createBaseRendererRegistry<
    SchemxRendererKey<TValues>,
    FormRendererTypes<TValues>,
    RendererEntry<unknown, TValues>
  >({
    normalizeDictionary: normalizeFormRendererDictionary,
    fallback: { initialKey: fallbackType },
  })
}
