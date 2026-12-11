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
  // Vue 保留 Table 选项，旧平铺参数由 Core 合并到 Form。
  const { table, ...remainingOptions } = options

  const { adapter, ...tableOptions } = table ?? {}

  const { form } = normalizeLegacyFactoryOptions(remainingOptions)

  return {
    form,
    table: adapter === undefined ? tableOptions : { ...tableOptions, adapter },
  }
}
