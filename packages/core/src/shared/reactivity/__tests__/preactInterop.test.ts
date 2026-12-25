import { effect, signal } from '@preact/signals-core'
import { describe, expect, it, vi } from 'vite-plus/test'

import { createFormSchemas, createSignalEffect } from '../../..'

describe('Core 与外部 Preact Signals 互操作', () => {
  it('Core effect 追踪外部 signal', () => {
    const source = signal(0)

    const listener = vi.fn()

    const stop = createSignalEffect(() => listener(source.value))

    try {
      source.value = 1
      expect(listener.mock.calls).toEqual([[0], [1]])
    } finally {
      stop()
    }
  })

  it('外部 Preact effect 追踪公开的 Schema source signal', () => {
    const source = createFormSchemas()

    const listener = vi.fn()

    const stop = effect(() => listener(source.signal.value.length))

    try {
      source.set([{ name: 'name', label: '姓名', componentType: 'input' }])
      expect(listener.mock.calls).toEqual([[0], [1]])
    } finally {
      stop()
    }
  })
})
