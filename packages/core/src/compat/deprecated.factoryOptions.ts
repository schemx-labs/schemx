import { mergeConfig } from "../form/config/mergeSchemxConfig"

import type {
  CreateSchemxFactoryOptions,
  SchemxTableFactoryOptions,
} from "../createSchemx"
import type { SchemxConfig } from "../form/config/types"

/**
 * 合并迁移期的 Form 配置层，保留普通 Form 合并规则。
 * @param form - 新的分域配置，显式提交的 undefined 会清除同名旧字段。
 * @param legacyForm - 只用于填补缺省项的旧平铺配置。
 */
function mergeLegacyFormOptions(
  form: SchemxConfig | undefined,
  legacyForm: SchemxConfig
): SchemxConfig {
  if (form === undefined) {
    return legacyForm
  }

  if (Object.keys(legacyForm).length === 0) {
    return form
  }

  // 只处理旧字段的回退，不改变与 UI 或 Core 默认配置的既有继承规则。
  const scopedForm = { ...form }

  for (const key of Object.keys(scopedForm)) {
    if (Reflect.get(scopedForm, key) === undefined) {
      Reflect.deleteProperty(legacyForm, key)
    }
  }

  return mergeConfig(scopedForm, legacyForm)
}

/**
 * 在工厂边界合并旧字段。分域字段优先，缺省字段继续继承旧设置。
 * 函数供各包的工厂入口共用，下一大版本移除此兼容模块。
 * @param options - 新旧形状均可接受的工厂选项。
 * @example normalizeLegacyFactoryOptions({ debug: true, form: { debug: false } })
 */
export function normalizeLegacyFactoryOptions(options: CreateSchemxFactoryOptions): {
  form: SchemxConfig
  table: SchemxTableFactoryOptions
} {
  // 平铺的旧字段只属于 Form，Table 始终使用分域配置。
  const { form, table, ...legacyForm } = options

  return {
    form: mergeLegacyFormOptions(form, legacyForm),
    table: { ...table },
  }
}
