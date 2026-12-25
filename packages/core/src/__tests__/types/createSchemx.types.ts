import {
  createPresetRuleRegistry,
  createRendererRegistry,
  createSchemx,
  createTableRendererRegistry,
  createTableSchemas,
  getLeafColumns,
  getTableCreationConfig,
} from '../..'

declare module '../../index' {
  /**
   * 测试表格自定义组件的 Props 是否按行类型推导。
   * @typeParam TRow - 徽章组件读取的行数据类型。
   */
  interface SchemxTableRendererDefinition<TRow extends Values = Values> {
    /** 徽章单元格的配置。 */
    badge: {
      /** 从当前行取得徽章文案。 */
      text: (row: TRow) => string
      /** 徽章组件接收字典选项的属性。 */
      items?: readonly TableDictionaryOption[]
      /** 徽章组件的另一个字典目标。 */
      alternateItems?: readonly TableDictionaryOption[]
      /** 组件独立使用的文字标签，不接收标准字典选项。 */
      codes?: string[]
    }
    /**
     * 金额单元格的配置。
     */
    amount: {
      /**
       * 格式化金额使用的币种。
       */
      currency: 'CNY' | 'USD'
    }
  }

  /**
   * 测试分组表头配置对行类型的推导。
   * @typeParam TRow - 表头配置关联的行数据类型。
   */
  interface SchemxTableGroupSchemaDefinition<TRow extends Values = Values> {
    /**
     * 根据当前记录生成分组表头提示。
     * @param row - 与表头提示关联的业务行。
     */
    headerHint?: (row: TRow) => string
  }

  /**
   * 特殊列扩展使用表格行类型，作用域限于展示列。
   * @typeParam TRow - 操作列读取的行数据类型。
   */
  interface SchemxTableSpecialSchemaDefinition<TRow extends Values = Values> {
    /**
     * 适配层使用的特殊列标记。
     */
    type?: 'actions'
    /**
     * 根据当前行生成操作按钮文案。
     * @param row - 操作按钮对应的业务行。
     */
    actionLabel?: (row: TRow) => string
  }
}

import type {
  CreateFormOptions,
  CreateSchemxOptions,
  FormPerformanceOptions,
  FormRegistryOptions,
  FormSchemaOptions,
  NamePath,
  SchemxApi,
  SchemxConfigureOptions,
  SchemxFormConfig,
  SchemxInstance,
  SchemxTableBaseSchema,
  SchemxTableGroupSchema,
  SchemxTableRendererKey,
  SchemxTableSchema,
  SchemxTableSpecialSchema,
  TableDictionaryOption,
  TableRendererDescriptor,
  Values,
} from '../..'

// 同一个工厂提供表单和表格创建方法。
const factory = createSchemx({ schemaConfig: { labelWidth: 140 } })

// 手动组装的工厂 API 包含分域配置读取方法和兼容入口。
const api: SchemxApi = {
  createForm: factory.createForm,
  createTable: factory.createTable,
  configureSchemx: factory.configureSchemx,
  getSchemxConfig: factory.getSchemxConfig,
  getSchemxFormConfig: factory.getSchemxFormConfig,
  getSchemxTableConfig: factory.getSchemxTableConfig,
  getConfig: factory.getConfig,
  rendererRegistry: factory.rendererRegistry,
  presetRuleRegistry: factory.presetRuleRegistry,
}

// 增加表格能力的工厂仍可用作表单创建器。
const createFormFactory: (config?: CreateSchemxOptions) => SchemxApi = createSchemx

void createFormFactory

// 空表显式指定行类型，后续仍检查列路径和行数据。
const table = factory.createTable<{ id: number }>({
  rows: [],
  rowId: (row) => row.id,
  schemas: [
    { name: 'id', label: 'ID' },
    { key: 'actions', label: '操作' },
  ],
})

table.setRows([{ id: 1 }])

table.setSchemas([{ name: 'id', label: '编号', rowId: (row) => row.id }])

table.setSchemas([
  // @ts-expect-error 行标识函数只能返回字符串或数字。
  { name: 'id', label: '编号', rowId: (row) => row.id > 0 },
])

// @ts-expect-error 实例不公开行标识配置。
void table.rowId

table.getRowById(1)?.id.toFixed()

table.getRowByIndex(0)?.id.toFixed()

// @ts-expect-error 业务标识只支持字符串或数字。
table.getRowById({ id: 1 })

// @ts-expect-error 行索引须为数字。
table.getRowByIndex('0')

// @ts-expect-error 顶层列可能是分组，须先缩窄为叶子才能读取单元格。
table.getView().columns[0]?.getCell({ id: 1 })

getLeafColumns(table.getView().columns)[0]?.getCell({ id: 1 })

// @ts-expect-error 平铺后仍保留业务行类型。
getLeafColumns(table.getView().columns)[0]?.getCell({ id: '1' })

// @ts-expect-error 原始取值接口只接受业务行。
getLeafColumns(table.getView().columns)[0]?.getValue({ id: 1 }, 0)

// @ts-expect-error 无字段列必须显式指定列标识。
table.setSchemas([{ label: '操作' }])

// @ts-expect-error 列名须对应行内字段路径，即便提供了显式列标识。
table.setSchemas([{ name: 'unknown', key: 'missing', label: '不存在的字段' }])

// @ts-expect-error 初始空数组不会放宽行类型。
table.setRows([{ id: '1' }])

table.setSchemas([
  { name: 'id', label: '编号', componentType: undefined },
  {
    name: 'id',
    key: 'badge',
    label: '徽章',
    componentType: 'badge',
    componentProps: { text: (row) => row.id.toFixed() },
  },
  {
    name: 'id',
    key: 'amount',
    label: '金额',
    componentType: 'amount',
    componentProps: { currency: 'CNY', readonlyPlaceholder: '无金额' },
  },
])

table.setSchemas([
  {
    name: 'id',
    label: '金额',
    componentType: 'amount',
    // @ts-expect-error amount 的 Props 不接受 badge 的 text。
    componentProps: { text: (row: { id: number }) => row.id.toFixed() },
  },
])

// 列配置明确收窄到具体组件键时，Props 随之收窄。
type BadgeColumn = Extract<
  SchemxTableBaseSchema<{ id: number }>,
  { componentType: 'badge' }
>

type AmountColumn = Extract<
  SchemxTableBaseSchema<{ id: number }>,
  { componentType: 'amount' }
>

const badgeColumn: BadgeColumn = {
  name: 'id',
  label: '徽章',
  componentType: 'badge',
  componentProps: { text: (row) => String(row.id) },
}

badgeColumn.componentProps?.text({ id: 1 })

const wrongBadgeProps: BadgeColumn = {
  ...badgeColumn,
  // @ts-expect-error currency 属于 amount 的 Props。
  componentProps: { currency: 'CNY' },
}

void wrongBadgeProps

// 叶子视图携带的原始 Schema 按 componentType 判别联合收窄 componentProps。
const viewCellSchema = getLeafColumns(table.getView().columns)[0]?.schema

if (viewCellSchema?.componentType === 'badge') {
  viewCellSchema.componentProps?.text({ id: 1 })
  // @ts-expect-error currency 属于 amount 的 Props。
  void viewCellSchema.componentProps?.currency
}

// 已声明 SchemxTableRendererDefinition 时，未声明的字符串键不能作为 componentType。
// @ts-expect-error Form 的 select 声明不会成为表格组件。
table.setSchemas([{ name: 'id', label: '编号', componentType: 'select' }])
// @ts-expect-error text 未在表格渲染器定义中声明。
table.setSchemas([{ name: 'id', label: '编号', componentType: 'text' }])
// @ts-expect-error Form 的 input 声明不会成为表格组件。
table.setSchemas([{ name: 'id', label: '编号', componentType: 'input' }])

// @ts-expect-error 徽章的自定义 Props 仅用于徽章列。
table.setSchemas([{ name: 'id', label: '编号', componentProps: { text: () => '编号' } }])

const tableRegistry = createTableRendererRegistry()

table.registerRenderer('badge', {})

table.getRenderer('badge')

void table.getRendererEntry('badge')?.component

table.hasRenderer('badge')

// @ts-expect-error Table 实例不公开注册表对象。
void table.rendererRegistry

// @ts-expect-error 注册方法只接受已声明的表格组件键。
table.registerRenderer('input', {})

tableRegistry.register('badge', {})
tableRegistry.getEntry('badge')
tableRegistry.has('badge')
// @ts-expect-error 精确查询只接受表格的已声明组件键。
tableRegistry.getEntry('input')
// @ts-expect-error Table 的公开注册签名只接收键和注册输入。
tableRegistry.register('badge', {}, { override: false })

// @ts-expect-error 缺少区分描述对象与裸组件的配置字段。
const unmarkedTableDescriptor: TableRendererDescriptor = { component: {} }

const invalidTableTransform = {
  component: {},
  transformProps: (props: { wrong: string }) => ({ ...props }),
}

// @ts-expect-error 裸组件重载不能绕过转换器校验。
tableRegistry.register('badge', invalidTableTransform)
// @ts-expect-error Table 实例使用同一注册契约。
table.registerRenderer('badge', invalidTableTransform)

tableRegistry.register('badge', { component: {}, transformProps: undefined })

void unmarkedTableDescriptor

table.registerRenderer('amount', {
  component: {},
  transformProps: (props, { columnKey, text }) => {
    // 金额组件的币种来自组件键关联的 Props。
    const currency: 'CNY' | 'USD' | undefined = props.currency

    return { currency, columnKey, text }
  },
})

tableRegistry.register('badge', { component: {}, dictionary: { targetKey: 'items' } })

// @ts-expect-error 字符串数组无法接收标准字典选项。
tableRegistry.register('badge', { component: {}, dictionary: { targetKey: 'codes' } })

// @ts-expect-error Table renderer 必须显式声明默认目标。
tableRegistry.register('badge', { component: {}, dictionary: true })

// @ts-expect-error 字典目标必须是当前组件声明的数组属性。
tableRegistry.register('amount', { component: {}, dictionary: { targetKey: 'items' } })

const invalidDictTarget: AmountColumn = {
  name: 'id',
  label: '金额',
  componentType: 'amount',
  // @ts-expect-error 列字典目标不能指向非数组属性。
  dict: { api: () => [], targetKey: 'currency' },
}

const invalidOptionType: BadgeColumn = {
  name: 'id',
  label: '徽章',
  componentType: 'badge',
  // @ts-expect-error 列字典同样只能写入接受标准选项的 Props。
  dict: { api: () => [], targetKey: 'codes' },
}

void invalidDictTarget

void invalidOptionType

table.registerRenderer('badge', {
  component: {},
  // @ts-expect-error 内置 readonlyPlaceholder 是文本属性。
  dictionary: { targetKey: 'readonlyPlaceholder' },
})

// @ts-expect-error 表格注册表只接受已声明的组件键。
tableRegistry.register('input', {})

const validTableKey: SchemxTableRendererKey = 'badge'

// @ts-expect-error 未声明的组件键不能赋给组件键类型。
const invalidTableKey: SchemxTableRendererKey = 'tag1'

void validTableKey

void invalidTableKey

// 多份工厂配置按入参顺序接受类型检查，可混用分域与旧平铺字段。
const multiConfigFactory = createSchemx(
  { form: { debug: false }, table: { rendererRegistry: tableRegistry } },
  { debug: true, schemaConfig: { labelWidth: 120 } },
  undefined
)

multiConfigFactory.getSchemxConfig().table.rendererRegistry?.get('badge')

// 配置数组同样支持分域、旧平铺字段与 undefined 项。
const arrayConfigFactory = createSchemx([
  { table: { rendererRegistry: tableRegistry } },
  undefined,
  { form: { rendererRegistry: createRendererRegistry() } },
])

arrayConfigFactory.getSchemxFormConfig().rendererRegistry.get('input')

// @ts-expect-error 多份配置逐项校验类型。
createSchemx({ debug: true }, { form: { rendererRegistry: tableRegistry } })

// @ts-expect-error 数组形式中的配置项同样校验类型。
createSchemx([{ debug: true }, { table: { adapter: {} } }])

// @ts-expect-error 数组配置不能与其他参数混用。
createSchemx([{ debug: true }], { debug: false })

// @ts-expect-error 配置项不能为 null。
createSchemx(null)

// @ts-expect-error 多份配置同样不能包含实例数据。
createSchemx({ debug: true }, { initialValues: {} })

createSchemx({ table: { rendererRegistry: tableRegistry } }).createTable({
  rows: [{ id: 1 }],
  schemas: [],
  rendererRegistry: tableRegistry,
})

createSchemx({
  form: { debug: false, rendererRegistry: createRendererRegistry() },
  table: { rendererRegistry: tableRegistry },
})
  .getSchemxConfig()
  .table.rendererRegistry?.get('badge')

factory.getSchemxTableConfig().rendererRegistry?.get('badge')

const sharedRowIdFactory = createSchemx({ table: { rowId: 'id' } })

sharedRowIdFactory.createTable({ rows: [{ id: 1 }], schemas: [], rowId: 'id' })

void getTableCreationConfig(
  sharedRowIdFactory.createTable({ rows: [{ id: 1 }], schemas: [] })
)?.config.rowId

void factory.getSchemxTableConfig().rowId

// @ts-expect-error rowId 取值函数必须返回字符串或数字。
createSchemx({ table: { rowId: () => ({}) } })

// @ts-expect-error emptyText 属于 Vue 框架层展示配置，Core Table 配置不包含它。
createSchemx({ table: { emptyText: '暂无' } })

factory.getSchemxFormConfig().rendererRegistry.get('input')

factory.getSchemxFormConfig().presetRuleRegistry.get('required')

// @ts-expect-error 工厂配置必须通过 getter 读取。
void factory.form

// @ts-expect-error 工厂配置必须通过 getter 读取。
void factory.table

// @ts-expect-error Table 注册表只接受已声明的表格组件键。
factory.getSchemxTableConfig().rendererRegistry?.get('input')

void factory.getSchemxFormConfig().schemaConfig

// @ts-expect-error Core 的 Table 快照不包含 Vue 适配器。
void factory.getSchemxTableConfig().adapter

// @ts-expect-error Table 的分域配置只接受表格注册表。
createSchemx({ table: { rendererRegistry: createRendererRegistry() } })

// @ts-expect-error Form 的分域配置只接受表单注册表。
createSchemx({ form: { rendererRegistry: tableRegistry } })

// @ts-expect-error Core 工厂不接收 Vue 渲染适配器。
createSchemx({ table: { adapter: {} } })

factory.configureSchemx({ debug: false })

// @ts-expect-error 已发布的配置覆盖入口仅接受平铺 Form 参数。
factory.configureSchemx({ form: { debug: false } })

// @ts-expect-error 工厂只接受分域表格配置。
createSchemx({ tableRendererRegistry: tableRegistry })

// @ts-expect-error Table 的注册表不能传给 Form 工厂。
createSchemx({ rendererRegistry: tableRegistry })

// @ts-expect-error Table 的工厂配置在创建时传入。
factory.configureSchemx({ table: { rendererRegistry: tableRegistry } })

// 基础列可以省略 key，也可以用独立的渲染标识复用同一字段。
const flatColumns: SchemxTableBaseSchema<{ id: number }>[] = [
  { name: 'id', label: 'ID' },
  { name: 'id', key: 'id-badge', label: '徽章编号' },
]

// 基础列按行类型校验 name。
const invalidNamedColumn: SchemxTableBaseSchema<{ id: number }> = {
  // @ts-expect-error 合法的列标识不能放宽 name 的字段路径类型。
  name: 'bad',
  key: 'id',
  label: '编号',
}

// 旧的计算列配置即使经过变量也不能提交给表格。
const computedColumn = {
  key: 'double',
  label: '倍数',
  getValue: (row: { id: number }) => row.id * 2,
}

// @ts-expect-error 列 Schema 禁止 getValue，展示文本用 formatCell。
table.setSchemas([computedColumn])

void invalidNamedColumn

// 列数据源按行约束路径，创建表格时仍由 rows 推导行类型。
const tableSchemas = createTableSchemas<{ id: number }>(flatColumns)

factory.createTable({ rows: [{ id: 1 }], schemas: tableSchemas })

tableSchemas.set([
  { name: 'id', label: '编号', formatCell: ({ row }) => row.id.toFixed() },
])

// @ts-expect-error 列数据源更新仍须使用行内字段路径。
tableSchemas.set([{ name: 'missing', label: '未知' }])

// @ts-expect-error 数据源需要与传入的行匹配。
factory.createTable({ rows: [{ name: 'Ada' }], schemas: tableSchemas })

table.setSchemas(flatColumns)

table.setSchemas([
  {
    key: 'details',
    label: '详情',
    headerHint: (row) => row.id.toFixed(),
    children: [
      {
        name: 'id',
        label: '徽章',
        componentType: 'badge',
        componentProps: { text: (row) => row.id.toFixed() },
        formatCell: ({ row }) => row.id.toFixed(),
      },
    ],
  } satisfies SchemxTableGroupSchema<{ id: number }>,
])

table.setSchemas([
  // @ts-expect-error 分组扩展字段不能配置在叶子列。
  { key: 'actions', label: '操作', headerHint: () => '' },
])

table.setSchemas([
  // @ts-expect-error 分组中的字段仍须对应行内路径。
  { key: 'details', label: '详情', children: [{ name: 'age', label: '年龄' }] },
])

// 特殊列扩展可用于独立配置和分组子列，并按行类型推导回调。
const actionsColumn = {
  type: 'actions',
  key: 'actions',
  label: '操作',
  actionLabel: (row) => row.id.toFixed(),
} satisfies SchemxTableSpecialSchema<{ id: number }>

table.setSchemas([{ key: 'details', label: '详情', children: [actionsColumn] }])

// 变量形式也不能把特殊列配置带入数据列。
const fieldWithActions = { ...actionsColumn, name: 'id' } as const

// @ts-expect-error actionLabel 只能配置在特殊列。
const invalidField: SchemxTableBaseSchema<{ id: number }> = fieldWithActions

// 变量形式也不能把特殊列配置带入分组。
const groupWithActions = { ...actionsColumn, children: flatColumns }

// @ts-expect-error actionLabel 只能配置在特殊列。
const invalidActionGroup: SchemxTableGroupSchema<{ id: number }> = groupWithActions

void invalidField

void invalidActionGroup

// 读取展示列视图时，可以从原始 Schema 取得适配层扩展。
const firstLeaf = getLeafColumns(table.getView().columns)[0]

if (firstLeaf?.kind === 'display') {
  firstLeaf.schema.actionLabel?.({ id: 1 })
}

const groupWithDict = {
  key: 'details',
  label: '详情',
  children: flatColumns,
  dict: () => [],
}

// @ts-expect-error 字典应配置在叶子列。
const invalidGroup: SchemxTableSchema<{ id: number }> = groupWithDict

void invalidGroup

const rawDictionaryColumn: SchemxTableSchema<{ id: number }> = {
  name: 'id',
  label: 'ID',
  // @ts-expect-error 简写 API 须直接返回标准选项。
  dict: () => ({ records: [] }),
}

void rawDictionaryColumn

const first: SchemxInstance<{ name: string }> = api.createForm({
  initialValues: { name: 'A' },
})

const second: SchemxInstance<{ age: number }> = api.createForm({
  initialValues: { age: 10 },
})

first.setFieldValue('name', 'B')

second.setFieldValue('age', 20)

// @ts-expect-error 保留字段值类型推导。
first.setFieldValue('name', 12)

// @ts-expect-error 保留路径类型推导。
second.setFieldValue('missing', 20)

// @ts-expect-error 工厂不返回组件。
void api.SchemxForm

// @ts-expect-error 工厂不返回 Provider。
void api.ConfigProvider

// @ts-expect-error 工厂不返回安装函数。
void api.install

// @ts-expect-error 工厂不返回构造器自身。
void api.createSchemx

// @ts-expect-error 实例读取接口统一为 getConfig。
void api.getGlobalSchemxConfig

api.getConfig()

const options = { rendererRegistry: createRendererRegistry() }

// @ts-expect-error Registry 在工厂创建时固定，变量也不能绕过约束。
api.configureSchemx(options)

// @ts-expect-error 配置覆盖层不接受 Registry。
const invalid: SchemxConfigureOptions = { presetRuleRegistry: api.presetRuleRegistry }

// @ts-expect-error 工厂基线不能包含表单实例数据。
createSchemx({ initialValues: { name: 'A' } })

void invalid

// 工厂与共享配置使用相同的调试和性能默认值。
const defaults: CreateSchemxOptions = {
  debug: true,
  schedulerOptions: { timeSliceMs: 4 },
  validationConcurrency: 2,
}

createSchemx(defaults)

api.configureSchemx({
  debug: false,
  schedulerOptions: { collectDiagnostics: false },
  validationConcurrency: 1,
})

const debug: boolean | undefined = api.getConfig().debug

const fullOptions: CreateFormOptions = {
  schemas: [],
  initialValues: {},
  fieldRules: {},
  debug: true,
  schedulerOptions: { timeSliceMs: 20 },
}

createSchemx(fullOptions)

// @ts-expect-error 实例回调不属于共享默认值。
createSchemx({ onFinish: () => undefined })

// @ts-expect-error 共享配置读取结果不能直接修改。
api.getConfig().debug = false

void debug

// @ts-expect-error Core 工厂不包含框架 Hook。
void api.useForm

const merged = createSchemx([
  { form: { debug: false, schedulerOptions: { timeSliceMs: 20 } } },
  { form: { validationConcurrency: 2 } },
]).getSchemxFormConfig()

const mergedDebug: boolean | undefined = merged.debug

const mergedConcurrency: number | undefined = merged.validationConcurrency

// @ts-expect-error 合并结果是只读共享快照。
merged.debug = true

void mergedDebug

void mergedConcurrency

// 模拟后续新增实例选项，验证共享配置不再随实例类型扩张。
declare module '../../index' {
  /**
   * 为创建选项增加仅限当前实例的字段路径。
   * @typeParam TValues - 本次表单值类型。
   * @typeParam TName - 本次允许的字段路径。
   */
  interface CreateFormOptions<
    TValues extends Values = Values,
    TName extends NamePath<TValues> = NamePath<TValues>,
  > {
    /**
     * 仅用于验证实例扩展的隔离和路径推导。
     */
    instanceTypeTestName?: TName
  }
}

/**
 * 同时包含两种字段值，验证共享配置和实例选项的类型关联。
 */
interface ConfigValues {
  /**
   * 文本字段。
   */
  name: string
  /**
   * 数值字段。
   */
  age: number
}

// 所有共享默认值均可直接使用共享配置契约。
const sharedConfig: SchemxFormConfig<ConfigValues> = {
  schemaConfig: { readonly: true },
  rendererProps: { input: { placeholder: '请输入姓名' } },
  validatorAdapters: [],
  defaultRendererType: 'input',
  rendererRegistry: createRendererRegistry(),
  presetRuleRegistry: createPresetRuleRegistry(),
  debug: true,
  schedulerOptions: { timeSliceMs: 4 },
  validationConcurrency: 2,
}

// 工厂入口不增加额外字段，也不丢失共享配置。
const factoryConfig: CreateSchemxOptions<ConfigValues> = sharedConfig

// 工厂配置仍可作为可继承的共享默认值。
const inheritedConfig: SchemxFormConfig<ConfigValues> = factoryConfig

// Registry 分组从原公开入口导入，保持原有字段。
const registryDefaults: FormRegistryOptions<ConfigValues> = inheritedConfig

// 性能分组从原公开入口导入，保持原有字段。
const performanceDefaults: FormPerformanceOptions = inheritedConfig

// 原有 Schema 分组继续同时接收实例数据和局部默认值。
const schemaDefaults: FormSchemaOptions<ConfigValues> = {
  schemas: [],
  initialValues: { name: 'A', age: 18 },
  fieldRules: { name: [] },
  schemaConfig: { disabled: true },
  debug: false,
}

// 创建选项组合共享配置、兼容分组和实例行为，保留两个泛型参数。
const configuredForm: CreateFormOptions<ConfigValues, 'name'> = {
  ...sharedConfig,
  ...registryDefaults,
  ...performanceDefaults,
  ...schemaDefaults,
  instanceTypeTestName: 'name',
  onFinish: (values) => {
    // 提交回调仍保留具体表单值类型。
    const name: string = values.name

    void name
    // @ts-expect-error 回调不能读取未声明的字段。
    void values.missing
  },
  onFieldsChange: (changedFields) => {
    // 路径回调遵循显式传入的 TName。
    const names: 'name'[] = changedFields

    void names
  },
}

api.createForm({ ...sharedConfig, ...schemaDefaults })

// @ts-expect-error 自定义路径泛型不能扩大到其他已声明字段。
configuredForm.onFieldsChange?.(['age'], [])

// @ts-expect-error 共享配置字面量不接受实例数据。
const invalidSharedData: SchemxFormConfig = { initialValues: {} }

// @ts-expect-error 新增实例选项不能进入共享配置。
const invalidSharedExtension: SchemxFormConfig = { instanceTypeTestName: 'name' }

// @ts-expect-error 工厂配置同样不能接收新增实例选项。
createSchemx({ instanceTypeTestName: 'name' })

void invalidSharedData

void invalidSharedExtension
