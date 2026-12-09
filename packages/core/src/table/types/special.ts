import type { SchemxTableGroupSchemaDefinition } from "./group"
import type { TableColumnByComp } from "./leaf"
import type { Values } from "../../shared/path/types"

/**
 * 上层包可通过声明合并为特殊列增加配置，配置会随原始 Schema 传给适配层。
 * @typeParam TRow - 特殊列回调使用的行数据类型。
 * @example
 * declare module "@schemx/core" {
 *   interface SchemxTableSpecialSchemaDefinition<TRow extends Values = Values> {
 *     readonly actions?: readonly ((row: TRow) => void)[]
 *   }
 * }
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export interface SchemxTableSpecialSchemaDefinition<TRow extends Values = Values> {}

/**
 * 由适配层展示的特殊列，例如序号列或操作列。
 */
export interface TableSpecialColumn {
  /**
   * 适配层可用来识别特殊列用途的类型标记。
   */
  readonly type?: string
  /**
   * 在整棵列树中唯一的列标识。
   */
  readonly key: string
  /**
   * 数据列专用的字段路径。
   */
  readonly name?: never
}

/**
 * 由上层适配器和展示回调决定用途的特殊列 Schema。
 * @typeParam TRow - 展示回调使用的行数据类型。
 */
export type SchemxTableSpecialSchema<TRow extends Values = Values> =
  TableColumnByComp<TRow> &
    TableSpecialColumn &
    SchemxTableSpecialSchemaDefinition<TRow> & {
      /**
       * 分组专用的扩展字段。
       */
      readonly [
        TKey in Exclude<
          keyof SchemxTableGroupSchemaDefinition<TRow>,
          | keyof TableColumnByComp<TRow>
          | keyof TableSpecialColumn
          | keyof SchemxTableSpecialSchemaDefinition<TRow>
        >
      ]?: never
    }
