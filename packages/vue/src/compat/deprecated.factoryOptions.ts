import { normalizeLegacyFactoryOptions } from "@schemx/core"

import type {
  CreateVueSchemxFactoryOptions,
  VueSchemxTableFactoryOptions,
} from "../createSchemx"
import type { SchemxConfig } from "@schemx/core"

/**
 * 合并 Vue 工厂的新旧参数，复用 Core 的旧字段合并规则。
 * @param options - 迁移期的 Vue 工厂入参。
 * @example normalizeLegacyVueFactoryOptions({ debug: true, form: { debug: false } })
 */
export function normalizeLegacyVueFactoryOptions(
  options: CreateVueSchemxFactoryOptions
): { form: SchemxConfig; table: VueSchemxTableFactoryOptions } {
  // 布局适配器只在 Vue 使用，Core 合并 Form 和框架无关的表格配置。
  const { table, ...remainingOptions } = options

  const { adapter, ...coreTable } = table ?? {}

  const config = normalizeLegacyFactoryOptions({ ...remainingOptions, table: coreTable })

  return {
    form: config.form,
    table: adapter === undefined ? config.table : { ...config.table, adapter },
  }
}
