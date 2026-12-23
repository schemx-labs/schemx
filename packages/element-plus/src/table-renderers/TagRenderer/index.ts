import { h } from 'vue'
import type { FunctionalComponent } from 'vue'

import { ElTag } from 'element-plus'

import type { TagProps } from 'element-plus'

/** 传给 Element Plus ElTag 的列级属性。 */
export type TagRendererProps = Partial<TagProps>

/** Tag 单元格包装层额外消费的属性。 */
interface ElementPlusTagRendererComponentProps extends TagRendererProps {
  /** 表格单元格经过字典和格式化后的展示文本。 */
  readonly text?: string
  /** Core 的空值占位设置，由列文本格式化流程负责消费。 */
  readonly readonlyPlaceholder?: string
}

/**
 * 使用 ElTag 展示表格单元格文本，并透传 Tag 的布局与样式属性。
 */
export const TagRenderer: FunctionalComponent<ElementPlusTagRendererComponentProps> = (
  props,
  { attrs }
) => h(ElTag, attrs, { default: () => props.text })

TagRenderer.props = ['text', 'readonlyPlaceholder']
TagRenderer.inheritAttrs = false
