# @schemx/element-plus

所有公开 API 和类型均从包根入口导入；仅样式保留 `style.css` 资源子路径。

基于 Vue 3 和 Element Plus 的 Schemx Renderer 适配包，提供预注册控件、表单布局默认值及远程选项支持。使用其他 UI 组件库或自研控件时，可改用 [`@schemx/vue`](../vue)。

本包的 `createSchemx()` 在 Vue 工厂配置上增加本包的默认 Renderer。Form、Search 和 Table 使用本包的默认工厂，自行创建的工厂拥有独立的 Registry。根入口同时透传 Vue 的组件接入函数和公共类型。已弃用的 `configureSchemx(options)` 仍接受平铺 Form 参数，每次调用替换业务覆盖层，无参数时恢复创建基线。变更仅影响后续创建的表单。`getSchemxConfig()` 读取本包默认工厂的分域配置，`getSchemxFormConfig()` 和 `getSchemxTableConfig()` 分别读取对应配置。可通过导出的 `rendererRegistry` 更新默认工厂的注册内容。

UI 根入口不再透传 Core 的 `getGlobalSchemxConfig`，请使用本包 `getSchemxFormConfig()`。Vue 的 `SchemxLayout` 兼容别名仍保留，推荐使用 `SchemxColConfig`。Core 2.0 变更见 [迁移指南](../core/MIGRATION.md)。工厂配置统一由 `createSchemx()` 合并。已发布的旧 Context API 保留并标为弃用；推荐使用 `provideFormContext`、`useFormContextValue`、`createFieldContext`、`useFieldContext` 和 `useConfigProviderContextRef`。旧 Form 提供函数改用 `provideFormContext`，旧实例/配置读取函数改从 `useFormContextValue()` 读取，旧 Provider 提供函数改用 `ConfigProvider`。组件、`useForm` 及默认配置的调用方式保持不变。本包的 Form 通过 `@schemx/vue` 绑定创建器，不向嵌套普通 Form 传播工厂。

工厂默认值、App、`ConfigProvider` 和表单局部选项均支持 `debug`、`schedulerOptions`、`validationConcurrency`。局部选项优先，显式 `debug: false` 可关闭继承值；调度对象整体替换，并保存独立快照。这些选项只在创建时生效，更新配置不会重配已有表单。共享配置过滤实例数据、生命周期及业务回调，单次创建选项不受影响。

`ConfigProvider`、App 安装配置和配置上下文函数与 Vue 共用普通上下文，对同一组件树中的所有 UI 包生效，不接受工厂作用域。同一 App 后一次显式安装配置替换根配置；不同 App 的上下文保持隔离。`row`、`col` 与调度对象整体替换，不继承低层对象属性。

包内默认实例仍共享；多业务模块或 SSR 请求需要独立配置时，通过 Vue 工厂创建实例，再由基础 Vue Hook 接入：

```ts
import { createSchemx, useForm } from "@schemx/vue"
import { defaultConfig } from "@schemx/element-plus"

const schemx = createSchemx({ form: defaultConfig })
const form = useForm({ initialValues: { name: "" } }, schemx.createForm)
```

本包公开 `defaultConfig` 只声明 UI 自有设置；Vue 工厂自动补入框架默认值。两个 UI 包各创建一个实例，`configureSchemx` 互不影响，同一包消费端仍共享默认配置。工厂不读取 Core 全局配置；示例中的 `defaultConfig` 携带本包 Registry，因此新工厂仍共享其注册内容；需要隔离时应另建并注册 Renderer 和规则。已有表单捕获创建默认值，后续工厂更新不影响它；Provider/Props 的展示更新和撤销仍按固定创建基线处理。

## 安装

```bash
pnpm add @schemx/element-plus element-plus @element-plus/icons-vue vue
```

当前适配包要求 Element Plus `^2.14.0`、`@element-plus/icons-vue` `^2.3.1` 和 Vue `^3.0.0`。`@schemx/core` 与 `@schemx/vue` 会随适配包自动安装。

常规 ESM 构建会由 Schemx 根入口自动加载 Vue 基础样式和 Element Plus 适配样式，应用只需引入 Element Plus 自身样式：

```ts
import "element-plus/dist/index.css"
import SchemxForm from "@schemx/element-plus"
```

若使用 CommonJS，或构建工具未处理入口 CSS import，请按以下顺序显式导入：

```ts
import "element-plus/dist/index.css"
import "@schemx/vue/style.css"
import "@schemx/element-plus/style.css"
```

入口组件和本包的 `useForm` 自动提供 Renderer、Row/Col 及字段默认配置；直接导入并使用组件即可，无需安装整份 `defaultConfig`。字段默认单列布局（`col.span = 24`）、右对齐标签、标签宽度 `120`、左对齐内容且不显示移动端分隔线。操作区默认 `{ span: 12, offset: 6 }`，可通过 `actionCol` Prop 或共享配置的 `schemaConfig.actionCol` 覆盖。

组件 Props 或 Hook 选项优先于外部 `ConfigProvider`/App 配置，外部配置优先于 UI 默认值。插件安装只提供调用方的 App 配置：

```ts
import SchemxForm from "@schemx/element-plus"

app.use(SchemxForm, { schemaConfig: { labelWidth: 140 } })
```

导入适配包不会修改 Core 全局配置或 Vue Registry。Element Plus 与其他 UI 包使用独立 Registry；同一包的默认 Registry 仍可通过导出实例扩展。无参数 `app.use(SchemxForm)` 仅注册组件，不清除 App 已有配置。

本包的 `createForm` 自动使用 Element Plus 默认配置，可以在 Vue 生命周期之外同步创建表单，并由调用方销毁：

```ts
import { createForm } from "@schemx/element-plus"

const form = createForm({ initialValues: { name: "" } })
```

若业务代码直接导入 `@schemx/vue`、`@schemx/core` 或其公开子路径（例如上面的 `@schemx/vue/style.css`），也应显式声明对应依赖。

根入口导出的 `rendererRegistry` 和 `presetRuleRegistry` 可用于扩展默认 Renderer 与规则。Form 配置、布局组件和 `ConfigProvider` 的用法见 [`@schemx/vue`](../vue)。

## SchemxSearch

本包导出的 `SchemxSearch` 和 `schemxSearch` 指向同一搜索组件，使用与 `SchemxForm` 相同的 Element Plus 创建器，自动继承本包的 Renderer、布局、按钮和配置。默认导出仍为表单组件。

```vue
<script setup lang="ts">
  import { ref } from "vue"
  import { SchemxSearch } from "@schemx/element-plus"
  import type { SchemxField } from "@schemx/element-plus"

  interface SearchValues {
    keyword: string
    owner: string
    city: string
  }

  const values = ref<SearchValues>({ keyword: "", owner: "", city: "" })
  const schemas: SchemxField<SearchValues>[] = [
    { name: "keyword", label: "关键词", componentType: "input" },
    { name: "owner", label: "负责人", componentType: "input" },
    { name: "city", label: "城市", componentType: "input" },
  ]
</script>

<template>
  <SchemxSearch v-model="values" :schemas="schemas" :col="{ span: 12 }" />
</template>
```

支持 `collapse` 折叠配置、`submitter` / `resetter`、查询回调及自定义折叠触发器；完整行为见 [Vue 搜索组件](../vue/README.md#schemxsearch-搜索组件)。`app.use(SchemxSearch, options)` 将其注册为全局 `SchemxSearch`，App 配置约定与 Form 一致。

## 快速开始

导入适配包根入口即可使用已注册的 Renderer：

```vue
<script setup lang="ts">
  import { ref } from "vue"

  import SchemxForm, { type SchemxField } from "@schemx/element-plus"

  type ProfileValues = {
    name: string
    department: string
  }

  const values = ref<ProfileValues>({ name: "", department: "engineering" })

  const schemas: SchemxField<ProfileValues>[] = [
    { name: "name", label: "姓名", componentType: "input", required: true },
    {
      name: "department",
      label: "部门",
      componentType: "select",
      componentProps: {
        options: [
          { label: "研发", value: "engineering" },
          { label: "设计", value: "design" },
        ],
      },
    },
  ]
</script>

<template>
  <SchemxForm v-model="values" :schemas="schemas" />
</template>
```

## 支持的 Renderer

支持的 `componentType`：

```text
input
inputNumber
autocomplete
colorPicker
datetimePicker
inputTag
inputOtp
mention
switch
radio
checkbox
select
virtualizedSelect
datePicker
timePicker
timeSelect
treeSelect
cascader
sensitiveInput
rate
slider
upload
```

这些 Renderer 使用 Element Plus 的 `ElInput`、`ElInputNumber`、`ElAutocomplete`、`ElColorPicker`、`ElDatePicker`、`ElInputTag`、`ElInputOtp`、`ElMention`、`ElSwitch`、`ElRadioGroup`、`ElCheckboxGroup`、`ElSelect`、`ElSelectV2`、`ElTimePicker`、`ElTimeSelect`、`ElTreeSelect`、`ElCascader`、`ElRate`、`ElSlider` 和 `ElUpload` 实现。字段标签、校验、readonly/disabled 状态和远程字典仍由 Schemx 负责。

选项类 Renderer 使用对应 Element Plus 组件的 `options` 和 `props` 配置；以下 Renderer 另外支持 Schemx 的 `dict` 远程选项：`autocomplete`、`cascader`、`checkbox`、`mention`、`radio`、`select`、`treeSelect` 和 `virtualizedSelect`。Autocomplete 的 `props` 可映射建议项字段。`select`、`virtualizedSelect` 和 `treeSelect` 使用字符串、数字或布尔值作为单选值，多选值为数组。

远程选项配置在字段顶层 `dict`。Core 从组件的 `options` Props 推导选项类型，将当前选项和 loading 投影给 Renderer。组件仍通过普通 Registry 注册。示例见 [Core 字段字典 API](../core/README.md#字段字典-api)。

`datetimePicker` 基于 `ElDatePicker`，默认 `type` 为 `datetime`，也支持 `datetimerange`。`virtualizedSelect` 基于 Element Plus `ElSelectV2`，适合大量选项场景；选项值、字段映射和远程字典用法与 `select` 一致。

`number`、`stepper`、`date`、`calendar`、`picker`、`selectPicker` 和 `selector` 不属于本适配包；其中 `number`/`stepper` 应迁移为 `inputNumber`，`date` 应迁移为 `datePicker`。

## 上传

上传字段值使用 Element Plus `UploadUserFile[]`（本包导出别名为 `UploadValue`）。可通过 `action` 使用 Element Plus 原生上传，也可以提供 `uploader(file)` 自定义请求。默认响应映射为 `{ data: "data", url: "url", name: "name" }`，对应下面的接口响应：

```json
{
  "data": {
    "url": "https://example.com/avatar.png",
    "name": "avatar.png"
  }
}
```

```ts
import type { SchemxField, UploadValue } from "@schemx/element-plus"

type ProfileValues = { avatar: UploadValue }

const avatarField: SchemxField<ProfileValues> = {
  name: "avatar",
  label: "头像",
  componentType: "upload",
  componentProps: {
    accept: "image/*",
    limit: 1,
    uploader: async (file) => {
      const body = new FormData()
      body.append("file", file)

      const response = await fetch("/api/upload", { method: "POST", body })
      if (!response.ok) throw new Error("上传失败")

      return response.json()
    },
  },
}
```

将 `avatarField` 放入表单的 `schemas`，并在 `initialValues` 或 `v-model` 中设置 `avatar: []`。接口使用其他字段名时，可通过 `componentProps.propsHttp` 配置 `data`、`url` 和 `name` 的映射；文件列表、上传完成和失败事件由 Renderer 同步到字段。

通用 Form Props、Slots 和 Composition API 见 [`@schemx/vue`](../vue)；Schema、动态字段和校验能力见 [`@schemx/core`](../core)。可运行示例见 [`examples/element-plus`](../../examples/element-plus)。

### 自动列宽

字段可配置 `col: "auto"`，解除列的栅格宽度约束并自然换行；字段内部布局与控件宽度仍由 Renderer 自身样式和配置决定。也可通过 Form 的 `col="auto"` 设置字段默认值，或通过 `actionCol="auto"` 设置操作列。对象形式仍使用原有栅格规则；Group、Dynamic 外层和旧版 `layout` 仍只接受对象。

Form 和 Search 的自动列由 Renderer 撑开。输入框、自动补全、下拉选择、级联、滑块等输入类控件默认宽 `220px`。日期时间单值为 `260px`，日期范围（含月、年范围）为 `320px`，时间范围为 `280px`，日期时间范围为 `440px`。日期和时间的加宽规则在显示输入控件时生效。颜色选择器、Switch、评分、单复选、验证码和上传使用各自的尺寸。

`col: "auto"` 中的输入类控件通过 `max-width: 100%` 适应窄容器。普通栅格列中的控件默认填满内容宽度。左侧标签和间距计入整列宽度，错误提示在已有列宽内换行。

可在表单或字段样式中用 `--schemx-renderer-default-width` 覆盖自动列的控件默认宽度，例如 `240px`。单个 Renderer 可通过 `--schemx-renderer-width` 指定更高优先级的宽度，例如 `180px`。普通栅格列也会用 `--schemx-renderer-width` 限制控件的宽度上限。

Search 根据已渲染条件的实际位置和高度折叠，自动列与栅格列混排同样生效；收起时保留第一行高度，全部可见字段保持挂载，容器尺寸变化后自动重新测量。完整规则见 [Vue 布局说明](../vue/README.md#row--col-布局)。

## Schema 表格

`SchemxTable` 将 Core 列 Schema 渲染为 Element Plus 表格，分组的 `children` 对应嵌套的 `ElTableColumn`。支持 `rows`、`row-key`、`empty-text`、全局 `cell` 和 `cell-${columnKey}` 插槽。表格布局属性可以直接传给组件，例如 `size="small"`。每个 Element Plus 工厂默认创建独立的表格组件注册表，同一工厂创建的表格共享该注册表；可通过 `table.rendererRegistry` 替换。用法见 [搜索示例](../../examples/element-plus/src/search/SearchExample.vue)。

本包在工厂中默认注册 Element Plus 的 Table 和普通 Column 组件。调用方可通过 `table.tableComponent` 和 `table.columnComponents` 覆盖。提供自定义 Table 时，列组件由同一份配置决定。

表格默认注册 `tag` 子渲染器。列使用 `componentType: "tag"` 时，单元格最终文本会作为 `ElTag` 的默认插槽内容；`componentProps` 透传 Element Plus Tag 属性：

```ts
const schemas: SchemxTableSchema<{ status: string }>[] = [
  {
    name: "status",
    label: "状态",
    componentType: "tag",
    componentProps: { type: "success", size: "small", effect: "light" },
  },
]
```

在列 Schema 的 `elementPlus` 中配置单元格对齐 `align`、表头对齐 `headerAlign`、固定列 `fixed` 和溢出提示 `showOverflowTooltip`。Element Plus 以顶级列决定分组的固定位置，独立固定的叶子列应放在顶层。单元格格式化及组件 ref 的字典加载方法见 [Vue 表格文档](../vue/README.md#schema-表格)。

```ts
import type { SchemxTableSchema } from "@schemx/element-plus"

const statusColumn = {
  name: "status",
  label: "状态",
  elementPlus: {
    align: "center",
    fixed: "right",
    showOverflowTooltip: true,
  },
} satisfies SchemxTableSchema<{ status: string }>
```
