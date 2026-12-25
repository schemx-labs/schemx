# 从 1.x 迁移至 2.0

本文介绍 2.0 对 Core 弃用 API 的移除及替代方式。这些变更属于破坏性变更，不适用于 1.x 补丁或次版本发布。请同时升级项目使用的 Schemx 框架和 UI 适配包至与 Core 2.0 兼容的版本。

## 1. 模块级全局配置改为独立工厂

`createSchemx()` 是 Core 的配置入口。原先从 Core 根入口导入的 `createForm` 改用 `createSchemx().createForm`，表格使用工厂的 `createTable`。从根入口导入的 `configureSchemx` 和 `getGlobalSchemxConfig` 迁移到工厂配置和读取方法。

原先的 `mergeConfig([high, low])` 或 `mergeFormConfig` 调用可改为 `createSchemx({ form: high }, { form: low })`。直接用返回的工厂创建实例，需要读取合并后的配置时调用 `getSchemxFormConfig()`。原先调用 `resolveSchemxConfig` 或 `resolveFormConfig` 补齐的字段默认值现在由工厂在创建 Form 时解析。

旧写法：

```ts
import { configureSchemx, createForm, getGlobalSchemxConfig } from "@schemx/core"

configureSchemx({ schemaConfig: { readonly: true } })
const form = createForm({ initialValues: { name: "" } })
const config = getGlobalSchemxConfig()
```

新写法：

```ts
import { createSchemx } from "@schemx/core"

const api = createSchemx({ form: { schemaConfig: { readonly: true } } })
const form = api.createForm({ initialValues: { name: "" } })
const config = api.getSchemxFormConfig()

api.configureSchemx({ schemaConfig: { readonly: false } })
// 更新只影响此工厂后续创建的表单，已有 form 保持原配置。
const nextForm = api.createForm({ initialValues: { name: "" } })

api.configureSchemx() // 清空业务覆盖层，恢复创建工厂时的基线。
form.destroy()
nextForm.destroy()
```

`api.configureSchemx()` 已弃用，仍接受平铺 Form 参数。每次调用替换整个业务覆盖层，省略的字段回退到创建基线，无参数时清空覆盖层。新代码通过 `createSchemx({ form, table })` 提供默认配置。用 `api.getSchemxConfig()` 读取 `{ form, table }`，也可以分别使用 `api.getSchemxFormConfig()` 和 `api.getSchemxTableConfig()`。

`SchemxApi` 现在包含完整的工厂接口。手动实现或模拟该接口时，需要提供 `createTable()` 和上述三个配置读取方法。

`getConfig()` 保留为 Form 配置读取的弃用别名，请改用 `getSchemxFormConfig()`。旧名称计划随平铺 Form 参数在下一个大版本移除。

表单状态适配器的 `config` 快照统一使用 `SchemxFormConfig<TValues>`。原先导入 `ResolvedFormConfig` 的代码请改用 `SchemxFormConfig`，并按可选属性读取，例如 `config.schemaConfig?.readonly`。

工厂顶层的 `rendererRegistry` 和 `presetRuleRegistry` 分别迁到 `factory.getSchemxFormConfig().rendererRegistry` 和 `factory.getSchemxFormConfig().presetRuleRegistry`。旧属性仍指向原注册表，计划在下一个大版本移除。共享的 Table 注册表可从 `factory.getSchemxTableConfig().rendererRegistry` 读取。

旧平铺 Form 参数仍可用，已标记为弃用，将在下一个大版本移除。例如 `{ debug: true }` 改为 `{ form: { debug: true } }`。混用时分域 Form 参数优先，旧字段仅补充缺省值，`schemaConfig` 继续按字段合并。表格共享注册表通过 `table.rendererRegistry` 配置。

Vue 项目可使用 `@schemx/vue` 的 `createSchemx()` 保留 Vue 默认值，或把配置放在 App 安装选项、ConfigProvider、Form 中。Core 工厂不会自动成为 Vue App 的配置：需要使用 `createFormComponent(api.createForm)` 接入该工厂，或将创建的 Form 传给组件。具体用法见 [Vue README](../vue/README.md)。

## 2. 布局类型归属框架适配层

`@schemx/core` 不再导出 `SchemxLayout`，Field、Group、Dynamic 的基础类型不再声明 `layout`。

| 原配置                      | 推荐配置                                                             |
| --------------------------- | -------------------------------------------------------------------- |
| Field 的 `layout`           | 框架适配层扩展的 `col`                                               |
| Group / Dynamic 的 `layout` | 框架适配层扩展的 `row`；容器布局请按适配层定义迁移                   |
| Core 的 `SchemxLayout`      | 框架适配层的列或行类型；Vue 为 `SchemxColConfig` / `SchemxRowConfig` |

Vue 字段示例：

```ts
import type { SchemxColConfig, SchemxField } from "@schemx/vue"

const col: SchemxColConfig = { span: 12, offset: 1 }
const field: SchemxField<{ name: string }> = {
  name: "name",
  label: "姓名",
  componentType: "input",
  col, // 原先为 layout: { span: 12, offset: 1 }
}
```

`row` 与旧列布局对象不是同一个契约，不要直接把 `{ span: 12 }` 改名为 `row`。例如，Vue 的 `row` 使用 `gutter`、`justify`、`align`。Vue 包自身的旧布局兼容入口不在本次 Core 移除范围内，新代码应使用上述类型。

## 3. 展示属性和折叠配置使用框架扩展

以下属性从 Core 的内置声明中移除：

| 原位置                | 移除的属性                                                                                            | 扩展接口                                                            |
| --------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Field                 | `labelIcon`、`labelAlign`、`labelPosition`、`labelWidth`、`contentAlign`、`colon`、`showRequiredMark` | `SchemxFieldDefinition`                                             |
| Field dependencies    | `showRequiredMark`                                                                                    | `SchemxFieldDependenciesDefinition`                                 |
| Group                 | `collapsible`、`defaultCollapsed`、`collapsed`、`onCollapsedChange`、`destroyOnCollapse`              | `SchemxGroupFieldDefinition`                                        |
| `defaultSchemxConfig` | 上述七个 Field 展示属性                                                                               | `SchemxSchemaConfigDefinition` 声明配置类型，由框架适配层提供默认值 |

Vue 已通过声明合并提供这些展示属性和折叠配置。使用 Vue 时，从 `@schemx/vue` 或对应 UI 适配包的公开入口导入，确保框架类型扩展被加载；原有 `labelWidth`、`showRequiredMark` 等配置可继续使用。

框架适配层（Vue、React、...）的作者需要分别声明字段属性、默认配置及动态属性。只有类型声明不会自动提供默认值或 UI 行为。例如，自定义适配层可以这样声明：

```ts
import type { SchemxConditionFn, Values } from "@schemx/core"

declare module "@schemx/core" {
  interface SchemxFieldDefinition {
    showRequiredMark?: boolean
  }
  interface SchemxSchemaConfigDefinition {
    showRequiredMark?: boolean
  }
  interface SchemxFieldDependenciesDefinition<TValues extends Values = Values> {
    showRequiredMark?: SchemxConditionFn<TValues, boolean>
  }
}
```

Core 继续透传扩展元数据并解析已声明的动态属性。必填校验仍由 `required` 控制；运行时必填视觉标记在未显式配置时仍跟随有效 `required`。

Core 不再为展示属性补默认值。例如 `labelWidth` 不再自动回退为 `"auto"`；显式设置 `undefined` 时也不会获得此默认值。请由框架适配层补齐展示默认值。Core 也不再因 `readonly: true` 强制把 `contentAlign` 改为 `"right"`、`labelPosition` 改为 `"left"`；Vue Field 层继续提供原有的只读对齐样式，Vue、Vant 和 Element Plus 的内置字段显示效果保持兼容；自定义框架适配层需要自行处理该展示策略。

## 4. Renderer 的值和事件由框架声明

Core 的 `SchemxBaseComponentProps` 不再内置 `align`、`value`、`"onUpdate:value"`、`onChange`、`onBlur`。公共值和事件通过 `SchemxComponentPropsDefinition` 扩展；某个 Renderer 的对齐属性等专属配置通过 `SchemxRendererDefinition` 声明。

`SchemxBaseComponentProps` 的 `TName`、`TValue` 泛型同时移除，只保留 `TValues`。需要特定字段值类型的 Renderer，请在自己的 Props 中声明；不要继续传入三个泛型参数。

```ts
import type { FieldValue, Values } from "@schemx/core"

declare module "@schemx/core" {
  interface SchemxComponentPropsDefinition<TValues extends Values = Values> {
    value?: FieldValue<TValues>
    onChange?: (value: FieldValue<TValues>) => void
  }
  interface SchemxRendererDefinition<TValues extends Values> {
    text: {
      align?: "left" | "center" | "right"
      format?: (value: FieldValue<TValues>) => string
    }
  }
}
```

Vue 已提供值与事件的声明及运行时绑定，通常无需业务方重复声明。

## 5. 字典配置迁至字段顶层

把 `componentProps.dict` 或 `rendererProps[type].dict` 移到相应字段的 `dict`。多个字段可以引用同一份配置对象。

需要随表单值启停或替换字典时，使用 `dependencies.dict`。返回 `false` 可关闭字典。

Renderer 可直接注册组件，也可在注册描述的 `dictionary` 中提供 `targetKey` 和 `keys` 作为默认配置。单个字段可以在 `dict` 中覆盖这些默认值。

```ts
registry.registerAll({ select: SelectRenderer })

const city: SchemxField<AddressValues> = {
  name: "city",
  label: "城市",
  componentType: "select",
  dict: {
    api: (values) => fetchCities(values.province),
    dependsOn: ["province"],
  },
}
```

组件依旧从 Props 接收选项和 loading。手动触发、刷新和设置选项分别使用 `form.loadFieldDict(name)`、`form.refreshFieldDict(name)` 和 `form.setFieldDictOptions(name, action)`。字典回调收到 Core 实例，Vue 专属方法通过 Vue 层的 Form Context 使用。

> 兼容说明：Vue 层的旧 Hook / HOC（`useDictionary`、`WithRemoteOptions`、`normalizeError`）及类型别名（`SchemxWithDictionary`、`UseDictionaryReturn` 等）仍在 `@schemx/vue` 根入口以 `@deprecated` 状态保留，保持 2.0 升级零破坏。它们不再演进，请新代码改用字段顶层的 `dict` 配置。

自定义 Renderer 的类型仍在 `SchemxRendererDefinition` 中登记普通 Props。移除 `defineRenderers`、`SchemaFor`、`RendererPropsFor` 或 `SchemxWithDictionary` 后，Schema 使用 `SchemxField<TValues>[]`。

## 6. 表单 Schema 数据源使用 Form 命名

从 `@schemx/core`、`@schemx/vue` 或 UI 适配包导入表单 Schema 数据源时，请按下表替换名称。调用签名和 `schemas` 配置沿用原契约。

| 原名称                  | 新名称                      |
| ----------------------- | --------------------------- |
| `createSchemas`         | `createFormSchemas`         |
| `isSchemxSchemas`       | `isSchemxFormSchemas`       |
| `SchemxSchemas`         | `SchemxFormSchemas`         |
| `SchemxSchemasInput`    | `SchemxFormSchemasInput`    |
| `SchemxSchemasListener` | `SchemxFormSchemasListener` |

表格数据源使用 `createTableSchemas`。

## 发布前检查

- 将这批移除随 2.0 主版本发布；不要以当前 1.x 版本号发布。
- 将 Core 根入口的 `createForm` 与配置合并调用迁到 `createSchemx()` 工厂。
- 检查 Core 的 `SchemxLayout` 导入和 `SchemxBaseComponentProps` 的泛型参数。
- 检查框架适配层是否提供展示默认值、字段扩展、动态扩展和 Renderer 事件。
- 使用框架与 UI 适配包的兼容版本，运行项目的类型检查、表单交互及校验测试。
