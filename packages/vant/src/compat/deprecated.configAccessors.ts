import { schemx } from "../schemx"

import type { VueSchemxFactoryApi } from "@schemx/vue"

/**
 * 读取本包默认工厂的 Form 配置。
 * @deprecated 请改用 `getSchemxFormConfig()`，下一个大版本移除。
 * @example const form = getConfig()
 */
export const getConfig: VueSchemxFactoryApi["getConfig"] = schemx.getConfig
