/**
 * Form 状态适配器模块。
 *
 * @module core/adapter/formStateAdapter
 */

export { createFormStateAdapter } from './createFormStateAdapter'

export type {
  FieldSnapshotSource,
  FieldStateSnapshot,
  FormStateAdapter,
  SnapshotSource,
} from './types'

export {
  getFormStateAdapterContext,
  setFormStateAdapterContext,
  type FormStateAdapterContext,
} from './context'
