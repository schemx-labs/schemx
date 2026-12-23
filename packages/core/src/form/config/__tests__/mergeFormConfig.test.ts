import { describe, expect, it } from 'vite-plus/test'

import { mergeFormConfig, resolveSchemxConfig } from '..'

describe('mergeFormConfig', () => {
  it('按优先级合并 schemaConfig 与 rendererProps，并保留属性值引用', () => {
    const trigger: ('blur' | 'change')[] = ['blur']

    const adapter = { id: 'adapter' } as never

    const result = mergeFormConfig([
      {
        schemaConfig: { readonly: false, validationTrigger: trigger },
        rendererProps: { input: { placeholder: '实例' } },
        schedulerOptions: { timeSliceMs: 20 },
      },
      undefined,
      {
        schemaConfig: { readonly: true, disabled: true },
        rendererProps: {
          input: { placeholder: '工厂', readonlyPlaceholder: '空' },
        },
        validatorAdapters: [adapter],
        schedulerOptions: { timeSliceMs: 10 },
      },
    ])

    expect(result.schemaConfig).toMatchObject({
      readonly: false,
      disabled: true,
    })

    expect(result.schemaConfig?.validationTrigger).toBe(trigger)

    expect(result.rendererProps?.input).toMatchObject({
      placeholder: '实例',
      readonlyPlaceholder: '空',
    })

    expect(result.schedulerOptions).toEqual({ timeSliceMs: 20 })
    expect(result.validatorAdapters?.[0]).toBe(adapter)
  })

  it('顶层 undefined 跳过继承，显式 schemaConfig undefined 保留并过滤实例与分域键', () => {
    const result = mergeFormConfig<{
      name: string
    }>([
      {
        debug: undefined,
        schemaConfig: { readonly: undefined },
        ...({ initialValues: { name: 'x' }, form: {}, table: {} } as object),
      },
      { debug: true, schemaConfig: { readonly: true } },
    ])

    expect(result.debug).toBe(true)
    expect(Object.hasOwn(result.schemaConfig ?? {}, 'readonly')).toBe(true)
    expect(result.schemaConfig?.readonly).toBeUndefined()
    expect(result).not.toHaveProperty('initialValues')
    expect(result).not.toHaveProperty('form')
    expect(result).not.toHaveProperty('table')
    expect(resolveSchemxConfig(result).schemaConfig.readonly).toBe(false)
  })

  it('浅拷贝 schedulerOptions 以隔离输入容器的后续原地修改', () => {
    const schedulerOptions = { timeSliceMs: 3 }

    const result = mergeFormConfig([{ schedulerOptions }])

    schedulerOptions.timeSliceMs = 99

    expect(result.schedulerOptions?.timeSliceMs).toBe(3)
  })
})

describe('resolveSchemxConfig', () => {
  it('补齐缺失和显式 undefined 的 Schema 内置默认值', () => {
    // 保留用于验证输入不被修改的原始配置。
    const config = {
      schemaConfig: { readonly: undefined, labelWidth: '120px' },
    }

    const result = resolveSchemxConfig(config)

    expect(result.schemaConfig).toMatchObject({
      readonly: false,
      disabled: false,
      labelWidth: '120px',
    })

    expect(config.schemaConfig.readonly).toBeUndefined()
    expect(config.schemaConfig).not.toHaveProperty('disabled')
  })
})
