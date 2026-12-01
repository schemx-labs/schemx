/**
 * Renderer 注册中心及相关类型。
 *
 * @module core/shared/registry
 */

export { type RegistryOptions } from "./types"

export type { SchemxRendererDefinition, SchemxRendererKey } from "./rendererDefinition"

export {
  createRendererRegistry,
  type RendererDescriptor,
  type RendererDictionaryDescriptor,
  type RendererEntry,
  type RendererMap,
  type RendererPropsTransformer,
  type RendererRegistration,
  type RendererRegistry,
  type RendererTransformContext,
} from "./rendererRegistry"
