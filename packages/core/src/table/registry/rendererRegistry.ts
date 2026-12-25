import { resolveDictionaryTarget } from '../../shared/dictionary'
import { createBaseRendererRegistry } from '../../shared/registry'

import type { ArrayTarget } from '../../shared/dictionary'
import type { Values } from '../../shared/path'
import type {
  BaseRendererDescriptor,
  BaseRendererEntry,
  RendererDescriptorWithOptions,
  RendererRegistrationApi,
  RendererRegistryCore,
} from '../../shared/registry'
import type { TableDictionaryOption } from '../dictionary'
import type { SchemxTableCellContext } from '../types'
import type { TableCellComponentProps } from '../types'

/**
 * 自定义单元格组件的 Props 映射，由业务或表格适配层扩展。
 * @typeParam TRow - 组件 Props 关联的行数据类型。
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export interface SchemxTableRendererDefinition<TRow extends Values = Values> {}

/**
 * 表格渲染器的组件键类型。
 *
 * 未通过 `SchemxTableRendererDefinition` 声明任何组件时退化为 `string`，接受任意字符串键；
 * 声明组件后收窄为全部声明键的联合，为 `componentType` 提供精确类型检查与自动补全提示。
 *
 * @typeParam TRow - 用于解析 Renderer 声明合并的表格行数据类型。
 * @example
 * const key: SchemxTableRendererKey = "tag"
 */
export type SchemxTableRendererKey<TRow extends Values = Values> = [
  Extract<keyof SchemxTableRendererDefinition<TRow>, string>,
] extends [never]
  ? string
  : Extract<keyof SchemxTableRendererDefinition<TRow>, string>

/**
 * Table 组件 Props 转换器可读取的单元格上下文。
 */
export interface TableRendererTransformContext extends SchemxTableCellContext<Values> {
  /**
   * 当前单元格所属列的解析标识。
   */
  readonly columnKey: string
}

/**
 * 列可按组件类型提供一部分 Props。
 * @typeParam TKey - 表格渲染器键。
 */
type TableRendererProps<TKey extends SchemxTableRendererKey> = Partial<
  TableCellComponentProps<Values, TKey>
>

/**
 * 选出可接收完整标准选项数组的 Props。
 * @typeParam TProps - renderer 的组件属性。
 */
type TableDictionaryArrayTarget<TProps> = {
  [TTarget in ArrayTarget<TProps>]: TableDictionaryOption[] extends TProps[TTarget &
    keyof TProps]
    ? TTarget
    : never
}[ArrayTarget<TProps>]

/**
 * 根据已声明的 renderer Props 推导接受标准选项数组的目标。
 * @typeParam TRow - renderer Props 关联的行数据类型。
 * @typeParam TKey - renderer 键，省略声明时允许配置目标属性名。
 */
export type TableRendererDictionaryTarget<
  TRow extends Values,
  TKey extends string | undefined,
> = TKey extends keyof SchemxTableRendererDefinition<TRow>
  ? TableDictionaryArrayTarget<TableCellComponentProps<TRow, TKey>>
  : string

/**
 * 表格 Renderer 注册描述。
 * @typeParam TRenderer - UI 框架组件类型。
 * @typeParam TKey - 表格渲染器键。
 */
export type TableRendererDescriptor<
  TRenderer = unknown,
  TKey extends SchemxTableRendererKey = SchemxTableRendererKey,
> = RendererDescriptorWithOptions<
  BaseRendererDescriptor<
    TRenderer,
    TableRendererProps<TKey>,
    TableRendererTransformContext
  > & {
    /** 显式声明字典的默认注入目标。响应转换使用列的 dict.formatter。 */
    readonly dictionary?:
      { readonly targetKey: TableRendererDictionaryTarget<Values, TKey> } | undefined
  },
  'transformProps' | 'dictionary'
>

/**
 * 自定义表格适配层可读取的组件条目。
 * @typeParam TKey - 表格渲染器键。
 */
export interface TableRendererEntry<
  TKey extends SchemxTableRendererKey = SchemxTableRendererKey,
> extends BaseRendererEntry<
  unknown,
  TableRendererProps<TKey>,
  TableRendererTransformContext
> {
  /** 当前 renderer 提供的默认字典目标。 */
  readonly dictionary?: { readonly targetKey: string }
}

type TableRendererTypes = {
  [TKey in SchemxTableRendererKey]: {
    descriptor: TableRendererDescriptor<unknown, TKey>
    entry: TableRendererEntry<TKey>
  }
}

type GetTableRendererEntry = RendererRegistryCore<
  SchemxTableRendererKey,
  TableRendererTypes
>['getEntry']

/**
 * 表格单元格的组件注册表。
 */
export interface TableRendererRegistry extends RendererRegistrationApi<
  SchemxTableRendererKey,
  TableRendererTypes,
  []
> {
  /** 精确读取条目。旧版自定义注册表可以只提供 get。 */
  getEntry?: GetTableRendererEntry
  /** 精确检查指定键是否已注册。 */
  has?(type: SchemxTableRendererKey): boolean
  /** @deprecated 使用 getEntry 查询条目。 */
  get: GetTableRendererEntry
}

/** 校验 Table Renderer 显式指定的字典列目标。 */
function normalizeTableRendererDictionary(
  type: string,
  dictionary: unknown
): { readonly targetKey: string } {
  const config =
    typeof dictionary === 'object' && dictionary !== null ? dictionary : undefined

  const targetKey = config && 'targetKey' in config ? config.targetKey : undefined

  if (config === undefined || typeof targetKey !== 'string' || 'keys' in config) {
    throw new TypeError(
      `[schemx] Table renderer "${type}" dictionary requires a targetKey. Use dict.formatter to convert responses.`
    )
  }

  return { targetKey: resolveDictionaryTarget(targetKey) }
}

/**
 * 创建独立的表格组件注册表。
 *
 * 共享工厂负责注册和精确查询，Table 提供字典目标的校验规则。
 *
 * @example
 * const registry = createTableRendererRegistry()
 */
export function createTableRendererRegistry(): TableRendererRegistry &
  Required<Pick<TableRendererRegistry, 'getEntry' | 'has'>> {
  const registry = createBaseRendererRegistry<SchemxTableRendererKey, TableRendererTypes>(
    {
      normalizeDictionary: normalizeTableRendererDictionary,
    }
  )

  // 绑定接收者保证解构调用安全；旧契约中的 get 返回条目，映射到精确查询 getEntry。
  const register: TableRendererRegistry['register'] = registry.register.bind(registry)

  const getEntry = registry.getEntry.bind(registry)

  const has = registry.has.bind(registry)

  return {
    register,
    getEntry,
    has,
    get: getEntry,
  }
}
