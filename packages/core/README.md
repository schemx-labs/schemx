# @schemx/core

`@schemx/core` 是框架无关的 Schema 表单运行时，负责表单状态、校验、动态 Schema、动态数组、依赖计算与渲染投影。它不提供 UI；Vue 项目可搭配 [`@schemx/vue`](../vue) 自行注册 Renderer，或使用 [`@schemx/vant`](../vant)、[`@schemx/element-plus`](../element-plus) 的现成适配。

## 2.0 迁移

本分支已移除 1.x 中标记弃用的 Core API，属于 2.0 破坏性变更。升级前请阅读 [1.x → 2.0 迁移指南](./MIGRATION.md)，包括全局配置、布局、展示属性和 Renderer Props 的替代方式。

## 安装

```bash
pnpm add @schemx/core
```

## 快速开始

```ts
import { createSchemx, type SchemxField } from '@schemx/core'

type LoginValues = {
  email: string
  password: string
}

const schemas: SchemxField<LoginValues>[] = [
  {
    name: 'email',
    label: '邮箱',
    componentType: 'input',
    required: true,
  },
  {
    name: 'password',
    label: '密码',
    componentType: 'password',
    rules: [
      {
        validate: (value) =>
          typeof value === 'string' && value.length >= 8
            ? { valid: true }
            : { valid: false, issues: [{ message: '密码至少为 8 位' }] },
      },
    ],
  },
]

const form = createSchemx().createForm<LoginValues>({
  initialValues: { email: '', password: '' },
  schemas,
})

form.setFieldValue('email', 'hello@example.com')

const result = await form.submit()

if (result.valid) {
  console.log(result.values)
} else {
  console.log(result.errors)
}

form.destroy()
```

## `factory.createForm(options)`

创建稳定的 `SchemxInstance`。常用选项如下；完整类型见 `CreateFormOptions<TValues>`。

| 选项                                                   | 说明                                                                                                                                         |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `schemas`                                              | 字段数组，或 `createFormSchemas()` 创建的可更新 Schema source。                                                                                  |
| `initialValues`                                        | 初始值，也是 `reset()` 的还原基准。                                                                                                          |
| `schemaConfig`                                         | 框架无关的字段默认值，如 `required`、`readonly`、`disabled`、`visible` 和校验触发方式；UI 适配层可通过 `SchemxSchemaConfigDefinition` 扩展。 |
| `fieldRules`                                           | 按字段路径配置的字段规则兜底；字段自身 `rules` 或动态规则优先。                                                                              |
| `rendererProps` / `rendererRegistry`                   | 按 `componentType` 配置默认 Props，或提供 Renderer Registry。Core 仅保存和解析 Renderer，不渲染它。                                          |
| `defaultRendererType`                                  | Core 未配置 Renderer Registry 时创建内部 Registry 所用的回退类型；使用已有 Registry 时由其自身的 fallback 决定。                             |
| `presetRuleRegistry` / `validatorAdapters`             | 预设规则注册表和额外的第三方校验 adapter；async-validator 规则由 Core 内置支持。                                                             |
| `onRuleError`                                          | 规则解析或执行异常时的回调。                                                                                                                 |
| `onFinish` / `onFinishFailed`                          | `submit()` 成功或失败后的回调。                                                                                                              |
| `onReset` / `onLoadingChange`                          | 重置完成、提交状态变化后的回调。                                                                                                             |
| `onValuesChange` / `onFieldsChange`                    | 值或字段状态变化后的回调。                                                                                                                   |
| `lifecycleHooks`                                       | Runtime 生命周期钩子。                                                                                                                       |
| `debug` / `schedulerOptions` / `validationConcurrency` | 分别控制 Runtime 诊断、任务调度和整表校验并发数。                                                                                            |

## Runtime 精简后的接口迁移

独立的 `lifecycle` 模块负责钩子通知和异常隔离；Reconciler 决定通知阶段，并仅在配置了对应钩子时捕获快照。生命周期钩子统一接收只读 `NodeSnapshot`。读取字段路径使用 `snapshot.name`，读取配置使用 `snapshot.compiledSchema`，不再访问 `.value`、`peek()`、Scope 或内部 Node。`updated(current, previous)` 的两个参数均为阶段快照；其他钩子只接收一个参数。

```ts
import { createSchemx } from '@schemx/core'

const form = createSchemx().createForm({
  schemas: [{ name: 'name', label: '姓名', componentType: 'input' }],
  lifecycleHooks: {
    updated(current, previous) {
      if (current.type === 'field' && previous.type === 'field') {
        console.log(previous.name, current.name)
      }
    },
  },
})
```

快照保存 `id`、`key`、`type`、`parentId`、`disposed`、`compiledSchema` 和 `dependencyOverrides`。Field 包含 `name` 及可选诊断；容器包含 `childIds`；Dynamic 还包含 `rows`；Dependency 可包含 `dynamicRow`。创建阶段 `parentId` 为 `null`，挂载后为父节点 ID；卸载通知时节点已从树中移除且 `disposed` 为 `true`。快照及其复制的元数据被冻结，Schema 和业务对象仍按不可变输入契约使用，不会递归冻结用户对象。

调度器只保留 `normal`、`post` 两阶段。移除 `idleTimeout`，`schedulerOptions` 只接受 `timeSliceMs` 和 `collectDiagnostics`。内部等待统一为 `whenIdle(timeout?)`，不再导出 `SchedulerIdleOptions`、`SchedulerTrackOptions` 或支持 `includeIdle`；`waitForDependencies(timeout?)` 继续等待所有队列和被跟踪的异步工作。

ViewSchema 在节点投影阶段一次生成最终 Props，只包含纯数据，不携带表单实例。同步读取和订阅复用同一投影，不再有额外的公开视图绑定层；未变化节点仍保持引用稳定性。需要调用表单 API 时，由框架层通过自身上下文提供实例（Vue 见 `useFormContextValue()`）。Compiler 的配置编译保持与 Form 实例独立。

## 字段字典 API

在普通字段顶层配置 `dict` 即可加载远程选项。Renderer 照常通过 `registerAll()` 注册。已声明的 Renderer Props 决定可用的数组属性和选项类型，表单值类型决定回调参数和依赖路径。

```ts
const schemas: SchemxField<{ province: string; city: string }>[] = [
  {
    name: 'city',
    label: '城市',
    componentType: 'select',
    dict: {
      api: async (values, _form, signal) => {
        const rows = await fetchCities(values.province, signal)
        return rows.map((row) => ({ label: row.name, value: row.code }))
      },
      dependsOn: ['province'],
      shouldFetch: (values) => Boolean(values.province),
      resetOnDepsChange: true,
    },
  },
]
```

`dict: (values) => options` 是 API 简写。完整配置支持以下行为：

| 配置                                   | 行为                                                                                                                                                                                                     |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `targetKey`                            | 注入选项的数组属性。运行时依次使用字段配置、Renderer 默认目标和 `options`。组件使用 `columns` 等属性时可显式指定。                                                                                       |
| `api`、`formatter`、`keys`             | API 默认直接返回选项数组。可用 formatter 转换原始响应，或用 keys 映射后端数组的 `labelKey`、`valueKey`、`childrenKey`、`disabledKey`。同时声明时 formatter 优先。内联 formatter 的响应类型为 `unknown`。 |
| `immediate`                            | 默认在节点挂载后的 post 阶段加载，隐藏字段和 SSR 节点也适用。设为 false 跳过首次请求，依赖变化仍会请求。                                                                                                 |
| `dependsOn`、`shouldFetch`             | 依赖变化时取消旧请求并刷新。shouldFetch 返回 false 时跳过 API 并清空选项。                                                                                                                               |
| `resetOnDepsChange`                    | 依赖变化时清空节点当前路径的值，适用于省份与城市联动。                                                                                                                                                   |
| `retryCount`、`retryInterval`          | 默认不重试，配置额外尝试次数后，默认每次间隔 1000 毫秒。                                                                                                                                                 |
| `onDepsChange`、`onSuccess`、`onError` | 分别在依赖变化、写入最终选项、请求最终失败时通知。回调收到 Core 表单实例。                                                                                                                               |

`dependencies.dict` 可按 triggerFields 同步或异步返回新配置。返回 false 明确关闭字典，返回 undefined 或 null 回退到静态配置。字典开启时覆盖组件的目标属性和 loading，关闭后恢复基础 Props。依赖和请求配置不会进入渲染视图。

Renderer 可以通过 `registerAll({ select: { component: SelectRenderer, dictionary: true } })` 声明默认目标 `options`，也可以用 `dictionary: { targetKey, keys }` 配置默认目标和字段映射。字典由字段的 `dict` 启用，字段的 `dict.targetKey` 和 `dict.keys` 优先。字段使用 `formatter` 时直接消费转换结果。

TypeScript 从 Renderer Props 推导字段字典。Renderer 只声明 `columns` 时，在有类型约束的 Schema 上显式指定 `dict.targetKey: "columns"`。如果 `options` 和 `columns` 的选项类型不同，字段可以显式选用任一属性，Renderer 的默认目标需要兼容 `options` 的元素类型。

| API                                 | 作用                                                               |
| ----------------------------------- | ------------------------------------------------------------------ |
| `getFieldDict(name)`                | 读取选项、状态、加载标记、错误和版本。缺省或关闭时返回 undefined。 |
| `getFieldDictOptions(name)`         | 仅读取当前列表，缺省或关闭时返回稳定的空数组。                     |
| `loadFieldDict(name)`               | 按需加载，复用成功结果或正在进行的请求。                           |
| `refreshFieldDict(name)`            | 重新请求并覆盖当前选项，合并在途请求。                             |
| `cancelFieldDict(name)`             | 取消请求，保留当前选项。                                           |
| `setFieldDictOptions(name, action)` | 用数组或 updater 修改当前选项。后续刷新会覆盖本地修改。            |

配置替换、关闭、节点卸载和表单销毁会释放旧资源。多个字段可并行加载，活动请求纳入 `waitForDependencies()`。旧写法的替换方式见 [迁移指南](./MIGRATION.md#5-字典配置迁至字段顶层)。

## 框架适配：直接消费 Core 原生状态

`getFormAdapter(form)` 提供稳定的原生只读状态入口。values、touched、pending、config 和字段状态直接返回 Core 已有对象；loading 与 disposed 仅提供现有 Signal 的只读访问；ViewSchema 沿用原有视图读取和防抖订阅。获取入口或读取值不会提前建立订阅，也不创建框架容器、第二份状态或监听器分发层。

```ts
import { createSchemx, getFormAdapter } from '@schemx/core'

const form = createSchemx().createForm({ initialValues: { email: '' } })
const adapter = getFormAdapter(form)
const state = adapter.field('email').value

console.log(state.peek()) // ""，无依赖读取。

const stop = state.subscribe((value) => {
  console.log(value)
}) // 首次同步通知 ""，之后由原生 Signal 通知。

form.setFieldValue('email', 'hello@example.com')
stop()
form.destroy()
```

每个状态都遵循已有的 `ReadonlyState<T>`：

| API                         | 行为                                                     |
| --------------------------- | -------------------------------------------------------- |
| `state.value`               | 读取当前值，在 Core effect 中建立依赖。                  |
| `state.peek()`              | 无依赖读取同一个当前值，不复制业务对象。                 |
| `state.subscribe(listener)` | 首次同步交付当前值，后续由 Core 通知，返回独立取消函数。 |

入口提供 `values`、`loading`、`config`、`disposed`、`touchedFields`、`pendingFields`、`viewSchemas` 和 `field(name)`。字段状态始终绑定传入的固定路径；数组移动或 Schema 改名不会使其跟随原字段。

所有字段 API 都操作本次传入的路径。Core 不提供字段引用或字段控制器；框架层、UI 层或业务层负责在每次调用前提供当前路径，需要跟随业务数据时自行维护业务 key 与路径的对应关系。

```ts
const state = adapter.field('email')

// 状态观察 email 路径，命令直接通过 Form 执行。
form.changeField('email', 'hello@example.com')
console.log(state.value.peek())
```

此处假定 form 仍然存活。原始 Form 与保留 Core 上下文 Symbol 的框架副本共用入口，`adapter.form` 始终指向原始实例。适配器不提供 `dispose()`，消费者取消自己的原生订阅；Form 销毁时原有作用域统一停止通知，已有状态仍可读取，不能再通过 `field()` 获取状态。框架容器缓存及组件生命周期由框架层决定。

### React：直接读取与订阅

React 层可以直接将原生 `subscribe` 和 `peek` 交给 `useSyncExternalStore`，不需要投影驱动。以下是客户端 Hook，SSR 需要另外提供 `getServerSnapshot` 并保证 hydration 初值一致。

```ts
import { useSyncExternalStore } from 'react'
import type { DeepReadonly, ReadonlyState } from '@schemx/core'

export function useCoreState<TValue>(state: ReadonlyState<TValue>): DeepReadonly<TValue> {
  return useSyncExternalStore(state.subscribe, state.peek)
}
```

例如在 React 组件内使用 `useCoreState(getFormAdapter(form).field("email").value)`。方法引用保持稳定，每个 Hook 的订阅由 React 建立和取消；取消之后可以再次订阅同一个原生状态。

### Vue：连接通知，读取时直接访问 Core

Vue 层通过 `customRef` 接入自己的依赖收集与通知，getter 直接读取 Core 的 `peek()`，不再将快照保存到另一个 `shallowRef`。以下工具应在活动的 Vue scope 中调用：

```ts
import { customRef, getCurrentScope, onScopeDispose } from 'vue'
import type { Ref } from 'vue'
import type { DeepReadonly, ReadonlyState } from '@schemx/core'

export function useCoreState<TValue>(
  state: ReadonlyState<TValue>
): Readonly<Ref<DeepReadonly<TValue>>> {
  if (!getCurrentScope()) {
    throw new Error('useCoreState requires an active Vue scope')
  }

  const target = customRef<DeepReadonly<TValue>>((track, trigger) => {
    const stop = state.subscribe(() => trigger())

    onScopeDispose(stop)

    const get = (): DeepReadonly<TValue> => {
      track()
      return state.peek()
    }

    const set = (): void => {
      throw new TypeError('只读状态，请通过 Form 方法修改')
    }

    return { get, set }
  })

  return target
}
```

在 Vue setup 内使用 `useCoreState(getFormAdapter(form).field("email").value)`，状态变化的路径是 `Core Signal → trigger() → Vue 重新读取 peek()`。字段可写 computed、change/blur 等接口由 Vue 的 `useField()` 组织，Core 不维护框架 Ref、owner 或读取追踪驱动。

旧的 `createFormStateAdapter()` 继续为现有 bridge 提供独立快照协议：它的 `getSnapshot()` 对应原生 `peek()`，订阅跳过首次通知。新的 `getFormAdapter()` 不经过旧适配器。框架 bridge 需使用路径接口，组件的动态路径和生命周期由消费端管理。

## Schema

`SchemxField<TValues>` 有 4 种结构：普通字段、分组字段、动态依赖字段和动态数组字段。

### 普通字段

普通字段必须包含 `name`、`label` 和 `componentType`，用于渲染一个具体控件。

```ts
const nickname: SchemxField = {
  name: 'nickname',
  label: '昵称',
  componentType: 'input',
  placeholder: '请输入昵称',
  disabled: false,
}
```

普通字段专有参数：

| 参数                                                 | 说明                                                                               |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `name`                                               | 字段路径，支持 `profile.city` 或 `["profile", "city"]` 等嵌套路径。                |
| `label`                                              | 字段标签；传入空字符串可隐藏标签内容。                                             |
| `componentType`                                      | Renderer key，用于从 `RendererRegistry` 查找控件。                                 |
| `componentProps`                                     | 透传给目标 Renderer 的专属 Props。                                                 |
| `placeholder` / `readonlyPlaceholder`                | 普通或只读状态的占位提示。                                                         |
| `initialValue`                                       | 字段挂载时写入的初始值，也是 `reset()` 的还原值。                                  |
| `preserve`                                           | Schema 移除或字段改名时是否保留字段值和状态；默认保留，设为 `false` 时清理旧路径。 |
| `required`                                           | 必填校验配置；视觉标记配置由框架适配层提供。                                       |
| `rules` / `validationTrigger`                        | 校验规则及其触发时机。                                                             |
| `onChange` / `onBlur`                                | 值变化或失焦时的字段回调。                                                         |
| `visible` / `readonly` / `disabled` / `dependencies` | 字段状态及基于其他字段值的动态覆盖规则。                                           |

### 分组字段

分组字段通过 `label` 和 `children` 组织固定子树，可统一控制子字段的 `visible`、`readonly` 和 `disabled` 状态。

```ts
const profileGroup: SchemxField = {
  label: '个人资料',
  children: [
    {
      name: 'profile.city',
      label: '城市',
      componentType: 'input',
    },
  ],
}
```

分组字段专有参数：

| 参数                                | 说明                                                                             |
| ----------------------------------- | -------------------------------------------------------------------------------- |
| `label`                             | 分组标题。                                                                       |
| `children`                          | 固定的子 Schema 数组。                                                           |
| `visible` / `readonly` / `disabled` | 容器状态；只读和禁用会强制作用于全部后代字段。隐藏时后代停止校验，但保留字段值。 |
| `dependencies`                      | 基于表单值动态覆盖分组容器状态。                                                 |

分组的折叠交互由框架适配层（Vue、React、...）通过 `SchemxGroupFieldDefinition` 扩展。Vue 的 `collapsible`、`collapsed` 等配置见 [Vue 文档](../vue/README.md)。

### 动态依赖字段

动态依赖字段通过 `to` 监听字段路径，并由 `renderer` 根据最新表单值返回一组 Schema。`renderer` 也可以是异步函数。

在 `renderer` 或 `dependencies` 回调执行期间，通过第二个参数调用 `validate()` 或 `validateField()` 会立即收到 `dependency_validation_reentry` 校验失败。需要校验最终表单时，在回调外调用表单实例的校验方法，由 Core 等待依赖计算和子树提交完成。

```ts
type AccountValues = {
  accountType: 'personal' | 'enterprise'
  companyName?: string
}

const accountFields: SchemxField<AccountValues> = {
  to: ['accountType'],
  renderer(values) {
    if (values.accountType !== 'enterprise') return []

    return [
      {
        name: 'companyName',
        label: '企业名称',
        componentType: 'input',
        required: true,
      },
    ]
  },
}
```

动态依赖字段专有参数：

| 参数                                | 说明                                                                                                                       |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `to`                                | 要监听的字段路径数组；这些字段变化时会重新执行 `renderer`。                                                                |
| `renderer`                          | 接收 `(values, form, context)` 并返回 Schema 数组的函数；支持返回 `Promise`。`values` 是当前轮次共享的只读快照，请勿修改。 |
| `visible` / `readonly` / `disabled` | 动态子树的容器状态；隐藏不停止 `renderer` 对 `to` 的响应。                                                                 |
| `dependencies`                      | 基于表单值动态覆盖动态子树的容器状态。                                                                                     |

`renderer` 与 `dependencies` 条件函数拿到的 `values` 是同一值版本内共享的只读快照：Core 只在该轮值实际变化时复制一次整棵值树，并在同一轮的所有依赖求值中复用，因此不要在回调内修改 `values`。需要携带修改时通过第二个参数中的 Form 方法写入。

### 动态数组字段

动态数组字段使用 `SchemxDynamicField` 描述对象数组的行模板。`key` 是必填的稳定模板标识，`name` 指向表单中的对象数组，`item` 描述每一行的相对字段。Core 负责数组行的增删、移动、索引路径更新和行状态复用，不负责新增、删除按钮或拖拽等 UI 行为。

```ts
import { createSchemx, type SchemxDynamicField } from '@schemx/core'

type Member = {
  name: string
  role: 'developer' | 'designer'
}

type TeamValues = {
  members: Member[]
}

const membersSchema: SchemxDynamicField<TeamValues, Member> = {
  key: 'members',
  name: 'members',
  label: '团队成员',
  item: [
    {
      key: 'member',
      label: '成员信息',
      children: [
        {
          name: 'name',
          label: '姓名',
          componentType: 'input',
          required: true,
        },
        {
          name: 'role',
          label: '角色',
          componentType: 'text',
        },
      ],
    },
  ],
}

const form = createSchemx().createForm<TeamValues>({
  initialValues: {
    members: [{ name: '张三', role: 'developer' }],
  },
  schemas: [membersSchema],
})

form.setFieldValue('members', (members) => [
  ...(members ?? []),
  { name: '李四', role: 'designer' },
])
```

`item` 中的普通字段和 Group 使用当前行的相对路径，例如 `name` 会展开为 `members.0.name`。普通字段和 Group 的 `dependencies.triggerFields` 会随行自动展开；行内 Dependency 的 `to` 按完整表单路径声明，`renderer` 返回的子 Schema 使用当前行相对路径。行内模板可以包含普通字段、Group 和 Dependency，但不能嵌套 Dynamic。Dynamic 容器支持 `visible`、`readonly`、`disabled` 及对应的 `dependencies`，状态会递归传递到每一行的后代字段。

修改数组时建议使用 `setFieldValue(path, updater)`，这样 Core 能识别行结构并保持移动前后的字段值、校验和行身份对应。Dynamic 的 ViewSchema 保留 `items` 行边界，UI 适配层可据此渲染每一行。

## 表单实例 API

工厂的 `createForm()` 返回的 `SchemxInstance` 按以下类别提供 API。

| 类别             | API                                                                                                                                | 用途                                                                                       |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| 值               | `getFieldValue`、`getFieldsValue`、`setFieldValue`、`setFieldsValue`                                                               | 读取或更新当前字段值；数组同样通过 `setFieldValue` 的 updater 更新。读取会参与响应式追踪。 |
| 快照与初始值     | `getFieldSnapshot`、`getFieldsSnapshot`、`getInitialValue`、`getInitialValues`、`setInitialValue`、`setInitialValues`              | 获取非追踪快照，或维护重置基准。                                                           |
| touched          | `isFieldTouched`、`isFieldsTouched`、`setFieldTouched`、`setFieldsTouched`、`getTouchedFields`                                     | 管理字段交互状态。                                                                         |
| pending          | `isFieldPending`、`isFieldsPending`、`setFieldPending`、`setFieldsPending`、`getPendingFields`                                     | 管理字段异步操作状态与提示。                                                               |
| 错误             | `getFieldErrors`、`getFieldsErrors`、`setFieldErrors`、`setFieldsErrors`、`clearFieldErrors`、`clearFieldsErrors`、`clearErrors`   | 读取、替换或清除校验错误。                                                                 |
| 校验与提交       | `validateField`、`validate`、`submit`、`isLoading`                                                                                 | 校验字段/表单或提交表单；结果为 `ValidationResult`。                                       |
| 重置             | `resetField`、`resetFields`、`reset`                                                                                               | 恢复字段或整个表单的初始状态。                                                             |
| Schema           | `setSchemas`、`updateSchemas`、`updateSchemaConfig`                                                                                | 替换或增量更新运行中的 Schema 与默认配置。                                                 |
| 视图投影         | `getViewSchemas`、`subscribeViewSchemas`、`waitForDependencies`                                                                    | 获取可供 UI 渲染的 `SchemxViewSchema`，订阅其变化，或等待依赖计算完成。                    |
| Renderer         | `getRenderer`、`registerRenderer`、`hasRenderer`                                                                                   | 查询、注册和判断 Renderer。                                                                |
| 预设规则         | `getPresetRule`、`registerPresetRule`、`hasPresetRule`、`setFieldRules`、`setFieldsRules`、`removeFieldRules`、`removeFieldsRules` | 管理预设规则与字段规则。                                                                   |
| 响应式与生命周期 | `effect`、`batch`、`destroy`                                                                                                       | 建立响应式副作用、批量更新，或释放整个表单。                                               |

```ts
form.batch(() => {
  form.setFieldValue('email', 'new@example.com')
  form.setFieldTouched('email', true)
})

const stop = form.effect(() => {
  console.log(form.getFieldValue('email'))
})

stop()
```

## 校验

原生 `ValidationRule` 的 `validate` 返回 `{ valid: true }` 或 `{ valid: false, issues }`。`ValidationResult` 使用 `valid` 作为判别字段：成功时包含 `values`，失败时包含字段或表单错误。

异步校验在被更新的校验、规则替换、字段移除或表单销毁中止时，会返回 `valid: false`、`cancelled: true` 和空的 `errors`；这类结果不代表普通校验失败，`submit()` 也不会调用 `onFinishFailed`。

- `submit()` 运行期间再次调用会共享同一个 Promise，包括在 `onLoadingChange(true)` 中同步调用。
- 表单会提交首次挂载钩子发布的 Schema。若一版输入被拒绝，下次 `form.updateSchemas()` 从本表单最近成功提交的列表继续更新。
- `onFieldsChange` 的第一个参数包含实际新增、删除或改变的叶子路径。只更新 `user.name` 时，其他 `user` 子路径不会被标为已变化。

```ts
import { createPresetRuleRegistry, type ValidationRule } from '@schemx/core'

const emailRule: ValidationRule<string> = {
  validate(value) {
    return value?.includes('@')
      ? { valid: true }
      : { valid: false, issues: [{ message: '邮箱格式错误' }] }
  },
}

const rules = createPresetRuleRegistry()
rules.register('email', emailRule)

const form = createSchemx().createForm({
  presetRuleRegistry: rules,
  schemas: [{ name: 'email', label: '邮箱', componentType: 'input', rules: ['email'] }],
})
```

Core 内置 async-validator descriptor 支持，无需安装额外适配包，也无需在 `validatorAdapters` 中注册。可直接使用 `type`、`required`、`pattern`、`min`、`max`、`len`、`enum`、`fields`、`defaultField`、`validator` 和 `asyncValidator` 等配置：

```ts
import { createSchemx } from '@schemx/core'

const form = createSchemx().createForm({
  initialValues: { email: 'invalid' },
  schemas: [
    {
      name: 'email',
      label: '邮箱',
      componentType: 'input',
      rules: [{ type: 'email', message: '邮箱格式错误' }],
    },
  ],
})
```

`validatorAdapters` 仅用于接入其他第三方校验器或业务自定义规则。显式注册的 adapter 会优先于 Core 内置的 async-validator 规则。

`PresetRuleRegistry` 提供 `register`、`registerAll`、`get`、`resolve`、`has`、`unregister`、`keys`、`clear`、`size` 与 `subscribe`，并内置 `required` 规则。规则也可以是接收 `{ name, label, required, placeholder }` 的 `PresetRuleFactory`。

实例级 `fieldRules` 用于按字段路径设置规则兜底；字段自身 `rules` 或动态规则存在时优先。规则可以使用预设规则名、原生规则、Standard Schema 或第三方 adapter 描述对象，支持单条规则或规则数组。

## Renderer Registry

`createRendererRegistry(fallbackType?)` 创建 Renderer 的注册和查询容器。它不依赖 UI 框架，Renderer 的具体类型由接入层决定。

以下示例假设已准备好业务组件 `TextInput` 和 `SelectInput`：

```ts
import { createSchemx, createRendererRegistry } from '@schemx/core'

const renderers = createRendererRegistry('text')

renderers.register('text', TextInput)
renderers.register('select', SelectInput)

const form = createSchemx().createForm({
  rendererRegistry: renderers,
  schemas: [{ name: 'name', label: '名称', componentType: 'text' }],
})
```

需要关联具体表单值类型时，可传入 `TValues`；带 `transformProps` 的 Renderer 描述对象会按 Renderer key 推导对应的 Props。

Form 和 Table 都用显式的 `transformProps` 或 `dictionary` 区分描述对象与组件。仅含 `component` 的对象会作为组件原样注册。只需包装组件时，可写成 `{ component: MyComponent, dictionary: undefined }`。通过声明合并收窄 Renderer 键后，Form 的批量注册也只接受已声明的键。

直接注册组件时，`form.registerRenderer('input', MyComponent)` 会推导键和组件类型。扩展 `RendererDescriptor` 或 `TableRendererDescriptor` 时，使用交叉类型添加自定义字段。

Form 和 Table 的注册表都使用 `register(key, input)` 写入，`getEntry(key)` 精确查询条目，`has(key)` 检查键是否已注册。Form 的 `get(key)` 精确读取组件，`resolveEntry(key)` 和 `resolve(key)` 在未命中时尝试回退。Form 另提供 `registerAll`、`unregister`、`keys`、`size`、`clear`、`setFallback` 与 `getFallback`。

## Schema source、字段与监听

| API                       | 用途                                 | 最小用法                                                                             |
| ------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------ |
| `createFormSchemas(initial?)` | 创建可订阅、可更新的 Schema source。 | `const schemas = createFormSchemas([{ name: "x", label: "X", componentType: "input" }])` |
| `isSchemxFormSchemas(value)`  | 判断值是否为 Schema source。         | `if (isSchemxFormSchemas(schemas)) {}`                                                   |
| `createWatchField`        | 监听单一字段。                       | `createWatchField(form, "email", callback, { immediate: true })`                     |
| `createWatchFields`       | 监听多个字段。                       | `createWatchFields(form, ["firstName", "lastName"], callback, {})`                   |
| `createWatchAll`          | 监听所有字段变更。                   | `createWatchAll(form, callback, {})`                                                 |
| `createWatch`             | 根据参数自动选择上述监听模式。       | `createWatch(form, "email", callback)`                                               |

所有 watch API 都返回取消监听函数；回调接收最新表单快照与变更 payload。字段值、错误、规则、touched、pending、重置和校验均使用 Form 上对应的路径 API。

## 独立默认配置工厂

```ts
import { createSchemx } from '@schemx/core'

const schemx = createSchemx({ form: { debug: true, validationConcurrency: 2 } })
const form = schemx.createForm({ initialValues: { name: '' } })
form.destroy()
```

工厂返回 `createForm`、`createTable` 和三个配置读取方法。每次创建独立推导业务值类型。表单配置优先级为实例显式选项、业务覆盖层、创建基线、Core 内置默认值。

`SchemxConfig` 声明 `form` 和 `table`。`form` 使用 `SchemxFormConfig`，包含 `debug`、`schedulerOptions`、`validationConcurrency` 与声明合并扩展。`table` 使用 `SchemxTableConfig`，包含 `rowId`、`rendererRegistry` 与 `SchemxTableConfigDefinition` 声明合并扩展。`CreateTableOptions` 继承 `SchemxTableConfig` 并增加必需的 `schemas` 与 `rows`，工厂的 Table 默认配置会过滤这些实例字段并保留扩展字段。Core 在 Table 实例上记录合并后的共享配置快照，适配层可通过 `getTableCreationConfig(table)` 读取。

`createSchemx(configA, configB)` 和 `createSchemx([configA, configB])` 都能叠加多份配置。靠前的层优先，空的 `undefined` 层跳过。配置项须为对象，使用数组时只传一个参数。

- **Form** 的顶层属性取高优先级的已定义值。`schemaConfig` 和各 Renderer 的 Props 按属性覆盖，显式 `undefined` 清除继承属性。嵌套布局和调度选项整体替换，校验 adapter 按 ID 覆盖。
- **Table** 按顶层属性覆盖，`undefined` 沿用低优先级的值。Registry 和组件按原引用传递。

`getSchemxConfig()` 读取 `{ form, table }`，`getSchemxFormConfig()` 和 `getSchemxTableConfig()` 分别读取对应配置。Form 工厂的 Registry 在创建时固定。Table 实例传入的 Registry 优先于工厂配置。`createSchemx` 的平铺参数已弃用，将在下一个大版本移除。混用时分域参数优先。

已弃用的 `configureSchemx(options)` 仍接受平铺 Form 参数。每次调用替换整个业务覆盖层，省略的字段回退到创建基线，无参数时清空覆盖层。变更仅影响后续创建的表单。

框架或 UI 的 Form 默认配置可通过 `createSchemx(userConfig, { form: defaultConfig })` 传入创建基线。布局组件等扩展值由 Core 保留，具体渲染由框架负责。

## 配置与响应式工具

`SchemxConfigDefinition` 继续用于扩展 `SchemxFormConfig`。

| API                                               | 说明                                 |
| ------------------------------------------------- | ------------------------------------ |
| `defaultSchemxConfig`                             | Core 内置默认配置。                  |
| `createSignalEffect(fn)`                          | 创建底层响应式副作用，返回清理函数。 |
| `runSignalUntracked(fn)`                          | 在不收集依赖的上下文执行函数。       |
| `createSignalWatch`、`createDebouncedSignalWatch` | 监听底层 Signal；后者提供防抖控制。  |

通常优先使用 `form.effect()`、`form.batch()` 与 `createWatch*()`；只有编写框架适配层或底层扩展时才需要直接使用响应式工具。

## 工具、类型与适配层入口

| 类别            | 导出                                                                                                                                                                                                                                                                                                                                                     |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema 判断     | `isFieldSchema`、`isGroupSchema`、`isDependencySchema`、`isDynamicSchema`                                                                                                                                                                                                                                                                                |
| ViewSchema 判断 | `isSchemxViewFieldSchema`、`isViewGroupSchema`、`isViewDynamicSchema`                                                                                                                                                                                                                                                                                    |
| 路径工具        | `getByPath`、`setByPath`、`collectObjectPathsByLeaf`                                                                                                                                                                                                                                                                                                     |
| 核心类型        | `Values`、`NamePath`、`FieldValue`、`SetValueAction`、`SetValuesAction`、`SchemxField`、`SchemxViewSchema`、`SchemxViewDynamicItem`、`SchemxViewDynamicSchema`、`SchemxInstance`、`SchemxFormApi`、`SchemxSchemaConfig`、`SchemxSchemaConfigDefinition`、`SchemxConfigDefinition`、`SchemxFieldRulesMap`、`StandardSchemaV1`                             |
| 动态数组类型    | `SchemxDynamicField`、`SchemxDynamicArrayPath`、`SchemxDynamicNamePath`、`SchemxDynamicItemSchema`、`SchemxDynamicItemGroup`、`SchemxDynamicItemDependency`、`SchemxDynamicItemDependencyRendererContext`、`SchemxDynamicDependencies`、`FieldArrayItemValue`、`FieldArrayChange`、`FieldArrayPath`                                                      |
| 适配层扩展类型  | `SchemxCoreBaseComponentProps`、`SchemxBaseComponentProps`、`SchemxComponentPropsDefinition`、`SchemxComponentProps`、`SchemxRendererPropsMap`、`SchemxFormItemProps`、`SchemxRendererKey`、`SchemxRendererDefinition`、`SchemxFieldDependenciesDefinition`（Renderer Props、字段展示配置和动态依赖的声明合并扩展点；Vue 布局类型由 `@schemx/vue` 提供） |
| 校验类型        | `ValidationRule`、`ValidationResult`、`ValidationError`、`ValidationAdapterV1`、`ValidationAdapter`、`ValidationAdapterRegistration`、`ValidationAdapterOption`、`AsyncValidatorRule`、`AsyncValidatorDescriptor`                                                                                                                                        |
| 状态适配        | `getFormAdapter`、`createFormStateAdapter`、`getFormCreationConfig`、`getTableCreationConfig`，以及 `FormAdapter`、`SnapshotSource`、`FieldSnapshotSource`、`FieldStateSnapshot`、`FormStateAdapter`、`FormCreationSnapshot` 类型。                                                                                                                      |

所有公开 API 和类型统一从 `@schemx/core` 根入口导入，包括状态适配与创建快照；包不开放代码子入口。Vue 组件的 Props、布局和图标类型见 [Vue 文档](../vue/README.md)。

## Schema 表格

每个 Table 默认使用独立的组件注册表。通过 `table.registerRenderer(key, component)` 注册或替换组件，`table.getRenderer(key)` 读取组件，`table.getRendererEntry(key)` 读取条目，`table.hasRenderer(key)` 检查是否已注册。查询按指定键匹配。

实例和注册表也接受 `{ component, transformProps, dictionary }` 描述。`dictionary: { targetKey }` 为 renderer 声明默认字典注入目标。已声明 renderer Props 时，目标属性必须能接收标准字典选项数组。API 响应需要转换时，在列上配置 `dict.formatter`。自定义布局可通过 `getRendererEntry(key)` 读取注册条目，并调用 `transformProps(props, { row, rowIndex, columnKey, value, text })`。组件对象本身带有同名注册配置时，可以显式包为 `{ component, dictionary: undefined }`。

使用 `createTableRendererRegistry()` 创建可共享的表格注册表，通过 `createSchemx({ table: { rendererRegistry } })` 为同一工厂的表格指定默认值。`factory.getSchemxTableConfig().rendererRegistry` 返回这个共享注册表。省略工厂配置时，每个表格有自己的注册表，工厂入口返回 `undefined`。实例显式传入的 `rendererRegistry` 优先。Form 的入口是 `factory.getSchemxFormConfig().rendererRegistry` 和 `factory.getSchemxFormConfig().presetRuleRegistry`。

直接使用 Table 注册表时，用 `registry.getEntry(key)` 查询条目。旧 `registry.get(key)` 仍返回同一个条目。传入自定义注册表时，Table 优先使用 `getEntry`，也支持只有 `register` 和 `get` 的旧实现。

```ts
import { createSchemx, getLeafColumns } from '@schemx/core'
import type { SchemxTableSchema } from '@schemx/core'

interface ProjectRow {
  id: number
  project: { name: string }
  status: string
}

const schemas = [
  { name: 'project.name', label: '项目名称' },
  {
    key: 'details',
    label: '详情',
    children: [
      {
        name: 'status',
        label: '状态',
        dict: () => [{ label: '进行中', value: 'active' }],
      },
    ],
  },
] satisfies SchemxTableSchema<ProjectRow>[]

const factory = createSchemx()
const table = factory.createTable<ProjectRow>({
  schemas,
  rows: [],
  rowId: 'id',
})

const stop = table.subscribeView((view) => {
  const row = view.rows[0]
  if (row)
    console.log(getLeafColumns(view.columns).map((column) => column.getCell(row).text))
})

// 筛选或分页后用 setRows 更新行数据，已有列字典继续生效。
table.setRows([{ id: 1, project: { name: '课程管理' }, status: 'active' }])
stop()
table.destroy()
```

首批数据异步到达时，可用 `createTable<ProjectRow>({ schemas, rows: [] })` 创建空表，随后通过 `setRows` 写入结果。

需要从表格外动态更新列时，可以把 `createTableSchemas<TRow>()` 创建的列数据源传给 Core 的 `createTable({ schemas })`。例如将上面的 `schemas` 包装为 `const columns = createTableSchemas<ProjectRow>(schemas)`，创建表格时传入 `schemas: columns`，随后使用 `columns.set(next)` 或 `columns.update(updater)`。同一个数据源可供多张表订阅，`table.setSchemas(next)` 也会向该源发布更新。`createTableSchemas` 在发布前校验候选，校验失败时保留上一版数据源、列和字典。每张表独立管理字典请求。销毁表格会停止它对数据源的订阅。

`SchemxTableSchema<TRow>` 用于声明叶子列或带 `children` 的分组。单独声明分组时，可使用 `SchemxTableGroupSchema<TRow>`。分组通过显式 `key` 标识，空分组及仅包含空分组的祖先会从视图中省略。可用 `isSchemaBase`、`isSchemaGroup` 和 `isSchemaSpecial` 收窄 Schema。整棵树的标识必须唯一。`view.columns` 保留分组层级，节点通过 `kind` 区分 `group` 分组、`accessor` 数据列和 `display` 展示列。需要平铺列时，`getLeafColumns(view.columns)` 按从左到右的顺序返回树中的原有叶子对象，也可传入某个分组的 `children`。只更新一列字典时，其余叶子和无关分组保留引用。

`name` 使用行内字段路径，`key` 默认取 `name`。数据列通过 `name` 读取原始值。纯展示列可只提供 `key` 和 `label`。使用 `setSchemas` 更新列时，为改动的列和字典配置提供新对象。

可选的 `rowId` 接受字段路径（如 `"order.id"`）、数字属性键（如 `0`），或直接接收业务行的函数（如 `(row) => row.id`）。它可在工厂 `table.rowId`、创建选项或任意一个叶子列中声明，优先级依次为创建选项、列 Schema、工厂默认 `rowId`。业务负责保证行标识跨排序、分页和重新加载时的稳定性和唯一性。

`table.getRowById(id)` 按生效的 `rowId` 在当前行中查找第一条匹配记录，数字和字符串分别匹配。未配置 `rowId` 或查不到时返回 `undefined`。`table.getRowByIndex(0)` 返回当前列表的第一行，索引无效或超出范围时返回 `undefined`。两者均返回原始行对象，并以最近一次 `setRows` 提交的列表为准。

叶子视图的 `getValue(row)` 仅读取原始值，可供宿主排序、筛选或聚合。`formatValue({ row, value, rowIndex })` 直接格式化已知值，`getCell(row, rowIndex)` 一次返回原始 `value` 和展示 `text`。可选的 `rowIndex` 是宿主提供的当前展示范围内的位置，从 0 开始。序号列可用 `formatCell: ({ rowIndex }) => rowIndex === undefined ? undefined : String(rowIndex + 1)`。`getCell` 会把 `rowIndex` 传给 `formatCell`。

字典数组值按元素匹配标签，以逗号连接，单个未匹配值保留其文本。`null` 和 `undefined` 依次使用列的 `emptyValueText`、`componentProps.readonlyPlaceholder` 或空字符串。`formatCell({ row, rowIndex, value, text })` 可在此基础上格式化日期、金额等内容，返回 `undefined` 时保留默认文本。

列可以省略 `componentType`，此时列视图的 `componentType` 为 `undefined`，适配层负责选择默认组件。适配层可以通过 `SchemxTableRendererDefinition<TRow>` 声明组件键和对应的 `componentProps`。没有声明扩展时，注册表接受任意字符串键。注册组件后，可使用实例方法 `table.getRendererEntry(key)` 查找条目。单元格的原始值和格式化文本可通过 `column.getCell(row)` 取得。

`dict` 支持完整配置、API 函数简写和 `false`。API 接收 `{ signal, columnKey }`。省略 `formatter` 时，API 必须直接返回 `{ label, value }` 选项。处理接口封装响应时，可使用 `satisfies TableDictionaryConfig<Response>` 为同步或异步 `formatter(response, context)` 推导参数类型。API、formatter 和通知回调共享同一轮请求上下文。

- `immediate` 默认开启。设为 `false` 后通过 `table.loadColumnDict(key)` 手动加载，该方法复用在途请求或已有结果。
- `table.refreshColumnDict(key)` 重新加载。传入 `{ replace: true }` 可中止在途请求并启动新一轮。两个方法都使用列 `key`，未设置时取 `name`。
- `retryCount` 控制 API 失败后的额外尝试次数，默认不重试。`retryInterval` 默认 1000 毫秒。
- `onSuccess(options, context)` 在提交标准选项后调用，回调异常会记录到控制台。`onError(error, context)` 在 API 最终失败或格式化失败后调用。

列字典在整列共享。选项注入目标优先取列的 `dict.targetKey`，其次取 `componentType` 对应 renderer 的 `dictionary.targetKey`。远程首次成功前使用目标属性上的静态列表，成功后使用最近一次成功的远程列表，包括空列表。省略目标时，远程选项只用于映射单元格文本。只切换注入目标会复用已有选项和在途请求。叶子换组时，沿用同一个 `key` 和 `dict` 可复用字典通道。删除列、替换请求配置或销毁表格会取消旧请求，等待旧请求的调用方立即收到中止结果。刷新失败时保留最近成功的列表。调用 `loadColumnDict` 或 `refreshColumnDict` 可从请求结果读取失败原因，自动加载的错误可通过 `dict.onError` 处理。

UI 适配包可以通过 TypeScript 声明合并扩展叶子列的 `SchemxTableSchemaDefinition<TRow>` 和分组的 `SchemxTableGroupSchemaDefinition<TRow>`。扩展属性直接写在对应的 Schema 上，适配包通过视图的 `column.schema` 读取。回调可使用 `TRow` 获取当前行的类型。

```ts
import type { Values } from '@schemx/core'

declare module '@schemx/core' {
  interface SchemxTableSchemaDefinition<TRow extends Values = Values> {
    getCellClass?: (row: TRow) => string
  }

  interface SchemxTableGroupSchemaDefinition<TRow extends Values = Values> {
    headerClass?: string
  }
}
```
