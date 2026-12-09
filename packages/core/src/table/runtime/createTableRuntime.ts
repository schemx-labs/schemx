import { get } from "es-toolkit/compat"

import { isSchemaSource } from "../../shared/createSchemaSource"
import {
  createComputed,
  createReactiveScope,
  createSignal,
  runSignalUntracked,
} from "../../shared/reactivity"
import { createScope } from "../../shared/scope"
import { resolveColumnSchemas } from "../columns/resolveColumnSchemas"
import { createColumnDictionaryChannels } from "../dictionary/channels"

import { createColumnViewProjector } from "./view/createColumnViewProjector"

import type { Values } from "../../shared/path/types"
import type { TableDictionaryApi } from "../api/dictionary"
import type { ResolvedColumns } from "../columns/resolveColumnSchemas"
import type { TableConfig } from "../config/createTableConfig"
import type { SchemxTableSchemas } from "../createTableSchemas"
import type { ColumnDictionaryChannel } from "../dictionary/types"
import type { TableRendererApi } from "../registry"
import type { CreateTableOptions, SchemxTableInstance } from "../types/instance"
import type { SchemxTableSchema } from "../types/schema"
import type { SchemxTableView } from "../types/view"

/**
 * 接收表格视图的订阅回调。
 * @typeParam TRow - 行数据类型。
 */
type TableViewListener<TRow extends Values> = Parameters<
  SchemxTableInstance<TRow>["subscribeView"]
>[0]

/**
 * 运行时使用的初始数据和已合并配置。
 * @typeParam TRow - 行数据类型。
 */
interface CreateTableRuntimeOptions<TRow extends Values> extends Pick<
  CreateTableOptions<TRow>,
  "rows" | "schemas"
> {
  /**
   * 当前表格的生效配置。
   */
  readonly config: TableConfig<TRow>
}

/**
 * 由运行时直接提供的表格实例操作。
 * @typeParam TRow - 行数据类型。
 */
type TableRuntimeApi<TRow extends Values> = Omit<
  SchemxTableInstance<TRow>,
  keyof TableDictionaryApi | keyof TableRendererApi
>

/**
 * 表格运行时提供的实例操作和内部资源查询。
 * @typeParam TRow - 行数据类型。
 */
interface TableRuntime<TRow extends Values> {
  /**
   * 操作行、列和视图，管理表格生命周期。
   */
  readonly api: TableRuntimeApi<TRow>
  /**
   * 按当前列标识读取字典通道。
   * @param key - 已提交的列标识。
   */
  getColumnDictionary(key: string): ColumnDictionaryChannel | undefined
  /**
   * 表格是否已进入销毁状态。
   */
  isDisposed(): boolean
}

/**
 * 记录视图订阅异常，避免影响已提交的表格状态。
 * @param cause - 订阅回调抛出的异常或 Promise 拒绝原因。
 */
function reportViewSubscriberError(cause: unknown): void {
  console.error("[schemx] Table view subscriber failed.", cause)
}

/**
 * 创建表格运行时，管理行、列、视图和列资源的生命周期。
 * @typeParam TRow - 行数据类型。
 * @param options - 已解析配置、初始列与行。
 * @example
 * const runtime = createTableRuntime({ rows, schemas, config })
 */
export function createTableRuntime<TRow extends Values>(
  options: CreateTableRuntimeOptions<TRow>
): TableRuntime<TRow> {
  // 实例级配置固定，按最新的列级声明解析行标识。
  const { rendererRegistry, resolveRowId } = options.config

  // 实例销毁时先停止订阅，再取消字典请求。
  const scope = createScope()

  // 管理视图订阅的响应式作用域。
  const viewScope = createReactiveScope()

  // 每张表独立管理其列配置对应的请求通道。
  const dictionary = createColumnDictionaryChannels<TRow>()

  // 使用外部数据源时，实例更新也发布到同一数据源。
  let schemaSource: SchemxTableSchemas<TRow> | undefined

  // 已建立的数据源订阅由表格负责取消。
  let stopSchemas: (() => void) | undefined

  scope.add(dictionary.dispose)
  scope.add(() => {
    // 先清空数据源引用，再执行取消回调。
    const stop = stopSchemas

    stopSchemas = undefined
    schemaSource = undefined
    stop?.()
  })
  scope.add(viewScope.dispose)

  // 复制行列表边界，保留调用方的行对象。
  const rows = createSignal<readonly TRow[]>([...options.rows])

  // 提交列树时同步更新字典通道和列级行标识配置。
  const columns = createSignal<ResolvedColumns<TRow>>({
    tree: [],
    leaves: [],
    rowId: undefined,
  })

  // 行替换复用列视图。单列字典更新只替换该列及祖先节点。
  const projectColumns = createColumnViewProjector<TRow>(
    dictionary.getChannel,
    // type 是列 Schema 声明的组件键。
    (type) => rendererRegistry.get(type)?.dictionary
  )

  // 快照依赖整棵列树，其各节点独立缓存。
  const viewColumns = createComputed(() => projectColumns(columns.value.tree))

  // 订阅者读取同一个快照，列或行替换后才生成新视图。
  const view = createComputed<SchemxTableView<TRow>>(() => ({
    rows: rows.value,
    columns: viewColumns.value,
  }))

  /**
   * 校验完整列定义，再提交本表格的列树与字典绑定。
   * @param schemas - 列的下一版定义。
   */
  const commitSchemas = (schemas: readonly SchemxTableSchema<TRow>[]): void => {
    if (scope.disposed) {
      return
    }

    // column 是上一版叶子，按其标识建立复用索引。
    const previous = new Map(columns.peek().leaves.map((column) => [column.key, column]))

    // 校验整棵列树后再协调通道，失败时保持原有视图。
    const next = resolveColumnSchemas(schemas, previous)

    dictionary.reconcile(next.leaves, () => {
      columns.value = next
    })
  }

  /**
   * 发布源更新，或在数组模式下直接同步提交。
   * @param schemas - 列的下一版定义。
   */
  const setSchemas = (schemas: readonly SchemxTableSchema<TRow>[]): void => {
    if (scope.disposed) {
      return
    }

    if (schemaSource) {
      schemaSource.set(schemas)
    } else {
      commitSchemas(schemas)
    }
  }

  /**
   * 保留调用方行对象，复制列表边界。
   * @param nextRows - 当前显示的行。
   */
  const setRows = (nextRows: readonly TRow[]): void => {
    if (!scope.disposed) {
      rows.value = [...nextRows]
    }
  }

  /**
   * 从当前行中查找首条具有指定业务标识的记录。
   * @param id - 待查找的字符串或数字行标识。
   */
  const getRowById = (id: string | number): TRow | undefined => {
    // 使用当前提交的列设置重新解析行标识。
    const rowId = resolveRowId(columns.peek().rowId)

    if (rowId === undefined) {
      return undefined
    }

    return rows.peek().find((row) => {
      // row 是当前候选行，字段值保持原始类型以便比较。
      const value: unknown = typeof rowId === "function" ? rowId(row) : get(row, rowId)

      return value === id
    })
  }

  /**
   * 读取当前行列表中的指定位置。
   * @param index - 从 0 开始的行索引。
   */
  const getRowByIndex = (index: number): TRow | undefined => {
    if (!Number.isInteger(index) || index < 0) {
      return undefined
    }

    return rows.peek()[index]
  }

  /**
   * 立即发送视图，后续视图变更时再次通知。
   * @param listener - 接收视图快照的回调。
   */
  const subscribeView = (listener: TableViewListener<TRow>): (() => void) =>
    viewScope.effect(() => {
      // 每轮只向消费者发布一份完整快照。
      const snapshot = view.value

      runSignalUntracked(() => {
        try {
          void Promise.resolve(listener(snapshot)).catch(reportViewSubscriberError)
        } catch (cause) {
          reportViewSubscriberError(cause)
        }
      })
    })

  // 保留 computed 的接收者，公开调用可安全解构。
  const getView = (): SchemxTableView<TRow> => view.peek()

  // 字典命令在查找通道前检查表格终态。
  const isDisposed = (): boolean => scope.disposed

  try {
    // 先订阅后读取初值，以便接收首次提交期间发生的源更新。
    const input = options.schemas

    if (isSchemaSource(input)) {
      schemaSource = input
      // schemas 是数据源发布的完整候选。首次同步通知由下面的 peek 统一读取。
      stopSchemas = input.subscribe((schemas) => {
        if (stopSchemas) {
          commitSchemas(schemas)
        }
      })
      commitSchemas(input.peek())
    } else {
      commitSchemas(input)
    }
  } catch (error) {
    scope.dispose()
    throw error
  }

  // 组装运行时拥有的公开操作。
  const api: TableRuntimeApi<TRow> = {
    setSchemas,
    setRows,
    getRowById,
    getRowByIndex,
    getView,
    subscribeView,
    destroy: scope.dispose,
  }

  return { api, getColumnDictionary: dictionary.getChannel, isDisposed }
}
