/**
 * Renderer 注册中心及相关类型。
 *
 * @module core/shared/registry
 */

export type { RegistryOptions } from './types'

export type { SchemxRendererDefinition, SchemxRendererKey } from './rendererDefinition'

export { createBaseRendererRegistry } from './rendererRegistry'

export { normalizeRenderer } from './rendererDescriptor'

export type {
  RendererComponentOnly,
  RendererDescriptor,
  RendererDictionaryDescriptor,
  RendererEntry,
  RendererPropsTransformer,
} from './rendererDescriptor'
