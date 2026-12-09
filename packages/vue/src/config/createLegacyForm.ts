import { defaultSchemx } from "../utils/rendererProvider"

import type { CreateFormOptions, SchemxInstance, Values } from "@schemx/core"

/**
 * 让旧 Vue 创建入口使用默认工厂的配置和 Registry。
 * 独立工厂不经过此入口，避免意外共享兼容 Registry。
 * @typeParam TValues - 本次表单值类型。
 * @param options - 当前 Form 与 App/Provider 已合并的局部创建选项。
 * @example const form = createLegacyForm({ initialValues: { name: "" } })
 */
export function createLegacyForm<TValues extends Values>(
  options: CreateFormOptions<TValues> = {}
): SchemxInstance<TValues> {
  return defaultSchemx.createForm(options)
}
