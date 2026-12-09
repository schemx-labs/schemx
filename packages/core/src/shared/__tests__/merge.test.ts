/**
 * 验证共享合并的覆盖规则、输入引用及遍历边界。
 */

import { describe, expect, it } from "vite-plus/test"

import { assignDefined, mergeDeep, mergeShallow } from "../merge"

describe("assignDefined", () => {
  it("跳过排除的访问器和读取期间移除的属性", () => {
    // 低优先级属性应当在源属性被移除后继续生效。
    const target = { removed: "base" }

    // getter 会在复制剩余属性前移除自有值，原型同名值仍可读取。
    const source = {
      get enabled() {
        Reflect.deleteProperty(this, "removed")

        return false
      },
      removed: "own",
      get special(): never {
        throw new Error("excluded getter")
      },
    }

    Object.setPrototypeOf(source, { removed: "inherited" })
    assignDefined(target, source, new Set(["special"]))

    expect(target).toEqual({ enabled: false, removed: "base" })
  })
})

describe("mergeShallow", () => {
  it("从低到高覆盖已定义的顶层属性并保留嵌套引用", () => {
    // 高优先级对象整体替换旧对象，空值与假值也参与覆盖。
    const style = { color: "blue" }

    // 最高优先级层只声明未定义值，不会覆盖此前的已定义值。
    const result = mergeShallow([
      { debug: true, count: 8, label: "old", fallback: "old", style: { width: 12 } },
      { debug: false, count: 0, label: "", fallback: null, style },
      { debug: undefined, missing: undefined },
    ])

    expect(result).toEqual({ debug: false, count: 0, label: "", fallback: null, style })
    expect(result.style).toBe(style)
  })

  it("仅复制自有可枚举字符串属性，空输入生成独立对象", () => {
    // 同时包含应复制的普通属性和应略过的其他属性。
    const source = { own: true, [Symbol("symbol")]: true }

    Object.setPrototypeOf(source, { inherited: true })
    Object.defineProperty(source, "hidden", { value: true })

    expect(mergeShallow([source])).toEqual({ own: true })
    expect(mergeShallow([])).toEqual({})
    expect(mergeShallow([])).not.toBe(mergeShallow([]))
  })
})

describe("mergeDeep", () => {
  it("逐层合并普通对象，并保持冻结的输入可复用", () => {
    // 两层冻结配置同时覆盖继承、增加属性和值替换三种情况。
    const base = Object.freeze({ style: Object.freeze({ color: "red", width: 12 }) })

    // 保留原宽度，同时覆盖颜色并增加高度。
    const override = Object.freeze({
      style: Object.freeze({ color: "blue", width: undefined, height: 20 }),
    })

    // 深合并写入本次调用的新分支。
    const result = mergeDeep([base, override])

    expect(result).toEqual({ style: { color: "blue", width: 12, height: 20 } })
    expect(result.style).not.toBe(base.style)
    expect(result.style).not.toBe(override.style)
    expect(base.style).toEqual({ color: "red", width: 12 })
  })

  it("数组、实例、函数和 null 整体覆盖，普通对象可在下一层重新建立", () => {
    // 用较短的数组覆盖原数组，检查结果沿用传入引用。
    const array = Object.freeze(["blur"])

    // 日期实例替换普通对象时保留身份。
    const date = new Date(0)

    // 作为原始属性值保留的回调。
    const callback = () => true

    // style 先由 null 清除，再由下一层建立新的普通对象。
    const result = mergeDeep([
      {
        triggers: ["change"],
        start: { old: true },
        render: { old: true },
        style: { old: true },
      },
      { triggers: array, start: date, render: callback, style: null },
      { style: { color: "blue" } },
    ])

    expect(result.triggers).toBe(array)
    expect(result.start).toBe(date)
    expect(result.render).toBe(callback)
    expect(result.style).toEqual({ color: "blue" })
    expect(mergeDeep([{ style: {} }, { style: null }])).toEqual({ style: null })
    expect(() => mergeDeep([array])).toThrow(TypeError)
  })

  it("避免深层对象导致调用栈溢出", () => {
    // 通过迭代构建和检查输入，测试本身也不会递归。
    const depth = 20_000

    // 低优先级输入的叶子值。
    let base: Record<string, unknown> = { first: true }

    // 在同一条路径追加的高优先级叶子值。
    let override: Record<string, unknown> = { second: true }

    // index 计数两份输入已构造的分支层数。
    for (let index = 0; index < depth; index += 1) {
      base = { child: base }
      override = { child: override }
    }

    // 从结果根节点沿 child 检查两份输入是否合并到叶子。
    let node: unknown = mergeDeep([base, override])

    // index 计数已检查的 child 层数。
    for (
      let index = 0;
      index < depth && node !== null && typeof node === "object";
      index += 1
    ) {
      node = Reflect.get(node, "child")
    }

    expect(node).toEqual({ first: true, second: true })
  })

  it("拒绝普通对象之间的循环引用，数组字段保留原引用", () => {
    // 子分支稍后回指配置根对象。
    const child: Record<string, unknown> = {}

    // 循环引用所在的普通对象层。
    const source = { child }

    child.parent = source

    expect(() => mergeDeep([source])).toThrow("circular reference")

    // 同一循环藏在数组内时沿用完整的数组属性值。
    const array = [source]

    expect(mergeDeep([{ array }]).array).toBe(array)
  })

  it("不同基线共用一份属性快照，下一配置层重新读取访问器", () => {
    // 每次实际读取时递增，用于区分本层复用与下一层重新捕获。
    let reads = 0

    // 同一对象还会在另一层被重复传入。
    const shared = {
      get revision() {
        reads += 1

        return reads
      },
    }

    // left 和 right 的低优先级属性各自继承，只有 left 再追加一层覆盖。
    const result = mergeDeep([
      { left: { a: true }, right: { b: true } },
      { left: shared, right: shared },
      { left: shared },
    ])

    expect(result).toEqual({
      left: { a: true, revision: 2 },
      right: { b: true, revision: 1 },
    })
    expect(reads).toBe(2)
  })

  it("复用相同的共享分支合并结果，分别处理不同路径的覆盖", () => {
    // 每层的左右分支都指向同一个对象，展开所有路径会指数增长。
    const depth = 12

    // 低优先级叶子将同时出现在左右路径。
    let base: Record<string, unknown> = { first: true }

    // 对应覆盖层的左右路径也共用同一个叶子。
    let override: Record<string, unknown> = { second: true }

    // index 计数已建立的共享层级。
    for (let index = 0; index < depth; index += 1) {
      base = { left: base, right: base }
      override = { left: override, right: override }
    }

    // 最后一层只修改左侧，验证复用基线时不会改到右侧。
    const result = mergeDeep([base, override, { left: { local: true } }])

    expect(result.left).toHaveProperty("local", true)
    expect(result.right).not.toHaveProperty("local")

    // 其余路径继续共享，沿一条路径确认两层配置都到达叶子。
    let node: unknown = result.right

    // index 计数已经验证引用相同的层级。
    for (
      let index = 1;
      index < depth && node !== null && typeof node === "object";
      index += 1
    ) {
      expect(Reflect.get(node, "left")).toBe(Reflect.get(node, "right"))
      node = Reflect.get(node, "left")
    }

    expect(node).toEqual({ first: true, second: true })
  })
})

it("将特殊属性名作为自有数据处理，支持无原型对象", () => {
  // 使用计算属性创建自有数据属性。
  const source = { ["__proto__"]: { mergeTest: true } }

  // 无原型层为同名数据属性追加内容。
  const overrides = Object.setPrototypeOf({ ["__proto__"]: { second: true } }, null)

  // 浅合并保留普通原型与属性引用。
  const shallow = mergeShallow([source])

  // 深合并把两个 __proto__ 属性当成普通分支处理。
  const deep = mergeDeep([source, overrides])

  expect(Object.getPrototypeOf(shallow)).toBe(Object.prototype)
  expect(Object.hasOwn(shallow, "__proto__")).toBe(true)
  expect(shallow.__proto__).toBe(source.__proto__)
  expect(Object.getPrototypeOf(deep)).toBe(Object.prototype)
  expect(Object.hasOwn(deep, "__proto__")).toBe(true)
  expect(deep.__proto__).toEqual({ mergeTest: true, second: true })
})
