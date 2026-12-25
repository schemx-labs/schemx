import type { RegistryOptions } from '../../shared/registry'
import type { RendererRegistry } from '../registry'
import type { SchemxInstance, SchemxRendererKey, Values } from '../types'

/**
 * Renderer 注册表的公开操作。
 * @typeParam TValues - 表单值类型。
 */
export type FormRendererApi<TValues extends Values> = Pick<
  SchemxInstance<TValues>,
  'getRenderer' | 'getRendererEntry' | 'registerRenderer' | 'hasRenderer'
>

/**
 * 绑定当前 Form 使用的 Renderer 注册表。
 * @typeParam TValues - 表单值类型。
 * @param rendererRegistry - 当前生效的共享注册表。
 * @example const renderer = createFormRendererApi<FormValues>(rendererRegistry)
 */
export function createFormRendererApi<TValues extends Values>(
  rendererRegistry: RendererRegistry
): FormRendererApi<TValues> {
  // 共享 Registry 擦除了表单值泛型；在此恢复 TValues，但不按查询键收窄回退条目的 Props。
  const getRendererEntry = rendererRegistry.resolveEntry.bind(
    rendererRegistry
  ) as SchemxInstance<TValues>['getRendererEntry']

  // unknown 已包含描述符，注册操作统一委托 Registry。
  const registerRenderer: SchemxInstance<TValues>['registerRenderer'] = (
    type: SchemxRendererKey<TValues>,
    renderer: unknown,
    registryOptions?: RegistryOptions
  ) => {
    rendererRegistry.register(type, renderer, registryOptions)
  }

  // 显式选择注册表能力，避免暴露注册表资源对象。
  return {
    getRenderer: rendererRegistry.resolve.bind(rendererRegistry),
    getRendererEntry,
    registerRenderer,
    hasRenderer: rendererRegistry.has.bind(rendererRegistry),
  }
}
