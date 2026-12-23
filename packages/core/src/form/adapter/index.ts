/**
 * adapter 模块统一入口。
 */

export { setFormCreationConfig, getFormCreationConfig } from './formCreationConfig'

export type { FormCreationSnapshot } from './formCreationConfig'

export { getFormAdapter } from './formAdapter'

export type { FormAdapter } from './formAdapter'

export { createFormStateAdapter } from './formStateAdapter'

export type {
  FieldSnapshotSource,
  FieldStateSnapshot,
  FormStateAdapter,
  SnapshotSource,
} from './formStateAdapter'
