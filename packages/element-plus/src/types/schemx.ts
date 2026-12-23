/**
 * Element Plus Renderer 的 Schemx 类型声明合并。
 *
 * 该模块通过入口副作用将 componentType 与 componentProps 关联到 Core 类型系统。
 */

import type {
  AutocompleteRendererProps,
  CascaderRendererProps,
  CheckboxRendererProps,
  ColorPickerRendererProps,
  DatePickerRendererProps,
  DateTimePickerRendererProps,
  InputNumberRendererProps,
  InputOtpRendererProps,
  InputRendererProps,
  InputTagRendererProps,
  MentionRendererProps,
  RadioRendererProps,
  RateRendererProps,
  SelectRendererProps,
  SensitiveInputRendererProps,
  SliderRendererProps,
  SwitchRendererProps,
  TimePickerRendererProps,
  TimeSelectRendererProps,
  TreeSelectRendererProps,
  UploadRendererProps,
  VirtualizedSelectRendererProps,
} from '../form-renderers'
import type { TagRendererProps } from '../table-renderers/TagRenderer'
import type { Values } from '@schemx/core'
import type { ButtonProps, ColProps, RowProps, TableColumnCtx } from 'element-plus'

/**
 * Element Plus 表格列的布局与溢出提示配置。
 */
export interface SchemxElementPlusTableColumnByComp {
  /** 单元格对齐方式。 */
  readonly align?: 'left' | 'center' | 'right'
  /** 表头对齐方式，省略时沿用 align。 */
  readonly headerAlign?: 'left' | 'center' | 'right'
  /** 固定列的位置，true 表示固定在左侧。 */
  readonly fixed?: boolean | 'left' | 'right'
  /** 内容溢出时使用 Element Plus Tooltip。 */
  readonly showOverflowTooltip?: TableColumnCtx['showOverflowTooltip']
}

declare module '@schemx/core' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface SchemxRendererDefinition<TValues extends Values> {
    input: InputRendererProps
    inputNumber: InputNumberRendererProps
    switch: SwitchRendererProps
    radio: RadioRendererProps
    checkbox: CheckboxRendererProps
    datePicker: DatePickerRendererProps
    cascader: CascaderRendererProps
    sensitiveInput: SensitiveInputRendererProps
    rate: RateRendererProps
    slider: SliderRendererProps
    upload: UploadRendererProps
    autocomplete: AutocompleteRendererProps
    colorPicker: ColorPickerRendererProps
    datetimePicker: DateTimePickerRendererProps
    inputTag: InputTagRendererProps
    inputOtp: InputOtpRendererProps
    mention: MentionRendererProps
    select: SelectRendererProps
    virtualizedSelect: VirtualizedSelectRendererProps
    timePicker: TimePickerRendererProps
    timeSelect: TimeSelectRendererProps
    treeSelect: TreeSelectRendererProps
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface SchemxTableRendererDefinition<TRow extends Values = Values> {
    tag: TagRendererProps
  }

  /**
   * 增加 Element Plus 表格列配置。
   * @typeParam TRow - 列 Schema 的行数据类型。
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface SchemxTableSchemaDefinition<TRow extends Values = Values> {
    /** 传给 ElTableColumn 的布局与提示选项。 */
    readonly elementPlus?: SchemxElementPlusTableColumnByComp
  }
}

declare module '@schemx/vue' {
  interface SchemxButtonDefinition extends Partial<ButtonProps> {}

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface SchemxColDefinition<TValues extends Values = Values> extends ColProps {}

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface SchemxRowDefinition<TValues extends Values = Values> extends Omit<
    RowProps,
    'gutter'
  > {}
}
