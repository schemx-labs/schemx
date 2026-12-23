/**
 * element-plus 适配包入口；透传 Vue 公共 API，并提供本包默认实现。
 */
import './styles/index.scss'
import './types/schemx'

/* eslint-disable import/export -- 显式导出本包实现，覆盖 Vue 星号导出的同名成员。 */
export * from '@schemx/vue'
export * from './form-renderers'
export * from './utils'
export { SchemxTable } from './components/Table'
export { TagRenderer } from './table-renderers'
export type { TagRendererProps } from './table-renderers'
export { getConfig } from './compat/deprecated.configAccessors'
export { configureSchemx } from './compat/deprecated.configureSchemx'
export type { SchemxElementPlusTableColumnByComp } from './types/schemx'

export { default, default as SchemxForm, default as schemxForm } from './components/Form'
export { default as SchemxSearch, default as schemxSearch } from './search'
export {
  createSchemx,
  createForm,
  createTable,
  getSchemxConfig,
  getSchemxFormConfig,
  getSchemxTableConfig,
  useForm,
  defaultConfig,
  rendererRegistry,
  presetRuleRegistry,
} from './schemx'
/* eslint-enable import/export */
