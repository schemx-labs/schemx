import { omitBy } from 'es-toolkit'

import type {
  SchemxFormConfig,
  ValidationAdapterID,
  ValidationAdapterOption,
  Values,
} from '@schemx/core'

const excludedKeys = new Set([
  '__proto__',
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
])

/**
 * 根据组件树的优先级计算当前 Vue 表单配置。
 * @param layers - 从局部到祖先排列的响应式配置来源。
 */
export function mergeContextFormConfig<TValues extends Values>(
  layers: readonly (SchemxFormConfig<TValues> | undefined)[]
): SchemxFormConfig<TValues> {
  const result: SchemxFormConfig<TValues> = {}

  const adapterLists: (readonly ValidationAdapterOption[])[] = []

  for (const layer of [...layers].reverse()) {
    const {
      schemaConfig,
      rendererProps,
      validatorAdapters,
      schedulerOptions,
      ...options
    } = layer ?? {}

    Object.assign(
      result,
      omitBy(options, (value, key) => value === undefined || excludedKeys.has(key))
    )

    if (schemaConfig !== undefined) {
      result.schemaConfig = { ...result.schemaConfig, ...schemaConfig }
    }

    if (rendererProps !== undefined) {
      result.rendererProps = {
        ...result.rendererProps,
        ...Object.fromEntries(
          Object.entries(rendererProps)
            .filter(([type, props]) => type !== '__proto__' && props !== undefined)
            .map(([type, props]) => [
              type,
              { ...Reflect.get(result.rendererProps ?? {}, type), ...props },
            ])
        ),
      }
    }

    if (schedulerOptions !== undefined) {
      result.schedulerOptions = { ...schedulerOptions }
    }

    if (validatorAdapters !== undefined) {
      adapterLists.push(validatorAdapters)
    }
  }

  if (adapterLists.length > 0) {
    const ids = new Set<ValidationAdapterID>()

    result.validatorAdapters = adapterLists.reverse().flatMap((list) => {
      const entries = list.map((option) => ({
        option,
        id: 'adapter' in option ? option.adapter.id : option.id,
      }))

      const selected = entries
        .filter(({ id }) => !ids.has(id))
        .map(({ option }) => option)

      for (const { id } of entries) {
        ids.add(id)
      }

      return selected
    })
  }

  return result
}
