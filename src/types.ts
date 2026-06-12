// ---------------------------------------------------------------------------
// OneBot v11 协议类型定义
// ---------------------------------------------------------------------------

// ── 事件基类 ────────────────────────────────────────────────────────────────

export interface OneBotEventBase {
  time: number
  self_id: number
  post_type: "message" | "notice" | "request" | "meta_event"
}

// ── 消息事件 ────────────────────────────────────────────────────────────────

export interface OneBotMessageEvent extends OneBotEventBase {
  post_type: "message"
  message_type: "private" | "group"
  sub_type: string
  message_id: number
  user_id: number
  message: OneBotMessageSegment[] | string
  raw_message: string
  font: number
  sender: OneBotSender
  group_id?: number
  anonymous?: OneBotAnonymous | null
}

export interface OneBotSender {
  user_id: number
  nickname: string
  card?: string
  sex?: "male" | "female" | "unknown"
  age?: number
  area?: string
  level?: string
  role?: "owner" | "admin" | "member"
  title?: string
}

export interface OneBotAnonymous {
  id: number
  name: string
  flag: string
}

// ── 通知事件 ────────────────────────────────────────────────────────────────

export interface OneBotNoticeEvent extends OneBotEventBase {
  post_type: "notice"
  notice_type: string
  sub_type?: string
  user_id: number
  group_id?: number
  operator_id?: number
  message_id?: number
  file?: { id: string; name: string; size: number; busid: number }
  duration?: number
  target_id?: number
  honor_type?: string
}

// ── 请求事件 ────────────────────────────────────────────────────────────────

export interface OneBotRequestEvent extends OneBotEventBase {
  post_type: "request"
  request_type: "friend" | "group"
  sub_type?: string
  user_id: number
  group_id?: number
  comment?: string
  flag: string
}

// ── 元事件 ──────────────────────────────────────────────────────────────────

export interface OneBotMetaEvent extends OneBotEventBase {
  post_type: "meta_event"
  meta_event_type: "heartbeat" | "lifecycle"
  sub_type?: string
  status?: { online: boolean; good: boolean }
  interval?: number
}

// ── 联合事件类型 ────────────────────────────────────────────────────────────

export type OneBotEvent =
  | OneBotMessageEvent
  | OneBotNoticeEvent
  | OneBotRequestEvent
  | OneBotMetaEvent

// ── 消息段 ──────────────────────────────────────────────────────────────────

export interface OneBotMessageSegment {
  type: string
  data: Record<string, unknown>
}

// ── 动作请求/响应 ──────────────────────────────────────────────────────────

export interface OneBotActionRequest {
  action: string
  params?: Record<string, unknown>
  echo?: string
}

export interface OneBotActionResponse {
  status: "ok" | "failed"
  retcode: number
  data?: unknown
  echo?: string
}

// ── 配置类型 ────────────────────────────────────────────────────────────────

export interface OneBotAdapterConfig {
  botId: string
  platform?: string
  enabled?: boolean
  mode: "ws" | "http" | "hybrid"
  ws?: {
    url: string
    accessToken?: string
    heartbeatIntervalMs?: number
    reconnectIntervalMs?: number
  }
  http?: {
    baseUrl: string
    accessToken?: string
    timeoutMs?: number
  }
}
