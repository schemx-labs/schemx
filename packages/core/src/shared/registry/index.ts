/**
 * Renderer 注册中心及相关类型。
 *
 * @module core/shared/registry
 */

export { type RegistryOptions } from "./types"

export type { SchemxRendererDefinition, SchemxRendererKey } from "./rendererDefinition"

export { createBaseRendererRegistry } from "./rendererRegistry"
export type {
  RendererComponentOnly,
  RendererDictionaryDescriptor,
} from "./rendererDescriptor"
