export { getLeafColumns, isSchemaBase, isSchemaGroup, isSchemaSpecial } from './columns'

export { createTable } from './createTable'

export { getTableCreationConfig, type TableCreationSnapshot } from './adapter'

export { createTableSchemas } from './createTableSchemas'

export { createTableRendererRegistry } from './registry'

export type { SchemxTableSchemas, SchemxTableSchemasInput } from './createTableSchemas'

export type {
  SchemxTableRendererDefinition,
  SchemxTableRendererKey,
  TableRendererDescriptor,
  TableRendererEntry,
  TableRendererRegistry,
  TableRendererTransformContext,
} from './registry'

export type { TableDictionaryApi } from './api'

export type {
  CreateTableOptions,
  SchemxTableBaseSchema,
  SchemxTableCell,
  SchemxTableCellContext,
  SchemxTableCellFormatInput,
  SchemxTableSchema,
  SchemxTableSpecialSchema,
  SchemxTableSpecialSchemaDefinition,
  SchemxTableSchemaDefinition,
  SchemxTableGroupSchemaDefinition,
  SchemxTableGroupSchema,
  SchemxTableInstance,
  SchemxTableRowId,
  SchemxTableView,
  SchemxViewTableColumn,
  SchemxViewTableColumnGroup,
  SchemxViewTableColumnNode,
  SchemxTableConfig,
  SchemxTableConfigDefinition,
} from './types'

export type {
  TableDictionaryConfig,
  TableDictionaryContext,
  TableDictionaryInput,
  TableDictionaryOption,
  TableDictionaryResult,
} from './dictionary'
export { getDefaultCellText } from './cell'
