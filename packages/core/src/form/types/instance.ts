/**
 * 表单实例类型
 *
 * 定义表单实例及传递给动态 renderer 的表单 API。
 *
 * @module types/instance
 */
import type { SchemxSchemaConfig, SetValueAction, SetValuesAction } from './form'
import type { FieldRules } from './rule'
import type { SchemxField } from './schema'
import type { FieldValue, NamePath, Values } from '../../shared/path'
import type { RegistryOptions, RendererRegistrationInput } from '../../shared/registry'
import type { FormConfig } from '../config'
import type {
  FieldDictionaryOptionsAction,
  FieldDictionaryResult,
  FieldDictionarySnapshot,
} from '../dictionary'
import type { PresetRuleEntry } from '../registry'
import type { RendererDescriptor, RendererEntry } from '../registry'
import type { SchemxRendererKey } from '../registry/rendererDefinition'
import type { SchemxViewSchema } from '../runtime/view'
import type { StorePending } from '../store'
import type { ValidationResult } from '../validator'

/**
 * 框架层为表单实例追加方法的声明合并入口。
 *
 * @typeParam TValues - 表单值类型。
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export interface SchemxInstanceDefinition<TValues extends Values = Values> {}

/**
 * 表单实例接口
 *
 * 字段操作始终使用本次传入的路径，不持有或跟随字段身份。
 * 路径 getter 保留响应式依赖收集；异步校验在路径绑定失效时取消。
 * 消费端负责在每次操作前提供目标字段的当前路径。
 *
 * @typeParam TValues - 表单值类型，默认为 Values
 */
export type SchemxInstance<TValues extends Values = Values> = {
  /**
   * 获取单个字段的当前值
   *
   * 读取响应式值；在 computed/watch 中调用时会自动追踪变化。
   *
   * @param name - 字段路径
   * @returns 字段当前值
   *
   * @example
   * ```typescript
   * const name = form.getFieldValue('name')
   * const city = form.getFieldValue('user.address.city')
   * ```
   */
  getFieldValue<TName extends NamePath<TValues>>(
    name: TName
  ): FieldValue<TValues, TName> | undefined

  /**
   * 获取多个字段值
   *
   * 不传参数返回全部当前值，传入路径数组返回指定字段的值；返回对象是读取结果，
   * 不是写入表单状态的入口。
   *
   * @param names - 可选，要获取的字段路径数组
   * @returns 全量当前值或指定字段的值
   *
   * @example
   * ```typescript
   * const latestValues = form.getFieldsValue()       // Readonly<TValues>
   * const partial = form.getFieldsValue(['name', 'email'])
   * ```
   */
  getFieldsValue: {
    (): TValues
    <TName extends NamePath<TValues>>(names: TName[]): Partial<TValues>
    <TName extends NamePath<TValues>>(names?: TName[]): Partial<TValues>
  }

  /**
   * 设置单个字段值并通知订阅者
   *
   * 支持嵌套路径，如 'user.address.city'，不改变 touched 或触发交互回调、自动校验。
   *
   * @param name - 字段路径
   * @param action - 字段值或基于当前值计算下一值的 updater
   *
   * @example
   * ```typescript
   * form.setFieldValue('name', 'John')
   * form.setFieldValue('user.address.city', 'Beijing')
   * ```
   */
  setFieldValue<TName extends NamePath<TValues>>(
    name: TName,
    action: SetValueAction<TValues, TName>
  ): void

  /**
   * 提交用户修改：同步写值并标记 touched，执行 Schema onChange，再按生效配置校验。
   * 隐藏、只读或禁用字段忽略此操作；程序赋值使用 setFieldValue。
   *
   * @param name - 字段路径。
   * @param value - 控件转换后的字段值，不作为 updater 解释。
   * @returns 自动校验结果；未触发校验或交互被忽略时返回 undefined。
   * @example
   * ```ts
   * await form.changeField("name", "Ada")
   * ```
   */
  changeField<TName extends NamePath<TValues>>(
    name: TName,
    value: FieldValue<TValues, TName> | undefined
  ): Promise<ValidationResult<TValues, TName> | undefined>

  /**
   * 提交用户失焦：标记 touched，执行 Schema onBlur，再按生效配置校验。
   * 隐藏、只读或禁用字段忽略此操作，不改变字段值。
   *
   * @param name - 字段路径。
   * @returns 自动校验结果；未触发校验或交互被忽略时返回 undefined。
   * @example
   * ```ts
   * await form.blurField("name")
   * ```
   */
  blurField<TName extends NamePath<TValues>>(
    name: TName
  ): Promise<ValidationResult<TValues, TName> | undefined>

  /**
   * 批量设置字段值并通知订阅者
   *
   * 一次性更新多个字段，只触发一次通知。
   *
   * @param action - 要设置的字段值对象或基于当前值计算下一值的 updater
   *
   * @example
   * ```typescript
   * form.setFieldsValue({ name: 'John', age: 25 })
   * ```
   */
  setFieldsValue: (action: SetValuesAction<TValues>) => void

  /**
   * 获取单个字段值的快照
   *
   * 返回不收集依赖的当前值，适用于需要脱离响应式追踪的场景。
   *
   * @param name - 字段路径
   * @returns 该字段当前值
   *
   * @example
   * ```typescript
   * const name = form.getFieldSnapshot('name') // => 'John'（深拷贝）
   * ```
   */
  getFieldSnapshot<TName extends NamePath<TValues>>(
    name: TName
  ): FieldValue<TValues, TName> | undefined

  /**
   * 获取当前表单值的快照
   *
   * 返回不收集依赖的独立值快照，适用于序列化、提交等场景。
   *
   * @returns 当前表单值组成的新对象
   *
   * @example
   * ```typescript
   * const snapshot = form.getFieldsSnapshot()
   * JSON.stringify(snapshot)
   * ```
   */
  getFieldsSnapshot: {
    (): TValues
    <TName extends NamePath<TValues>>(paths: TName[]): Partial<TValues>
    <TName extends NamePath<TValues>>(paths?: TName[]): Partial<TValues>
  }

  /**
   * 获取表单字段初始值。
   *
   * 不传参返回全量初始值的深拷贝，传入路径返回指定字段的初始值。
   *
   * @param name - 字段路径
   * @returns 全量初始值或指定字段的初始值
   *
   * @example
   * ```typescript
   * form.getInitialValue('name') // => 'John'
   * ```
   */
  getInitialValue<TName extends NamePath<TValues>>(
    name: TName
  ): FieldValue<TValues, TName> | undefined

  /**
   * 获取表单初始值。
   *
   * 不传参返回全量初始值的深拷贝，传入路径返回指定字段的初始值。
   *
   * @param paths - 可选的字段路径数组
   * @returns 全量初始值或指定字段的初始值
   *
   * @example
   * ```typescript
   * form.getInitialValues()         // => { name: 'John', age: 25 }
   * form.getInitialValues(['name']) // => { name: 'John' }
   * ```
   */
  getInitialValues: {
    (): Partial<TValues>
    <TName extends NamePath<TValues>>(paths: TName[]): Partial<TValues>
    <TName extends NamePath<TValues>>(paths?: TName[]): Partial<TValues>
  }

  /**
   * 设置单个字段的初始值。
   *
   * @param name - 字段路径
   * @param action - 要写入的初始值或基于当前初始值计算下一值的 updater
   */
  setInitialValue<TName extends NamePath<TValues>>(
    name: TName,
    action: SetValueAction<TValues, TName>
  ): void

  /**
   * 批量设置多个字段的初始值。
   *
   * @param action - 要设置的初始值对象或基于当前初始值计算下一值的 updater
   *
   * @example
   * ```typescript
   * form.setInitialValues({ name: 'Bob', age: 30 })
   * ```
   */
  setInitialValues: (action: SetValuesAction<TValues>) => void

  /**
   * 检查单个字段是否发生过显式交互。
   *
   * @param name - 字段路径
   * @returns 是否与初始值不同
   *
   * @example
   * ```typescript
   * form.setFieldTouched('name', true)
   * form.isFieldTouched('name') // => true
   * ```
   */
  isFieldTouched<TName extends NamePath<TValues>>(name: TName): boolean

  /**
   * 判断多个字段是否处于 touched 状态。
   *
   * 不传路径时判断任一字段，传入路径数组时判断所有指定字段。
   */
  isFieldsTouched(): boolean
  isFieldsTouched<TName extends NamePath<TValues>>(names: TName[]): boolean

  /**
   * 设置字段交互状态。
   *
   * 传入路径设置字段修改状态。
   *
   * @param name - 字段路径
   * @param value - 值
   *
   * @example
   * ```typescript
   * form.setFieldTouched('name', false)
   * ```
   */
  setFieldTouched<TName extends NamePath<TValues>>(name: TName, value: boolean): void

  /**
   * 批量设置多个字段的 touched 状态。
   *
   * @param names - 字段路径数组
   * @param value - 目标状态，默认为 `true`
   */
  setFieldsTouched<TName extends NamePath<TValues>>(names: TName[], value?: boolean): void

  /**
   * 获取所有发生过显式交互的字段路径。
   *
   * @returns 被修改的字段路径数组
   *
   * @example
   * ```typescript
   * const touched = form.getTouchedFields()
   * // => ['name', 'user.address.city']
   * ```
   */
  getTouchedFields: () => NamePath<TValues>[]

  /**
   * 设置字段的操作中状态
   *
   * 用于标记字段正在进行异步操作（如文件上传），
   * 校验和提交时会检查是否有字段处于操作中状态。
   *
   * @param name - 字段路径
   * @param pending - 是否处于操作中
   * @param message - 可选的操作中提示信息。
   *
   * @example
   * ```typescript
   * form.setFieldPending('avatar', true)   // 上传开始
   * form.setFieldPending('avatar', false)  // 上传结束
   * ```
   */
  setFieldPending<TName extends NamePath<TValues>>(
    name: TName,
    pending: boolean,
    message?: string | string[]
  ): void

  /**
   * 批量设置多个字段的 pending 状态。
   *
   * @param names - 字段路径数组
   * @param pending - 目标状态，默认为 `true`
   * @param message - 可选的操作中提示信息
   */
  setFieldsPending<TName extends NamePath<TValues>>(
    names: TName[],
    pending?: boolean,
    message?: string | string[]
  ): void

  /**
   * 检查单个字段是否处于操作中
   *
   * 返回响应式值，在 effect 中使用时自动追踪变化。
   *
   * @param name - 字段路径
   * @returns 是否处于操作中
   *
   * @example
   * ```typescript
   * form.isFieldPending('avatar') // => true
   * ```
   */
  isFieldPending<TName extends NamePath<TValues>>(name: TName): boolean

  /**
   * 判断多个字段是否处于 pending 状态。
   *
   * 不传路径时判断任一字段，传入路径数组时判断所有指定字段。
   */
  isFieldsPending(): boolean
  isFieldsPending<TName extends NamePath<TValues>>(names: TName[]): boolean

  /**
   * 获取所有处于操作中的字段信息
   *
   * 返回当前所有 pending 状态为 true 的字段路径，无操作中字段时返回空数组。
   *
   * @returns 操作中的字段信息数组，每项包含 field（路径）和 message（提示信息）
   *
   * @example
   * ```typescript
   * form.getPendingFields()
   * // => [{ field: 'avatar' }, { field: 'attachment' }]
   * ```
   */
  getPendingFields: () => StorePending<TValues, NamePath<TValues>>[]

  /**
   * 返回当前是否正在提交表单。
   *
   * 在 `effect()` 中调用时会追踪提交状态变化。
   *
   * @example
   * ```typescript
   * if (form.isLoading()) {
   *   console.log('正在提交')
   * }
   * ```
   */
  isLoading: () => boolean

  /**
   * 重置单个字段到初始值。
   *
   * @param name - 要重置的字段路径
   */
  resetField<TName extends NamePath<TValues>>(name: TName): void

  /**
   * 重置多个字段到初始值。
   *
   * @param names - 要重置的字段路径数组
   *
   * @example
   * ```typescript
   * form.resetFields(['name', 'email'])
   * ```
   */
  resetFields<TName extends NamePath<TValues>>(names: TName[]): void

  /**
   * 重置整个表单到初始值
   *
   * 恢复所有字段到构造时的初始值，并通知订阅者。
   *
   * @example
   * ```typescript
   * form.reset()
   * ```
   */
  reset: () => void

  /**
   * 校验指定字段
   *
   * @param name - 要校验的字段路径
   * @returns 校验结果，成功返回 values，失败返回 errors
   *
   * @example
   * ```typescript
   * const result = await form.validateField('email')
   *
   * if (!result.valid) {
   *   console.log(result.errors)
   * }
   * ```
   */
  validateField<TName extends NamePath<TValues>>(
    names: TName
  ): Promise<ValidationResult<TValues, TName>>

  /**
   * 校验所有已注册字段
   *
   * @returns 校验结果，成功返回 values，失败返回 errors
   *
   * @example
   * ```typescript
   * const result = await form.validate()
   * if (result.valid) {
   *   submitToServer(result.values)
   * }
   * ```
   */
  validate: () => Promise<ValidationResult<TValues>>

  /**
   * 获取单个字段的错误信息快照。
   *
   * @param name - 字段路径
   * @returns 只读错误信息数组，无错误时返回稳定的空数组。
   *
   * @example
   * ```typescript
   * const errors = form.getFieldErrors('email')
   * // => ['邮箱格式错误'] 或 []
   * ```
   */
  getFieldErrors<TName extends NamePath<TValues>>(name: TName): readonly string[]

  /**
   * 获取多个字段的错误信息快照。
   *
   * 不传路径时返回当前存在错误的字段；传入路径时按传入顺序返回。
   */
  getFieldsErrors(names?: readonly NamePath<TValues>[]): readonly {
    readonly name: NamePath<TValues>
    readonly errors: readonly string[]
  }[]

  /**
   * 手动设置字段的错误信息
   *
   * @param name - 字段路径
   * @param errors - 错误信息数组
   *
   * @example
   * ```typescript
   * form.setFieldErrors('username', ['用户名已存在'])
   * ```
   */
  setFieldErrors<TName extends NamePath<TValues>>(
    name: TName,
    errors: readonly string[]
  ): void

  /**
   * 批量设置多个字段的错误信息。
   *
   * @param fields - 字段路径及其错误消息数组
   */
  setFieldsErrors(
    fields: readonly {
      readonly name: NamePath<TValues>
      readonly errors: readonly string[]
    }[]
  ): void

  /**
   * 清除指定字段的全部错误消息。
   *
   * @param name - 要清除错误的字段路径。
   */
  clearFieldErrors<TName extends NamePath<TValues>>(name: TName): void

  /**
   * 清除多个字段的全部错误来源。
   *
   * @param names - 要清除错误的字段路径数组
   */
  clearFieldsErrors(names: readonly NamePath<TValues>[]): void

  /**
   * 清除全部字段的错误信息。
   */
  clearErrors: () => void

  /**
   * 提交表单
   *
   * 先等待依赖并校验所有字段，通过后调用 onFinish，失败调用 onFinishFailed。
   * 内置防重复提交锁，提交进行中重复调用返回同一个 Promise。
   *
   * @returns 校验结果。依赖等待超时时返回表单级失败结果，
   * 不调用提交回调；onFinish 抛错或拒绝时，Promise 会直接拒绝。
   *
   * @example
   * ```typescript
   * const result = await form.submit()
   * if (!result.valid) {
   *   console.log(result.errors)
   * }
   * ```
   */
  submit: () => Promise<ValidationResult<TValues>>

  /**
   * 创建 reactive effect 监听字段或错误变化。
   *
   * 回调内调用 getFieldValue/getFieldErrors 时自动追踪依赖，
   * 当依赖的 reactive value 变化时 effect 自动重新执行。
   *
   * @param fn - effect 回调函数
   * @returns 取消 effect 的函数
   *
   * @example
   * ```typescript
   * const dispose = form.effect(() => {
   *   console.log('name:', form.getFieldValue('name'))
   * })
   * // 当 name 字段变化时 effect 自动重新执行
   * dispose() // 取消 effect
   * ```
   */
  effect: (fn: () => void) => () => void

  /**
   * 批量更新字段值，多次 set 合并为一次 effect 触发。
   *
   * @param fn - 批量操作函数
   *
   * @example
   * ```typescript
   * form.batch(() => {
   *   form.setFieldValue('name', 'Bob')
   *   form.setFieldValue('age', 30)
   * })
   * // 依赖 name 或 age 的 effect 只触发一次
   * ```
   */
  batch: (fn: () => void) => void

  /**
   * 替换当前表单的 root schemas。
   *
   * 字段值、错误和 touched 状态由 store/validator 按字段路径保留；
   * 被移除字段的运行时资源会随 Node 卸载释放。
   *
   * @param schemas - 下一版 root schema 列表
   */
  setSchemas: (schemas: SchemxField<TValues>[]) => void

  /**
   * 基于当前 root schemas 派生下一版 schemas。当前输入被本表单拒绝时，从最近成功提交的列表派生。
   *
   * @param updater - 接收当前 schemas 并返回下一版 schemas 的函数
   */
  updateSchemas: (
    updater: (schemas: readonly SchemxField<TValues>[]) => readonly SchemxField<TValues>[]
  ) => void

  /**
   * 完整替换消费配置，未提供的属性回退到创建时的初始生效配置。
   *
   * 空对象撤销运行期全部覆盖并恢复创建时配置（含创建时 `options` 中的共享配置）；
   * 对比 `updateSchemaConfig` 基于上一次生效值做局部合并，本方法是全量替换。
   * Registry、Validator、Scheduler 等创建选项保持固定。
   * 生效结果通过 state.config 读取与订阅，销毁后忽略更新。
   *
   * @param config - 当前消费端的完整运行期配置。
   * @throws TypeError 输入包含创建期选项。
   *
   * @example
   * form.setConfig({ schemaConfig: { disabled: true } })
   * form.setConfig({})
   */
  setConfig(config: FormConfig<TValues>): void

  /**
   * 更新表单默认配置。
   *
   * 局部更新消费配置中的 schemaConfig，再由 Core 统一合并并刷新视图。
   * 未设置的字段级属性会回退到这些默认值。`TValues` 与创建表单时一致，
   * 必填判断保留字段值联合类型。缺省属性保留当前值；显式 `undefined` 对
   * Core 内置项恢复默认值，其他扩展项清除当前值。对象与数组整体替换，
   * 以相同引用提交时仍刷新；空更新和无变化的标量更新会跳过刷新。
   *
   * @param partial - 要更新的 `schemaConfig` 属性，直接传入默认值，无需再套一层 `schemaConfig`。
   *
   * @example
   * ```typescript
   * form.updateSchemaConfig({ visible: false, disabled: true })
   * ```
   */
  updateSchemaConfig: (partial: Partial<SchemxSchemaConfig<TValues>>) => void

  /**
   * 获取当前 ViewSchemas。
   *
   * @returns 当前可渲染的静态 schema 列表。
   */
  getViewSchemas: () => readonly SchemxViewSchema<TValues>[]

  /**
   * 订阅 ViewSchemas 变化。
   *
   * @param callback - ViewSchemas 变化后的回调。
   * @returns 取消订阅函数。
   */
  subscribeViewSchemas: (
    callback: (schemas: readonly SchemxViewSchema<TValues>[]) => void
  ) => () => void

  /**
   * 等待所有异步依赖解析完成
   *
   * @param timeout - 最大等待时间（毫秒），默认 10000
   * @returns true 表示全部完成，false 表示超时
   */
  waitForDependencies: (timeout?: number) => Promise<boolean>

  /**
   * 获取指定类型的渲染器组件
   *
   * 根据类型标识从内部的 RendererRegistry 中查找对应的渲染器组件。
   * 未找到时回退到回退类型，均不存在则返回 undefined。
   *
   * @param type - 渲染器类型标识
   * @returns 对应的渲染器组件，未找到时返回 undefined
   *
   * @example
   * ```typescript
   * const renderer = form.getRenderer('input')
   * if (renderer) {
   *   // 使用渲染器组件
   * }
   * ```
   */
  getRenderer: (type: SchemxRendererKey) => unknown

  /**
   * 获取指定类型当前生效的规范化 Renderer 条目。
   *
   * 与 `getRenderer` 一样在未命中时使用 Registry fallback；除组件外，条目还包含
   * 可选的 `transformProps` 与字典默认配置。返回值可能来自回退键，因此其
   * `transformProps` 不保证只接受查询键对应的 Props，类型不按查询键收窄。
   * 在响应式副作用中读取时会追踪后续注册与回退变更。
   *
   * @param type - 渲染器类型标识
   * @returns 当前生效的 Renderer 条目，精确匹配与 fallback 均不存在时返回 undefined
   */
  getRendererEntry: (
    type: SchemxRendererKey<TValues>
  ) => RendererEntry<unknown, TValues> | undefined

  /**
   * 注册渲染器组件
   *
   * 将渲染器组件注册到内部的 RendererRegistry，
   * 后续可通过 getRenderer 获取。
   *
   * @param type - 渲染器类型标识
   * @param renderer - 渲染器组件
   *
   * @example
   * ```typescript
   * form.registerRenderer('input', InputComponent)
   * ```
   */
  registerRenderer: {
    <TKey extends SchemxRendererKey<TValues>>(
      type: TKey,
      renderer: RendererDescriptor<unknown, TValues, NoInfer<TKey>>,
      options?: RegistryOptions
    ): void
    <TKey extends SchemxRendererKey<TValues>, TRenderer>(
      type: TKey,
      renderer: RendererRegistrationInput<
        TRenderer,
        RendererDescriptor<unknown, TValues, NoInfer<TKey>>
      >,
      options?: RegistryOptions
    ): void
  }

  /**
   * 检查指定类型的渲染器是否已注册
   *
   * @param type - 渲染器类型标识
   * @returns 是否已注册
   *
   * @example
   * ```typescript
   * if (form.hasRenderer('input')) {
   *   // 渲染器已注册
   * }
   * ```
   */
  hasRenderer: (type: SchemxRendererKey) => boolean

  /**
   * 获取指定名称的校验规则条目
   *
   * 返回原始注册条目（原生规则、Standard Schema 或工厂函数），不执行工厂。
   *
   * @param name - 规则名称
   * @returns 对应的规则条目，未找到时返回 undefined。
   *
   * @example
   * ```typescript
   * const entry = form.getPresetRule('phone')
   * ```
   */
  getPresetRule: (name: string) => PresetRuleEntry | undefined

  /**
   * 注册校验规则
   *
   * 将校验规则注册到当前表单的 PresetRuleRegistry，
   * 后续可通过 getPresetRule / hasPresetRule 查询。
   *
   * @param name - 规则名称
   * @param rule - StandardSchemaV1 实例或工厂函数
   * @param options - 控制覆盖注册等行为的注册选项。
   *
   * @example
   * ```typescript
   * form.registerPresetRule('phone', phoneRule)
   * ```
   */
  registerPresetRule: (
    name: string,
    rule: PresetRuleEntry,
    options?: RegistryOptions
  ) => void

  /**
   * 检查指定名称的校验规则是否已注册
   *
   * 支持父级链式查找。
   *
   * @param name - 规则名称
   * @returns 是否已注册
   *
   * @example
   * ```typescript
   * form.hasPresetRule('phone') // => true
   * ```
   */
  hasPresetRule: (name: string) => boolean

  /**
   * 替换字段的全部校验规则。
   *
   * @param name - 字段路径
   * @param rules - 字段校验规则或规则数组。
   *
   * @example
   * ```typescript
   * import { z } from 'zod'
   * form.setFieldRules('email', z.string().email('邮箱格式错误'))
   * ```
   */
  setFieldRules: <TName extends NamePath<TValues>>(
    name: TName,
    rules: FieldRules<TValues, TName>
  ) => void

  /**
   * 移除字段校验规则。
   *
   * 同时清除该字段的错误信息。
   *
   * @param name - 字段路径
   *
   * @example
   * ```typescript
   * form.removeFieldRules('email')
   * ```
   */
  removeFieldRules: <TName extends NamePath<TValues>>(name: TName) => void

  /**
   * 批量替换多个字段的全部校验规则。
   *
   * @param fields - 字段路径及其规则声明
   */
  setFieldsRules<TName extends NamePath<TValues>>(
    fields: readonly {
      readonly name: TName
      readonly rules: FieldRules<TValues, TName>
    }[]
  ): void

  /**
   * 批量移除多个字段的校验规则。
   *
   * @param names - 要移除规则的字段路径数组
   */
  removeFieldsRules(names: readonly NamePath<TValues>[]): void

  /**
   * 获取字段字典的当前选项与请求状态。
   *
   * 仅配置了有效 dict 的字段持有字典运行态；其余字段返回 undefined。
   * 在 effect 中读取时追踪选项、状态与版本变化。
   *
   * @typeParam TName - 表单值中合法的字段路径。
   * @param name - 字段路径。
   * @returns 包含 options、status、loading、error、version 的快照。
   * @example form.getFieldDict("city")?.status
   */
  getFieldDict<TName extends NamePath<TValues>>(
    name: TName
  ): FieldDictionarySnapshot | undefined

  /**
   * 按需加载字典，成功后复用当前选项，加载中等待当前请求。
   *
   * Core 默认在字段节点挂载后的 post 阶段自动加载，隐藏字段和 SSR 也遵循此规则。
   * dict.immediate 为 false 时可用此方法主动加载。
   *
   * @typeParam TName - 表单值中合法的字段路径。
   * @param name - 字段路径。
   * @returns 可判别结果；字段未参与字典时返回 unregistered。
   * @example await form.loadFieldDict("city")
   */
  loadFieldDict<TName extends NamePath<TValues>>(
    name: TName
  ): Promise<FieldDictionaryResult>

  /**
   * 重新请求字段字典，成功后整体覆盖当前选项及其本地修改。
   *
   * 同字段未完成请求合并为同一个 Promise；需要中止旧请求时先调用 cancelFieldDict。
   * 失败时清空选项并记录错误。固定选项应在 dict.formatter 中合并。
   *
   * @typeParam TName - 表单值中合法的字段路径。
   * @param name - 字段路径。
   * @returns 可判别结果。
   * @example await form.refreshFieldDict("city")
   */
  refreshFieldDict<TName extends NamePath<TValues>>(
    name: TName
  ): Promise<FieldDictionaryResult>

  /**
   * 中止字段字典的在途请求，保留当前选项，阻止过期响应写入。
   *
   * @param name - 字段路径。
   * @example form.cancelFieldDict("city")
   */
  cancelFieldDict(name: NamePath<TValues>): void

  /**
   * 只读取字段当前的字典选项。
   *
   * @typeParam TName - 表单值中合法的字段路径。
   * @param name - 字段路径。
   * @returns 当前选项；未参与字典时返回稳定的空数组。
   * @example form.getFieldDictOptions("city")
   */
  getFieldDictOptions<TName extends NamePath<TValues>>(name: TName): readonly unknown[]

  /**
   * 同步替换当前字典选项，支持 updater，不触发或中止请求。
   *
   * 后续请求成功时以远端结果为准，本地替换、追加、插入与排序不会跨刷新保留。
   * 本地修改不递增请求版本号。
   *
   * @param name - 字段路径。
   * @param action - 新列表或根据当前只读列表返回新列表的函数，不应修改输入。
   * @returns 是否命中已参与字典的字段。
   * @example form.setFieldDictOptions("city", [])
   * @example form.setFieldDictOptions("city", (options) => [...options, { label: "绍兴", value: "SX" }])
   */
  setFieldDictOptions(
    name: NamePath<TValues>,
    action: FieldDictionaryOptionsAction
  ): boolean

  /**
   * 销毁表单实例
   *
   * 清除所有订阅回调，释放资源。通常在组件卸载时调用。
   *
   * @example
   * ```typescript
   * form.destroy()
   * ```
   */
  destroy: () => void
} & SchemxInstanceDefinition<TValues>

/**
 * 表单 API，提供与表单交互的方法。
 *
 * 传递给动态渲染器，允许程序化操作表单。
 *
 * @typeParam TValues - 表单值类型
 */
export type SchemxFormApi<TValues extends Values = Values> = Pick<
  SchemxInstance<TValues>,
  | 'setFieldValue'
  | 'setFieldsValue'
  | 'getFieldValue'
  | 'getFieldsValue'
  | 'getFieldSnapshot'
  | 'getFieldsSnapshot'
  | 'getInitialValue'
  | 'getInitialValues'
  | 'setInitialValue'
  | 'setInitialValues'
  | 'isFieldTouched'
  | 'isFieldsTouched'
  | 'setFieldTouched'
  | 'setFieldsTouched'
  | 'getTouchedFields'
  | 'setFieldPending'
  | 'setFieldsPending'
  | 'isFieldPending'
  | 'isFieldsPending'
  | 'getPendingFields'
  | 'isLoading'
  | 'getFieldErrors'
  | 'getFieldsErrors'
  | 'setFieldErrors'
  | 'setFieldsErrors'
  | 'clearFieldErrors'
  | 'clearFieldsErrors'
  | 'clearErrors'
  | 'setFieldRules'
  | 'setFieldsRules'
  | 'removeFieldRules'
  | 'removeFieldsRules'
  | 'resetField'
  | 'resetFields'
  | 'reset'
  | 'validateField'
  | 'validate'
>
