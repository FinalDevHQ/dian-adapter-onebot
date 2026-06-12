// ---------------------------------------------------------------------------
// OneBotAdapter — 主适配器门面
// ---------------------------------------------------------------------------

import type { ActionResult, BotEvent } from "@myfinal/dian-shared"
import type { Logger } from "@myfinal/dian-logger"
import type { OneBotAdapterConfig } from "./types.js"
import { mapOneBotEvent } from "./event-mapper.js"
import { createHttpClient } from "./http-client.js"
import { createWsClient } from "./ws-client.js"
import { textToSegments } from "./message.js"

export type EventCallback = (event: BotEvent) => void | Promise<void>

export interface OneBotAdapter {
  /** 连接到 OneBot 实现 */
  connect(): Promise<void>
  /** 断开连接 */
  disconnect(): void
  /** 注册事件回调 */
  onEvent(callback: EventCallback): void
  /** 发送 OneBot API 动作 */
  sendAction(action: string, params?: Record<string, unknown>): Promise<ActionResult>
  /** 获取当前连接状态 */
  getState(): string
}

/**
 * 创建 OneBot 适配器实例
 *
 * @example
 * import { createOneBotAdapter } from "@dian/adapter-onebot"
 *
 * const adapter = createOneBotAdapter({
 *   botId: "my-bot",
 *   mode: "hybrid",
 *   ws: { url: "ws://127.0.0.1:6700/" },
 *   http: { baseUrl: "http://127.0.0.1:5700/" },
 *   logger: myLogger,
 * })
 *
 * adapter.onEvent(async (event) => {
 *   if (event.type === "message") {
 *     console.log(event.payload.text)
 *   }
 * })
 *
 * await adapter.connect()
 */
export function createOneBotAdapter(
  config: OneBotAdapterConfig & { logger: Logger },
): OneBotAdapter {
  const { botId, mode, logger } = config
  const callbacks: EventCallback[] = []

  // ── HTTP 客户端（动作出口）─────────────────────────────────────────────
  const httpClient =
    (mode === "hybrid" || mode === "http") && config.http
      ? createHttpClient(config.http, logger)
      : null

  // ── WS 客户端（事件入口）───────────────────────────────────────────────
  const wsClient =
    (mode === "hybrid" || mode === "ws") && config.ws
      ? createWsClient(config.ws, logger, handleRawEvent)
      : null

  // ── 事件处理 ────────────────────────────────────────────────────────────

  function handleRawEvent(raw: import("./types.js").OneBotEvent) {
    const event = mapOneBotEvent(raw, botId)
    if (!event) return

    for (const cb of callbacks) {
      try {
        const result = cb(event)
        if (result && typeof (result as Promise<unknown>).catch === "function") {
          ;(result as Promise<void>).catch((err) => {
            logger.error(`[Adapter] 事件回调异常: ${(err as Error).message}`)
          })
        }
      } catch (err) {
        logger.error(`[Adapter] 事件回调异常: ${(err as Error).message}`)
      }
    }
  }

  // ── 公开接口 ────────────────────────────────────────────────────────────

  async function connect(): Promise<void> {
    logger.info(`[Adapter] ${botId} 正在连接 (mode=${mode})`)

    if (wsClient) {
      await wsClient.connect()
    }

    logger.info(`[Adapter] ${botId} 已就绪`)
  }

  function disconnect() {
    logger.info(`[Adapter] ${botId} 正在断开`)
    wsClient?.close()
  }

  function onEvent(callback: EventCallback) {
    callbacks.push(callback)
  }

  async function sendAction(
    action: string,
    params?: Record<string, unknown>,
  ): Promise<ActionResult> {
    if (!httpClient) {
      return {
        ok: false,
        status: "failed",
        message: `HTTP transport not configured (mode=${mode})`,
      }
    }
    return httpClient.sendAction(action, params)
  }

  function getState(): string {
    return wsClient?.getState() ?? "http-only"
  }

  return { connect, disconnect, onEvent, sendAction, getState }
}
