import { defineComponent, h, nextTick } from 'vue'
import type { App, Component, FunctionalComponent } from 'vue'

import { createTableRendererRegistry, getLeafColumns } from '@schemx/core'
import { mount } from '@vue/test-utils'
import { expect, it } from 'vite-plus/test'

import { createTableComponent } from '..'
import { mergeContextTableConfig } from '../../../config/mergeContextTableConfig'
import { provideSchemxAppConfig } from '../../../context'
import { createSchemx } from '../../../createSchemx'
import ConfigProvider from '../../ConfigProvider'
import { createTableAdapter } from '../adapter'

import type { SchemxTableColumnLayoutProps } from '../Column'
import type { SchemxTableLayoutProps } from '../TableLayout'

it('多层工厂配置保留 Table 组件和注册表引用', () => {
  const tableComponent = defineComponent(() => () => h('table'))

  const columnComponents = { header: defineComponent(() => () => h('th')) }

  const rendererRegistry = createTableRendererRegistry()

  const factory = createSchemx(
    { table: { tableComponent, columnComponents, rendererRegistry: undefined } },
    {
      table: {
        columnComponents: { cell: defineComponent(() => () => h('td')) },
        rendererRegistry,
      },
    }
  )

  const table = factory.getSchemxTableConfig()

  expect(table.tableComponent).toBe(tableComponent)
  expect(table.columnComponents).toBe(columnComponents)
  expect(table.rendererRegistry).toBe(rendererRegistry)
})

it('空态文字依次继承实例、最近 Provider、App、工厂和内置展示默认值', async () => {
  // 空表使用同一组列，允许分别检查原生表格和绑定工厂的 Table。
  const props = { schemas: [{ name: 'id', label: '编号' }], rows: [] }

  const factory = createSchemx({ table: { emptyText: '工厂空态' } })

  const Table = factory.SchemxTable as Component

  const factoryTable = mount(Table, { props })

  // 手动组合的 Table 同样从实例创建快照继承工厂展示默认值。
  const composedTable = mount(createTableComponent(factory.createTable) as Component, {
    props,
  })

  const defaultTable = mount(
    createTableComponent(createSchemx().createTable) as Component,
    { props }
  )

  const provider = mount(ConfigProvider, {
    props: { table: { emptyText: '父级空态' } },
    global: {
      plugins: [
        (app: App) => provideSchemxAppConfig(app, { table: { emptyText: 'App 空态' } }),
      ],
    },
    slots: {
      default: () => [
        h(Table, props),
        h(Table, { ...props, emptyText: '实例空态' }),
        h(Table, { ...props, emptyText: '' }),
        h(ConfigProvider, { table: { emptyText: '子级空态' } }, () => h(Table, props)),
      ],
    },
  })

  try {
    expect(factory.getSchemxTableConfig().emptyText).toBe('工厂空态')
    expect(factoryTable.get('td').text()).toBe('工厂空态')
    expect(composedTable.get('td').text()).toBe('工厂空态')
    expect(defaultTable.get('td').text()).toBe('暂无数据')

    expect(provider.findAll('td').map((cell) => cell.text())).toEqual([
      '父级空态',
      '实例空态',
      '',
      '子级空态',
    ])

    await provider.setProps({ table: {} })

    expect(provider.findAll('td').map((cell) => cell.text())).toEqual([
      'App 空态',
      '实例空态',
      '',
      '子级空态',
    ])
  } finally {
    provider.unmount()
    defaultTable.unmount()
    composedTable.unmount()
    factoryTable.unmount()
  }
})

it('通过工厂调用直接传入的适配器时保留布局方法的 this', () => {
  // 布局方法从适配器实例读取渲染内容。
  const adapter = {
    text: '实例布局',
    renderTable() {
      return h('section', this.text)
    },
  }

  const factory = createSchemx({ table: { adapter } })

  const wrapper = mount(factory.SchemxTable as Component, {
    props: { rows: [], schemas: [{ name: 'id', label: '编号' }] },
  })

  try {
    expect(wrapper.get('section').text()).toBe('实例布局')
  } finally {
    wrapper.unmount()
  }
})

it('直接注册的 Table 按列用途渲染组件，无 Column 时交给 Table 处理列配置', () => {
  // 组件式 Table 消费 Vue 提供的默认列插槽。
  const RegisteredTable = defineComponent({
    inheritAttrs: false,
    setup:
      (_props, { slots }) =>
      () =>
        h('section', slots.default?.()),
  })

  /**
   * 普通列使用共享单元格渲染，也处理未注册专用组件的分组。
   * @param props - 当前列和表格视图。
   * @param setupContext - 分组的子列插槽。
   */
  const DataColumn: FunctionalComponent<SchemxTableColumnLayoutProps> = (
    { column, context },
    { slots }
  ) => {
    if ('children' in column) {
      return h('section', { class: 'group' }, slots.default?.())
    }

    const row = context.view.rows[0]

    return h('span', row ? [context.renderCell(row, column, 0)] : [])
  }

  // 特殊列使用 Schema type 对应的组件。
  const ActionColumn = () => h('button', '查看')

  // 配置式 Table 不依赖列组件和默认插槽。
  const ConfiguredTable = ({ context }: SchemxTableLayoutProps) =>
    h('article', context.view.columns.map(({ schema }) => schema.label).join('、'))

  const columns = { column: DataColumn, actions: ActionColumn }

  const componentFactory = createSchemx({
    table: { tableComponent: RegisteredTable, columnComponents: columns },
  })

  const configFactory = createSchemx({ table: { tableComponent: ConfiguredTable } })

  // 同一份 Schema 包含分组、数据列和可单独注册的操作列。
  const props = {
    schemas: [
      { key: 'info', label: '详情', children: [{ name: 'id', label: '编号' }] },
      { key: 'action', label: '操作', type: 'actions' },
    ],
    rows: [{ id: 42 }],
  }

  const componentTable = mount(componentFactory.SchemxTable as Component, { props })

  const configTable = mount(configFactory.SchemxTable as Component, { props })

  try {
    expect(componentTable.get('.group span').text()).toBe('42')
    expect(componentTable.get('button').text()).toBe('查看')
    expect(configTable.get('article').text()).toBe('详情、操作')
    expect(componentFactory.getSchemxTableConfig().tableComponent).toBe(RegisteredTable)
    expect(componentFactory.getSchemxTableConfig().columnComponents).toBe(columns)
  } finally {
    componentTable.unmount()
    configTable.unmount()
  }
})

it('内置 Table 可单独覆写表头 Column，未注册的表体保持原生标签', () => {
  // 表头替换组件接收原生表头属性及标题插槽。
  const Header = defineComponent({
    setup:
      (_props, { slots }) =>
      () =>
        h('th', { class: 'custom-header' }, slots.default?.()),
  })

  const factory = createSchemx({ table: { columnComponents: { header: Header } } })

  const wrapper = mount(factory.SchemxTable as Component, {
    props: { schemas: [{ name: 'id', label: '编号' }], rows: [{ id: 42 }] },
  })

  try {
    expect(wrapper.get('table th.custom-header').text()).toBe('编号')
    expect(wrapper.get('table td').text()).toBe('42')
  } finally {
    wrapper.unmount()
  }
})

it('工厂分别绑定多列组件、配置式表格和缺省原生布局', () => {
  // 组件式布局按用途使用两个列组件。
  const componentAdapter = createTableAdapter({
    components: {
      tableComponent: defineComponent({
        setup:
          (_props, { slots }) =>
          () =>
            h('section', slots.default?.()),
      }),
      columnComponents: {
        header: ({ label }: { label: string }) => h('header', label),
        cell: () => h('main', '内容'),
      },
    },
    /**
     * 从注册选项读取表格组件，从回调参数读取列组件。
     * @param context - 当前表格视图。
     * @param components - 已注册的组件集合。
     */
    renderTable({ view }, { columnComponents }) {
      return h(this.components.tableComponent, null, {
        default: () => [
          h(columnComponents.header, { label: view.columns[0]?.schema.label ?? '' }),
          h(columnComponents.cell),
        ],
      })
    },
  })

  // 配置式布局将列信息交给表格组件，不登记列组件。
  const arrayAdapter = createTableAdapter({
    components: {
      tableComponent: ({ columns }: { columns: string[] }) =>
        h('article', columns.join('、')),
    },
    renderTable: ({ view }, { tableComponent }) =>
      h(tableComponent, { columns: view.columns.map((column) => column.schema.label) }),
  })

  // 三个工厂用同一组列，验证不同布局相互隔离。
  const props = { schemas: [{ name: 'amount', label: '金额' }], rows: [{ amount: 12 }] }

  const componentFactory = createSchemx({ table: { adapter: componentAdapter } })

  const arrayFactory = createSchemx({ table: { adapter: arrayAdapter } })

  const componentTable = mount(componentFactory.SchemxTable as Component, { props })

  const arrayTable = mount(arrayFactory.SchemxTable as Component, { props })

  const nativeTable = mount(createSchemx().SchemxTable as Component, { props })

  try {
    expect(componentTable.get('section header').text()).toBe('金额')
    expect(componentTable.get('section main').text()).toBe('内容')
    expect(arrayTable.get('article').text()).toBe('金额')
    expect(nativeTable.get('td').text()).toBe('12')
    expect(componentFactory.getSchemxTableConfig().adapter).toBe(componentAdapter)
    expect(componentFactory.getSchemxConfig().table.adapter).toBe(componentAdapter)
  } finally {
    componentTable.unmount()
    arrayTable.unmount()
    nativeTable.unmount()
  }
})

it('表单配置覆盖和重置不影响已有及后续表格的布局', async () => {
  const adapter = { renderTable: () => h('section', '自定义布局') }

  const registry = createTableRendererRegistry()

  const factory = createSchemx({
    table: { adapter, rendererRegistry: registry },
  })

  const Table = factory.SchemxTable as Component

  const props = { rows: [{ id: 1 }], schemas: [{ name: 'id', label: '编号' }] }

  const original = mount(Table, { props })

  factory.configureSchemx({ debug: true })

  const updated = mount(Table, { props })

  try {
    await original.setProps({ rows: [{ id: 2 }] })
    expect(original.get('section').text()).toBe('自定义布局')
    expect(updated.get('section').text()).toBe('自定义布局')
    expect(factory.getSchemxTableConfig().rendererRegistry).toBe(registry)
    expect(factory.getSchemxFormConfig().debug).toBe(true)

    factory.configureSchemx()
    expect(factory.getSchemxConfig().table.adapter).toBe(adapter)
    expect(factory.getSchemxFormConfig().debug).toBeUndefined()
  } finally {
    original.unmount()
    updated.unmount()
  }
})

it('自定义布局通过组件键查询并响应当前表格的渲染器注册', async () => {
  // 由组件实例与测试共享的表格注册表。
  const tableRendererRegistry = createTableRendererRegistry()

  const factory = createSchemx({ table: { rendererRegistry: tableRendererRegistry } })

  // 布局根据列的生效键查找组件。
  const Table = createTableComponent(
    factory.createTable,
    ({ view, getRendererEntry }) => {
      // 渲染本用例的首个叶子列。
      const column = getLeafColumns(view.columns)[0]

      // 显式组件键关联当前的注册配置。
      const entry = column?.componentType && getRendererEntry(column.componentType)

      // 渲染测试表格的首行数据。
      const row = view.rows[0]

      if (!column || !row || !entry || typeof entry.component !== 'function') {
        return h('div', '默认')
      }

      // 组件通过转换后的 Props 接收单元格数据。
      const props = entry.transformProps?.(column.componentProps, {
        ...column.getCell(row, 0),
        columnKey: column.key,
        row,
        rowIndex: 0,
      })

      return h('div', [h(entry.component as Component, props)])
    }
  )

  const wrapper = mount(Table as Component, {
    props: {
      schemas: [{ name: 'status', label: '状态', componentType: 'text' }],
      rows: [{ status: 'active' }],
    },
  })

  try {
    expect(wrapper.text()).toBe('默认')

    tableRendererRegistry.register('text', {
      // label 由当前 Renderer 的 Props 转换器生成。
      component: ({ label }: { label: string }) => h('span', label),
      // text 是首行已格式化的单元格文本。
      transformProps: (_props, { text }) => ({ label: `已注册 ${text}` }),
    })

    await nextTick()
    expect(wrapper.text()).toBe('已注册 active')

    tableRendererRegistry.register('text', () => h('span', '已替换'))
    await nextTick()
    expect(wrapper.text()).toBe('已替换')
  } finally {
    wrapper.unmount()
  }
})

it('内置布局渲染注册组件并保留单元格插槽优先级', async () => {
  const tableRendererRegistry = createTableRendererRegistry()

  const factory = createSchemx({ table: { rendererRegistry: tableRendererRegistry } })

  const Table = createTableComponent(factory.createTable)

  const Badge = ({ label }: { label: string }) => h('strong', label)

  const wrapper = mount(Table as Component, {
    props: {
      schemas: [
        { name: 'status', label: '状态', componentType: 'text' },
        { name: 'status', key: 'slot', label: '插槽', componentType: 'text' },
      ],
      rows: [{ status: 'active' }],
    },
    slots: { 'cell-slot': () => h('i', '由插槽渲染') },
  })

  try {
    expect(wrapper.findAll('td').map((cell) => cell.text())).toEqual([
      'active',
      '由插槽渲染',
    ])

    tableRendererRegistry.register('text', {
      component: Badge,
      transformProps: (_props, { text, columnKey }) => ({
        label: `${columnKey}:${text}`,
      }),
    })

    await nextTick()

    expect(wrapper.findAll('td').map((cell) => cell.text())).toEqual([
      'status:active',
      '由插槽渲染',
    ])

    expect(wrapper.find('td strong').exists()).toBe(true)
  } finally {
    wrapper.unmount()
  }
})

it('手动组合组件继承工厂布局组件与适配器，显式渲染函数优先', () => {
  const CustomTable = ({ context }: SchemxTableLayoutProps) =>
    h('section', { class: 'custom-table' }, [
      h('header', context.view.columns.map(({ schema }) => schema.label).join(',')),
      context.emptyText,
    ])

  const props = { schemas: [{ name: 'id', label: '编号' }], rows: [] }

  const layoutFactory = createSchemx({ table: { tableComponent: CustomTable } })

  // 不传 renderTable 与 defaults 参数时，仍从 Core 创建快照恢复工厂布局。
  const composed = mount(createTableComponent(layoutFactory.createTable) as Component, {
    props,
  })

  const adapter = {
    tag: '适配器布局',
    renderTable(this: { tag: string }) {
      return h('article', { class: 'adapter-table' }, this.tag)
    },
  }

  const adapterFactory = createSchemx({ table: { adapter } })

  const adapterTable = mount(
    createTableComponent(adapterFactory.createTable) as Component,
    { props }
  )

  // 显式 renderTable 优先于配置的 adapter。
  const explicitTable = mount(
    createTableComponent(adapterFactory.createTable, () =>
      h('main', '显式渲染')
    ) as Component,
    { props }
  )

  try {
    expect(composed.get('section.custom-table header').text()).toBe('编号')
    expect(composed.get('section.custom-table').text()).toBe('编号暂无数据')
    expect(adapterTable.get('article.adapter-table').text()).toBe('适配器布局')
    expect(explicitTable.get('main').text()).toBe('显式渲染')
  } finally {
    composed.unmount()
    adapterTable.unmount()
    explicitTable.unmount()
  }
})

it('App 与嵌套 Provider 的 table 配置跨层继承布局组件和展示项并响应式更新', async () => {
  const AppTable = ({ context }: SchemxTableLayoutProps) =>
    h('section', { class: 'app-table' }, context.emptyText)

  const ProviderTable = ({ context }: SchemxTableLayoutProps) =>
    h('article', { class: 'provider-table' }, context.emptyText)

  const props = { schemas: [{ name: 'id', label: '编号' }], rows: [] }

  const factory = createSchemx({ table: { emptyText: '工厂空态' } })

  const wrapper = mount(ConfigProvider, {
    props: { table: { emptyText: '外层空态' } },
    global: {
      plugins: [
        (app: App) =>
          provideSchemxAppConfig(app, {
            table: { tableComponent: AppTable, emptyText: 'App 空态' },
          }),
      ],
    },
    slots: {
      default: () => [
        h(factory.SchemxTable as Component, props),
        h(ConfigProvider, { table: { tableComponent: ProviderTable } }, () =>
          h(factory.SchemxTable as Component, props)
        ),
      ],
    },
  })

  try {
    // 外层只覆盖 emptyText 时保留 App 的 tableComponent；内层覆盖布局时继承外层 emptyText。
    expect(wrapper.get('section.app-table').text()).toBe('外层空态')
    expect(wrapper.get('article.provider-table').text()).toBe('外层空态')

    await wrapper.setProps({
      table: { tableComponent: ProviderTable, emptyText: '更新空态' },
    })

    expect(wrapper.findAll('article.provider-table').map((node) => node.text())).toEqual([
      '更新空态',
      '更新空态',
    ])

    await wrapper.setProps({ table: {} })

    expect(wrapper.get('section.app-table').text()).toBe('App 空态')
    expect(wrapper.get('article.provider-table').text()).toBe('App 空态')
  } finally {
    wrapper.unmount()
  }
})

it('组件 Props 覆盖行标识与注册表，并支持继承工厂 rowId', async () => {
  const rowRegistry = createTableRendererRegistry()

  const localRegistry = createTableRendererRegistry()

  rowRegistry.register('label', () => h('b', '工厂单元格'))
  localRegistry.register('label', () => h('i', '实例单元格'))

  const KeyProbe = ({ context }: SchemxTableLayoutProps) =>
    h(
      'div',
      { class: 'key-probe' },
      `${String(context.rowKey)}:${String(context.getRowKey(context.view.rows[0], 0))}`
    )

  const factory = createSchemx({
    table: {
      rowId: 'id',
      rendererRegistry: rowRegistry,
    },
  })

  const Table = factory.SchemxTable as Component

  const inherited = mount(Table, {
    props: {
      schemas: [{ name: 'id', label: '编号' }],
      rows: [{ id: 42 }],
      tableComponent: KeyProbe,
    },
  })

  const withRowKey = mount(Table, {
    props: {
      schemas: [{ name: 'id', label: '编号' }],
      rows: [{ id: 42 }],
      rowKey: 'id',
      tableComponent: KeyProbe,
    },
  })

  const withRowId = mount(Table, {
    props: {
      schemas: [{ name: 'code', label: '编码' }],
      rows: [{ id: 42, code: 'C-1' }],
      rowId: 'code',
      tableComponent: KeyProbe,
    },
  })

  // 原生布局分支验证实例 rendererRegistry 经 Core 注册表解析生效。
  const nativeTable = mount(Table, {
    props: {
      schemas: [{ key: 'c', label: '自定义', componentType: 'label' }],
      rows: [{ c: 1 }],
      rendererRegistry: localRegistry,
    },
  })

  // 继承工厂 rowRegistry 时不传局部注册表，渲染工厂条目。
  const inheritedRegistryTable = mount(Table, {
    props: {
      schemas: [{ key: 'c', label: '自定义', componentType: 'label' }],
      rows: [{ c: 1 }],
    },
  })

  try {
    // 工厂 rowId 字符串路径自动作为布局 rowKey 兜底。
    expect(inherited.get('.key-probe').text()).toBe('id:42')
    expect(withRowKey.get('.key-probe').text()).toBe('id:42')
    expect(withRowId.get('.key-probe').text()).toBe('code:C-1')

    expect(nativeTable.get('td i').text()).toBe('实例单元格')
    expect(inheritedRegistryTable.get('td b').text()).toBe('工厂单元格')
  } finally {
    inherited.unmount()
    withRowKey.unmount()
    withRowId.unmount()
    nativeTable.unmount()
    inheritedRegistryTable.unmount()
  }
})

it('mergeContextTableConfig 保持靠前配置层优先且跳过 undefined 与空字符串覆盖', () => {
  const FirstTable = () => h('table')

  const SecondTable = () => h('div')

  const merged = mergeContextTableConfig([
    { emptyText: '', tableComponent: FirstTable },
    { emptyText: '低优先级', tableComponent: SecondTable, rendererRegistry: undefined },
  ])

  expect(merged).toEqual({ emptyText: '', tableComponent: FirstTable })

  const inherited = mergeContextTableConfig([
    { emptyText: undefined },
    { emptyText: '工厂空态', tableComponent: SecondTable },
  ])

  expect(inherited).toEqual({ emptyText: '工厂空态', tableComponent: SecondTable })
})
