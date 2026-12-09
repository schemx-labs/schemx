import type { Values } from "../../shared/path/types"
import type { SchemxTableRendererDefinition, SchemxTableRendererKey } from "../registry"

/**
 * 单元格组件共用的展示配置。
 */
interface TableCellRendererProps {
  /**
   * 单元格为空时的默认文本，可由列的 emptyValueText 覆盖。
   */
  readonly readonlyPlaceholder?: string
}

/**
 * 合并单元格公共 Props 与自定义组件声明的专属 Props。
 * @typeParam TRow - 组件 Props 关联的行数据类型。
 * @typeParam TKey - 单元格组件的注册键，未指定组件时为 undefined。
 */
export type TableCellComponentProps<
  TRow extends Values,
  TKey extends SchemxTableRendererKey | undefined,
> = TKey extends keyof SchemxTableRendererDefinition<TRow>
  ? TableCellRendererProps & SchemxTableRendererDefinition<TRow>[TKey]
  : TableCellRendererProps
