import type {
  SchemxTable,
  SchemxTableCellSlot,
  SchemxTableGroupSchema,
} from "../../index"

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
const renderActions: NonNullable<ProjectTable["$slots"]["cell-actions"]> = (
  scope: SchemxTableCellSlot<ProjectRow>
) => scope.row.id.toFixed()

/**
 * 验证任意列标识的插槽保持业务行类型。
 * @param scope - 当前状态列的单元格上下文。
 */
const renderStatus: NonNullable<ProjectTable["$slots"]["cell-status"]> = (scope) => {
  // @ts-expect-error 行数据只包含已声明的字段。
  return scope.row.unknownField
}

/**
 * 用于校验单元格插槽列类型的分组配置。
 */
const group = {
  key: "details",
  label: "详情",
  children: [{ name: "id", label: "编号" }],
} satisfies SchemxTableGroupSchema<ProjectRow>

// @ts-expect-error 单元格插槽只接收叶子列。
const cellColumn: SchemxTableCellSlot<ProjectRow>["column"] = group

void [renderActions, renderStatus, cellColumn]
