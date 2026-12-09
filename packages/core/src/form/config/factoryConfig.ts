import { createPresetRuleRegistry } from "../registry/presetRuleRegistry"
import { createRendererRegistry } from "../registry/rendererRegistry"

import { mergeConfig } from "./mergeSchemxConfig"

import type { SchemxConfigSnapshot } from "./mergeSchemxConfig"
import type { SchemxConfig } from "./types"
import type { PresetRuleRegistry } from "../registry/presetRuleRegistry"
import type { RendererRegistry } from "../registry/rendererRegistry"

/**
 * 工厂的 Form 配置快照，始终包含实际生效的两个 Registry。
 */
export interface SchemxFactoryFormConfig extends SchemxConfigSnapshot {
  /**
   * 工厂固定使用的 Renderer Registry。
   */
  readonly rendererRegistry: RendererRegistry
  /**
   * 工厂固定使用的命名规则 Registry。
   */
  readonly presetRuleRegistry: PresetRuleRegistry
}

/**
 * 生成工厂的 Form 配置基线，并补齐工厂共享的 Registry。
 * @param input - 工厂初始的共享配置。
 * @example const baseline = createFormFactoryConfig({ debug: true })
 */
export function createFormFactoryConfig(input: SchemxConfig): SchemxFactoryFormConfig {
  // 原始顶层 getter 只在此边界读取一次。
  const config = { ...input }

  // 工厂注册表在创建后保持同一引用。
  const rendererRegistry =
    config.rendererRegistry ??
    createRendererRegistry(config.defaultRendererType ?? "input")

  // 命名规则由同一工厂创建的表单共享。
  const presetRuleRegistry = config.presetRuleRegistry ?? createPresetRuleRegistry()

  // mergeConfig 保留两个已显式传入的 Registry。
  return mergeConfig({
    ...config,
    rendererRegistry,
    presetRuleRegistry,
  }) as SchemxFactoryFormConfig
}
