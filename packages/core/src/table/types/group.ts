import type { TableColumnByComp } from "./leaf"
import type { SchemxTableSchema } from "./schema"
import type { SchemxTableSpecialSchemaDefinition } from "./special"
import type { Values } from "../../shared/path/types"

/**
 * 分组表头的声明合并扩展点，可定义表头样式等适配层配置。
 * @typeParam TRow - 分组关联的行数据类型。
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export interface SchemxTableGroupSchemaDefinition<TRow extends Values = Values> {}

/**
 * 仅用于多级表头的列分组。
 * @typeParam TRow - 子列使用的行数据类型。
 */
export type SchemxTableGroupSchema<TRow extends Values = Values> = {
  /**
   * 分组在整张表中的唯一标识。
   */
  readonly key: string
  /**
   * 分组的表头文本。
   */
  readonly label: string
  /**
   * 分组下的列或子分组。
   */
  readonly children: readonly SchemxTableSchema<TRow>[]
  /**
   * 数据列专用的字段路径。
   */
  readonly name?: never
  /**
   * 特殊列专用的类型标记。
   */
  readonly type?: never
} & SchemxTableGroupSchemaDefinition<TRow> & {
    /**
     * 叶子列专用的配置与扩展字段。
     */
    readonly [
      TKey in Exclude<
        keyof TableColumnByComp<TRow> | keyof SchemxTableSpecialSchemaDefinition<TRow>,
        | "key"
        | "label"
        | "children"
        | "name"
        | "type"
        | keyof SchemxTableGroupSchemaDefinition<TRow>
      >
    ]?: never
  }
