// ---------------------------------------------------------------------------
// WebSocket 客户端 — 正向 WebSocket 事件接收
// ---------------------------------------------------------------------------

import WebSocket from "ws"
import type { Logger } from "@myfinal/dian-logger"
import type { OneBotEvent, OneBotMetaEvent } from "./types.js"

export type WsState =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "closed"

export interface WsClientConfig {
  url: string
  accessToken?: string
  heartbeatIntervalMs?: number
  reconnectIntervalMs?: number
}

export function createWsClient(
  config: WsClientConfig,
  logger: Logger,
  onEvent: (event: OneBotEvent) => void,
) {
  const heartbeatMs = config.heartbeatIntervalMs ?? 30000
  const reconnectMs = config.reconnectIntervalMs ?? 5000

  let ws: WebSocket | null = null
  let state: WsState = "idle"
  let manualClose = false
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null

  function connect(): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      if (state === "connected" || state === "connecting") {
        resolve()
        return
      }

      manualClose = false
      state = "connecting"

      const headers: Record<string, string> = {}
      if (config.accessToken) {
        headers.Authorization = `Bearer ${config.accessToken}`
      }

      const socket = new WebSocket(config.url, { headers })
      ws = socket

      socket.on("open", () => {
        state = "connected"
        logger.info(`[WS] 已连接 ${config.url}`)
        startHeartbeat(socket)
        resolve()
      })

      socket.on("message", (data) => {
        try {
          const parsed = JSON.parse(data.toString()) as Record<string, unknown>

          // 忽略 WS 动作回包（含 echo 字段）
          if ("echo" in parsed) return

          // 忽略 meta_event（心跳/生命周期）
          if (parsed.post_type === "meta_event") return

          onEvent(parsed as unknown as OneBotEvent)
        } catch {
          // 非 JSON 数据静默丢弃
        }
      })

      socket.on("close", () => {
        stopHeartbeat()
        if (manualClose) {
          state = "closed"
          logger.info("[WS] 已断开（手动）")
          return
        }
        state = "reconnecting"
        logger.warn(`[WS] 连接断开，${reconnectMs}ms 后重连`)
        scheduleReconnect()
      })

      socket.on("error", (err) => {
        if (state === "connecting") {
          reject(err)
          return
        }
        logger.error(`[WS] 错误: ${err.message}`)
      })
    })
  }

  function scheduleReconnect() {
    if (reconnectTimer) return
    reconnectTimer = setTimeout(async () => {
      reconnectTimer = null
      try {
        await connect()
      } catch {
        logger.warn("[WS] 重连失败，继续重试")
        scheduleReconnect()
      }
    }, reconnectMs)
  }

  function startHeartbeat(socket: WebSocket) {
    stopHeartbeat()
    heartbeatTimer = setInterval(() => {
      if (socket.readyState === WebSocket.OPEN) {
        socket.ping()
      }
    }, heartbeatMs)
  }

  function stopHeartbeat() {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer)
      heartbeatTimer = null
    }
  }

  function close() {
    manualClose = true
    stopHeartbeat()
    if (reconnectTimer) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
    if (ws) {
      ws.close()
      ws = null
    }
    state = "closed"
  }

  function getState(): WsState {
    return state
  }

  return { connect, close, getState }
}
