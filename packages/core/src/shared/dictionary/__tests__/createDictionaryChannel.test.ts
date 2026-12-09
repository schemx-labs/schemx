import { describe, expect, it, vi } from "vite-plus/test"

import { createScheduler } from "../../scheduler"
import { createScope } from "../../scope"
import { createDictionaryChannel } from "../createDictionaryChannel"

import type { DictionaryResult } from "../types"

describe("createDictionaryChannel", () => {
  it("替换时的 abort 监听器可合并到新请求，调度器继续等待", async () => {
    // 分别控制首轮与替换后的远端响应。
    const previous = Promise.withResolvers<string[]>()

    const next = Promise.withResolvers<string[]>()

    // 中止监听器同步发起的普通刷新。
    let joined: Promise<DictionaryResult<string>> | undefined

    // signal 用于检测旧请求被替换的时机。
    const fetch = vi
      .fn<(signal: AbortSignal) => Promise<string[]>>()
      .mockImplementationOnce((signal) => {
        signal.addEventListener(
          "abort",
          () => {
            joined = channel.refresh()
          },
          { once: true }
        )

        return previous.promise
      })
      .mockReturnValueOnce(next.promise)

    // 追踪两轮请求之间是否出现错误的 idle 通知。
    const scheduler = createScheduler()

    // response 是已经符合选项格式的响应。
    const channel = createDictionaryChannel({
      scope: createScope(),
      scheduler,
      settleOnAbort: true,
      prepareRequest: () => ({ fetch, format: (response) => response }),
    })

    try {
      // 正在远端等待的首轮。
      const first = channel.load()

      // 在替换前注册调度器等待者。
      const idle = scheduler.whenIdle()

      // 发布正在等待远端的替换请求。
      const replacement = channel.refresh({ replace: true })

      expect(joined).toBe(replacement)
      expect(channel.load()).toBe(replacement)
      expect(replacement).not.toBe(first)
      expect(fetch).toHaveBeenCalledTimes(2)
      await expect(first).resolves.toEqual({ ok: false, reason: "aborted" })

      // 确认等待者没有在替换过程中的同步间隙结束。
      let idleSettled = false

      void idle.then(() => {
        idleSettled = true
      })
      await Promise.resolve()

      expect(idleSettled).toBe(false)

      next.resolve(["new"])
      expect(await replacement).toEqual({ ok: true, options: ["new"], version: 1 })
      expect(await idle).toBe(true)

      previous.reject(new Error("late failure"))
      expect(channel.options()).toEqual(["new"])
    } finally {
      channel.dispose()
      scheduler.dispose()
      previous.resolve([])
      next.resolve([])
    }
  })

  it.each(["replace", "dispose"] as const)(
    "异步 formatter 在 %s 后完成时不能提交旧结果或触发旧回调",
    async (invalidate) => {
      // invalidate 指定触发旧请求失效的方式。
      // 分别等待旧 formatter 开始和控制它返回。
      const started = Promise.withResolvers<void>()

      const previous = Promise.withResolvers<string[]>()

      // 首轮与替换轮使用不同的远端选项。
      const fetch = vi
        .fn<() => string[]>()
        .mockReturnValueOnce(["old"])
        .mockReturnValue(["new"])

      // response 是新一轮已完成的远端列表。
      const format = vi
        .fn<(response: string[]) => string[] | Promise<string[]>>()
        .mockImplementationOnce(() => {
          started.resolve()

          return previous.promise
        })
        .mockImplementation((response) => response)

      // 记录真正有资格提交的选项与失败。
      const onSuccess = vi.fn()

      const onError = vi.fn()

      // 模拟由字段或列生命周期持有的通道。
      const channel = createDictionaryChannel({
        scope: createScope(),
        settleOnAbort: true,
        prepareRequest: () => ({ fetch, format, onSuccess, onError }),
      })

      try {
        // 首轮远端已经返回，仍在等待业务格式化。
        const initial = channel.load()

        await started.promise

        if (invalidate === "replace") {
          await expect(channel.refresh({ replace: true })).resolves.toEqual({
            ok: true,
            options: ["new"],
            version: 1,
          })
        } else {
          channel.dispose()
          await expect(channel.load()).resolves.toEqual({ ok: false, reason: "disposed" })
        }

        await expect(initial).resolves.toEqual({ ok: false, reason: "aborted" })
        previous.resolve(["old"])
        expect(channel.options()).toEqual(invalidate === "replace" ? ["new"] : [])
        expect(onSuccess.mock.calls).toEqual(invalidate === "replace" ? [[["new"]]] : [])
        expect(onError).not.toHaveBeenCalled()
      } finally {
        channel.dispose()
        previous.resolve([])
      }
    }
  )

  it("同一轮的重试复用捕获的上下文，并在成功回调前提交状态", async () => {
    // 模拟调用方可变的查询条件。
    let query = "original"

    // requestQuery 是 prepareRequest 捕获的本轮查询条件。
    const fetch = vi
      .fn<(requestQuery: string) => string[]>()
      .mockImplementationOnce(() => {
        query = "later"
        throw new Error("network")
      })
      .mockImplementation((requestQuery) => [requestQuery])

    // 回调可同步读取已经提交的选项和版本。
    const onSuccess = vi.fn(() => {
      expect(channel.snapshot()).toMatchObject({
        options: ["original"],
        status: "success",
        loading: false,
        version: 1,
      })
    })

    // 每轮开始捕获查询，然后交给共享通道处理重试。
    const prepareRequest = vi.fn(() => {
      // 重试沿用此时的查询值。
      const captured = query

      return {
        fetch: () => fetch(captured),
        // response 是已经符合选项格式的响应。
        format: (response: string[]) => response,
        onSuccess,
      }
    })

    // 允许远端瞬时失败一次。
    const channel = createDictionaryChannel({
      scope: createScope(),
      retryCount: 1,
      retryInterval: 0,
      prepareRequest,
    })

    try {
      expect(await channel.load()).toEqual({
        ok: true,
        options: ["original"],
        version: 1,
      })
      expect(prepareRequest).toHaveBeenCalledTimes(1)
      expect(fetch.mock.calls).toEqual([["original"], ["original"]])
      expect(onSuccess).toHaveBeenCalledTimes(1)
    } finally {
      channel.dispose()
    }
  })
})
