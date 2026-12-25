/**
 * createFormSchemas 单元测试
 *
 * 验证 createFormSchemas 工厂函数创建的 schema source 支持 set/update/subscribe 管理。
 *
 * @module core/__tests__/createFormSchemas
 */
import { describe, expect, it, vi } from 'vite-plus/test'

import { createFormSchemas, isSchemxFormSchemas } from '../..'

interface TestValues {
  name: string
  email?: string
}

// 验证 createFormSchemas 的 set/update/subscribe 完整工作流程
describe('createFormSchemas', () => {
  it('可通过公开守卫识别空表单 Schema source', () => {
    const schemas = createFormSchemas<TestValues>()

    expect(schemas.peek()).toEqual([])
    expect(isSchemxFormSchemas(schemas)).toBe(true)
    expect(isSchemxFormSchemas<TestValues>([])).toBe(false)
  })

  it('支持 set/update/subscribe 管理 schema source', () => {
    const schemas = createFormSchemas<TestValues>([
      { name: 'name', label: '姓名', componentType: 'input' },
    ])

    const onChange = vi.fn()

    const unsubscribe = schemas.subscribe(onChange)

    schemas.set([{ name: 'email', label: '邮箱', componentType: 'input' }])

    schemas.update((current) => [
      ...current,
      { name: 'name', label: '姓名', componentType: 'input' },
    ])

    expect(schemas.peek()).toEqual([
      { name: 'email', label: '邮箱', componentType: 'input' },
      { name: 'name', label: '姓名', componentType: 'input' },
    ])

    expect(onChange).toHaveBeenCalledTimes(2)

    unsubscribe()
    schemas.set([])

    expect(onChange).toHaveBeenCalledTimes(2)
  })
})
