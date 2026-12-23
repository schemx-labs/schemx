/**
 * Scheduler 模块统一导出。
 *
 * 提供异步任务调度和异步计算封装。
 *
 * @module core/scheduler
 */

export { createAbortableTaskRunner } from './abortableTaskRunner'

export type {
  AbortableTaskRunner,
  AbortableTaskRunnerOptions,
} from './abortableTaskRunner'

export { createScheduler, yieldToHost } from './scheduler'

export type {
  CancellableTask,
  ScheduledTask,
  Scheduler,
  SchedulerDiagnostics,
  SchedulerOptions,
  SchedulerTaskPriority,
} from './scheduler'
