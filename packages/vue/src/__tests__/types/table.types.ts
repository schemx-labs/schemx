import { h } from 'vue'
import type { Component } from 'vue'

import type {
  CreateTableOptions,
  SchemxConfig,
  SchemxTable,
  SchemxTableAdapterComponents,
  SchemxTableAdapterOptions,
  SchemxTableCellSlot,
  SchemxTableConfig,
  SchemxTableDisplayOptions,
  SchemxTableGroupSchema,
  SchemxTableLayoutContext,
  SchemxTableProps,
  VueSchemxTableConfig,
} from '../../index'

/**
 * 按列插槽示例对应的行类型。
 */
interface ProjectRow {
  /** 操作列使用的行标识。 */
  id: number
}

/**
 * 以业务行类型实例化公开表格组件。
 */
type ProjectTable = InstanceType<typeof SchemxTable<ProjectRow>>

/**
 * 按列插槽应与全局插槽接受同一份行数据和列元数据。
 * @param scope - 当前操作列的单元格上下文。
 */
const renderActions: NonNullable<ProjectTable['$slots']['cell-actions']> = (
  scope: SchemxTableCellSlot<ProjectRow>
) => scope.row.id.toFixed()

/**
 * 验证任意列标识的插槽保持业务行类型。
 * @param scope - 当前状态列的单元格上下文。
 */
const renderStatus: NonNullable<ProjectTable['$slots']['cell-status']> = (scope) => {
  // @ts-expect-error 行数据只包含已声明的字段。
  return scope.row.unknownField
}

/**
 * 用于校验单元格插槽列类型的分组配置。
 */
const group = {
  key: 'details',
  label: '详情',
  children: [{ name: 'id', label: '编号' }],
} satisfies SchemxTableGroupSchema<ProjectRow>

// @ts-expect-error 单元格插槽只接收叶子列。
const cellColumn: SchemxTableCellSlot<ProjectRow>['column'] = group

/**
 * 要求注册 data 列组件的布局输入。
 */
interface RequiredColumnComponents extends SchemxTableAdapterComponents {
  /** 布局依赖的列组件。 */
  readonly columnComponents: { readonly data: Component }
}

// 扩宽注册选项的类型后，布局仍须接受未注册列组件的情形。
const invalidAdapter: SchemxTableAdapterOptions<SchemxTableAdapterComponents> = {
  components: { tableComponent: () => h('table') },
  /**
   * 使用注册的 data 列组件。
   * @param _context - 当前表格布局上下文。
   * @param components - 该布局要求的组件。
   */
  // @ts-expect-error 组件配置允许省略列组件，布局不能强制要求 data 列。
  renderTable(_context: SchemxTableLayoutContext, components: RequiredColumnComponents) {
    return h(components.columnComponents.data)
  },
}

void [renderActions, renderStatus, cellColumn, invalidAdapter]

// Core 共享配置只含 rowId、rendererRegistry 与布局扩展，不含 Vue 框架层展示文本。
const sharedTableConfig: SchemxTableConfig = {
  rowId: 'id',
  adapter: { renderTable: () => h('table') },
  tableComponent: () => h('table'),
}

// emptyText 属于 Vue 框架层展示配置，不进入 Core 的 SchemxTableConfig 类型契约。
// @ts-expect-error Core Table 共享配置不包含 emptyText。
const coreTableWithDisplay: SchemxTableConfig = { emptyText: '暂无项目' }

const vueDisplayOptions: SchemxTableDisplayOptions = { emptyText: '暂无项目' }

const vueSharedConfig: VueSchemxTableConfig = {
  ...sharedTableConfig,
  ...vueDisplayOptions,
}

const domainConfig: SchemxConfig = { table: sharedTableConfig }

// Core 分域 SchemxConfig['table'] 同样不接受框架层展示文本。
// @ts-expect-error Core SchemxConfig['table'] 不包含 emptyText。
const coreDomainWithDisplay: SchemxConfig = { table: { emptyText: '暂无项目' } }

void coreTableWithDisplay
void vueSharedConfig
void coreDomainWithDisplay

const tableProps: SchemxTableProps<ProjectRow> = {
  schemas: [{ name: 'id', label: '编号' }],
  rows: [{ id: 1 }],
  rowId: 'id',
  rowKey: 'id',
  emptyText: '空',
  rendererRegistry: undefined,
  tableComponent: undefined,
  columnComponents: undefined,
}

const createOptions: CreateTableOptions<ProjectRow> = {
  schemas: [{ name: 'id', label: '编号' }],
  rows: [{ id: 1 }],
  rowId: (row) => row.id,
}

void domainConfig
void tableProps
void createOptions
