import { createSchemx } from "../createSchemx"

/**
 * Vue 默认 Form、Search 和 Table 入口使用的工厂。
 */
export const defaultSchemx: ReturnType<typeof createSchemx> = createSchemx()

/**
 * Vue 默认工厂对外暴露的 Renderer Registry。
 *
 * @deprecated 独立工厂请使用 `createSchemx().getSchemxFormConfig().rendererRegistry`。
 * @example rendererRegistry.register("input", InputRenderer)
 */
export const rendererRegistry = defaultSchemx.getSchemxFormConfig().rendererRegistry
