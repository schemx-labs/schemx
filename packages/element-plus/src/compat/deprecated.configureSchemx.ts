import { schemx } from "../schemx"

import type { VueSchemxFactoryApi } from "@schemx/vue"

/**
 * 替换本包默认工厂的 Form 业务覆盖层。
 * @deprecated 请在 `createSchemx({ form })` 时提供表单默认配置。
 * @param options - 本次完整的平铺 Form 覆盖配置，省略时恢复创建基线。
 * @example configureSchemx({ debug: true })
 */
export const configureSchemx: VueSchemxFactoryApi["configureSchemx"] =
  schemx.configureSchemx
