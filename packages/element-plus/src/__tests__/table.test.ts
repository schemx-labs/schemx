// @vitest-environment happy-dom

import { h } from 'vue'
import type { Component } from 'vue'

import { flushPromises, mount } from '@vue/test-utils'
import { expect, it, vi } from 'vite-plus/test'

import SearchExample from '../../../../examples/element-plus/src/search/SearchExample.vue'
import {
  createSchemx,
  createTableRendererRegistry,
  rendererRegistry,
  SchemxTable,
} from '../index'

import type {
  SchemxTableCellSlot,
  SchemxTableLayoutProps,
  SchemxTableSchema,
} from '../index'

it('注册无 Column 的 Table 时只传列配置', () => {
  /**
   * 直接读取列视图的配置式表格。
   * @param props - 当前表格的布局上下文。
   */
  const ConfiguredTable = ({ context }: SchemxTableLayoutProps) =>
    h('section', context.view.columns.map(({ schema }) => schema.label).join('、'))

  const factory = createSchemx({ table: { tableComponent: ConfiguredTable } })

  const wrapper = mount(factory.SchemxTable as Component, {
    props: { rows: [{ id: 1 }], schemas: [{ name: 'id', label: '编号' }] },
  })

  try {
    expect(wrapper.get('section').text()).toBe('编号')
    expect(factory.getSchemxTableConfig().columnComponents).toBeUndefined()
  } finally {
    wrapper.unmount()
  }
})

it('使用独立的表格注册表，并保留 Element Plus 字典和列插槽', async () => {
  const rows = [
    { id: 1, project: { name: '课程' }, status: 'active' },
    { id: 2, project: { name: '排课' }, status: 'active' },
  ]

  const api = vi.fn(() => [{ label: '进行中', value: 'active' }])

  const schemas = [
    {
      name: 'project.name',
      label: '项目名称',
      elementPlus: {
        align: 'right',
        headerAlign: 'center',
        fixed: 'left',
        showOverflowTooltip: true,
      },
    },
    { name: 'status', label: '状态', dict: { api } },
    {
      key: 'sequence',
      label: '序号',
      formatCell: ({ rowIndex }) =>
        rowIndex === undefined ? undefined : String(rowIndex + 1),
    },
  ] satisfies SchemxTableSchema<(typeof rows)[number]>[]

  const tableRendererRegistry = createTableRendererRegistry()

  const factory = createSchemx({ table: { rendererRegistry: tableRendererRegistry } })

  const table = factory.createTable({ schemas, rows })

  const form = factory.createForm()

  expect(table.getRendererEntry('tag')).toBeUndefined()
  table.registerRenderer('tag', { name: 'ProjectCell' })
  expect(table.getRendererEntry('tag')).toBe(tableRendererRegistry.get('tag'))
  expect(form.getRenderer('select')).toBe(rendererRegistry.get('select'))
  table.destroy()
  form.destroy()
  api.mockClear()

  const wrapper = mount(SchemxTable as Component, {
    props: { rows, schemas, rowKey: 'id', emptyText: '无匹配项目' },
    slots: {
      cell: ({ text, column }: SchemxTableCellSlot<(typeof rows)[number]>) =>
        column.name === 'status' ? h('strong', text) : text,
    },
  })

  await flushPromises()
  expect(wrapper.get('.el-table').text()).toContain('项目名称')
  expect(wrapper.get('tbody').text()).toContain('课程')

  expect(wrapper.get('thead th.is-center.el-table-fixed-column--left').text()).toBe(
    '项目名称'
  )

  expect(wrapper.get('tbody td.is-right .cell.el-tooltip').text()).toBe('课程')

  expect(wrapper.findAll('tbody tr').map((row) => row.findAll('td')[2]?.text())).toEqual([
    '1',
    '2',
  ])

  expect(wrapper.findAll('tbody strong').map((cell) => cell.text())).toEqual([
    '进行中',
    '进行中',
  ])

  await wrapper.setProps({ rows: [] })
  expect(wrapper.get('.el-table__empty-text').text()).toBe('无匹配项目')
  expect(api).toHaveBeenCalledOnce()
  wrapper.unmount()
})

it('渲染混合深度分组并给专用插槽优先权', async () => {
  const row = { id: 7, status: 'active', owner: 'Ada' }

  const owner = { name: 'owner', label: '负责人' } as const

  const status = { name: 'status', key: 'state', label: '状态' } as const

  const details = { key: 'details', label: '详情', children: [status] } as const

  const id = { name: 'id', label: '编号' } as const

  const actions = { key: 'actions', label: '操作' } as const

  const schemas = [
    id,
    {
      ...details,
      children: [status, { key: 'staff', label: '人员', children: [owner] }],
    },
    actions,
  ] satisfies SchemxTableSchema<typeof row>[]

  const open = vi.fn()

  const named = vi.fn(({ text }: SchemxTableCellSlot<typeof row>) => h('strong', text))

  const wrapper = mount(SchemxTable as Component, {
    props: { rows: [row], schemas, rowKey: 'id', emptyText: '无结果' },
    slots: {
      cell: ({ text }: SchemxTableCellSlot<typeof row>) => `全局 ${text}`,
      'cell-state': named,
      'cell-owner': () => [],
      'cell-actions': ({ row: project }: SchemxTableCellSlot<typeof row>) =>
        h('button', { onClick: () => open(project.id) }, '查看'),
    },
  })

  // 读取实际数据行中的各个单元格文本。
  const cells = () =>
    wrapper.findAll('.el-table__body tbody td').map((cell) => cell.text())

  await flushPromises()
  expect(wrapper.findAll('.el-table__header thead tr')).toHaveLength(3)
  expect(wrapper.get('.el-table__header th[colspan="2"]').text()).toBe('详情')
  expect(cells()).toEqual(['全局 7', 'active', '', '查看'])

  expect(named).toHaveBeenCalledWith(
    expect.objectContaining({ row, columnKey: 'state', rowIndex: 0 })
  )

  expect(named).not.toHaveBeenCalledWith(expect.objectContaining({ rowIndex: -1 }))
  await wrapper.get('tbody button').trigger('click')
  expect(open).toHaveBeenCalledWith(7)

  await wrapper.setProps({ schemas: [owner, id, details, actions] })
  await flushPromises()

  expect(
    wrapper
      .findAll('.el-table__header thead tr')
      .map((header) => header.findAll('th').map((cell) => cell.text()))
  ).toEqual([['负责人', '编号', '详情', '操作'], ['状态']])

  expect(cells()).toEqual(['', '全局 7', 'active', '查看'])

  await wrapper.setProps({ rows: [] })
  expect(wrapper.get('.el-table__empty-text').text()).toBe('无结果')
  wrapper.unmount()
})

it('搜索示例按提交条件更新表格，重置后恢复结果', async () => {
  const wrapper = mount(SearchExample)

  await flushPromises()
  expect(wrapper.findAll('.el-table__body tbody tr')).toHaveLength(4)
  expect(wrapper.get('.el-table__body').text()).toContain('进行中')

  await wrapper.get('input[placeholder="输入项目名称"]').setValue('学员')
  expect(wrapper.findAll('.el-table__body tbody tr')).toHaveLength(4)
  await wrapper.get('.schemx-actions-button--submit').trigger('click')
  await flushPromises()

  expect(wrapper.findAll('.el-table__body tbody tr')).toHaveLength(1)
  expect(wrapper.get('.el-table__body').text()).toContain('学员服务中心')
  expect(wrapper.get('.el-table__body').text()).toContain('已完成')

  await wrapper.get('.schemx-actions-button--reset').trigger('click')
  await flushPromises()
  expect(wrapper.findAll('.el-table__body tbody tr')).toHaveLength(4)
  wrapper.unmount()
})
