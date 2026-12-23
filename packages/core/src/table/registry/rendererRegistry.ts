import { createBaseRendererRegistry } from '../../shared/registry'

import type { ArrayTarget } from '../../shared/dictionary'
import type { Values } from '../../shared/path'
import type {
  RendererComponentOnly,
  RendererDescriptor,
  RendererDictionaryDescriptor,
  RendererEntry,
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
> = Omit<
  RendererDescriptor<
    TRenderer,
    TableRendererProps<TKey>,
    TableRendererTransformContext,
    never
  >,
  'dictionary'
> & {
  /** 显式声明字典的默认注入目标。响应转换使用列的 dict.formatter。 */
  dictionary?:
    | Pick<
        RendererDictionaryDescriptor<TableRendererDictionaryTarget<Values, TKey>>,
        'targetKey'
      >
    | undefined
}

/**
 * 自定义表格适配层可读取的组件条目。
 * @typeParam TKey - 表格渲染器键。
 */
export interface TableRendererEntry<
  TKey extends SchemxTableRendererKey = SchemxTableRendererKey,
> extends Omit<
  RendererEntry<unknown, TableRendererProps<TKey>, TableRendererTransformContext>,
  'dictionary'
> {
  /** 当前 renderer 提供的默认字典目标。 */
  readonly dictionary?: Pick<RendererDictionaryDescriptor, 'targetKey'>
}

/**
 * 表格单元格的组件注册表。
 */
export interface TableRendererRegistry {
  /**
   * 注册带 Props 转换器或字典默认配置的单元格组件。
   * @typeParam TKey - 表格渲染器键。
   * @param type - 单元格组件键。
   * @param renderer - 组件及其注册配置。
   * @example
   * registry.register("badge", { component: BadgeCell, dictionary: { targetKey: "items" } })
   */
  register<TKey extends SchemxTableRendererKey>(
    type: TKey,
    renderer: TableRendererDescriptor<unknown, NoInfer<TKey>>
  ): void
  /**
   * 注册组件并替换同名条目。
   * @typeParam TRenderer - 要注册的组件类型。
   * @param type - 单元格组件键。
   * @param component - 由表格适配层使用的 UI 组件。
   * @example
   * registry.register("badge", BadgeCell)
   */
  register<TRenderer>(
    type: SchemxTableRendererKey,
    component: TRenderer & RendererComponentOnly<TRenderer>
  ): void
  /**
   * 读取已注册的单元格组件条目，并允许响应式读取追踪注册变更。
   * @typeParam TKey - 表格渲染器键。
   * @param type - 要读取的单元格组件键。
   * @example
   * const badgeCell = registry.get("badge")?.component
   */
  get<TKey extends SchemxTableRendererKey>(
    type: TKey
  ): TableRendererEntry<TKey> | undefined
}

/**
 * 创建独立的表格组件注册表。
 * @example
 * const registry = createTableRendererRegistry()
 */
export function createTableRendererRegistry(): TableRendererRegistry {
  // 与 Form 共用注册描述的规范化规则。
  const registry = createBaseRendererRegistry<
    SchemxTableRendererKey,
    TableRendererProps<SchemxTableRendererKey>,
    TableRendererTransformContext
  >()

  /**
   * 校验 Table 专用的字典配置后注册 renderer。
   * @param type - renderer 的注册键。
   * @param registration - 组件或 renderer 描述。
   */
  const register: TableRendererRegistry['register'] = (
    type: SchemxTableRendererKey,
    registration: unknown
  ): void => {
    if (
      typeof registration === 'object' &&
      registration !== null &&
      'component' in registration &&
      'dictionary' in registration &&
      Object.hasOwn(registration, 'dictionary') &&
      registration.dictionary !== undefined
    ) {
      const { dictionary } = registration

      if (
        typeof dictionary !== 'object' ||
        dictionary === null ||
        !('targetKey' in dictionary) ||
        typeof dictionary.targetKey !== 'string' ||
        'keys' in dictionary
      ) {
        throw new TypeError(
          `[schemx] Table renderer "${type}" dictionary requires a targetKey. Use dict.formatter to convert responses.`
        )
      }
    }

    registry.register(type, registration)
  }

  /**
   * 响应式读取指定组件键的条目。
   * @typeParam TKey - 表格渲染器键。
   * @param type - 对应注册时的组件键。
   */
  const get = <TKey extends SchemxTableRendererKey>(
    type: TKey
  ): TableRendererEntry<TKey> | undefined => {
    // 底层存储同一套条目，公开注册签名保证组件键与 Props 对应。
    return registry.getEntry(type) as TableRendererEntry<TKey> | undefined
  }

  return { register, get }
}

/**
 * Table 实例公开的渲染器操作。
 */
export interface TableRendererApi {
  /**
   * 注册表格单元格组件，同名注册将替换已有条目。
   * @param type - 表格组件键。
   * @param renderer - 交给适配层的组件或注册描述。
   * @example
   * table.registerRenderer("badge", BadgeCell)
   */
  registerRenderer: TableRendererRegistry['register']
  /**
   * 读取已注册的组件。指定键未注册时返回 undefined。
   * @param type - 表格组件键。
   * @example
   * const renderer = table.getRenderer("badge")
   */
  getRenderer(type: SchemxTableRendererKey): unknown
  /**
   * 按显式组件键查询注册条目，供适配层消费。
   * @param type - 表格组件键。
   * @example
   * const component = table.getRendererEntry("badge")?.component
   */
  getRendererEntry: TableRendererRegistry['get']
  /**
   * 检查指定键是否有注册条目。
   * @param type - 表格组件键。
   * @example
   * const registered = table.hasRenderer("badge")
   */
  hasRenderer(type: SchemxTableRendererKey): boolean
}

/**
 * 绑定当前 Table 的注册表并提供实例方法。
 * @param rendererRegistry - 当前生效的表格渲染器注册表。
 * @example
 * const renderer = createTableRenderer(rendererRegistry)
 */
export function createTableRenderer(
  rendererRegistry: TableRendererRegistry
): TableRendererApi {
  // 绑定注册表接收者，实例方法可以安全地解构调用。
  const registerRenderer = rendererRegistry.register.bind(rendererRegistry)

  // 实例查询沿用注册表的响应式读取入口。
  const getRendererEntry = rendererRegistry.get.bind(rendererRegistry)

  /**
   * 读取指定条目的组件。
   * @param type - 表格组件键。
   */
  const getRenderer = (type: SchemxTableRendererKey): unknown =>
    getRendererEntry(type)?.component

  /**
   * 按注册条目是否存在判断命中。
   * @param type - 表格组件键。
   */
  const hasRenderer = (type: SchemxTableRendererKey): boolean =>
    getRendererEntry(type) !== undefined

  return { registerRenderer, getRenderer, getRendererEntry, hasRenderer }
}
