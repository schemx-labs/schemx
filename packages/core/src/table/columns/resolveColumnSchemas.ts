import { resolveDictionaryTarget } from "../../shared/dictionary/target"

import { isSchemaGroup } from "./schemaGuards"

import type { Values } from "../../shared/path/types"
import type { SchemxTableGroupSchema } from "../types/group"
import type { SchemxTableBaseSchema } from "../types/leaf"
import type { SchemxTableRowId } from "../types/rowId"
import type { SchemxTableSchema } from "../types/schema"
import type { SchemxTableSpecialSchema } from "../types/special"

/**
 * 已解析的叶子列。
 * @typeParam TRow - 行数据类型。
 */
export interface ResolvedLeafColumn<TRow extends Values> {
  /**
   * 叶子在整张表中的唯一标识。
   */
  readonly key: string
  /**
   * 叶子的原始列 Schema。
   */
  readonly schema: SchemxTableBaseSchema<TRow> | SchemxTableSpecialSchema<TRow>
}

/**
 * 已解析的分组。
 * @typeParam TRow - 行数据类型。
 */
export interface ResolvedColumnGroup<TRow extends Values> {
  /**
   * 分组在整张表中的唯一标识。
   */
  readonly key: string
  /**
   * 原始分组 Schema。
   */
  readonly schema: SchemxTableGroupSchema<TRow>
  /**
   * 从左到右排列的子节点。
   */
  readonly children: readonly ResolvedColumnNode<TRow>[]
}

/**
 * 列树中已解析的节点。
 * @typeParam TRow - 行数据类型。
 */
export type ResolvedColumnNode<TRow extends Values> =
  ResolvedLeafColumn<TRow> | ResolvedColumnGroup<TRow>

/**
 * 同一版列 Schema 的树和叶子顺序。
 * @typeParam TRow - 行数据类型。
 */
export interface ResolvedColumns<TRow extends Values> {
  /**
   * 顶级列节点。
   */
  readonly tree: readonly ResolvedColumnNode<TRow>[]
  /**
   * 用于协调列字典生命周期的叶子，与树共用节点对象。
   */
  readonly leaves: readonly ResolvedLeafColumn<TRow>[]
  /**
   * 叶子列提供的行标识配置，供按 ID 查找当前行。
   */
  readonly rowId: SchemxTableRowId<TRow> | undefined
}

/**
 * 校验整棵列树并收集叶子。在校验完成前，调用方无需创建字典通道。
 * @typeParam TRow - 行数据类型。
 * @param schemas - 根列定义。
 * @param previousLeaves - 上一次提交的叶子，未替换 Schema 的叶子可复用。
 * @example
 * resolveColumnSchemas([{ key: "info", label: "详情", children: [{ name: "id", label: "编号" }] }])
 */
export function resolveColumnSchemas<TRow extends Values>(
  schemas: readonly SchemxTableSchema<TRow>[],
  previousLeaves?: ReadonlyMap<string, ResolvedLeafColumn<TRow>>
): ResolvedColumns<TRow> {
  // 同一标识只能由树中的一个节点占用。
  const keys = new Set<string>()

  // 已声明 rowId 的叶子标识，用于报告列配置冲突。
  let rowIdColumnKey: string | undefined

  // 记录通过校验的唯一列级行标识配置。
  let rowId: SchemxTableRowId<TRow> | undefined

  // 解析时收集叶子，供调用方协调字典通道。
  const leaves: ResolvedLeafColumn<TRow>[] = []

  /**
   * 解析当前节点的标识和子列。
   * @param schema - 当前节点的原始定义。
   */
  const resolveNode = (
    schema: SchemxTableSchema<TRow>
  ): ResolvedColumnNode<TRow> | undefined => {
    // 分组由显式 children 声明，叶子可用字段路径作为默认标识。
    const isGroup = isSchemaGroup(schema)

    // 整棵树都按解析后的标识检查冲突。
    const key = isGroup ? schema.key : (schema.key ?? schema.name)

    if (typeof key !== "string") {
      throw new TypeError(
        isGroup
          ? "[schemx] A table column group requires a key."
          : "[schemx] A table column requires a name or key."
      )
    }

    if (keys.has(key)) {
      throw new TypeError(`[schemx] Duplicate table column key "${key}".`)
    }

    keys.add(key)

    if (isGroup) {
      if (!Array.isArray(schema.children)) {
        throw new TypeError(
          `[schemx] Table column group "${key}" requires a children array.`
        )
      }

      const children = resolveNodes(schema.children)

      return children.length > 0 ? { key, schema, children } : undefined
    }

    // 在协调字典通道前验证显式目标，避免提交无效列树。
    if (
      schema.dict &&
      typeof schema.dict !== "function" &&
      schema.dict.targetKey !== undefined
    ) {
      const targetKey = resolveDictionaryTarget(schema.dict.targetKey)

      const targetValue =
        schema.componentProps && Reflect.get(schema.componentProps, targetKey)

      if (targetValue !== undefined && !Array.isArray(targetValue)) {
        throw new TypeError(
          `[schemx] Table column "${key}" dictionary target "${targetKey}" must be an array.`
        )
      }
    }

    // 数字 0 也可以作为行标识的属性键。
    const columnRowId = schema.rowId

    if (columnRowId !== undefined) {
      if (rowIdColumnKey !== undefined) {
        throw new TypeError(
          `[schemx] Table rowId is configured in both "${rowIdColumnKey}" and "${key}".`
        )
      }

      rowIdColumnKey = key
      rowId = columnRowId
    }

    // 使用相同 Schema 的叶子保留投影缓存，移动到其他分组时也可复用。
    const previous = previousLeaves?.get(key)

    // 列树和叶子列表引用同一个节点。
    const leaf = previous?.schema === schema ? previous : { key, schema }

    leaves.push(leaf)

    return leaf
  }

  /**
   * 解析一层列，略过没有可展示子列的分组。
   * @param nodes - 当前层的列 Schema。
   */
  const resolveNodes = (
    nodes: readonly SchemxTableSchema<TRow>[]
  ): ResolvedColumnNode<TRow>[] =>
    nodes.map(resolveNode).filter((node) => node !== undefined)

  // 完整遍历后再发布列树、叶子和行标识配置。
  const tree = resolveNodes(schemas)

  return { tree, leaves, rowId }
}
