/**
 * Renderer 注册表的共享实现与类型。
 *
 * @module core/shared/registry
 */

export type { RegistryOptions } from './types'

export { createBaseRendererRegistry } from './rendererRegistry'

export type {
  BaseRendererRegistryOptions,
  RendererRegistrationApi,
  RendererRegistryCore,
  RendererRegistryFallback,
  ResolveEntryOptions,
} from './rendererRegistry'

export type {
  BaseRendererDescriptor,
  BaseRendererEntry,
  RendererComponentOnly,
  RendererDescriptorWithOptions,
  RendererPropsTransformer,
  RendererRegistrationInput,
} from './rendererDescriptor'
