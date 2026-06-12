// ---------------------------------------------------------------------------
// HTTP API 客户端 — OneBot v11 HTTP 接口
// ---------------------------------------------------------------------------

import type { ActionResult } from "@myfinal/dian-shared"
import type { OneBotActionResponse } from "./types.js"
import type { Logger } from "@myfinal/dian-logger"

export interface HttpClientConfig {
  baseUrl: string
  accessToken?: string
  timeoutMs?: number
}

export function createHttpClient(config: HttpClientConfig, logger: Logger) {
  const baseUrl = config.baseUrl.replace(/\/+$/, "")
  const timeoutMs = config.timeoutMs ?? 5000

  async function sendAction(
    action: string,
    params?: Record<string, unknown>,
  ): Promise<ActionResult> {
    const url = `${baseUrl}/${action}`

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    }
    if (config.accessToken) {
      headers.Authorization = `Bearer ${config.accessToken}`
    }

    const body = JSON.stringify(params ?? {})

    // ── 重试逻辑（网络错误/超时才重试，业务错误不重试）──────────────
    const maxRetries = 2
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), timeoutMs)

        const res = await fetch(url, {
          method: "POST",
          headers,
          body,
          signal: controller.signal,
        })

        clearTimeout(timer)

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`)
        }

        const json = (await res.json()) as OneBotActionResponse

        if (json.status !== "ok" || json.retcode !== 0) {
          return {
            ok: false,
            status: "failed",
            retcode: json.retcode,
            message: `OneBot API error: retcode=${json.retcode}`,
          }
        }

        return {
          ok: true,
          status: "ok",
          retcode: 0,
          data: json.data,
        }
      } catch (err) {
        const isAbort =
          err instanceof DOMException && err.name === "AbortError"
        const isLast = attempt === maxRetries

        if (isAbort) {
          if (isLast) {
            return { ok: false, status: "timeout", message: `timeout after ${timeoutMs}ms` }
          }
          logger.debug(`[HTTP] ${action} timeout, retry ${attempt + 1}/${maxRetries}`)
        } else {
          if (isLast) {
            return {
              ok: false,
              status: "failed",
              message: (err as Error).message,
            }
          }
          logger.debug(`[HTTP] ${action} error, retry ${attempt + 1}/${maxRetries}: ${(err as Error).message}`)
        }

        // 线性退避 300ms * (attempt + 1)
        await new Promise((r) => setTimeout(r, 300 * (attempt + 1)))
      }
    }

    // 不会到这里，但 TypeScript 需要
    return { ok: false, status: "failed", message: "unreachable" }
  }

  return { sendAction }
}
