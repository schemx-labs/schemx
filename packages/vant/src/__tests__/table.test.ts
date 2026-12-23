// @vitest-environment happy-dom

import { defineComponent, h, ref } from 'vue'
import type { Component } from 'vue'

import { flushPromises, mount } from '@vue/test-utils'
import { expect, it, vi } from 'vite-plus/test'

import {
  createSchemx,
  createTableRendererRegistry,
  rendererRegistry,
  SchemxTable,
} from '../index'

import type { SchemxTableCellSlot, SchemxTableSchema } from '../index'

it('使用独立的表格注册表，并保留 Vant 字典、插槽和空态', async () => {
  const rows = [{ id: 1, project: { name: '课程' }, status: 'active' }]

  const api = vi.fn(() => [{ label: '进行中', value: 'active' }])

  const schemas = [
    { name: 'project.name', label: '项目名称' },
    { name: 'status', label: '状态', dict: { api } },
  ] satisfies SchemxTableSchema<(typeof rows)[number]>[]

  const tableRendererRegistry = createTableRendererRegistry()

  const factory = createSchemx({ table: { rendererRegistry: tableRendererRegistry } })

  const table = factory.createTable({ schemas, rows })

  const form = factory.createForm()

  expect(table.getRendererEntry('text')).toBeUndefined()
  table.registerRenderer('text', { name: 'ProjectCell' })
  expect(table.getRendererEntry('text')).toBe(tableRendererRegistry.get('text'))
  expect(form.getRenderer('select')).toBe(rendererRegistry.get('selectPicker'))
  table.destroy()
  form.destroy()
  api.mockClear()

  const wrapper = mount(SchemxTable as Component, {
    props: { rows, schemas, rowKey: 'id' },
    slots: {
      cell: ({ text, column }: SchemxTableCellSlot<(typeof rows)[number]>) =>
        column.name === 'status' ? h('strong', text) : text,
    },
  })

  await flushPromises()

  expect(wrapper.findAll('th[scope=col]').map((cell) => cell.text())).toEqual([
    '项目名称',
    '状态',
  ])

  expect(wrapper.get('tbody').text()).toContain('课程')
  expect(wrapper.get('tbody strong').text()).toBe('进行中')

  await wrapper.setProps({ rows: [] })
  expect(wrapper.get('tbody').text()).toBe('暂无数据')
  expect(api).toHaveBeenCalledOnce()
  wrapper.unmount()
})

it('原生布局渲染分组跨度、按列插槽和换组后的叶子顺序', async () => {
  const row = { id: 7, owner: 'Ada', city: '杭州', status: 'active' }

  const owner = { name: 'owner', label: '负责人' } as const

  const status = { name: 'status', label: '状态' } as const

  const city = { name: 'city', label: '城市' } as const

  const id = { name: 'id', label: '编号' } as const

  const details = { key: 'details', label: '详情', children: [status] } as const

  const schemas = [
    id,
    {
      ...details,
      children: [status, { key: 'staff', label: '人员', children: [owner, city] }],
    },
  ] satisfies SchemxTableSchema<typeof row>[]

  const wrapper = mount(SchemxTable as Component, {
    props: { rows: [row], schemas },
    slots: {
      'cell-status': ({ text }: SchemxTableCellSlot<typeof row>) => h('strong', text),
    },
  })

  // 按 DOM 顺序读取每一行表头。
  const headings = () =>
    wrapper
      .findAll('thead tr')
      .map((header) => header.findAll('th').map((cell) => cell.text()))

  // 按 DOM 顺序读取表体单元格。
  const cells = () => wrapper.findAll('tbody td').map((cell) => cell.text())

  expect(headings()).toEqual([
    ['编号', '详情'],
    ['状态', '人员'],
    ['负责人', '城市'],
  ])

  expect(wrapper.get('thead th[rowspan="3"]').text()).toBe('编号')
  expect(wrapper.get('thead th[rowspan="2"]').text()).toBe('状态')
  expect(wrapper.get('thead th[colspan="3"]').text()).toBe('详情')
  expect(wrapper.get('thead th[colspan="2"]').text()).toBe('人员')
  expect(cells()).toEqual(['7', 'active', 'Ada', '杭州'])
  expect(wrapper.get('tbody strong').text()).toBe('active')

  await wrapper.setProps({
    schemas: [owner, { ...details, children: [city, status] }, id],
  })

  expect(headings()).toEqual([
    ['负责人', '详情', '编号'],
    ['城市', '状态'],
  ])

  expect(cells()).toEqual(['Ada', '杭州', 'active', '7'])

  await wrapper.setProps({ rows: [] })
  expect(wrapper.get('tbody td[colspan="4"]').text()).toBe('暂无数据')
  wrapper.unmount()
})

it('通过组件 ref 获取加载结果，成功后更新单元格插槽文本', async () => {
  const rows = [{ status: 'active' }]

  const error = new Error('字典不可用')

  const api = vi
    .fn<() => Promise<{ label: string; value: string }[]>>()
    .mockRejectedValueOnce(error)
    .mockResolvedValueOnce([{ label: '进行中', value: 'active' }])

  const schemas = [
    { name: 'status', key: 'state', label: '状态', dict: { api, immediate: false } },
  ] satisfies SchemxTableSchema<(typeof rows)[number]>[]

  // 使用组件公开签名，从模板 ref 读取字典命令。
  const tableRef = ref<InstanceType<typeof SchemxTable>>()

  // 插槽通过解析后的列标识和文本渲染单元格。
  const cell = vi.fn(
    ({ columnKey, rowIndex, text }: SchemxTableCellSlot<(typeof rows)[number]>) =>
      `${columnKey} #${rowIndex} ${text}`
  )

  const host = defineComponent(
    () => () => h(SchemxTable as Component, { ref: tableRef, rows, schemas }, { cell })
  )

  const wrapper = mount(host)

  try {
    expect(api).not.toHaveBeenCalled()
    expect(wrapper.get('tbody').text()).toBe('state #0 active')
    expect(cell.mock.lastCall?.[0]).not.toHaveProperty('dictionaryStatus')
    expect(cell.mock.lastCall?.[0]).not.toHaveProperty('dictionaryError')

    await expect(tableRef.value?.loadColumnDict('state')).resolves.toMatchObject({
      ok: false,
      reason: 'failed',
      error,
    })

    expect(wrapper.get('tbody').text()).toBe('state #0 active')

    await expect(tableRef.value?.refreshColumnDict('state')).resolves.toMatchObject({
      ok: true,
    })

    expect(wrapper.get('tbody').text()).toBe('state #0 进行中')
  } finally {
    wrapper.unmount()
  }
})
