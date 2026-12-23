import * as vuePackage from '@schemx/vue'
import { describe, expect, test } from 'vite-plus/test'

import { DEFAULT_RENDERER_TYPES } from '../form-renderers'
import * as elementPlusPackage from '../index'
import { defaultConfig, getConfig, presetRuleRegistry, rendererRegistry } from '../index'
import { ElementPlusCol } from '../layout/defaultCol'
import { ElementPlusRow } from '../layout/defaultRow'

describe('@schemx/element-plus 根入口', () => {
  test('默认 Registry 直接注册原始组件', () => {
    expect(rendererRegistry.getEntry('radio')?.component).toBe(
      elementPlusPackage.RadioRenderer
    )
  })

  test('内置 Renderer 通过普通注册接收 Core 字典选项', async () => {
    // 本包内置字段使用自己的 Registry 和原始组件。
    const form = elementPlusPackage.createForm({
      initialValues: { city: '' },
      schemas: [
        {
          name: 'city',
          label: '城市',
          componentType: 'select',
          dict: () => [{ label: '杭州', value: 'HZ' }],
        },
      ],
    })

    await form.waitForDependencies()

    expect(form.getViewSchemas()[0]).toMatchObject({
      componentProps: { options: [{ label: '杭州', value: 'HZ' }], loading: false },
    })

    form.destroy()
  })

  test('透传 Vue API，并保留本包默认配置与 Registry', () => {
    const factory = elementPlusPackage.createSchemx()

    expect(factory.presetRuleRegistry).not.toBe(presetRuleRegistry)
    expect(presetRuleRegistry).not.toBe(vuePackage.presetRuleRegistry)
    expect(factory.rendererRegistry).not.toBe(rendererRegistry)
    expect(factory.rendererRegistry.get('select')).toBe(rendererRegistry.get('select'))

    expect(
      elementPlusPackage.createSchemx({ rendererRegistry: vuePackage.rendererRegistry })
        .rendererRegistry
    ).toBe(vuePackage.rendererRegistry)

    expect(elementPlusPackage).not.toHaveProperty('getGlobalSchemxConfig')
    expect('mergeSchemxConfig' in elementPlusPackage).toBe(false)

    expect(elementPlusPackage.createFormContext).toEqual(expect.any(Function))
    expect(elementPlusPackage.createFormConfigContext).toEqual(expect.any(Function))

    expect(elementPlusPackage.provideSchemxAppConfig).toBe(
      vuePackage.provideSchemxAppConfig
    )

    expect(elementPlusPackage.createFormComponent).toBe(vuePackage.createFormComponent)
    expect('provideSchemxFormRuntime' in elementPlusPackage).toBe(false)
    expect(defaultConfig.rendererRegistry).toBe(rendererRegistry)
    expect(defaultConfig.presetRuleRegistry).toBe(presetRuleRegistry)
    expect(getConfig().rendererRegistry).toBe(rendererRegistry)
    expect(getConfig().presetRuleRegistry).toBe(presetRuleRegistry)

    expect(elementPlusPackage.getSchemxConfig().form).toBe(
      elementPlusPackage.getSchemxFormConfig()
    )

    expect(elementPlusPackage.getSchemxConfig().table).toEqual(
      elementPlusPackage.getSchemxTableConfig()
    )

    expect(elementPlusPackage.getConfig).toBe(elementPlusPackage.getSchemxFormConfig)
  })

  test('搜索导出绑定 Element Plus 创建器，命名别名指向同一组件', () => {
    expect(elementPlusPackage.SchemxSearch).toBe(elementPlusPackage.schemxSearch)
    expect(elementPlusPackage.SchemxSearch).not.toBe(vuePackage.SchemxSearch)
    expect(elementPlusPackage.SchemxSearch.name).toBe('ElementPlusSchemxSearch')
    expect(elementPlusPackage.default).toBe(elementPlusPackage.SchemxForm)
  })

  test('导出 Element Plus Renderer 公共 API', () => {
    expect(elementPlusPackage).toMatchObject({
      InputRenderer: expect.any(Object),
      InputNumberRenderer: expect.any(Object),
      SwitchRenderer: expect.any(Object),
      RadioRenderer: expect.any(Object),
      CheckboxRenderer: expect.any(Object),
      DatePickerRenderer: expect.any(Object),
      CascaderRenderer: expect.any(Object),
      SensitiveInputRenderer: expect.any(Object),
      RateRenderer: expect.any(Object),
      SliderRenderer: expect.any(Object),
      UploadRenderer: expect.any(Object),
      AutocompleteRenderer: expect.any(Object),
      ColorPickerRenderer: expect.any(Object),
      DateTimePickerRenderer: expect.any(Object),
      InputTagRenderer: expect.any(Object),
      InputOtpRenderer: expect.any(Object),
      MentionRenderer: expect.any(Object),
      SelectRenderer: expect.any(Object),
      VirtualizedSelectRenderer: expect.any(Object),
      TimePickerRenderer: expect.any(Object),
      TimeSelectRenderer: expect.any(Object),
      TreeSelectRenderer: expect.any(Object),
      getReadonlyDisplayValue: expect.any(Function),
      isEmptyDisplayValue: expect.any(Function),
      Wrapper: expect.any(Object),
    })

    expect(DEFAULT_RENDERER_TYPES).toEqual([
      'input',
      'inputNumber',
      'switch',
      'radio',
      'checkbox',
      'datePicker',
      'cascader',
      'sensitiveInput',
      'rate',
      'slider',
      'upload',
      'autocomplete',
      'colorPicker',
      'datetimePicker',
      'inputTag',
      'inputOtp',
      'mention',
      'select',
      'virtualizedSelect',
      'timePicker',
      'timeSelect',
      'treeSelect',
    ])

    expect(DEFAULT_RENDERER_TYPES.every((type) => rendererRegistry.has(type))).toBe(true)

    expect(defaultConfig).toMatchObject({
      rendererRegistry,
      presetRuleRegistry,
      colComponent: ElementPlusCol,
      rowComponent: ElementPlusRow,
      schemaConfig: {
        col: { span: 12 },
        row: { gutter: [14, 0] },
        labelAlign: 'right',
        labelWidth: 120,
        labelPosition: 'left',
        contentAlign: 'left',
        bordered: false,
      },
    })

    expect('NumberRenderer' in elementPlusPackage).toBe(false)
    expect('ElementPlusCol' in elementPlusPackage).toBe(false)
    expect('ElementPlusRow' in elementPlusPackage).toBe(false)
    expect('StepperRenderer' in elementPlusPackage).toBe(false)
    expect('CalendarRenderer' in elementPlusPackage).toBe(false)
    expect('PickerRenderer' in elementPlusPackage).toBe(false)
    expect('SelectPickerRenderer' in elementPlusPackage).toBe(false)
    expect('SelectorRenderer' in elementPlusPackage).toBe(false)
  })
})
