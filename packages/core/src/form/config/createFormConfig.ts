import { isEqual, omit, pick } from 'es-toolkit'

import { batchUpdates, createReactiveScope, createSignal } from '../../shared/reactivity'

import { mergeFormConfig, resolveSchemxConfig } from './mergeFormConfig'

import type { SchemxFormConfig } from './types'
import type { ReadonlyState } from '../../shared/reactivity'
import type { SchemxSchemaConfig, Values } from '../types'

// 子系统创建选项固定；运行期只替换消费配置，不重建 Registry、Validator 或 Scheduler。
export const creationConfigKeys = [
  'rendererRegistry',
  'presetRuleRegistry',
  'validatorAdapters',
  'defaultRendererType',
  'debug',
  'schedulerOptions',
  'validationConcurrency',
] as const

/**
 * 创建时固定的引擎选项。
 */
type CreationConfigKey = (typeof creationConfigKeys)[number]

/**
 * 可以在运行期替换的消费配置，优先于固定的库默认值。
 *
 * @typeParam TValues - 当前表单值类型。
 */
export type FormConfig<TValues extends Values = Values> = Omit<
  SchemxFormConfig<TValues>,
  CreationConfigKey
> & {
  readonly [TKey in CreationConfigKey]?: never
}

/**
 * 表单运行期配置及其订阅。
 *
 * @typeParam TValues - 当前表单值类型。
 */
export interface FormConfigModel<TValues extends Values> {
  /**
   * 已提交给 Runtime 的生效配置。
   */
  readonly state: ReadonlyState<SchemxFormConfig<TValues>>
  /**
   * 供 Runtime 初次装配读取同一结果，不建立依赖。
   */
  getConfig(this: void): SchemxFormConfig<TValues>
  /**
   * 完整替换消费配置，未提供的属性回退到创建时的初始生效配置。
   *
   * @param config - 最高优先级的消费配置。
   * @param apply - 本次更新在状态发布前执行的编译提交。
   */
  setConfig(
    this: void,
    config: FormConfig<TValues>,
    apply?: ApplyFormConfig<TValues>
  ): void
  /**
   * 局部更新消费配置中的 Schema 默认值，保留原有清除语义。
   * @param partial - 缺省保留，显式 undefined 恢复 Core 默认值的属性。
   * @param apply - 本次更新在状态发布前执行的编译提交。
   */
  updateSchemaConfig(
    this: void,
    partial: Partial<SchemxSchemaConfig<TValues>>,
    apply?: ApplyFormConfig<TValues>
  ): void
  /**
   * 停止配置订阅并禁止后续配置提交，由 Form 统一调用。
   */
  dispose(this: void): void
}

/**
 * 配置发布前同步应用编译结果。
 * @typeParam TValues - 当前表单值类型。
 * @param config - 本次完整生效配置。
 */
export type ApplyFormConfig<TValues extends Values> = (
  config: SchemxFormConfig<TValues>
) => void

/**
 * 持有已解析的初始配置作为运行期回退基线，并在 Runtime 接受更新后发布配置状态。
 *
 * @typeParam TValues - 当前表单值类型。
 * @param config - 已完成创建装配的初始配置，同时作为 `setConfig` 撤销消费覆盖时的回退基线。
 * @returns 表单运行期配置模型。
 * @example
 * const configuration = createFormConfig({ schemaConfig: { readonly: true } })
 */
export function createFormConfig<TValues extends Values>(
  config: SchemxFormConfig<TValues> = {}
): FormConfigModel<TValues> {
  const scope = createReactiveScope()

  const current = createSignal(config)

  // 首份初始配置固定为回退基线，后续状态替换不修改该引用。
  const baseline = config

  const state = scope.state(() => current.value)

  const getConfig = (): SchemxFormConfig<TValues> => current.peek()

  const commit = (
    next: SchemxFormConfig<TValues>,
    submitted: SchemxFormConfig<TValues>,
    apply?: ApplyFormConfig<TValues>
  ): void => {
    const previous = current.peek()

    // 编译相关配置只比较一次；显式提交的对象仍需覆盖其内部原地修改。
    const runtimeChanged =
      !shallowEqual(previous.schemaConfig, next.schemaConfig, isEqual) ||
      !shallowEqual(previous.rendererProps, next.rendererProps, (first, second) =>
        shallowEqual(first, second, isEqual)
      ) ||
      hasSubmittedObjects(submitted.schemaConfig, next.schemaConfig) ||
      Object.entries(submitted.rendererProps ?? {}).some(([type, props]) =>
        hasSubmittedObjects(props, Reflect.get(next.rendererProps ?? {}, type))
      )

    const stateChanged =
      runtimeChanged ||
      hasSubmittedObjects(omit(submitted, ['schemaConfig', 'rendererProps']), next) ||
      !shallowEqual(
        previous,
        next,
        (first, second, key) =>
          key === 'schemaConfig' || key === 'rendererProps' || Object.is(first, second)
      )

    if (!stateChanged) {
      return
    }

    batchUpdates(() => {
      if (runtimeChanged) {
        apply?.(next)
      }

      current.value = next
    })
  }

  const setConfig: FormConfigModel<TValues>['setConfig'] = (input, apply) => {
    if (scope.disposed) {
      return
    }

    for (const key of creationConfigKeys) {
      if (Object.hasOwn(input, key)) {
        throw new TypeError(
          `[schemx] Form config cannot change creation option "${key}".`
        )
      }
    }

    const submitted = mergeFormConfig<TValues>([input])

    const previous = current.peek()

    const next = {
      ...mergeFormConfig<TValues>([submitted, baseline]),
      ...pick(previous, creationConfigKeys),
    }

    commit(
      next.schemaConfig === undefined && previous.schemaConfig === undefined
        ? next
        : resolveSchemxConfig(next),
      submitted,
      apply
    )
  }

  /**
   * 保留旧局部更新行为，但不再直接修改 Runtime 配置。
   * @param partial - 需要更新的 Schema 默认属性。
   * @param apply - 本次更新在状态发布前执行的编译提交。
   */
  const updateSchemaConfig: FormConfigModel<TValues>['updateSchemaConfig'] = (
    partial,
    apply
  ) => {
    if (scope.disposed) {
      return
    }

    const submitted = { schemaConfig: { ...partial } }

    const previous = current.peek()

    const next = resolveSchemxConfig({
      ...previous,
      schemaConfig: { ...previous.schemaConfig, ...submitted.schemaConfig },
    })

    commit(next, submitted, apply)
  }

  // 释放配置模型自身的订阅；已取得的状态仍可读取最后一次生效结果。
  const dispose = (): void => scope.dispose()

  return { state, getConfig, setConfig, updateSchemaConfig, dispose }
}

/**
 * 按属性比较值，允许受管对象忽略合并生成的容器引用。
 * @param previous - 旧属性值。
 * @param next - 新属性值。
 * @param key - 当前属性名。
 */
type ConfigValueComparator = (previous: unknown, next: unknown, key: string) => boolean

/**
 * 比较对象的一层属性；缺省对象视为空对象。
 * @param previous - 旧对象。
 * @param next - 新对象。
 * @param compare - 属性比较规则，默认保持身份语义。
 */
function shallowEqual(
  previous: unknown,
  next: unknown,
  compare: ConfigValueComparator = Object.is
): boolean {
  const first = previous ?? {}

  const second = next ?? {}

  if (typeof first !== 'object' || typeof second !== 'object') {
    return Object.is(first, second)
  }

  const keys = Object.keys(first)

  return (
    keys.length === Object.keys(second).length &&
    keys.every(
      (key) =>
        Object.hasOwn(second, key) &&
        compare(Reflect.get(first, key), Reflect.get(second, key), key)
    )
  )
}

/**
 * 检查本次显式提交的对象引用，使其内部原地修改仍能触发更新。
 * @param submitted - 已捕获的提交属性。
 * @param resolved - 本次生效属性；受管容器自身由合并过程新建。
 */
function hasSubmittedObjects(submitted: object | undefined, resolved: unknown): boolean {
  if (resolved === null || typeof resolved !== 'object') {
    return false
  }

  return Object.entries(submitted ?? {}).some(
    ([key, value]) =>
      value !== null &&
      typeof value === 'object' &&
      Object.is(Reflect.get(resolved, key), value)
  )
}
