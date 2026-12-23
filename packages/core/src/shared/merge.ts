/**
 * 配置对象从低到高的浅层覆盖与深层合并。
 */

// 结果由普通对象承载，待合并的属性值在运行时判断。
type MergeRecord = Record<string, unknown>

// 单个可枚举属性的名称与读取到的值。
type MergeEntry = [key: string, value: unknown]

// 深合并过程中尚未遍历完的输入分支。
interface MergeFrame {
  // 当前路径上的输入对象，用于在出栈时结束循环引用检查。
  readonly source: MergeRecord
  // 只写入当前路径拥有的结果对象。
  readonly target: MergeRecord
  // 每条路径独立推进，沿用本层捕获的属性顺序。
  readonly entries: Iterator<MergeEntry, undefined>
}

// 同一个源对象在当前配置层的属性快照和合并结果。
interface MergeSource {
  // 共享源的可枚举属性只读取一次。
  readonly entries: readonly MergeEntry[]
  // 按低优先级分支区分合并结果。
  readonly resultsByBase: WeakMap<MergeRecord, MergeRecord>
}

/**
 * 将自有可枚举的字符串属性写入调用方持有的合并结果，跳过 `undefined`。
 * @param target - 调用方持有的可扩展累计对象，已有的同名属性须可配置。
 * @param source - 当前覆盖层，可枚举的 getter 在复制时求值。
 * @param excludedKeys - 由调用方单独处理的属性名，写入时跳过并且不求值。
 * @throws {TypeError} 目标对象拒绝新增或重定义属性。
 * @example
 * const result = { debug: true }
 * assignDefined(result, { debug: false })
 * // result 为 { debug: false }
 */
export function assignDefined(
  target: object,
  source: object,
  excludedKeys?: ReadonlySet<string>
): void {
  // key 是覆盖层声明的属性，先筛选再读取属性值。
  for (const key of Object.keys(source)) {
    // 访问器可能移除后续属性，此时不得沿原型继续取值。
    if (
      excludedKeys?.has(key) ||
      !Object.prototype.propertyIsEnumerable.call(source, key)
    ) {
      continue
    }

    // 每个保留属性只求值一次。
    const value: unknown = Reflect.get(source, key)

    if (value !== undefined) {
      defineMergedProperty(target, key, value)
    }
  }
}

/**
 * 从低到高浅合并各层的自有可枚举字符串属性，跳过 `undefined`，保留属性值引用。
 * `null`、`false`、`0` 和空字符串均可覆盖已有值。
 * @param layers - 按低到高优先级排列的对象，可逐层迭代。
 * @returns 可写的普通对象。空输入生成空对象。
 * @example
 * mergeShallow([{ debug: true, count: 8 }, { debug: undefined, count: 0 }])
 * // { debug: true, count: 0 }
 */
export function mergeShallow(layers: Iterable<object>): MergeRecord {
  // 累计对象由本次调用独占。
  const result: MergeRecord = {}

  // layer 是比此前输入优先级更高的配置层。
  for (const layer of layers) {
    assignDefined(result, layer)
  }

  return result
}

/**
 * 从低到高合并普通对象的自有可枚举字符串属性，各层级均跳过 `undefined`。
 * 普通对象在显式栈中继续合并，数组、实例和函数作为完整属性值保留引用。
 * 每层只读取同一个源对象一次。源对象与低优先级基线都相同时，复用合并后的分支。
 * @param layers - 按低到高优先级排列的对象，原型为当前环境的 `Object.prototype` 或 `null`。
 * @returns 可写的普通对象。逐层遍历的分支由本次调用创建，空输入生成空对象。
 * @throws {TypeError} 配置层不是普通对象，或遍历的普通对象之间存在循环引用。
 * @example
 * mergeDeep([{ style: { color: "red" } }, { style: { width: 12 } }])
 * // { style: { color: "red", width: 12 } }
 */
export function mergeDeep(layers: Iterable<object>): MergeRecord {
  // 顶层统一在本次调用的普通对象中累积。
  const result: MergeRecord = {}

  // 新分支统一使用空对象作为合并基线，允许复用同一组输入的结果。
  const empty: MergeRecord = {}

  // layer 携带当前更高优先级的配置树。
  for (const layer of layers) {
    if (!isPlainRecord(layer)) {
      throw new TypeError('[schemx] mergeDeep requires plain object layers.')
    }

    assignDeepLayer(result, layer, empty)
  }

  return result
}

/**
 * 用显式栈合并一层配置，按源对象及基线复用已处理的共享分支。
 * @param result - 本次调用持有的顶层累计结果。
 * @param source - 当前高优先级普通对象。
 * @param empty - 缺省分支的统一空基线。
 */
function assignDeepLayer(
  result: MergeRecord,
  source: MergeRecord,
  empty: MergeRecord
): void {
  // 只记录当前路径，允许不同路径引用同一个输入对象。
  const activeSources = new WeakSet([source])

  // 共享分支在当前层复用属性快照，合并结果按基线分别保存。
  const sources = new WeakMap<MergeRecord, MergeSource>()

  // 配置层作为根帧，子分支入栈后优先处理。
  const stack: MergeFrame[] = [
    { source, target: result, entries: Object.entries(source).values() },
  ]

  // frame 是当前访问路径上最深且尚未处理完的对象。
  for (let frame = stack.at(-1); frame !== undefined; frame = stack.at(-1)) {
    // 逐项判断当前分支是否已经读完。
    const nextEntry = frame.entries.next()

    if (nextEntry.done) {
      activeSources.delete(frame.source)
      stack.pop()

      continue
    }

    // key 定位当前覆盖位置，value 决定写入原值或进入子分支。
    const [key, value] = nextEntry.value

    if (value === undefined) {
      continue
    }

    if (!isPlainRecord(value)) {
      defineMergedProperty(frame.target, key, value)

      continue
    }

    if (activeSources.has(value)) {
      throw new TypeError('[schemx] mergeDeep encountered a circular reference.')
    }

    // 只继承已写入的属性，避免把原型上的同名属性当成配置。
    const previous = Object.hasOwn(frame.target, key) ? frame.target[key] : undefined

    // 普通对象才能继续提供默认属性，其余旧值由新对象整体替换。
    const childBase = isPlainRecord(previous) ? previous : empty

    // 首次访问时捕获属性值，避免不同基线使同一个访问器重复求值。
    let sourceState = sources.get(value)

    if (sourceState === undefined) {
      sourceState = { entries: Object.entries(value), resultsByBase: new WeakMap() }
      sources.set(value, sourceState)
    }

    // 输入与基线都相同的分支可直接复用，避免展开所有共享路径。
    const cached = sourceState.resultsByBase.get(childBase)

    if (cached !== undefined) {
      defineMergedProperty(frame.target, key, cached)

      continue
    }

    // 复制已有分支后再覆盖，避免其他引用同一基线的路径被连带修改。
    const child = { ...childBase }

    sourceState.resultsByBase.set(childBase, child)
    defineMergedProperty(frame.target, key, child)
    activeSources.add(value)
    stack.push({ source: value, target: child, entries: sourceState.entries.values() })
  }
}

/**
 * 判断值是否为可逐属性合并的普通对象。
 * @param value - 待检查的输入值。
 */
function isPlainRecord(value: unknown): value is MergeRecord {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false
  }

  // 只展开普通对象与无原型记录，保留其他对象的身份。
  const prototype: unknown = Object.getPrototypeOf(value)

  return prototype === Object.prototype || prototype === null
}

/**
 * 写入自有数据属性，保持 `__proto__` 等键的普通属性语义。
 * @internal
 * @param target - 当前合并结果。
 * @param key - 待写入的属性名。
 * @param value - 待写入的属性值。
 */
export function defineMergedProperty(target: object, key: string, value: unknown): void {
  Object.defineProperty(target, key, {
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  })
}
