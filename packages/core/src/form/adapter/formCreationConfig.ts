import type { SchemxFormConfig } from '../config'
import type { SchemxInstance, Values } from '../types'

const creationConfigKey = Symbol('schemx:creation-config')

/**
 * 创建时的固定配置记录；不随 Runtime 配置更新而改变。
 *
 * @typeParam TValues - 表单值类型。
 */
export interface FormCreationSnapshot<TValues extends Values = Values> {
  /**
   * 最终共享创建配置，包含实际 Registry 和 Core Schema 默认值。
   */
  readonly config: Readonly<SchemxFormConfig<TValues>>
  /**
   * 运行期 `setConfig` 撤销消费覆盖时的回退基线；与初始生效配置 `config` 相同。
   */
  readonly defaults?: Readonly<SchemxFormConfig<TValues>>
  /**
   * 创建时捕获的工厂继承默认配置，不含本次实例选项与初始 Provider 覆盖；
   * 由工厂创建路径提供，供需要分层响应式回退的适配层读取。
   */
  readonly factoryDefaults?: Readonly<SchemxFormConfig<TValues>>
}

/**
 * 将只读创建记录附加到 Core 实例；可枚举 Symbol 保留 bridge/ref 复制语义。
 * @internal
 * @typeParam TValues - 表单值类型。
 * @param form - 新创建的 Core 实例。
 * @param snapshot - 固定的创建配置记录。
 * @example setFormCreationConfig(form, { config })
 */
export function setFormCreationConfig<TValues extends Values>(
  form: SchemxInstance<TValues>,
  snapshot: FormCreationSnapshot<TValues>
): void {
  Object.defineProperty(form, creationConfigKey, {
    value: Object.freeze(snapshot),
    enumerable: true,
    configurable: true,
  })
}

/**
 * 读取适配层所需的固定创建记录；非 Core 创建的实例返回 undefined。
 * @typeParam TValues - 表单值类型。
 * @param form - Core 实例或保留其 Symbol 的桥接实例。
 * @example const snapshot = getFormCreationConfig(form)
 */
export function getFormCreationConfig<TValues extends Values>(
  form: SchemxInstance<TValues>
): FormCreationSnapshot<TValues> | undefined {
  return Reflect.get(form, creationConfigKey) as FormCreationSnapshot<TValues> | undefined
}
