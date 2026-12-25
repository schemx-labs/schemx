import { afterEach, describe, expect, it, vi } from 'vite-plus/test'

import {
  createFormStateAdapter,
  createPresetRuleRegistry,
  createRendererRegistry,
  createSchemx,
  createTableRendererRegistry,
  createTableSchemas,
  getFormCreationConfig,
  getLeafColumns,
} from '..'
import * as core from '..'
import { createForm } from '../form'

import type { SchemxField, ValidationRuleResult } from '..'

interface FormValues {
  name: string
}

const schemas: SchemxField<FormValues>[] = [
  { name: 'name', label: 'Name', componentType: 'input' },
]

const options = { schemas, initialValues: { name: 'A' } }

const Renderer = {}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Core createSchemx', () => {
  it('公共入口移除全局配置，独立创建不继承其他工厂状态', () => {
    expect(core).not.toHaveProperty('createForm')
    expect(core).not.toHaveProperty('createTable')
    expect(core).not.toHaveProperty('mergeConfig')
    expect(core).not.toHaveProperty('mergeFormConfig')
    expect(core).not.toHaveProperty('resolveSchemxConfig')
    expect(core).not.toHaveProperty('configureSchemx')
    expect(core).not.toHaveProperty('getGlobalSchemxConfig')

    expect(Object.keys(core.defaultSchemxConfig).sort()).toEqual([
      'class',
      'disabled',
      'readonly',
      'required',
      'validationTrigger',
      'visible',
    ])

    const api = createSchemx({ schemaConfig: { readonly: true } })

    const shared = api.createForm(options)

    const standalone = createForm(options)

    expect(shared.getViewSchemas()[0]).toMatchObject({ readonly: true })
    expect(standalone.getViewSchemas()[0]).toMatchObject({ readonly: false })
    shared.destroy()
    standalone.destroy()
  })

  it('按优先级合并多份工厂配置，Form 与 Table 分域独立处理', () => {
    const formRegistry = createRendererRegistry()

    const formRules = createPresetRuleRegistry()

    const sharedTableRegistry = createTableRendererRegistry()

    const localTableRegistry = createTableRendererRegistry()

    const api = createSchemx(
      {
        form: {
          debug: false,
          rendererRegistry: formRegistry,
          schemaConfig: { labelWidth: 140, readonly: true },
        },
        table: { rendererRegistry: localTableRegistry },
      },
      {
        debug: true,
        presetRuleRegistry: formRules,
        schemaConfig: { labelWidth: 100, disabled: true },
        form: { schemaConfig: { readonly: false, visible: false } },
        table: { rendererRegistry: sharedTableRegistry },
      },
      undefined
    )

    expect(api.getSchemxFormConfig()).toMatchObject({
      debug: false,
      rendererRegistry: formRegistry,
      presetRuleRegistry: formRules,
      schemaConfig: {
        labelWidth: 140,
        readonly: true,
        disabled: true,
        visible: false,
      },
    })

    expect(api.getSchemxTableConfig().rendererRegistry).toBe(localTableRegistry)

    // 高优先级未配置 Table 注册表时继承低优先级引用。
    const inheritedTable = createSchemx(
      { table: { rendererRegistry: undefined } },
      { table: { rendererRegistry: sharedTableRegistry } }
    )

    expect(inheritedTable.getSchemxTableConfig().rendererRegistry).toBe(
      sharedTableRegistry
    )

    const badge = { name: 'Badge' }

    sharedTableRegistry.register('badge', { component: badge, dictionary: undefined })

    const table = inheritedTable.createTable({
      rows: [{ id: 1 }],
      schemas: [{ name: 'id', label: '编号' }],
    })

    try {
      expect(table.getRenderer('badge')).toBe(badge)
    } finally {
      table.destroy()
    }
  })

  it('Table 工厂只继承配置项，保持列数据源与行数据引用', () => {
    const tableRegistry = createTableRendererRegistry()

    const badge = { name: 'Badge' }

    tableRegistry.register('badge', badge)

    const columns = createTableSchemas<{ id: number; name: string }>([
      { name: 'name', label: '姓名' },
    ])

    const rows = [{ id: 1, name: 'Ada' }]

    const api = createSchemx({
      table: { rendererRegistry: tableRegistry },
    })

    const table = api.createTable({ schemas: columns, rows, rowId: 'id' })

    try {
      expect(table.getRenderer('badge')).toBe(badge)
      expect(table.getRowById(1)).toBe(rows[0])
      expect(getLeafColumns(table.getView().columns)[0]?.schema.label).toBe('姓名')

      columns.set([{ name: 'id', label: 'ID' }])

      expect(getLeafColumns(table.getView().columns)[0]?.schema.label).toBe('ID')
    } finally {
      table.destroy()
    }
  })

  it('支持配置数组形式，忽略 undefined 项并沿用跨配置的 undefined 语义', () => {
    const registry = createTableRendererRegistry()

    const api = createSchemx([
      { form: { debug: false } },
      { form: { schemaConfig: { readonly: true } }, debug: true },
      { table: { rendererRegistry: registry } },
      undefined,
    ])

    expect(api.getSchemxFormConfig()).toMatchObject({
      debug: false,
      schemaConfig: { readonly: true },
    })

    expect(api.getSchemxTableConfig().rendererRegistry).toBe(registry)

    const empty = createSchemx([])

    expect(empty.getSchemxFormConfig().debug).toBeUndefined()
    expect(empty.getSchemxTableConfig().rendererRegistry).toBeUndefined()
    expect(createSchemx(undefined).getSchemxTableConfig()).toEqual({})

    // 顶层 undefined 表示未配置，继续沿用低优先级配置；同一配置内的
    // form 显式 undefined 仍会清除同配置的旧平铺字段。
    const inherited = createSchemx(
      { debug: false, form: { debug: undefined } },
      { form: { debug: true } }
    )

    expect(inherited.getSchemxFormConfig().debug).toBe(true)
  })

  it('拒绝非法配置项与混用的数组参数', () => {
    const call = createSchemx as unknown as (...args: unknown[]) => unknown

    expect(() => call(null)).toThrow(TypeError)
    expect(() => call('debug')).toThrow(TypeError)
    expect(() => call({}, null)).toThrow(TypeError)
    expect(() => call([{ debug: true }, null])).toThrow(TypeError)
    expect(() => call([[]])).toThrow(TypeError)
    expect(() => call([{ debug: true }], { debug: false })).toThrow('cannot be combined')
  })

  it('返回 Form、Table、配置与 Registry API，独立实例不继承配置', () => {
    const api = createSchemx({ schemaConfig: { disabled: true } })

    expect(Object.keys(api).sort()).toEqual([
      'configureSchemx',
      'createForm',
      'createTable',
      'getConfig',
      'getSchemxConfig',
      'getSchemxFormConfig',
      'getSchemxTableConfig',
      'presetRuleRegistry',
      'rendererRegistry',
    ])

    const fresh = createSchemx()

    expect(fresh.getConfig().schemaConfig?.disabled).toBeUndefined()
    expect(fresh.getSchemxFormConfig().rendererRegistry).not.toBe(api.rendererRegistry)
    expect(api.getSchemxFormConfig().rendererRegistry).toBe(api.rendererRegistry)
    expect(api.getSchemxFormConfig().presetRuleRegistry).toBe(api.presetRuleRegistry)
    expect(fresh.getSchemxTableConfig().rendererRegistry).toBeUndefined()
  })

  it('优先使用分域参数，沿用其余旧默认值并隔离工厂快照', () => {
    // 准备两个表格注册表，验证修改配置快照不会替换工厂实际使用的注册表。
    const otherRegistry = createTableRendererRegistry()

    const registry = createTableRendererRegistry()

    // 新的 debug 和 labelWidth 覆盖旧值，旧 disabled 继续生效。
    const factory = createSchemx({
      debug: true,
      schemaConfig: { labelWidth: 100, disabled: true },
      form: { debug: false, schemaConfig: { labelWidth: 140 } },
      table: { rendererRegistry: registry },
    })

    // 三个 getter 可以解构使用，兼容名称复用同一个方法。
    const { getSchemxConfig, getSchemxFormConfig, getSchemxTableConfig } = factory

    const snapshot = getSchemxConfig()

    const table = factory.createTable({ rows: [], schemas: [] })

    try {
      expect(factory.getConfig).toBe(getSchemxFormConfig)
      expect(snapshot.form).toBe(getSchemxFormConfig())

      expect(snapshot.form).toMatchObject({
        debug: false,
        schemaConfig: { labelWidth: 140, disabled: true },
      })

      expect(snapshot.table.rendererRegistry).toBe(registry)
      expect(getSchemxConfig()).not.toBe(snapshot)
      expect(getSchemxTableConfig()).not.toBe(snapshot.table)
      Reflect.set(snapshot.table, 'rendererRegistry', otherRegistry)
      expect(getSchemxTableConfig().rendererRegistry).toBe(registry)
      getSchemxTableConfig().rendererRegistry?.register('badge', { name: 'Cell' })
      expect(table.getRendererEntry('badge')?.component).toEqual({ name: 'Cell' })
      expect(otherRegistry.get('badge')).toBeUndefined()

      factory.configureSchemx({
        debug: true,
        validationConcurrency: 2,
      })

      expect(getSchemxFormConfig()).toMatchObject({
        debug: true,
        validationConcurrency: 2,
      })

      expect(getSchemxConfig().table.rendererRegistry).toBe(registry)
      factory.configureSchemx()
      expect(getSchemxFormConfig()).toBe(snapshot.form)
    } finally {
      table.destroy()
    }

    // 显式清除分域字段后，仅使用下层默认值。
    const cleared = createSchemx({
      debug: true,
      form: { debug: undefined },
      table: { rendererRegistry: undefined },
    }).getSchemxConfig()

    expect(cleared.form.debug).toBeUndefined()
    expect(cleared.table.rendererRegistry).toBeUndefined()
  })

  it('创建和更新过滤实例属性，保留扩展值及局部实例行为', async () => {
    const sharedCallback = vi.fn()

    const input = {
      debug: true,
      schemas,
      initialValues: { name: 'shared' },
      fieldRules: { name: [] },
      lifecycleHooks: {},
      onRuleError: sharedCallback,
      onFinish: sharedCallback,
      onFinishFailed: sharedCallback,
      onReset: sharedCallback,
      onLoadingChange: sharedCallback,
      onValuesChange: sharedCallback,
      onFieldsChange: sharedCallback,
      extensionMarker: 'kept',
    }

    const api = createSchemx(input)

    const excluded = [
      'schemas',
      'initialValues',
      'fieldRules',
      'lifecycleHooks',
      'onRuleError',
      'onFinish',
      'onFinishFailed',
      'onReset',
      'onLoadingChange',
      'onValuesChange',
      'onFieldsChange',
    ]

    for (const key of excluded) {
      expect(Object.hasOwn(api.getConfig(), key)).toBe(false)
    }

    expect(api.getConfig()).toHaveProperty('extensionMarker', 'kept')
    expect(input.initialValues.name).toBe('shared')

    const empty = api.createForm()

    expect(empty.getViewSchemas()).toEqual([])
    expect(empty.getFieldsValue()).toEqual({})
    await empty.submit()
    expect(sharedCallback).not.toHaveBeenCalled()

    const finished = vi.fn()

    const local = api.createForm({ ...options, onFinish: finished })

    await local.submit()
    expect(finished).toHaveBeenCalledOnce()
    api.configureSchemx(input)

    for (const key of excluded) {
      expect(Object.hasOwn(api.getConfig(), key)).toBe(false)
    }

    empty.destroy()
    local.destroy()
  })

  it('调度配置快照隔离输入，整体替换并可恢复基线', () => {
    const schedulerOptions = { timeSliceMs: 3, collectDiagnostics: true }

    const api = createSchemx({
      debug: true,
      schedulerOptions,
      validationConcurrency: 2,
    })

    schedulerOptions.timeSliceMs = 99

    expect(api.getConfig().schedulerOptions).toEqual({
      timeSliceMs: 3,
      collectDiagnostics: true,
    })

    api.configureSchemx({ debug: false, schedulerOptions: { collectDiagnostics: false } })
    expect(api.getConfig().debug).toBe(false)
    expect(api.getConfig().schedulerOptions).toEqual({ collectDiagnostics: false })
    api.configureSchemx({ validationConcurrency: 1 })

    expect(api.getSchemxFormConfig()).toMatchObject({
      debug: true,
      validationConcurrency: 1,
      schedulerOptions: { timeSliceMs: 3, collectDiagnostics: true },
    })

    api.configureSchemx()

    expect(api.getSchemxFormConfig().schedulerOptions).toEqual({
      timeSliceMs: 3,
      collectDiagnostics: true,
    })

    expect(api.getSchemxFormConfig().validationConcurrency).toBe(2)
  })

  it('受控异步校验实际遵循共享并发限制', async () => {
    const api = createSchemx({ validationConcurrency: 1 })

    const releases: Array<() => void> = []

    let running = 0

    let maximum = 0

    const rule = {
      validate: (): Promise<ValidationRuleResult> => {
        running += 1
        maximum = Math.max(maximum, running)

        return new Promise<ValidationRuleResult>((resolve) => {
          releases.push(() => {
            running -= 1
            resolve({ valid: true })
          })
        })
      },
    }

    const form = api.createForm({
      initialValues: { first: 'A', second: 'B' },
      schemas: [
        { name: 'first', label: 'First', componentType: 'input', rules: [rule] },
        { name: 'second', label: 'Second', componentType: 'input', rules: [rule] },
      ],
    })

    try {
      const validation = form.validate()

      await vi.waitFor(() => expect(releases).toHaveLength(1))
      expect(running).toBe(1)
      releases.shift()?.()
      await vi.waitFor(() => expect(releases).toHaveLength(1))
      releases.shift()?.()
      await expect(validation).resolves.toMatchObject({ valid: true })
      expect(maximum).toBe(1)
    } finally {
      for (const release of releases.splice(0)) {
        release()
      }

      form.destroy()
    }
  })

  it('工厂之间隔离，替换覆盖层和重置仅影响新表单', () => {
    const other = createSchemx({ schemaConfig: { disabled: true, readonly: true } })

    expect(other.getConfig().schemaConfig?.disabled).toBe(true)

    const api = createSchemx({ schemaConfig: { labelWidth: 140 } })

    const original = api.createForm(options)

    expect(original.getViewSchemas()[0]).toMatchObject({
      readonly: false,
      disabled: false,
      labelWidth: 140,
    })

    api.configureSchemx({ schemaConfig: { readonly: true } })

    const changed = api.createForm(options)

    expect(changed.getViewSchemas()[0]).toMatchObject({
      readonly: true,
      disabled: false,
      labelWidth: 140,
    })

    expect(original.getViewSchemas()[0]).toMatchObject({ readonly: false })
    api.configureSchemx({ schemaConfig: { labelWidth: 180 } })

    expect(api.getSchemxConfig().form.schemaConfig).toEqual({
      labelWidth: 180,
    })

    expect(changed.getViewSchemas()[0]).toMatchObject({ labelWidth: 140, readonly: true })
    api.configureSchemx({})
    expect(api.getSchemxFormConfig().schemaConfig).toEqual({ labelWidth: 140 })
    api.configureSchemx()
    expect(api.getConfig().schemaConfig?.labelWidth).toBe(140)
    expect(api.getSchemxFormConfig().schemaConfig?.readonly).toBeUndefined()
    original.destroy()
    changed.destroy()
  })

  it('Registry 默认隔离、显式共享和局部覆盖，配置更新禁止替换引用', () => {
    const first = createSchemx()

    const second = createSchemx()

    first.rendererRegistry.register('input', Renderer)

    first.presetRuleRegistry.register(
      'required',
      { validate: () => ({ valid: true }) },
      { override: true }
    )

    expect(second.rendererRegistry.has('input')).toBe(false)

    expect(first.presetRuleRegistry.get('required')).not.toBe(
      second.presetRuleRegistry.get('required')
    )

    const shared = createSchemx({
      rendererRegistry: first.rendererRegistry,
      presetRuleRegistry: first.presetRuleRegistry,
    })

    expect(shared.rendererRegistry).toBe(first.rendererRegistry)
    expect(shared.presetRuleRegistry).toBe(first.presetRuleRegistry)

    const snapshot = first.getConfig()

    expect(() =>
      Reflect.apply(first.configureSchemx, undefined, [{ rendererRegistry: undefined }])
    ).toThrow(TypeError)

    expect(() =>
      Reflect.apply(first.configureSchemx, undefined, [
        { presetRuleRegistry: second.presetRuleRegistry },
      ])
    ).toThrow(TypeError)

    expect(() =>
      first.configureSchemx(
        Object.defineProperty({}, 'rendererRegistry', { value: undefined })
      )
    ).toThrow(TypeError)

    expect(first.getConfig()).toBe(snapshot)

    const normal = first.createForm(options)

    const override = first.createForm({
      ...options,
      rendererRegistry: second.rendererRegistry,
    })

    expect(normal.getRenderer('input')).toBe(Renderer)
    expect(override.getRenderer('input')).toBeUndefined()
    normal.destroy()
    override.destroy()
  })

  it('setConfig 撤销覆盖回到创建时的初始配置，工厂与独立路径一致', () => {
    const api = createSchemx({
      form: { schemaConfig: { labelWidth: 140, disabled: true } },
    })

    const form = api.createForm({
      ...options,
      schemaConfig: { labelWidth: 200, disabled: false },
    })

    const standalone = createForm({
      ...options,
      schemaConfig: { labelWidth: 200, disabled: false },
    })

    try {
      form.setConfig({ schemaConfig: { labelWidth: 320, readonly: true } })
      standalone.setConfig({ schemaConfig: { labelWidth: 320, readonly: true } })

      expect(form.getViewSchemas()[0]).toMatchObject({ labelWidth: 320 })

      form.setConfig({})
      standalone.setConfig({})

      expect(form.getViewSchemas()[0]).toMatchObject({
        labelWidth: 200,
        disabled: false,
      })

      expect(standalone.getViewSchemas()[0]).toMatchObject({
        labelWidth: 200,
        disabled: false,
      })
    } finally {
      form.destroy()
      standalone.destroy()
    }
  })

  it('创建记录保留初始生效配置、回退基线和复制语义', () => {
    const api = createSchemx({ debug: true, schemaConfig: { disabled: true } })

    const form = api.createForm({ ...options, schemaConfig: { readonly: true } })

    const snapshot = getFormCreationConfig(form)

    expect(snapshot?.config).toBe(createFormStateAdapter(form).config.getSnapshot())
    expect(snapshot?.defaults).toBe(snapshot?.config)
    expect(snapshot?.factoryDefaults?.schemaConfig?.disabled).toBe(true)
    expect(snapshot?.factoryDefaults?.schemaConfig?.readonly).toBeUndefined()

    expect(snapshot?.config.schemaConfig).toMatchObject({
      disabled: true,
      readonly: true,
    })

    expect(snapshot?.config.rendererRegistry).toBe(api.rendererRegistry)
    expect(snapshot?.config).not.toHaveProperty('initialValues')
    expect(getFormCreationConfig({ ...form })).toBe(snapshot)
    form.updateSchemaConfig({ readonly: false })
    expect(snapshot?.config.schemaConfig?.readonly).toBe(true)

    const standalone = createForm(options)

    const standaloneSnapshot = getFormCreationConfig(standalone)

    expect(standaloneSnapshot?.defaults).toBe(standaloneSnapshot?.config)

    const custom = Object.fromEntries(Object.entries(form))

    expect(getFormCreationConfig(custom as typeof form)).toBeUndefined()
    form.destroy()
    standalone.destroy()
  })

  it('Row、Col 和调度对象在所有工厂层整体替换', () => {
    const baseline = {
      schemaConfig: { readonly: true, row: { gutter: 8 }, col: { span: 12 } },
      schedulerOptions: { timeSliceMs: 3 },
    }

    const api = createSchemx(baseline)

    const override = {
      schemaConfig: { readonly: false, row: { justify: 'center' }, col: { offset: 2 } },
      schedulerOptions: { timeSliceMs: 20 },
    }

    api.configureSchemx(override)

    const form = api.createForm()

    expect(
      Reflect.get(getFormCreationConfig(form)?.config.schemaConfig ?? {}, 'row')
    ).toEqual({ justify: 'center' })

    expect(
      Reflect.get(getFormCreationConfig(form)?.config.schemaConfig ?? {}, 'col')
    ).toEqual({ offset: 2 })

    expect(getFormCreationConfig(form)?.config.schedulerOptions).toEqual({
      timeSliceMs: 20,
      collectDiagnostics: false,
    })

    form.destroy()
  })
})
