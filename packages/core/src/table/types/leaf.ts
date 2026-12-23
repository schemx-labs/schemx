import type { SchemxTableCellContext } from './cell'
import type { TableCellComponentProps } from './componentProps'
import type { SchemxTableGroupSchemaDefinition } from './group'
import type { SchemxTableRowId } from './rowId'
import type { SchemxTableSpecialSchemaDefinition } from './special'
import type { NamePath, Values } from '../../shared/path'
import type { TableDictionaryInput } from '../dictionary'
import type {
  SchemxTableRendererDefinition,
  TableRendererDictionaryTarget,
} from '../registry'

/**
 * 列组件属性的声明合并扩展点。Core 将这些属性随列 Schema 交给适配层。
 * @typeParam TRow - 列属性回调使用的行数据类型。
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export interface SchemxTableSchemaDefinition<TRow extends Values = Values> {}

/**
 * 自定义单元格文本。返回 undefined 时保留默认文本。
 * @typeParam TRow - 行数据类型。
 * @param cell - 单元格所属行、原始值和默认文本。
 * @example
 * formatCell: ({ text }) => text ? `¥${text}` : text
 */
type TableCellFormatter<TRow extends Values> = (
  cell: SchemxTableCellContext<TRow>
) => string | undefined

/**
 * 单个组件键对应的叶子列配置。
 * @typeParam TRow - 列回调和组件 Props 对应的行数据类型。
 * @typeParam TKey - 用于收窄组件 Props 的注册键，未指定时为 undefined。
 */
type TableColumnBase<
  TRow extends Values,
  TKey extends string | undefined = string | undefined,
> = {
  /**
   * 表头文本。
   */
  readonly label: string
  /**
   * 叶子列直接参与表体，子列由分组单独声明。
   */
  readonly children?: never
  /**
   * 用于整张表的行标识配置，最多在一个叶子列声明。
   */
  readonly rowId?: SchemxTableRowId<TRow>
  /**
   * 固定宽度。数字以像素为单位。
   */
  readonly width?: number | string
  /**
   * 最小宽度。数字以像素为单位。
   */
  readonly minWidth?: number | string
  /**
   * 列的远程选项来源，支持完整配置、API 简写和 false。
   */
  readonly dict?: TableDictionaryInput<unknown, TableRendererDictionaryTarget<TRow, TKey>>
  /**
   * null 或 undefined 的文本，依次回退到 readonlyPlaceholder 和空字符串。
   */
  readonly emptyValueText?: string
  /**
   * 在字典映射和空值处理之后定制最终文本。
   */
  readonly formatCell?: TableCellFormatter<TRow>
  /**
   * 禁止旧的自定义取值配置。展示文本使用 formatCell。
   */
  readonly getValue?: never
  /**
   * 传递给单元格组件的静态属性，随 `componentType` 收窄。
   */
  readonly componentProps?: TableCellComponentProps<TRow, TKey>
} & (TKey extends undefined
  ? {
      /**
       * 由适配层选择该列的默认组件。
       */
      readonly componentType?: TKey
    }
  : {
      /**
       * 单元格组件的注册键。
       */
      readonly componentType: TKey
    })

type DeclaredTableRendererKeys<TRow extends Values> = Extract<
  keyof SchemxTableRendererDefinition<TRow>,
  string
>

/**
 * 数据列和特殊列共享的配置，根据组件键收窄 Props。
 *
 * `componentType` 可省略以交由适配层选择默认组件；声明扩展存在时只允许已声明的组件键，
 * 省略声明扩展时允许任意字符串组件键。
 *
 * @typeParam TRow - 组件 Props 和列回调关联的行数据类型。
 */
export type TableColumnByComp<TRow extends Values> = (
  | TableColumnBase<TRow, undefined>
  | ([DeclaredTableRendererKeys<TRow>] extends [never]
      ? TableColumnBase<TRow, string>
      : {
          [TKey in DeclaredTableRendererKeys<TRow>]: TableColumnBase<TRow, TKey>
        }[DeclaredTableRendererKeys<TRow>])
) &
  SchemxTableSchemaDefinition<TRow>

/**
 * 绑定行字段路径的基础列 Schema。
 * @typeParam TRow - 字段路径、组件 Props 和列回调关联的行数据类型。
 */
export type SchemxTableBaseSchema<TRow extends Values = Values> =
  TableColumnByComp<TRow> & {
    /**
     * 读取原始值的行字段路径。
     */
    readonly name: NamePath<TRow>
    /**
     * 列标识，省略时使用字段路径。
     */
    readonly key?: string
    /**
     * 特殊列专用的类型标记。
     */
    readonly type?: never
  } & {
    /**
     * 分组和特殊列专用的扩展字段。
     */
    readonly [
      TKey in Exclude<
        | keyof SchemxTableGroupSchemaDefinition<TRow>
        | keyof SchemxTableSpecialSchemaDefinition<TRow>,
        keyof TableColumnByComp<TRow> | 'key' | 'name' | 'type'
      >
    ]?: never
  }
