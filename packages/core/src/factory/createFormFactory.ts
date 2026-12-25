import { resolveDeprecatedFormOverride } from '../compat'
import { createForm as createCoreForm, mergeFormConfig } from '../form'

import type { SchemxConfigureOptions } from '../compat'
import type { SchemxFactoryFormConfig } from './factoryConfig'
import type { CreateFormOptions, SchemxFormConfig, SchemxInstance, Values } from '../form'

/**
 * 由 `createSchemx` 持有的内部 Form 工厂。
 *
 * @internal
 */
export interface FormFactory {
  readonly createForm: <TValues extends Values = Values>(
    options?: CreateFormOptions<TValues>
  ) => SchemxInstance<TValues>
  readonly getConfig: () => SchemxFactoryFormConfig
  readonly configure: (options?: SchemxConfigureOptions) => void
}

/**
 * 基于固定 Form 基线创建内部 Form 工厂；覆盖层替换仅影响后续创建的实例。
 *
 * @internal
 * @param baseline - 工厂创建时捕获的 Form 基线配置。
 * @returns 内部 Form 工厂操作集合。
 *
 * @example
 * const factory = createFormFactory(baseline.form)
 */
export function createFormFactory(baseline: SchemxFactoryFormConfig): FormFactory {
  let current = baseline

  const createForm = <TValues extends Values = Values>(
    options: CreateFormOptions<TValues> = {}
  ): SchemxInstance<TValues> => {
    const defaults = current as SchemxFormConfig<TValues>

    const merged = mergeFormConfig<TValues>([options, defaults])

    return createCoreForm<TValues>(
      {
        ...options,
        ...merged,
      },
      defaults
    )
  }

  const getConfig = (): SchemxFactoryFormConfig => current

  const configure = (options?: SchemxConfigureOptions): void => {
    current = resolveDeprecatedFormOverride(options, baseline)
  }

  return { createForm, getConfig, configure }
}
