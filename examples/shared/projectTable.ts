import type { SchemxTableSchema, TableDictionaryOption } from '@schemx/core'

/**
 * 两个适配包共用的项目状态码。
 */
export type ProjectStatus = 'active' | 'done'

/**
 * 项目表格行。
 */
export interface ProjectRow {
  id: number
  project: { name: string }
  status: ProjectStatus
  department: string
  owner: string
  city: string
  source: string
}

/**
 * 本地字典也可供搜索表单的 Select 使用。
 */
export const statusOptions = [
  { label: '进行中', value: 'active' },
  { label: '已完成', value: 'done' },
] satisfies TableDictionaryOption[]

/**
 * 模拟返回项目状态选项的接口。
 * @example const options = await fetchStatusOptions()
 */
export async function fetchStatusOptions(): Promise<readonly TableDictionaryOption[]> {
  return statusOptions
}

/**
 * Element Plus 和 Vant 共用的列配置。
 */
export const projectTableSchemas = [
  { name: 'project.name', label: '项目名称', minWidth: 170 },
  {
    key: 'details',
    label: '项目详情',
    children: [
      {
        name: 'status',
        label: '状态',
        minWidth: 90,
        componentType: 'tag',
        dict: fetchStatusOptions,
      },
      { name: 'department', label: '部门', minWidth: 90 },
      { name: 'owner', label: '负责人', minWidth: 90 },
    ],
  },
  {
    name: 'city',
    label: '城市',
    minWidth: 80,
  },
] satisfies SchemxTableSchema<ProjectRow>[]

/**
 * 两个示例的数据与字典采用相同状态码。
 */
export const projects: ProjectRow[] = [
  {
    id: 1,
    project: { name: '课程管理平台' },
    status: 'active',
    department: '研发部',
    owner: '张明',
    city: '上海',
    source: '内部立项',
  },
  {
    id: 2,
    project: { name: '学员服务中心' },
    status: 'done',
    department: '产品部',
    owner: '李华',
    city: '杭州',
    source: '客户需求',
  },
  {
    id: 3,
    project: { name: '教学数据看板' },
    status: 'active',
    department: '产品部',
    owner: '张明',
    city: '上海',
    source: '客户需求',
  },
  {
    id: 4,
    project: { name: '课程预约系统' },
    status: 'done',
    department: '研发部',
    owner: '王琳',
    city: '杭州',
    source: '内部立项',
  },
]
