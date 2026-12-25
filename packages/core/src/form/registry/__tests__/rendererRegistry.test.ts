/**
 * Registry 单元测试
 *
 * 覆盖 Registry 的所有公开 API：
 * register、registerAll、get、resolve、has、unregister、
 * keys、setFallback、getFallback、clear、size。
 *
 * @module core/form/registry/__tests__/rendererRegistry
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

import { createRendererRegistry } from '..'
import { createSignalEffect } from '../../../shared/reactivity'
import { createBaseRendererRegistry } from '../../../shared/registry'

import type { RendererDescriptor, RendererPropsTransformer } from '..'

const Comp1 = { name: 'Comp1' }

const Comp2 = { name: 'Comp2' }

const Comp3 = { name: 'Comp3' }

// 验证 Registry 的 register/registerAll/get/resolve/has/unregister/setFallback/clear 等完整 API
describe('Registry', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  // 验证 register/has/get 的基本注册、覆盖、override:false
  describe('register / has / get', () => {
    it('注册并获取渲染器', () => {
      const reg = createRendererRegistry()

      reg.register('text', Comp1)
      expect(reg.has('text')).toBe(true)
      expect(reg.get('text')).toBe(Comp1)
    })

    it('默认覆盖已存在的渲染器', () => {
      const reg = createRendererRegistry()

      reg.register('text', Comp1)
      reg.register('text', Comp2)
      expect(reg.get('text')).toBe(Comp2)
    })

    it('override: false 在读取注册描述之前跳过同名渲染器', () => {
      const reg = createRendererRegistry()

      const readDictionary = vi.fn(() => {
        throw new Error('不应读取跳过的字典配置')
      })

      const descriptor = {
        component: Comp2,
        get dictionary() {
          return readDictionary()
        },
      }

      reg.register('text', Comp1)
      reg.register('text', descriptor, { override: false })

      expect(readDictionary).not.toHaveBeenCalled()
      expect(reg.get('text')).toBe(Comp1)
    })

    it('支持带 transformProps 的 Renderer 描述对象', () => {
      const reg = createRendererRegistry()

      const transformProps: RendererPropsTransformer = (props) => ({
        ...props,
        placeholder: '转换后的占位符',
      })

      // 注册描述对象后，Registry 应保留注册时的组件和转换器。
      const descriptor: RendererDescriptor<typeof Comp1> = {
        component: Comp1,
        transformProps,
      }

      reg.register('text', descriptor)
      descriptor.component = Comp2

      descriptor.transformProps = (props) => ({
        ...props,
        placeholder: '修改后的占位符',
      })

      expect(reg.get('text')).toBe(Comp1)

      expect(reg.getEntry('text')).toEqual({
        component: Comp1,
        transformProps,
      })
    })

    it('保留仅含 component 的组件，显式附加字段可以包装组件', () => {
      const reg = createRendererRegistry()

      const component = { component: Comp1 }

      reg.register('text', component)
      expect(reg.get('text')).toBe(component)

      reg.register('text', { component, dictionary: undefined })
      expect(reg.get('text')).toBe(component)

      reg.register('text', { component: Comp2, transformProps: undefined })
      expect(reg.get('text')).toBe(Comp2)
    })
  })

  // 验证 get 为纯查询、resolve 在未命中时回退到回退类型
  describe('get / resolve', () => {
    it('get 为纯查询，未注册时返回 undefined 且不回退', () => {
      const reg = createRendererRegistry('text')

      reg.register('text', Comp1)
      expect(reg.get('unknown')).toBeUndefined()
    })

    it('resolve 未命中时回退到回退类型', () => {
      const reg = createRendererRegistry('text')

      reg.register('text', Comp1)
      expect(reg.resolve('unknown')).toBe(Comp1)
    })

    it('resolve 回退类型也不存在时返回 undefined', () => {
      const reg = createRendererRegistry()

      expect(reg.resolve('anything')).toBeUndefined()
    })

    it('精确命中时 get 与 resolve 返回同一组件', () => {
      const reg = createRendererRegistry('text')

      reg.register('text', Comp1)
      expect(reg.get('text')).toBe(Comp1)
      expect(reg.resolve('text')).toBe(Comp1)
    })

    it('resolveEntry 在 fallback 时保留 fallback Renderer 的转换器', () => {
      const reg = createRendererRegistry('text')

      const transformProps: RendererPropsTransformer = (props) => props

      reg.register('text', {
        component: Comp1,
        transformProps,
      })

      expect(reg.resolveEntry('unknown')).toEqual({
        component: Comp1,
        transformProps,
      })
    })
  })

  // 验证 registerAll 批量注册多个渲染器
  describe('registerAll', () => {
    it('批量注册多个渲染器', () => {
      const reg = createRendererRegistry()

      reg.registerAll({ text: Comp1, number: Comp2, select: Comp3 })
      expect(reg.size()).toBe(3)
      expect(reg.get('text')).toBe(Comp1)
      expect(reg.get('number')).toBe(Comp2)
      expect(reg.get('select')).toBe(Comp3)
    })

    it('批量注册支持 Renderer 描述对象', () => {
      const reg = createRendererRegistry()

      const transformProps: RendererPropsTransformer = (props) => props

      reg.registerAll({
        text: {
          component: Comp1,
          transformProps,
        },
      })

      expect(reg.get('text')).toBe(Comp1)
      expect(reg.getEntry('text')?.transformProps).toBe(transformProps)
    })

    it('整批规范化成功后才更新条目并通知一次', () => {
      // 预先注册条目，验证失败时保留旧组件。
      const reg = createRendererRegistry()

      reg.register('text', Comp1)

      // 记录订阅者看到的完整批次。
      const observe = vi.fn()

      // 同时追踪将被替换和新建的两个条目。
      const stop = createSignalEffect(() => {
        observe(reg.getEntry('text')?.component, reg.getEntry('number')?.component)
      })

      // 在规范化第二项时抛出异常。
      const invalidRenderer = {
        component: Comp3,
        get dictionary(): never {
          throw new Error('读取字典配置失败')
        },
      }

      try {
        expect(() => reg.registerAll({ text: Comp2, number: invalidRenderer })).toThrow(
          '读取字典配置失败'
        )

        expect(reg.get('text')).toBe(Comp1)
        expect(reg.has('number')).toBe(false)
        expect(observe.mock.calls).toEqual([[Comp1, undefined]])

        const invalidTransform: unknown = { component: Comp3, transformProps: 'invalid' }

        expect(() => reg.registerAll({ text: Comp2, number: invalidTransform })).toThrow(
          /number.*transformProps/
        )

        expect(reg.get('text')).toBe(Comp1)
        expect(reg.has('number')).toBe(false)
        expect(observe.mock.calls).toEqual([[Comp1, undefined]])

        reg.registerAll({ text: Comp2, number: Comp3 })

        expect(observe.mock.calls).toEqual([
          [Comp1, undefined],
          [Comp2, Comp3],
        ])
      } finally {
        stop()
      }
    })

    it('覆盖、取消注册和清空会同步处理描述对象', () => {
      const reg = createRendererRegistry()

      const firstTransform: RendererPropsTransformer = (props) => props

      const secondTransform: RendererPropsTransformer = (props) => ({
        ...props,
        placeholder: 'second',
      })

      reg.register('text', { component: Comp1, transformProps: firstTransform })
      reg.register('text', { component: Comp2, transformProps: secondTransform })

      expect(reg.getEntry('text')?.component).toBe(Comp2)
      expect(reg.getEntry('text')?.transformProps).toBe(secondTransform)

      expect(reg.unregister('text')).toBe(true)
      expect(reg.getEntry('text')).toBeUndefined()

      reg.register('text', { component: Comp1, transformProps: firstTransform })
      reg.clear()
      expect(reg.getEntry('text')).toBeUndefined()
    })
  })

  // 验证 unregister 移除已注册渲染器、不存在的返回 false、智能选择新回退、最后一个保留回退类型
  describe('unregister', () => {
    it('移除已注册的渲染器', () => {
      const reg = createRendererRegistry()

      reg.register('text', Comp1)
      expect(reg.unregister('text')).toBe(true)
      expect(reg.has('text')).toBe(false)
    })

    it('移除不存在的渲染器返回 false', () => {
      const reg = createRendererRegistry()

      expect(reg.unregister('nonexistent')).toBe(false)
    })

    it('移除回退类型时智能选择新回退', () => {
      const reg = createRendererRegistry()

      reg.register('text', Comp1)
      reg.register('number', Comp2)
      reg.setFallback('text')

      // 记录移除通知发出时已经生效的回退类型。
      const observe = vi.fn()

      // 条目变化时重新读取回退状态。
      const stop = createSignalEffect(() => {
        void reg.getEntry('text')
        observe(reg.getFallback())
      })

      try {
        reg.unregister('text')
        expect(reg.getFallback()).toBe('number')
        expect(observe.mock.calls).toEqual([['text'], ['number']])
      } finally {
        stop()
      }
    })

    it('移除最后一个渲染器时回退类型保持不变', () => {
      const reg = createRendererRegistry('text')

      reg.register('text', Comp1)
      reg.unregister('text')
      expect(reg.getFallback()).toBe('text')
    })
  })

  // 验证 setFallback/getFallback 设置已注册类型为回退、未注册类型无效、构造时指定回退类型
  describe('setFallback / getFallback', () => {
    it('设置已注册的类型为回退', () => {
      const reg = createRendererRegistry()

      reg.register('text', Comp1)
      reg.register('number', Comp2)
      reg.setFallback('number')
      expect(reg.getFallback()).toBe('number')
    })

    it('设置未注册的类型无效', () => {
      const reg = createRendererRegistry('text')

      reg.register('text', Comp1)
      reg.setFallback('nonexistent')
      expect(reg.getFallback()).toBe('text')
    })

    it('构造时回退类型为 undefined', () => {
      const reg = createRendererRegistry()

      expect(reg.getFallback()).toBeUndefined()
    })

    it('构造时可指定回退类型', () => {
      const reg = createRendererRegistry('custom')

      expect(reg.getFallback()).toBe('custom')
    })
  })

  // 验证 keys 返回所有已注册类型、size 返回数量、clear 清空所有渲染器
  describe('keys / size / clear', () => {
    it('keys 返回所有已注册类型', () => {
      const reg = createRendererRegistry()

      reg.registerAll({ text: Comp1, number: Comp2 })
      expect(reg.keys()).toEqual(expect.arrayContaining(['text', 'number']))
    })

    it('size 返回渲染器数量', () => {
      const reg = createRendererRegistry()

      expect(reg.size()).toBe(0)
      reg.register('text', Comp1)
      expect(reg.size()).toBe(1)
    })

    it('clear 清空所有渲染器', () => {
      const reg = createRendererRegistry()

      reg.registerAll({ text: Comp1, number: Comp2 })
      reg.setFallback('number')
      reg.clear()
      expect(reg.size()).toBe(0)
      expect(reg.getFallback()).toBeUndefined()
    })
  })

  // 验证 createRendererRegistry 工厂创建独立 Registry 实例
  describe('createRendererRegistry 工厂函数', () => {
    it('创建独立的 Registry 实例', () => {
      const reg = createRendererRegistry('number')

      expect(reg).toBeDefined()
      expect(reg.getFallback()).toBe('number')
    })
  })
})

describe('Registry 响应式读取契约', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('get / getEntry / has / keys / size 在响应式副作用中追踪注册变更', () => {
    const reg = createRendererRegistry()

    const observe = vi.fn()

    const stop = createSignalEffect(() => {
      observe({
        get: reg.get('text'),
        entry: reg.getEntry('text')?.component,
        has: reg.has('text'),
        keys: reg.keys(),
        size: reg.size(),
      })
    })

    try {
      expect(observe).toHaveBeenCalledTimes(1)

      reg.register('text', Comp1)

      expect(observe).toHaveBeenCalledTimes(2)

      expect(observe.mock.lastCall?.[0]).toEqual({
        get: Comp1,
        entry: Comp1,
        has: true,
        keys: ['text'],
        size: 1,
      })

      reg.register('text', Comp2)

      expect(observe).toHaveBeenCalledTimes(3)
      expect(observe.mock.lastCall?.[0]).toMatchObject({ get: Comp2, entry: Comp2 })

      reg.unregister('text')

      expect(observe.mock.lastCall?.[0]).toEqual({
        get: undefined,
        entry: undefined,
        has: false,
        keys: [],
        size: 0,
      })
    } finally {
      stop()
    }
  })

  it('resolve / resolveEntry / getFallback 追踪回退变更，相同回退不重复通知', () => {
    const reg = createRendererRegistry('text')

    reg.register('text', Comp1)
    reg.register('number', Comp2)

    const observe = vi.fn()

    const stop = createSignalEffect(() => {
      observe({
        resolved: reg.resolve('unknown'),
        entry: reg.resolveEntry('unknown')?.component,
        fallback: reg.getFallback(),
      })
    })

    try {
      expect(observe.mock.lastCall?.[0]).toEqual({
        resolved: Comp1,
        entry: Comp1,
        fallback: 'text',
      })

      reg.setFallback('number')

      expect(observe).toHaveBeenCalledTimes(2)

      expect(observe.mock.lastCall?.[0]).toEqual({
        resolved: Comp2,
        entry: Comp2,
        fallback: 'number',
      })

      // 重复设置同一个回退键不改变状态，不触发订阅者。
      reg.setFallback('number')
      expect(observe).toHaveBeenCalledTimes(2)

      // clear 同时清除条目与回退配置时只通知一次。
      reg.clear()

      expect(observe).toHaveBeenCalledTimes(3)

      expect(observe.mock.lastCall?.[0]).toEqual({
        resolved: undefined,
        entry: undefined,
        fallback: undefined,
      })
    } finally {
      stop()
    }
  })

  it('clear 在只有回退配置、没有条目时也通知回退订阅者', () => {
    const reg = createRendererRegistry('text')

    const observe = vi.fn()

    const stop = createSignalEffect(() => {
      observe(reg.getFallback())
    })

    try {
      expect(observe.mock.calls).toEqual([['text']])

      reg.clear()

      expect(observe.mock.calls).toEqual([['text'], [undefined]])

      reg.clear()

      expect(observe).toHaveBeenCalledTimes(2)
    } finally {
      stop()
    }
  })

  it('resolveEntry 支持 warn: false 静默回退解析，默认仍发出未命中警告', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    const reg = createRendererRegistry('text')

    reg.register('text', Comp1)

    expect(reg.resolveEntry('missing', { warn: false })?.component).toBe(Comp1)
    expect(warn).not.toHaveBeenCalled()

    expect(reg.resolveEntry('missing')?.component).toBe(Comp1)
    expect(warn).toHaveBeenCalledTimes(1)
  })
})

describe('createBaseRendererRegistry 共享内核契约', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  const createStore = <TKey extends string>(
    normalizeDictionary: (type: string, dictionary: unknown) => unknown
  ) =>
    createBaseRendererRegistry<
      TKey,
      Record<TKey, { descriptor: unknown; entry: { component: unknown } }>
    >({ normalizeDictionary })

  it('override: false 在字典规范化前跳过且不发出通知', () => {
    const normalizeDictionary = vi.fn((_type: string, value: unknown) => value)

    const store = createStore(normalizeDictionary)

    const observed: number[] = []

    const stop = createSignalEffect(() => {
      observed.push(store.size())
    })

    try {
      store.register('a', { component: Comp1, dictionary: 'first' })

      store.register(
        'a',
        { component: Comp2, dictionary: 'ignored' },
        { override: false }
      )

      expect(normalizeDictionary).toHaveBeenCalledTimes(1)
      expect(store.get('a')).toBe(Comp1)
      expect(observed).toEqual([0, 1])
    } finally {
      stop()
    }
  })

  it('registerAll 字典规范化失败时不提交任何新条目也不发通知', () => {
    const store = createStore((_type, value) => {
      if (value === 'bad') {
        throw new Error('bad')
      }

      return value
    })

    store.register('keep', Comp1)

    const observe = vi.fn()

    const stop = createSignalEffect(() => {
      observe(store.keys())
    })

    try {
      expect(() =>
        store.registerAll({
          keep: { component: Comp2, dictionary: 'ok' },
          add: { component: Comp3, dictionary: 'bad' },
        })
      ).toThrow('bad')

      expect(store.get('keep')).toBe(Comp1)
      expect(store.has('add')).toBe(false)
      expect(observe).toHaveBeenCalledTimes(1)
    } finally {
      stop()
    }
  })

  it('未启用回退时 unregister 与 clear 正常维护条目并按需通知', () => {
    const store = createStore((_type, value) => value)

    store.register('a', Comp1)
    store.register('b', Comp2)

    const observed: number[] = []

    const stop = createSignalEffect(() => {
      observed.push(store.size())
    })

    try {
      expect(store.unregister('a')).toBe(true)
      expect(store.unregister('missing')).toBe(false)
      expect(store.get('a')).toBeUndefined()
      expect(store.get('b')).toBe(Comp2)

      store.clear()
      store.clear()

      expect(store.size()).toBe(0)
      expect(observed).toEqual([2, 1, 0])
    } finally {
      stop()
    }
  })
})
