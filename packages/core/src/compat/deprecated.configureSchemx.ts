import { mergeFormConfig } from '../form/config'

import type { SchemxFactoryFormConfig } from '../factory'
import type { SchemxConfigureOptions } from './deprecated.types'

/**
 * 使用本次覆盖和创建基线计算表单默认值。
 *
 * @param options - 完整的平铺覆盖配置，省略时返回基线。
 * @param baseline - 工厂创建时的表单配置和固定 Registry。
 * @returns 合并后的工厂 Form 配置；覆盖层不改变两个 Registry。
 * @throws {TypeError} 覆盖选项包含任一 Registry 键。
 *
 * @example
 * resolveDeprecatedFormOverride({ debug: true }, baseline)
 */
export function resolveDeprecatedFormOverride(
  options: SchemxConfigureOptions | undefined,
  baseline: SchemxFactoryFormConfig
): SchemxFactoryFormConfig {
  if (options === undefined) {
    return baseline
  }

  if (
    Object.hasOwn(options, 'rendererRegistry') ||
    Object.hasOwn(options, 'presetRuleRegistry')
  ) {
    throw new TypeError('[schemx] configureSchemx cannot replace factory Registries.')
  }

  // 合并保留基线中的两个 Registry。
  return {
    ...mergeFormConfig([options, baseline]),
    rendererRegistry: baseline.rendererRegistry,
    presetRuleRegistry: baseline.presetRuleRegistry,
  }
}
