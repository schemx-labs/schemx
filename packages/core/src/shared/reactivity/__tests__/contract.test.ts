import { describe, expect, it, vi } from 'vite-plus/test'

import {
  batchUpdates,
  createComputed,
  createSignal,
  createSignalEffect,
  runSignalUntracked,
} from '..'

describe('Core 响应式契约', () => {
  it('切换分支时解除旧依赖，peek 和 untracked 不收集依赖', () => {
    const selectFirst = createSignal(true)

    const first = createSignal(1)

    const second = createSignal(2)

    const incidental = createSignal(0)

    const listener = vi.fn()

    const stop = createSignalEffect(() => {
      listener(
        selectFirst.value ? first.value : second.value,
        incidental.peek(),
        runSignalUntracked(() => incidental.value)
      )
    })

    try {
      incidental.value = 1
      second.value = 3
      expect(listener.mock.calls).toEqual([[1, 0, 0]])

      selectFirst.value = false
      first.value = 4
      second.value = 5

      expect(listener.mock.calls).toEqual([
        [1, 0, 0],
        [3, 1, 1],
        [5, 1, 1],
      ])
    } finally {
      stop()
    }
  })

  it('嵌套批次内可读到新值，外围 effect 只收到最终派生值', () => {
    const left = createSignal(1)

    const right = createSignal(2)

    const sum = createComputed(() => left.value + right.value)

    const doubled = createComputed(() => sum.value * 2)

    const listener = vi.fn()

    const stop = createSignalEffect(() => listener(sum.value, doubled.value))

    try {
      batchUpdates(() => {
        left.value = 3

        batchUpdates(() => {
          right.value = 4
        })

        expect(doubled.peek()).toBe(14)
        expect(listener.mock.calls).toEqual([[3, 6]])
        right.value = 5
      })

      expect(listener.mock.calls).toEqual([
        [3, 6],
        [8, 16],
      ])
    } finally {
      stop()
    }
  })

  it('内层 effect 由自己的取消函数释放', () => {
    const outerSource = createSignal(0)

    const innerSource = createSignal(0)

    const outer = vi.fn()

    const inner = vi.fn()

    let stopInner: (() => void) | undefined

    const stopOuter = createSignalEffect(() => {
      outer(outerSource.value)
      stopInner ??= createSignalEffect(() => inner(innerSource.value))
    })

    try {
      innerSource.value = 1
      outerSource.value = 1
      innerSource.value = 2
      stopOuter()
      innerSource.value = 3

      expect(outer.mock.calls).toEqual([[0], [1]])
      expect(inner.mock.calls).toEqual([[0], [1], [2], [3]])
    } finally {
      stopOuter()
      stopInner?.()
    }
  })

  it('批次内一个 effect 抛错时仍交付给其他订阅者，并恢复后续更新', () => {
    const value = createSignal(0)

    const failing = createSignalEffect(() => {
      if (value.value === 1) throw new Error('effect failed')
    })

    const listener = vi.fn()

    const stop = createSignalEffect(() => listener(value.value))

    try {
      expect(() => batchUpdates(() => (value.value = 1))).toThrow('effect failed')
      expect(listener.mock.calls).toEqual([[0], [1]])

      value.value = 2
      expect(listener.mock.calls).toEqual([[0], [1], [2]])
    } finally {
      stop()
      failing()
    }
  })
})
