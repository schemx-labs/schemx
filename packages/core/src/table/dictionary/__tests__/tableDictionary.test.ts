import { describe, expect, expectTypeOf, it, vi } from 'vite-plus/test'

import { createSchemx, createTableRendererRegistry, getLeafColumns } from '../../..'

import type {
  SchemxTableRendererKey,
  TableDictionaryConfig,
  TableDictionaryContext,
  TableDictionaryOption,
} from '../../..'

/**
 * 状态接口的原始响应。
 */
interface StatusResponse {
  records: Array<{ title: string; code: string }>
}

describe('Table 列字典', () => {
  it.each(['getEntry', 'get'] as const)('组件与列字典使用同一注册表查询 %s', (method) => {
    const store = createTableRendererRegistry()

    const legacyRegistry = {
      store,
      register: store.register,
      get<TKey extends SchemxTableRendererKey>(key: TKey) {
        return this.store.getEntry(key)
      },
    }

    const rendererRegistry =
      method === 'getEntry'
        ? { ...legacyRegistry, getEntry: legacyRegistry.get, get: () => undefined }
        : legacyRegistry

    const row = { status: 'active' }

    const table = createSchemx().createTable({
      rendererRegistry,
      rows: [row],
      schemas: [
        {
          name: 'status',
          label: '状态',
          componentType: 'badge',
          componentProps: {
            text: (record) => record.status,
            items: [{ label: '已启用', value: 'active' }],
          },
          dict: { immediate: false, api: () => [] },
        },
      ],
    })

    const component = { name: 'StatusBadge' }

    try {
      expect(table.hasRenderer('badge')).toBe(false)
      table.registerRenderer('badge', { component, dictionary: { targetKey: 'items' } })

      expect(table.hasRenderer('badge')).toBe(true)
      expect(table.getRenderer('badge')).toBe(component)
      expect(getLeafColumns(table.getView().columns)[0]?.getCell(row).text).toBe('已启用')
    } finally {
      table.destroy()
    }
  })

  it('按列目标和 renderer 默认值投影字典，目标切换沿用同一请求', async () => {
    const row = { status: 'active' }

    const registry = createTableRendererRegistry()

    const component = {}

    const pending = Promise.withResolvers<readonly TableDictionaryOption[]>()

    const api = vi.fn(() => pending.promise)

    const dict = { api }

    const componentProps = {
      text: (record: typeof row) => record.status,
      alternateItems: [{ label: '备用选项', value: 'active' }],
      items: [{ label: '静态状态', value: 'active' }],
    }

    const column = {
      name: 'status',
      label: '状态',
      componentType: 'badge',
      componentProps,
    } as const

    registry.register('badge', { component, dictionary: { targetKey: 'items' } })

    const table = createSchemx().createTable({
      rows: [row],
      schemas: [{ ...column, dict }],
      rendererRegistry: registry,
    })

    // 从当前表格视图读取同一列，比较不同目标下的 Props 与文本。
    const getColumn = () => getLeafColumns(table.getView().columns)[0]

    const listener = vi.fn()

    table.subscribeView(listener)

    try {
      expect(getColumn()?.getCell(row).text).toBe('静态状态')

      const request = table.loadColumnDict('status')

      registry.register('badge', {
        component,
        dictionary: { targetKey: 'alternateItems' },
      })

      expect(getColumn()?.getCell(row).text).toBe('备用选项')
      expect(listener).toHaveBeenCalledTimes(2)
      table.setSchemas([{ ...column, dict: { ...dict, targetKey: 'items' as const } }])
      expect(getColumn()?.getCell(row).text).toBe('静态状态')
      expect(table.loadColumnDict('status')).toBe(request)

      const remoteOptions = [{ label: '远端状态', value: 'active' }]

      pending.resolve(remoteOptions)
      await request
      expect(getColumn()?.componentProps.items).toEqual(remoteOptions)

      expect(getColumn()?.componentProps.alternateItems).toEqual(
        componentProps.alternateItems
      )

      expect(getColumn()?.getCell(row).text).toBe('远端状态')

      table.setSchemas([
        { ...column, dict: { ...dict, targetKey: 'alternateItems' as const } },
      ])

      expect(getColumn()?.componentProps.alternateItems).toEqual(remoteOptions)
      expect(getColumn()?.componentProps.items).toEqual(componentProps.items)
      expect(api).toHaveBeenCalledOnce()

      expect(() =>
        Reflect.apply(table.setSchemas, undefined, [
          [{ ...column, dict: { ...dict, targetKey: '__proto__' } }],
        ])
      ).toThrow(TypeError)

      expect(getColumn()?.componentProps.alternateItems).toEqual(remoteOptions)
    } finally {
      table.destroy()
    }
  })

  it('没有显式目标时只格式化文本，并拒绝覆盖非数组 Props', async () => {
    const row = { status: 'active' }

    const componentProps = {
      readonlyPlaceholder: '未知',
      options: [{ label: '普通组件属性', value: 'active' }],
      title: '标题',
    }

    const schema = {
      name: 'status',
      label: '状态',
      componentProps,
      dict: { immediate: false, api: () => [{ label: '远端状态', value: 'active' }] },
    } as const

    const table = createSchemx().createTable({ rows: [row], schemas: [schema] })

    try {
      const getColumn = () => getLeafColumns(table.getView().columns)[0]

      expect(getColumn()?.getCell(row).text).toBe('active')
      expect(getColumn()?.componentProps).toEqual(componentProps)
      await expect(table.loadColumnDict('status')).resolves.toMatchObject({ ok: true })
      expect(getColumn()?.getCell(row).text).toBe('远端状态')
      expect(getColumn()?.componentProps).toEqual(componentProps)

      const view = table.getView()

      expect(() =>
        table.setSchemas([{ ...schema, dict: { ...schema.dict, targetKey: 'title' } }])
      ).toThrow(/dictionary target "title" must be an array/)

      expect(table.getView()).toBe(view)
    } finally {
      table.destroy()
    }
  })

  it('把未经转换且无法作为选项使用的原始响应报告为字典失败', async () => {
    // @ts-expect-error 未配置 formatter 的原始响应只能从未经类型检查的调用进入。
    const dict: TableDictionaryConfig = { api: () => ({ records: [] }) }

    const table = createSchemx().createTable({
      rows: [{ status: 'active' }],
      schemas: [{ name: 'status', label: '状态', dict }],
    })

    try {
      await expect(table.loadColumnDict('status')).resolves.toEqual({
        ok: false,
        reason: 'failed',
        error: expect.any(TypeError),
      })
    } finally {
      table.destroy()
    }
  })

  it('刷新时拒绝格式无效的选项并保留上一轮的展示文本', async () => {
    // 用 unknown 模拟外部响应绕过 TypeScript 的运行时输入。
    const api = vi
      .fn<() => unknown>()
      .mockReturnValueOnce([{ label: '进行中', value: 'active' }])
      .mockReturnValueOnce([{ label: 123, value: 'active' }])

    // 记录字典失败后异步通知的拒绝，避免未处理的 Promise。
    const notificationError = new Error('通知失败')

    const onError = vi.fn().mockRejectedValue(notificationError)

    const log = vi.spyOn(console, 'error').mockImplementation(() => {})

    // 同一条记录用于比较静态标签、成功提交及刷新失败后的文本。
    const row = { status: 'active' }

    // 自定义目标保留组件的数据，只有标准选项参与文本映射。
    const componentProps = {
      readonlyPlaceholder: '未知',
      choices: [null, { label: '静态状态', value: 'active' }],
    }

    // 使用真实表格入口验证字典失败和视图状态。
    const table = createSchemx().createTable({
      rows: [row],
      schemas: [
        {
          name: 'status',
          label: '状态',
          componentProps,
          // 模拟标准选项 API 在运行时返回了类型错误的数组。
          // @ts-expect-error 未经校验的 API 响应不满足标准选项列表类型。
          dict: { api, immediate: false, onError, targetKey: 'choices' },
        },
      ],
    })

    try {
      // 捕获加载前的列视图，校验静态数据透传及标签索引。
      const initial = getLeafColumns(table.getView().columns)[0]

      expect(initial?.componentProps.choices).toEqual(componentProps.choices)
      expect(initial?.getCell(row).text).toBe('静态状态')
      await expect(table.loadColumnDict('status')).resolves.toMatchObject({ ok: true })

      await expect(table.refreshColumnDict('status')).resolves.toMatchObject({
        ok: false,
        reason: 'failed',
        error: expect.any(TypeError),
      })

      expect(onError).toHaveBeenCalledWith(
        expect.any(TypeError),
        expect.objectContaining({ columnKey: 'status' })
      )

      expect(log).toHaveBeenCalledWith(
        '[schemx] Table dictionary callback failed.',
        notificationError
      )

      expect(getLeafColumns(table.getView().columns)[0]?.getCell(row).text).toBe('进行中')
    } finally {
      table.destroy()
      log.mockRestore()
    }
  })

  it('首次加载使用静态选项，远程成功后以远程选项为准', async () => {
    const row = { status: 'active' }

    const error = new Error('字典不可用')

    // 列上的静态 Props 应保留原始选项和空值占位。
    const componentProps = {
      readonlyPlaceholder: '未知',
      choices: [{ label: '静态标签', value: 'active' }],
    }

    const api = vi
      .fn<() => Promise<readonly TableDictionaryOption[]>>()
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(error)

    const table = createSchemx().createTable({
      rows: [row],
      schemas: [
        {
          name: 'status',
          label: '状态',
          componentProps,
          dict: { api, immediate: false, targetKey: 'choices' },
        },
      ],
    })

    // 保存初始投影，后续加载不应修改这份快照。
    const initialView = table.getView()

    const initial = getLeafColumns(initialView.columns)[0]

    expect(initial?.getCell(row).text).toBe('静态标签')
    expect(initial?.componentProps).toEqual(componentProps)
    expect(initial?.componentProps.choices).not.toBe(componentProps.choices)

    const first = table.loadColumnDict('status')

    expect(getLeafColumns(table.getView().columns)[0]?.getCell(row).text).toBe('静态标签')
    await expect(first).resolves.toMatchObject({ ok: false, error })
    expect(getLeafColumns(table.getView().columns)[0]?.getCell(row).text).toBe('静态标签')
    expect(table.getView()).toBe(initialView)

    const refreshed = table.refreshColumnDict('status')

    expect(table.getView()).toBe(initialView)
    await expect(refreshed).resolves.toMatchObject({ ok: true, options: [] })

    // 成功的空结果替换静态列表，其他 Props 沿用列定义。
    const updated = getLeafColumns(table.getView().columns)[0]

    expect(updated?.getCell(row).text).toBe('active')
    expect(updated?.componentProps).toEqual({ readonlyPlaceholder: '未知', choices: [] })
    expect(updated?.schema.componentProps).toBe(componentProps)

    expect(initial?.componentProps.choices).toEqual([
      { label: '静态标签', value: 'active' },
    ])

    await expect(table.refreshColumnDict('status')).resolves.toMatchObject({ ok: false })
    expect(getLeafColumns(table.getView().columns)[0]?.getCell(row).text).toBe('active')

    expect(getLeafColumns(table.getView().columns)[0]?.componentProps).toBe(
      updated?.componentProps
    )

    table.destroy()
  })

  it('视图订阅失败时仍提交字典成功结果并通知其他订阅者', async () => {
    const row = { status: 'active' }

    const synchronousError = new Error('订阅回调异常')

    const asynchronousError = new Error('异步订阅回调异常')

    const report = vi.spyOn(console, 'error').mockImplementation(() => {})

    const onSuccess = vi.fn()

    const onError = vi.fn()

    const table = createSchemx().createTable({
      rows: [row],
      schemas: [
        {
          name: 'status',
          label: '状态',
          dict: {
            immediate: false,
            api: () => [{ label: '进行中', value: 'active' }],
            onSuccess,
            onError,
          },
        },
      ],
    })

    try {
      table.subscribeView((view) => {
        if (getLeafColumns(view.columns)[0]?.getCell(row).text === '进行中') {
          throw synchronousError
        }
      })

      table.subscribeView(async (view) => {
        if (getLeafColumns(view.columns)[0]?.getCell(row).text === '进行中') {
          throw asynchronousError
        }
      })

      const listener = vi.fn()

      table.subscribeView(listener)

      await expect(table.loadColumnDict('status')).resolves.toMatchObject({
        ok: true,
        options: [{ label: '进行中', value: 'active' }],
      })

      expect(getLeafColumns(table.getView().columns)[0]?.getCell(row).text).toBe('进行中')
      expect(listener).toHaveBeenCalledTimes(2)
      expect(onSuccess).toHaveBeenCalledOnce()
      expect(onError).not.toHaveBeenCalled()

      expect(report).toHaveBeenCalledWith(
        expect.stringContaining('subscriber'),
        synchronousError
      )

      expect(report).toHaveBeenCalledWith(
        expect.stringContaining('subscriber'),
        asynchronousError
      )
    } finally {
      table.destroy()
      report.mockRestore()
    }
  })

  it('记录成功通知的异常并保留已提交的结果', async () => {
    const error = new Error('通知失败')

    const report = vi.spyOn(console, 'error').mockImplementation(() => {})

    const row = { status: 'active' }

    const onError = vi.fn()

    const table = createSchemx().createTable({
      rows: [row],
      schemas: [
        {
          name: 'status',
          label: '状态',
          dict: {
            api: () => [{ label: '进行中', value: 'active' }],
            immediate: false,
            onSuccess: () => {
              throw error
            },
            onError,
          },
        },
      ],
    })

    try {
      await expect(table.loadColumnDict('status')).resolves.toMatchObject({ ok: true })
      expect(getLeafColumns(table.getView().columns)[0]?.getCell(row).text).toBe('进行中')
      expect(onError).not.toHaveBeenCalled()
      expect(report).toHaveBeenCalledWith(expect.any(String), error)
    } finally {
      table.destroy()
      report.mockRestore()
    }
  })

  it('按显式列标识延迟加载，格式化后的数据先进入视图再通知回调', async () => {
    const row = { status: 'active' }

    const api = vi.fn((_context: TableDictionaryContext) =>
      Promise.resolve({ records: [{ title: '进行中', code: 'active' }] })
    )

    const onSuccess = vi.fn(
      (options: readonly TableDictionaryOption[], _context: TableDictionaryContext) => {
        // 成功回调读取的视图已经包含本轮格式化后的选项。
        const column = getLeafColumns(table.getView().columns)[0]

        expect(column?.componentProps.items).toEqual(options)
        expect(column?.getCell(row).text).toBe('进行中')
      }
    )

    const dict = {
      api,
      immediate: false,
      targetKey: 'items',
      async formatter(response, context) {
        expectTypeOf(response).toEqualTypeOf<StatusResponse>()
        expect(context).toBe(api.mock.calls[0]?.[0])

        return response.records.map(({ title, code }) => ({ label: title, value: code }))
      },
      onSuccess,
    } satisfies TableDictionaryConfig<StatusResponse>

    const table = createSchemx().createTable({
      rows: [row],
      schemas: [
        {
          name: 'status',
          key: 'status-label',
          label: '状态',
          dict,
        },
      ],
    })

    try {
      expect(getLeafColumns(table.getView().columns)[0]?.getCell(row).text).toBe('active')
      expect(api).not.toHaveBeenCalled()

      await expect(table.loadColumnDict('status')).resolves.toEqual({
        ok: false,
        reason: 'unregistered',
      })

      const first = table.loadColumnDict('status-label')

      expect(table.loadColumnDict('status-label')).toBe(first)

      await expect(first).resolves.toEqual({
        ok: true,
        options: [{ label: '进行中', value: 'active' }],
        version: 1,
      })

      expect(api.mock.calls[0]?.[0].columnKey).toBe('status-label')

      expect(onSuccess).toHaveBeenCalledExactlyOnceWith(
        [{ label: '进行中', value: 'active' }],
        api.mock.calls[0]?.[0]
      )

      await table.loadColumnDict('status-label')
      expect(api).toHaveBeenCalledOnce()
    } finally {
      table.destroy()
    }

    await expect(table.refreshColumnDict('status-label')).resolves.toEqual({
      ok: false,
      reason: 'disposed',
    })
  })

  it('按指定间隔重试 API，仅在最终失败后通知', async () => {
    vi.useFakeTimers()

    const row = { status: 'active' }

    const error = new Error('接口不可用')

    const api = vi
      .fn<(context: TableDictionaryContext) => Promise<TableDictionaryOption[]>>()
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce([{ label: '进行中', value: 'active' }])
      .mockRejectedValue(error)

    const onSuccess = vi.fn()

    const onError = vi.fn()

    const table = createSchemx().createTable({
      rows: [row],
      schemas: [
        {
          name: 'status',
          label: '状态',
          dict: { api, retryCount: 1, retryInterval: 50, onSuccess, onError },
        },
      ],
    })

    try {
      const first = table.loadColumnDict('status')

      await vi.advanceTimersByTimeAsync(49)
      expect(api).toHaveBeenCalledOnce()
      expect(onError).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(1)
      expect(await first).toMatchObject({ ok: true, version: 1 })
      expect(onSuccess).toHaveBeenCalledOnce()
      expect(api.mock.calls[1]?.[0]).toBe(api.mock.calls[0]?.[0])

      const refresh = table.refreshColumnDict('status')

      await vi.advanceTimersByTimeAsync(50)
      expect(await refresh).toEqual({ ok: false, reason: 'failed', error })
      expect(api).toHaveBeenCalledTimes(4)
      expect(onError).toHaveBeenCalledExactlyOnceWith(error, api.mock.calls[2]?.[0])
      expect(api.mock.calls[2]?.[0].signal).not.toBe(api.mock.calls[0]?.[0].signal)
      expect(getLeafColumns(table.getView().columns)[0]?.getCell(row).text).toBe('进行中')
    } finally {
      table.destroy()
      vi.useRealTimers()
    }
  })

  it('替换字典请求时取消旧上下文，迟到的 formatter 不触发回调', async () => {
    const pending = Promise.withResolvers<TableDictionaryOption[]>()

    const started = Promise.withResolvers<TableDictionaryContext>()

    const onSuccess = vi.fn()

    const onError = vi.fn()

    const row = { status: 'active' }

    const api = vi
      .fn<(context: TableDictionaryContext) => number>()
      .mockReturnValueOnce(1)
      .mockReturnValue(2)

    const dict = {
      api,
      immediate: false,
      formatter(version, context) {
        if (version === 1) {
          started.resolve(context)

          return pending.promise
        }

        return [{ label: '最新', value: 'active' }]
      },
      onSuccess,
      onError,
    } satisfies TableDictionaryConfig<number>

    const table = createSchemx().createTable({
      rows: [row],
      schemas: [{ name: 'status', label: '状态', dict }],
    })

    try {
      const first = table.loadColumnDict('status')

      const context = await started.promise

      const replacement = table.refreshColumnDict('status', { replace: true })

      expect(context.signal.aborted).toBe(true)
      expect(await replacement).toMatchObject({ ok: true, version: 1 })
      pending.resolve([{ label: '旧值', value: 'active' }])
      expect(await first).toEqual({ ok: false, reason: 'aborted' })

      expect(onSuccess).toHaveBeenCalledExactlyOnceWith(
        [{ label: '最新', value: 'active' }],
        api.mock.calls[1]?.[0]
      )

      expect(onError).not.toHaveBeenCalled()
      expect(getLeafColumns(table.getView().columns)[0]?.getCell(row).text).toBe('最新')
    } finally {
      pending.resolve([])
      table.destroy()
    }
  })
})
