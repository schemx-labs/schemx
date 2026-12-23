import { describe, expect, expectTypeOf, it } from 'vite-plus/test'

import { mergeConfig } from '..'

import type { SchemxFormConfig } from '../../../form/config'

describe('mergeConfig', () => {
  it('按参数顺序从高到低合并，返回新对象且不修改输入', () => {
    const high = {
      debug: false,
      schemaConfig: { readonly: true },
    }

    const low = {
      debug: true,
      schemaConfig: { readonly: false, labelWidth: '80px' },
      schedulerOptions: { timeSliceMs: 3, collectDiagnostics: true },
    }

    const result = mergeConfig<SchemxFormConfig>(high, low)

    expectTypeOf(result).toEqualTypeOf<SchemxFormConfig>()

    expect(result).toEqual({
      debug: false,
      schemaConfig: { readonly: true, labelWidth: '80px' },
      schedulerOptions: { timeSliceMs: 3, collectDiagnostics: true },
    })

    expect(result).not.toBe(high)
    expect(result).not.toBe(low)
    expect(result.schemaConfig).not.toBe(high.schemaConfig)
    expect(result.schemaConfig).not.toBe(low.schemaConfig)
    expect(result.schedulerOptions).not.toBe(low.schedulerOptions)

    expect(high).toEqual({
      debug: false,
      schemaConfig: { readonly: true },
    })

    expect(low).toEqual({
      debug: true,
      schemaConfig: { readonly: false, labelWidth: '80px' },
      schedulerOptions: { timeSliceMs: 3, collectDiagnostics: true },
    })
  })

  it('普通对象递归深合并，数组与其他值整体覆盖', () => {
    const high = {
      nested: { aligned: true },
      tags: ['submit'],
      nullValue: null,
      falseValue: false,
      zeroValue: 0,
      emptyValue: '',
    }

    const low = {
      nested: { aligned: false, retained: true },
      tags: ['blur', 'change'],
      nullValue: 'filled',
      falseValue: true,
      zeroValue: 3,
      emptyValue: 'text',
    }

    const result = mergeConfig<typeof high | typeof low>(high, low)

    expect(result.nested).toEqual({ aligned: true, retained: true })
    expect(result.tags).toBe(high.tags)
    expect(result.tags).toEqual(['submit'])
    expect(result.nullValue).toBeNull()
    expect(result.falseValue).toBe(false)
    expect(result.zeroValue).toBe(0)
    expect(result.emptyValue).toBe('')
  })

  it('源值 undefined 直接覆盖低优先级值', () => {
    const result = mergeConfig(
      {
        schemaConfig: { readonly: undefined, labelWidth: '120px' },
        nested: { cleared: undefined },
        optional: undefined,
      },
      {
        schemaConfig: { readonly: true, disabled: true, labelWidth: '80px' },
        nested: { cleared: 'value', retained: 1 },
        optional: 'value',
      }
    )

    expect(result).toHaveProperty('optional', undefined)
    expect(Object.hasOwn(result, 'optional')).toBe(true)
    expect(result.schemaConfig).toHaveProperty('readonly', undefined)
    expect(Object.hasOwn(result.schemaConfig, 'readonly')).toBe(true)
    expect(result.schemaConfig?.disabled).toBe(true)
    expect(result.schemaConfig?.labelWidth).toBe('120px')
    expect(result.nested).toHaveProperty('cleared', undefined)
    expect(Object.hasOwn(result.nested, 'cleared')).toBe(true)
    expect(result.nested?.retained).toBe(1)
  })

  it('单层与空输入均返回新的可合并结果', () => {
    const config = { schemaConfig: { readonly: true } }

    expect(mergeConfig()).toEqual({})
    expect(mergeConfig(config)).toEqual(config)
    expect(mergeConfig(config)).not.toBe(config)
    expect(mergeConfig(config).schemaConfig).not.toBe(config.schemaConfig)
  })

  it('跳过 __proto__ 等 unsafe key', () => {
    const input = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":"custom","prototype":"custom","safe":1}'
    ) as Record<string, unknown>

    const result = mergeConfig(input)

    expect(result).toEqual({ constructor: 'custom', prototype: 'custom', safe: 1 })
    expect(Object.hasOwn(result, '__proto__')).toBe(false)
    expect(Object.hasOwn(result, 'constructor')).toBe(true)
    expect(Object.hasOwn(result, 'prototype')).toBe(true)
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })

  it('多层按优先级连续覆盖', () => {
    const result = mergeConfig(
      { debug: false, nested: { layer: 'high' } },
      undefined,
      { debug: true, nested: { layer: 'middle', middle: true } },
      { debug: true, nested: { layer: 'low', low: true } }
    )

    expect(result).toEqual({
      debug: false,
      nested: { layer: 'high', middle: true, low: true },
    })
  })
})
