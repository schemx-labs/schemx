import { describe, expect, expectTypeOf, it, vi } from 'vite-plus/test'

import { createTable } from '..'
import {
  createSchemx,
  createTableRendererRegistry,
  createTableSchemas,
  getLeafColumns,
  getTableCreationConfig,
  isSchemaBase,
  isSchemaGroup,
  isSchemaSpecial,
} from '../..'
import { mergeTableConfig } from '../config'

import type {
  SchemxTableGroupSchema,
  SchemxTableSchema,
  SchemxTableSpecialSchema,
  TableDictionaryContext,
  TableDictionaryOption,
  Values,
} from '../..'

declare module '../../index' {
  /**
   * 测试适配层声明的列展示配置。
   * @typeParam TRow - 回调使用的行类型。
   */
  interface SchemxTableSchemaDefinition<TRow extends Values = Values> {
    /**
     * 生成单元格类名。
     * @param row - 单元格所在的数据行。
     */
    getCellClass?: (row: TRow) => string
  }

  /**
   * 测试适配层声明的表格级共享扩展配置。
   */
  interface SchemxTableConfigDefinition {
    tableDensity?: 'compact' | 'comfortable'
  }
}

describe('Core Table', () => {
  it('共享列数据源但分别管理已提交列和请求', async () => {
    // 模拟仍在进行的字典响应，分别记录两张表的取消信号。
    const loaded = Promise.withResolvers<readonly TableDictionaryOption[]>()

    // context 包含各表独立通道发出的信号。
    const api = vi.fn((_context: TableDictionaryContext) => loaded.promise)

    // 活动状态列的同一份定义供两张表使用。
    const status = { name: 'status', label: '状态', dict: api } as const

    const schemas = createTableSchemas<{ status: string }>([status])

    const factory = createSchemx()

    const first = factory.createTable({ rows: [{ status: 'active' }], schemas })

    const second = factory.createTable({ rows: [{ status: 'active' }], schemas })

    // 保存两个实例各自的成功视图和请求。
    const firstView = first.getView()

    const secondView = second.getView()

    const firstSignal = api.mock.calls[0]?.[0].signal

    const secondSignal = api.mock.calls[1]?.[0].signal

    const firstRequest = first.loadColumnDict('status')

    const secondRequest = second.loadColumnDict('status')

    expect(api).toHaveBeenCalledTimes(2)
    expect(firstSignal).not.toBe(secondSignal)

    const sourceListener = vi.fn()

    const stopSource = schemas.subscribe(sourceListener)

    expect(() => schemas.set([status, status])).toThrow(/Duplicate table column key/)

    expect(() => schemas.update((current) => [...current, status])).toThrow(
      /Duplicate table column key/
    )

    expect(() => createTableSchemas([status, status])).toThrow(
      /Duplicate table column key/
    )

    expect(schemas.peek()).toEqual([status])
    expect(sourceListener).not.toHaveBeenCalled()
    stopSource()
    expect(first.getView()).toBe(firstView)
    expect(second.getView()).toBe(secondView)
    expect(firstSignal?.aborted).toBe(false)
    expect(secondSignal?.aborted).toBe(false)

    const third = factory.createTable({ rows: [{ status: 'active' }], schemas })

    expect(third.getView().columns[0]?.schema).toBe(status)
    third.destroy()
    expect(api).toHaveBeenCalledTimes(3)

    const renamed = { ...status, label: '项目状态' }

    second.setSchemas([renamed])
    expect(schemas.peek()).toEqual([renamed])
    expect(first.getView().columns[0]?.schema).toBe(renamed)
    expect(second.getView().columns[0]?.schema).toBe(renamed)
    expect(api).toHaveBeenCalledTimes(3)

    first.destroy()
    expect(firstSignal?.aborted).toBe(true)
    expect(secondSignal?.aborted).toBe(false)

    schemas.set([])
    expect(first.getView().columns[0]?.schema).toBe(renamed)
    expect(second.getView().columns).toEqual([])
    expect(secondSignal?.aborted).toBe(true)

    // 两个调用方都可以在远端完成前取得中止结果。
    await expect(firstRequest).resolves.toMatchObject({ ok: false, reason: 'aborted' })
    await expect(secondRequest).resolves.toMatchObject({ ok: false, reason: 'aborted' })
    loaded.resolve([{ label: '进行中', value: 'active' }])
    second.destroy()
  })

  it('释放旧通道时可以同步读取并加载已提交的新列字典', async () => {
    // 延后两轮请求的结果，以便观察在途复用及取消。
    const previous = Promise.withResolvers<readonly TableDictionaryOption[]>()

    const next = Promise.withResolvers<readonly TableDictionaryOption[]>()

    const loadFromAbort = vi.fn(() => ({
      label: table.getView().columns[0]?.schema.label,
      request: table.loadColumnDict('status'),
    }))

    const table = createSchemx().createTable({
      rows: [{ status: 'active' }],
      schemas: [
        {
          name: 'status',
          label: '旧状态',
          // signal 在旧通道释放时同步通知回调。
          dict: ({ signal }) => {
            signal.addEventListener('abort', loadFromAbort, { once: true })

            return previous.promise
          },
        },
      ],
    })

    const oldRequest = table.loadColumnDict('status')

    const nextApi = vi.fn(() => next.promise)

    table.setSchemas([{ name: 'status', label: '新状态', dict: nextApi }])

    const currentRequest = table.loadColumnDict('status')

    expect(loadFromAbort.mock.results[0]?.value.label).toBe('新状态')
    expect(loadFromAbort.mock.results[0]?.value.request).toBe(currentRequest)
    expect(nextApi).toHaveBeenCalledOnce()

    previous.resolve([])
    next.resolve([{ label: '进行中', value: 'active' }])
    await expect(oldRequest).resolves.toMatchObject({ ok: false, reason: 'aborted' })
    await expect(currentRequest).resolves.toMatchObject({ ok: true })
    table.destroy()
  })

  it('通过 columns 读取混合深度列树并按显示顺序派生叶子', () => {
    const row = { id: 1, status: 'active', owner: 'Ada' }

    const table = createSchemx().createTable({
      rows: [row],
      schemas: [
        { name: 'id', label: '编号' },
        {
          key: 'details',
          label: '详情',
          children: [
            { name: 'status', label: '状态' },
            {
              key: 'staff',
              label: '人员',
              children: [{ name: 'owner', label: '负责人' }],
            },
          ],
        },
        { key: 'actions', label: '操作' },
      ],
    })

    const view = table.getView()

    // 第二个顶层节点包含不同深度的叶子。
    const details = view.columns[1]

    if (!details || !('children' in details)) {
      throw new Error('详情分组未生成')
    }

    const staff = details.children[1]

    if (!staff || !('children' in staff)) {
      throw new Error('人员子分组未生成')
    }

    // 平铺工具返回列树的原始叶子，保持显示顺序和对象引用。
    const leaves = getLeafColumns(view.columns)

    expect(view.columns.map(({ key }) => key)).toEqual(['id', 'details', 'actions'])
    expect(leaves.map(({ key }) => key)).toEqual(['id', 'status', 'owner', 'actions'])
    expect(view.columns[0]).toBe(leaves[0])
    expect(details.children[0]).toBe(leaves[1])
    expect(staff.children[0]).toBe(leaves[2])
    expect(getLeafColumns(staff.children)[0]).toBe(leaves[2])
    expect(staff.children[0]).toMatchObject({ schema: { name: 'owner' } })
    expect(details.kind).toBe('group')

    expect(leaves.map(({ kind }) => kind)).toEqual([
      'accessor',
      'accessor',
      'accessor',
      'display',
    ])

    table.setRows([])
    expect(table.getView().columns).toBe(view.columns)
    table.destroy()
  })

  it('拒绝跨分组重复标识，并在视图中略过空分组', () => {
    const row = { id: 1 }

    const api = vi.fn(() => [])

    const leaf = { name: 'id', label: '编号' } satisfies SchemxTableSchema<typeof row>

    const table = createSchemx().createTable({
      rows: [row],
      schemas: [leaf],
    })

    const view = table.getView()

    const listener = vi.fn()

    table.subscribeView(listener)

    expect(() =>
      table.setSchemas([
        { key: 'left', label: '左侧', children: [{ ...leaf, dict: api }] },
        { key: 'right', label: '右侧', children: [leaf] },
      ])
    ).toThrow('Duplicate table column key "id"')

    expect(() =>
      table.setSchemas([{ key: 'id', label: '同名分组', children: [leaf] }])
    ).toThrow('Duplicate table column key "id"')

    expect(listener).toHaveBeenCalledOnce()
    expect(table.getView()).toBe(view)
    expect(api).not.toHaveBeenCalled()

    const emptyGroup = {
      key: 'outer',
      label: '外层',
      children: [{ key: 'empty', label: '空', children: [] }],
    } satisfies SchemxTableSchema<typeof row>

    const special = { key: 'sequence', label: '序号' }

    const schemas: SchemxTableSchema<typeof row>[] = [emptyGroup, leaf, special]

    expect(schemas.filter(isSchemaGroup)).toEqual([emptyGroup])
    expect(schemas.filter(isSchemaBase)).toEqual([leaf])
    expect(schemas.filter(isSchemaSpecial)).toEqual([special])

    expectTypeOf(schemas.filter(isSchemaGroup)).toEqualTypeOf<
      SchemxTableGroupSchema<typeof row>[]
    >()

    expectTypeOf(schemas.filter(isSchemaSpecial)).toEqualTypeOf<
      SchemxTableSpecialSchema<typeof row>[]
    >()

    table.setSchemas(schemas)
    expect(table.getView().columns.map(({ key }) => key)).toEqual(['id', 'sequence'])
    table.destroy()
  })

  it('叶子换组时复用在途及已加载字典，删除子树后取消刷新', async () => {
    const row = { status: 'active' }

    const first = Promise.withResolvers<TableDictionaryOption[]>()

    const next = Promise.withResolvers<TableDictionaryOption[]>()

    const api = vi
      .fn<(context: TableDictionaryContext) => Promise<TableDictionaryOption[]>>()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(next.promise)

    const leaf = { name: 'status', key: 'state', label: '状态', dict: api } as const

    const destination = {
      key: 'new',
      label: '新分组',
      children: [{ key: 'nested', label: '子分组', children: [leaf] }],
    } satisfies SchemxTableGroupSchema<typeof row>

    const table = createSchemx().createTable({
      rows: [row],
      schemas: [{ key: 'old', label: '原分组', children: [leaf] }],
    })

    const loading = table.loadColumnDict('state')

    // 换组前生成叶子视图，验证同一 Schema 在移动后保留引用。
    const leafView = getLeafColumns(table.getView().columns)[0]

    table.setSchemas([destination])
    expect(table.loadColumnDict('state')).toBe(loading)
    expect(getLeafColumns(table.getView().columns)[0]).toBe(leafView)
    expect(api.mock.calls[0]?.[0].signal.aborted).toBe(false)
    first.resolve([{ label: '进行中', value: 'active' }])
    await loading
    table.setSchemas([leaf])
    expect(getLeafColumns(table.getView().columns)[0]?.getCell(row).text).toBe('进行中')
    expect(api).toHaveBeenCalledOnce()

    table.setSchemas([destination])

    const refreshing = table.refreshColumnDict('state')

    table.setSchemas([])
    expect(api.mock.calls[1]?.[0].signal.aborted).toBe(true)
    next.resolve([])
    await expect(refreshing).resolves.toEqual({ ok: false, reason: 'aborted' })
    expect(table.getView()).toEqual({ rows: [row], columns: [] })
    expect(getLeafColumns(table.getView().columns)).toEqual([])
    table.destroy()
  })

  it('支持从空表加载数据，并统一处理自定义展示、字典数组和空值', () => {
    // 接口返回后填入的行，包含可空日期和多选状态。
    const row = {
      price: 12,
      quantity: 3,
      date: null,
      statuses: ['active', 0, false, 'other'],
    }

    // 单元格按组件的静态选项匹配数组中的各项。
    const statusColumn = {
      name: 'statuses',
      key: 'status-labels',
      label: '状态',
      componentType: 'badge',
      componentProps: {
        text: ({ statuses }: typeof row) => statuses.join(','),
        items: [
          { label: '进行中', value: 'active' },
          { label: '未开始', value: 0 },
          { label: '关闭', value: false },
        ],
      },
      dict: { api: () => [], targetKey: 'items', immediate: false },
    } as const

    const table = createSchemx().createTable<typeof row>({
      rows: [],
      schemas: [
        {
          key: 'total',
          label: '合计',
          formatCell: ({ row }) => `¥${row.price * row.quantity}（${row.quantity} 件）`,
        },
        { key: 'actions', label: '操作' },
        {
          name: 'date',
          label: '日期',
          emptyValueText: '—',
          componentProps: { readonlyPlaceholder: '无日期' },
          formatCell: () => undefined,
        },
        {
          name: 'date',
          key: 'fallback-date',
          label: '备用日期',
          componentProps: { readonlyPlaceholder: '无日期' },
        },
        statusColumn,
      ],
    })

    table.setRows([row])
    expect(table.getView().rows).toEqual([row])

    // 覆盖运行时列标识后，状态列仍从 statuses 字段取值。
    const leaves = getLeafColumns(table.getView().columns)

    expect(leaves.map(({ key }) => key)).toEqual([
      'total',
      'actions',
      'date',
      'fallback-date',
      'status-labels',
    ])

    expect(leaves.map((column) => column.getCell(row))).toEqual([
      { value: undefined, text: '¥36（3 件）' },
      { value: undefined, text: '' },
      { value: null, text: '—' },
      { value: null, text: '无日期' },
      { value: row.statuses, text: '进行中,未开始,关闭,other' },
    ])

    table.destroy()
  })

  it('独立读取和格式化，保留 getCell 对行位置的转发', () => {
    // 可传给宿主表格的原始业务数据。
    const row = { amount: 1200 }

    // 格式化回调只在展示时调用。
    const formatCell = vi.fn(({ text }: { text: string }) => `¥${text}`)

    // 金额用作宿主排序，序号根据宿主传入的位置生成。
    const table = createSchemx().createTable({
      rows: [row],
      schemas: [
        { name: 'amount', label: '金额', formatCell },
        {
          key: 'number',
          label: '序号',
          formatCell: ({ rowIndex }) =>
            rowIndex === undefined ? undefined : String(rowIndex + 1),
        } satisfies SchemxTableSpecialSchema<typeof row>,
      ],
    })

    // 金额和序号叶子采用不同的列角色。
    const [amount, number] = getLeafColumns(table.getView().columns)

    if (amount?.kind !== 'accessor' || number?.kind !== 'display') {
      throw new Error('金额列或序号列的类型不正确')
    }

    expectTypeOf(number.schema).toEqualTypeOf<SchemxTableSpecialSchema<typeof row>>()
    expectTypeOf(number.schema.key).toEqualTypeOf<string>()
    expectTypeOf(number.schema.name).toEqualTypeOf<undefined>()
    expectTypeOf(number.getValue(row)).toEqualTypeOf<undefined>()
    expect([row].map(amount.getValue)).toEqual([1200])
    expect(formatCell).not.toHaveBeenCalled()
    expect(amount.formatValue({ row, value: 800 })).toBe('¥800')
    expect(amount.getCell(row, 2)).toEqual({ value: 1200, text: '¥1200' })
    expect(number.getValue(row)).toBeUndefined()
    expect(number.getCell(row, 2)).toEqual({ value: undefined, text: '3' })
    table.destroy()
  })

  it('在列视图中保留 rowId 声明，实例只提供表格操作', () => {
    // 不同字段可用来声明表格级和列级行标识。
    const row = { 0: 47, id: 'A-47', status: 'active' }

    // 在 Core 创建和读取视图时保持声明原样。
    const selectId = vi.fn((row: { id: string }) => row.id)

    const table = createSchemx().createTable({
      rows: [row],
      rowId: selectId,
      schemas: [
        {
          key: 'detail',
          label: '详情',
          children: [{ name: 'status', label: '状态', rowId: 0 }],
        },
      ],
    })

    expect(table).not.toHaveProperty('rowId')
    expect(getLeafColumns(table.getView().columns)[0]?.schema.rowId).toBe(0)
    table.setSchemas([{ name: 'status', label: '状态', rowId: selectId }])
    expect(getLeafColumns(table.getView().columns)[0]?.schema.rowId).toBe(selectId)
    expect(selectId).not.toHaveBeenCalled()
    table.destroy()
  })

  it('按零基索引读取当前行，行替换后以新列表为准', () => {
    // 按原始对象引用验证读取结果。
    const first = { id: 7 }

    const second = { id: 8 }

    const table = createSchemx().createTable({
      rows: [first, second],
      schemas: [],
    })

    expect(table.getRowByIndex(0)).toBe(first)
    expect(table.getRowByIndex(1)).toBe(second)
    expect(table.getRowByIndex(-1)).toBeUndefined()
    expect(table.getRowByIndex(0.5)).toBeUndefined()
    expect(table.getRowByIndex(2)).toBeUndefined()
    expect(table.getRowById(7)).toBeUndefined()

    table.setRows([second])
    expect(table.getRowByIndex(0)).toBe(second)
    expect(table.getRowByIndex(1)).toBeUndefined()
    table.destroy()
  })

  it('按业务 ID 查找当前行，顶层配置优先', () => {
    // 编号相同但类型不同的两行应独立匹配。
    const first = { id: 0, code: 'A' }

    const second = { id: '0', code: 'B' }

    const table = createSchemx().createTable({
      rows: [first, second],
      schemas: [{ name: 'code', label: '代码', rowId: 'code' }],
      rowId: (row) => row.id,
    })

    expect(table.getRowById(0)).toBe(first)
    expect(table.getRowById('0')).toBe(second)
    expect(table.getRowById('A')).toBeUndefined()

    table.setRows([second])
    expect(table.getRowById(0)).toBeUndefined()
    expect(table.getRowById('0')).toBe(second)
    table.destroy()
  })

  it('按列声明的嵌套路径或数字键查找，并随 Schema 更新', () => {
    // 尚未生成业务 ID 的草稿应允许与普通订单共存。
    const draft = { 0: 11, details: null }

    const order = { 0: 22, details: { id: 'SO-22' } }

    const table = createSchemx().createTable({
      rows: [draft, order],
      schemas: [
        {
          key: 'group',
          label: '明细',
          children: [{ key: 'order', label: '订单', rowId: 'details.id' }],
        },
      ],
    })

    expect(table.getRowById('SO-22')).toBe(order)
    table.setSchemas([{ key: 'order', label: '订单', rowId: 0 }])
    expect(table.getRowById('SO-22')).toBeUndefined()
    expect(table.getRowById(11)).toBe(draft)
    table.setSchemas([])
    expect(table.getRowById(11)).toBeUndefined()
    table.destroy()
  })

  it('拒绝多个 rowId 列声明并保留上一版列', () => {
    // 两个业务字段都可以用于标识，但列配置只能声明一个。
    const row = { id: 1, code: 'A-1' }

    const table = createSchemx().createTable({
      rows: [row],
      schemas: [{ name: 'id', label: '编号', rowId: 'id' }],
    })

    // 无效配置不得覆盖上一版快照。
    const previous = table.getView()

    expect(() =>
      table.setSchemas([
        { name: 'id', label: '编号', rowId: 'id' },
        { name: 'code', label: '代码', rowId: 'code' },
      ])
    ).toThrow(TypeError)

    expect(table.getView()).toBe(previous)
    expect(getLeafColumns(previous.columns)[0]?.schema.rowId).toBe('id')
    expect(table.getRowById(1)).toBe(row)
    table.destroy()
  })

  it('单列字典更新时复用兄弟列和兄弟分组的引用', async () => {
    // 数据行的状态列有字典，其余两列属于不同分组。
    const row = { status: 'active', amount: 1200, id: 1 }

    // 手动加载期间可以比较字典各阶段的快照。
    const table = createSchemx().createTable({
      rows: [row],
      schemas: [
        {
          key: 'order',
          label: '订单',
          children: [
            {
              name: 'status',
              label: '状态',
              dict: {
                immediate: false,
                api: () => [{ value: 'active', label: '进行中' }],
              },
            },
            { name: 'amount', label: '金额' },
          ],
        },
        { key: 'basic', label: '基本信息', children: [{ name: 'id', label: '编号' }] },
      ],
    })

    // 通过订阅读取快照，覆盖宿主的响应式接入方式。
    const listener = vi.fn()

    table.subscribeView(listener)

    // 保留加载前的对象和格式化逻辑，验证旧快照能继续使用。
    const before = table.getView()

    // 加载前的状态、金额和编号叶子。
    const beforeLeaves = getLeafColumns(before.columns)

    // 加载期间选项未变，继续复用整份表格视图。
    const load = table.loadColumnDict('status')

    expect(table.getView()).toBe(before)
    expect(listener).toHaveBeenCalledOnce()
    await load

    // 成功提交新字典后，状态列及其祖先获得新引用。
    const after = table.getView()

    // 从更新后的同一列树提取叶子，比较各列引用。
    const afterLeaves = getLeafColumns(after.columns)

    expect(listener).toHaveBeenLastCalledWith(after)
    expect(after.rows).toBe(before.rows)
    expect(after.columns[0]).not.toBe(before.columns[0])
    expect(after.columns[1]).toBe(before.columns[1])
    expect(afterLeaves[0]).not.toBe(beforeLeaves[0])
    expect(afterLeaves[1]).toBe(beforeLeaves[1])
    expect(afterLeaves[2]).toBe(beforeLeaves[2])
    expect(afterLeaves[0]?.formatValue({ row, value: 'active' })).toBe('进行中')
    expect(beforeLeaves[0]?.formatValue({ row, value: 'active' })).toBe('active')
    table.destroy()
  })

  it('按行类型约束列扩展，并在列视图中保留原始配置', () => {
    const row = { status: 'active' }

    const schema = {
      name: 'status',
      label: '状态',
      getCellClass: (value) => {
        expectTypeOf(value).toEqualTypeOf<typeof row>()

        return value.status
      },
    } satisfies SchemxTableSchema<typeof row>

    const getCellClass = vi.spyOn(schema, 'getCellClass')

    const table = createSchemx().createTable({ rows: [row], schemas: [schema] })

    const column = getLeafColumns(table.getView().columns)[0]

    expect(column?.schema.getCellClass).toBe(getCellClass)
    expect(column?.getCell(row)).toEqual({ value: 'active', text: 'active' })
    expect(getCellClass).not.toHaveBeenCalled()
    expect(column?.schema.getCellClass?.(row)).toBe('active')
    table.destroy()
  })

  it('列视图保留显式组件键，并将缺省组件交给适配层选择', () => {
    const rows = [{ status: 'active' }]

    const schemas = [
      { name: 'status', label: '状态' },
      {
        name: 'status',
        key: 'props',
        label: '文本配置',
        componentProps: { readonlyPlaceholder: '未知' },
      },
      { name: 'status', key: 'badge', label: '徽章', componentType: 'badge' },
    ] satisfies SchemxTableSchema<(typeof rows)[number]>[]

    const table = createTable({ rows, schemas })

    // 列视图中的组件键来自原始 Schema。
    const leaves = getLeafColumns(table.getView().columns)

    expect(leaves.map((column) => column.componentType)).toEqual([
      undefined,
      undefined,
      'badge',
    ])

    expect(leaves[0]).not.toHaveProperty('renderer')
    expect(leaves[0]).not.toHaveProperty('options')
    expect(leaves[0]).not.toHaveProperty('dictionaryStatus')
    expect(leaves[0]).not.toHaveProperty('dictionaryError')
    expect(table).not.toHaveProperty('rendererRegistry')
    expect(table.hasRenderer('badge')).toBe(false)
    expect(table.getRenderer('badge')).toBeUndefined()
    expect(table.getRendererEntry('badge')).toBeUndefined()

    // 仅含 component 属性的组件对象仍可直接注册。
    const badgeRenderer = { component: {} }

    // 解构后的操作保留同一份注册表状态。
    const { registerRenderer, getRendererEntry } = table

    registerRenderer('badge', badgeRenderer)
    expect(table.hasRenderer('badge')).toBe(true)
    expect(table.getRenderer('badge')).toBe(badgeRenderer)
    expect(getRendererEntry('badge')).toStrictEqual({ component: badgeRenderer })

    expect(
      getLeafColumns(table.getView().columns).map((column) => column.componentType)
    ).toEqual([undefined, undefined, 'badge'])

    expect(getLeafColumns(table.getView().columns)[1]?.schema.componentProps).toBe(
      schemas[1]?.componentProps
    )

    expect(
      getLeafColumns(table.getView().columns)[0]?.schema.componentType
    ).toBeUndefined()

    // 同名注册替换此前绑定的组件。
    const updatedRenderer = { name: 'UpdatedBadgeCell' }

    // 显式字典目标与组件一起进入注册描述。
    const transformProps = vi.fn((props) => props)

    table.registerRenderer('badge', {
      component: updatedRenderer,
      transformProps,
      dictionary: { targetKey: 'items' },
    })

    expect(table.getRenderer('badge')).toBe(updatedRenderer)

    expect(getRendererEntry('badge')).toEqual({
      component: updatedRenderer,
      transformProps,
      dictionary: { targetKey: 'items' },
    })

    // 显式包裹含同名属性的组件，保留其原始对象。
    const componentWithDictionary = { component: {}, dictionary: true }

    registerRenderer('badge', {
      component: componentWithDictionary,
      dictionary: undefined,
    })

    expect(table.getRenderer('badge')).toBe(componentWithDictionary)
    table.destroy()
  })

  it('显式转换器字段会包装 Table 组件，无效转换器保留旧条目', () => {
    const registry = createTableRendererRegistry()

    const component = { component: {} }

    registry.register('badge', { component, transformProps: undefined })

    const previous = registry.getEntry('badge')

    expect(previous?.component).toBe(component)
    expect(registry.has('badge')).toBe(true)

    const invalidTransform: unknown = { component: {}, transformProps: 'invalid' }

    expect(() => registry.register('badge', invalidTransform)).toThrow(
      /badge.*transformProps/
    )

    expect(registry.getEntry('badge')).toBe(previous)
    expect(registry.get('badge')).toBe(previous)
  })

  it('同工厂的表格默认独立，注册变更不通知列视图订阅者', () => {
    const factory = createSchemx()

    const rows = [{ status: 'active' }] as const

    const schemas = [{ name: 'status', label: '状态', componentType: 'badge' }] as const

    const table = factory.createTable({ rows, schemas })

    const other = factory.createTable({ rows, schemas })

    const form = factory.createForm({ schemas: [...schemas] })

    const listener = vi.fn()

    const stop = table.subscribeView(listener)

    const formBadge = { name: 'FormBadge' }

    const tableBadge = { name: 'TableBadge' }

    factory.rendererRegistry.register('badge', formBadge)
    expect(form.getRenderer('badge')).toBe(formBadge)
    expect(table.getRenderer('badge')).toBeUndefined()
    expect(listener).toHaveBeenCalledOnce()

    table.registerRenderer('badge', tableBadge)
    expect(table.getRenderer('badge')).toBe(tableBadge)
    expect(other.getRenderer('badge')).toBeUndefined()
    expect(form.getRenderer('badge')).toBe(formBadge)
    expect(listener).toHaveBeenCalledOnce()

    stop()
    table.destroy()
    other.destroy()
    form.destroy()
  })

  it('复用显式传入的注册表，并允许单个表格覆盖工厂配置', () => {
    const shared = createTableRendererRegistry()

    const local = createTableRendererRegistry()

    const factory = createSchemx({ table: { rendererRegistry: shared } })

    const options = {
      rows: [{ id: 1 }],
      schemas: [{ name: 'id', label: '编号' }],
    } as const

    const direct = createTable({ ...options, rendererRegistry: shared })

    const inherited = factory.createTable(options)

    const overridden = factory.createTable({ ...options, rendererRegistry: local })

    const sharedBadge = { name: 'SharedBadge' }

    shared.register('badge', {
      component: sharedBadge,
      dictionary: { targetKey: 'items' },
    })

    expect(shared.getEntry('badge')).toBe(direct.getRendererEntry('badge'))

    expect(inherited.getRendererEntry('badge')?.dictionary).toEqual({
      targetKey: 'items',
    })

    expect(inherited.getRenderer('badge')).toBe(sharedBadge)
    expect(overridden.hasRenderer('badge')).toBe(false)

    // 实例级覆盖的注册操作只写入显式传入的注册表。
    const localBadge = { name: 'LocalBadge' }

    overridden.registerRenderer('badge', localBadge)
    expect(local.getEntry('badge')?.component).toBe(localBadge)
    expect(inherited.getRenderer('badge')).toBe(sharedBadge)

    factory.configureSchemx({ debug: true })

    const updated = factory.createTable(options)

    expect(factory.getSchemxConfig()).toMatchObject({
      form: { debug: true },
      table: { rendererRegistry: shared },
    })

    expect(updated.getRenderer('badge')).toBe(sharedBadge)
    expect(inherited.getRenderer('badge')).toBe(sharedBadge)

    factory.configureSchemx()
    expect(factory.getSchemxTableConfig().rendererRegistry).toBe(shared)
    expect(factory.getSchemxFormConfig().debug).toBeUndefined()

    direct.destroy()
    inherited.destroy()
    overridden.destroy()
    updated.destroy()
  })

  it('解析行内路径并复用函数简写创建的列字典', async () => {
    const rows = [
      { project: { name: '课程' }, status: 0, active: false },
      { project: { name: '排课' }, status: 0, active: true },
    ] as const

    const loaded = Promise.withResolvers<readonly TableDictionaryOption[]>()

    // 列 Schema 重排时沿用同一个加载函数。
    const dict = vi.fn(() => loaded.promise)

    const schemas = [
      { name: 'project.name', label: '名称' },
      { name: 'status', label: '状态', dict },
      { name: 'active', label: '启用' },
    ] satisfies SchemxTableSchema<(typeof rows)[number]>[]

    const table = createSchemx().createTable({ rows, schemas })

    const view = table.getView()

    // 按显示顺序读取首版快照中的数据列。
    const leaves = getLeafColumns(view.columns)

    expect(leaves[0]?.getCell(rows[0])).toEqual({ text: '课程', value: '课程' })
    expect(leaves[1]?.getCell(rows[1])).toEqual({ text: '0', value: 0 })
    expect(leaves[2]?.getCell(rows[0])).toEqual({ text: 'false', value: false })
    expect(dict).toHaveBeenCalledOnce()
    expect(leaves[1]?.componentProps).toEqual({})

    table.setRows(rows.slice(1))
    expect(table.getView().columns).toBe(view.columns)
    table.setSchemas([...schemas].reverse())
    expect(dict).toHaveBeenCalledOnce()
    loaded.resolve([{ label: '未开始', value: 0 }])

    await vi.waitFor(() => {
      const status = getLeafColumns(table.getView().columns)[1]

      expect(status?.getCell(rows[0])).toEqual({ text: '未开始', value: 0 })
      expect(status?.getCell(rows[1])).toEqual({ text: '未开始', value: 0 })
    })

    table.destroy()
  })

  it('取消被替换或移除的列字典并忽略旧响应', async () => {
    const initial = Promise.withResolvers<readonly TableDictionaryOption[]>()

    const pending = Promise.withResolvers<readonly TableDictionaryOption[]>()

    const oldApi = vi.fn((_context: { signal: AbortSignal }) => initial.promise)

    const nextApi = vi.fn((_context: { signal: AbortSignal }) => pending.promise)

    const rows = [{ status: 'active' }] as const

    const schema = { name: 'status', label: '状态' } as const

    const table = createSchemx().createTable({
      rows,
      schemas: [{ ...schema, dict: { api: oldApi } }],
    })

    table.setSchemas([
      { ...schema, dict: { api: () => [{ label: '新值', value: 'active' }] } },
    ])

    expect(oldApi.mock.calls[0]?.[0].signal.aborted).toBe(true)
    initial.resolve([{ label: '旧值', value: 'active' }])

    await vi.waitFor(() => {
      expect(getLeafColumns(table.getView().columns)[0]?.getCell(rows[0]).text).toBe(
        '新值'
      )
    })

    table.setSchemas([{ ...schema, dict: { api: nextApi } }])
    table.setSchemas([])
    expect(nextApi.mock.calls[0]?.[0].signal.aborted).toBe(true)

    const destroyApi = vi.fn((_context: { signal: AbortSignal }) => pending.promise)

    table.setSchemas([{ ...schema, dict: { api: destroyApi } }])

    const listener = vi.fn()

    table.subscribeView(listener)
    table.destroy()
    expect(destroyApi.mock.calls[0]?.[0].signal.aborted).toBe(true)
    table.setRows([])
    expect(listener).toHaveBeenCalledOnce()
  })

  it('拒绝重复列标识，字典失败时保留字段原值', async () => {
    const api = vi.fn(() => Promise.reject(new Error('字典不可用')))

    const rows = [{ status: 'active' }] as const

    const schema = { name: 'status', label: '状态', dict: { api } } as const

    const factory = createSchemx()

    expect(() => factory.createTable({ rows, schemas: [schema, schema] })).toThrow(
      'Duplicate table column key "status"'
    )

    expect(api).not.toHaveBeenCalled()

    const table = factory.createTable({ rows, schemas: [schema] })

    const view = table.getView()

    expect(() => table.setSchemas([schema, schema])).toThrow(TypeError)
    expect(table.getView()).toBe(view)

    await expect(table.loadColumnDict('status')).resolves.toMatchObject({
      ok: false,
      reason: 'failed',
    })

    expect(getLeafColumns(table.getView().columns)[0]?.getCell(rows[0]).text).toBe(
      'active'
    )

    table.destroy()
  })

  it('行标识按实例配置、列声明、工厂默认的顺序解析', () => {
    const rows = [
      { id: 1, code: 'A-1', key: 'k1' },
      { id: 2, code: 'A-2', key: 'k2' },
    ]

    const factory = createSchemx({ table: { rowId: 'key' } })

    const useFactoryDefault = factory.createTable({
      rows,
      schemas: [{ name: 'id', label: '编号' }],
    })

    const useColumnRowId = factory.createTable({
      rows,
      schemas: [{ name: 'code', label: '编码', rowId: 'code' }],
    })

    const useInstanceRowId = factory.createTable({
      rows,
      schemas: [{ name: 'code', label: '编码', rowId: 'code' }],
      rowId: 'id',
    })

    try {
      expect(useFactoryDefault.getRowById('k2')).toBe(rows[1])
      expect(useFactoryDefault.getRowById(2)).toBeUndefined()

      expect(useColumnRowId.getRowById('A-2')).toBe(rows[1])
      expect(useColumnRowId.getRowById('k2')).toBeUndefined()

      expect(useInstanceRowId.getRowById(2)).toBe(rows[1])
      expect(useInstanceRowId.getRowById('A-2')).toBeUndefined()
    } finally {
      useFactoryDefault.destroy()
      useColumnRowId.destroy()
      useInstanceRowId.destroy()
    }
  })

  it('实例创建快照合并共享扩展配置并隔离实例数据', () => {
    const shared = createTableRendererRegistry()

    const factory = createSchemx(
      { table: { tableDensity: 'compact', rowId: 'id' } },
      { table: { tableDensity: 'comfortable', rendererRegistry: shared, rowId: 'key' } }
    )

    expect(factory.getSchemxTableConfig()).toMatchObject({
      tableDensity: 'compact',
      rowId: 'id',
      rendererRegistry: shared,
    })

    const table = factory.createTable({
      rows: [{ id: 1, label: '第一行' }],
      schemas: [{ name: 'label', label: '名称' }],
    })

    const snapshot = getTableCreationConfig(table)

    try {
      expect(snapshot?.config.tableDensity).toBe('compact')
      expect(snapshot?.config.rowId).toBe('id')
      expect(snapshot?.config.rendererRegistry).toBe(shared)
      expect(snapshot?.config).not.toHaveProperty('rows')
      expect(snapshot?.config).not.toHaveProperty('schemas')
      expect(Object.isFrozen(snapshot)).toBe(true)

      // 可枚举 Symbol 随展开复制保留，仅字符串键拷贝不保留。
      expect(getTableCreationConfig({ ...table })).toBe(snapshot)

      expect(
        getTableCreationConfig(
          Object.fromEntries(Object.entries(table)) as unknown as typeof table
        )
      ).toBeUndefined()

      // 实例选项在合并快照中覆盖工厂默认。
      const overridden = factory.createTable({
        rows: [{ id: 1, label: '第一行' }],
        schemas: [{ name: 'label', label: '名称' }],
        rowId: 'label',
        tableDensity: 'comfortable',
      })

      try {
        expect(getTableCreationConfig(overridden)?.config).toMatchObject({
          rowId: 'label',
          tableDensity: 'comfortable',
        })
      } finally {
        overridden.destroy()
      }
    } finally {
      table.destroy()
    }
  })

  it('mergeTableConfig 跳过 undefined 与实例数据键并保留有效覆盖值', () => {
    const instanceOptions = {
      rowId: '',
      rows: [{ id: 1 }],
      schemas: [{ name: 'id', label: '编号' }],
    }

    const merged = mergeTableConfig([
      instanceOptions,
      { rowId: 'id', tableDensity: 'comfortable', rendererRegistry: undefined },
    ])

    expect(merged.rowId).toBe('')
    expect(merged.tableDensity).toBe('comfortable')
    expect('rendererRegistry' in merged).toBe(false)
    expect('rows' in merged).toBe(false)
    expect('schemas' in merged).toBe(false)

    // __proto__ 作为普通数据属性写入，不污染对象原型。
    const protoPayload: unknown = JSON.parse(
      '{"__proto__": {"polluted": true}, "rowId": "id"}'
    )

    const protoMerged = mergeTableConfig([
      protoPayload as Parameters<typeof mergeTableConfig>[0][number],
    ])

    expect(Object.getPrototypeOf(protoMerged)).toBe(Object.prototype)
    expect(Reflect.get(Object.prototype, 'polluted')).toBeUndefined()
    expect(protoMerged.rowId).toBe('id')
  })
})
