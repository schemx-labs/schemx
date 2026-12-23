import { describe, expect, it } from 'vite-plus/test'

import { mergeFormDifferences } from '..'

describe('mergeFormDifferences', () => {
  it('新形状 form 作为最高优先级与旧版平铺字段合并为一份 Form 配置', () => {
    const result = mergeFormDifferences({
      debug: false,
      schemaConfig: { disabled: true, labelWidth: '80px' },
      form: {
        debug: true,
        schemaConfig: { readonly: true, labelWidth: '120px' },
      },
    })

    expect(result).toEqual({
      debug: true,
      schemaConfig: { readonly: true, disabled: true, labelWidth: '120px' },
    })
  })

  it('忽略 table 并且不修改输入', () => {
    const legacy = { debug: true, schemaConfig: { disabled: true } }

    const input = {
      ...legacy,
      table: {},
      form: { debug: false },
    }

    const result = mergeFormDifferences(input)

    expect(result).toEqual({
      debug: false,
      schemaConfig: { disabled: true },
    })

    expect(result).not.toHaveProperty('table')
    expect(input.table).toEqual({})
    expect(input.form).toEqual({ debug: false })
  })

  it('缺少新形状 form 时直接返回旧版平铺配置，只有 table 时返回空配置', () => {
    expect(
      mergeFormDifferences({ debug: true, schemaConfig: { disabled: true } })
    ).toEqual({
      debug: true,
      schemaConfig: { disabled: true },
    })

    expect(mergeFormDifferences({ table: {} })).toEqual({})
  })
})
