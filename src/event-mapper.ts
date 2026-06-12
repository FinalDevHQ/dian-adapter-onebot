// ---------------------------------------------------------------------------
// OneBot 事件 → Dian V2 BotEvent 映射
// ---------------------------------------------------------------------------

import {
  BotId,
  UserId,
  GroupId,
  MessageId,
  EventId,
  type BotEvent,
  type BotEventType,
  type MessageType,
  type Sender,
  type SenderRole,
} from "@myfinal/dian-shared"
import type {
  OneBotEvent,
  OneBotMessageEvent,
  OneBotNoticeEvent,
  OneBotRequestEvent,
} from "./types.js"
import { extractText } from "./message.js"

/**
 * 将 OneBot 事件映射为 Dian V2 统一 BotEvent
 *
 * meta_event 不会进入此函数（在 ws-client 层已过滤）
 */
export function mapOneBotEvent(
  raw: OneBotEvent,
  botId: string,
): BotEvent | undefined {
  switch (raw.post_type) {
    case "message":
      return mapMessageEvent(raw, botId)
    case "notice":
      return mapNoticeEvent(raw, botId)
    case "request":
      return mapRequestEvent(raw, botId)
    default:
      return undefined
  }
}

// ── 消息事件 ────────────────────────────────────────────────────────────────

function mapMessageEvent(
  raw: OneBotMessageEvent,
  botId: string,
): BotEvent {
  const subParts: string[] = [raw.post_type, raw.message_type]
  if (raw.sub_type && raw.sub_type !== "normal") {
    subParts.push(raw.sub_type)
  }

  return {
    eventId: buildEventId(botId, raw.message_id, raw.time),
    botId: BotId(botId),
    platform: "onebot",
    type: "message" as BotEventType,
    subtype: subParts.join("."),
    timestamp: raw.time,
    payload: {
      text: extractText(raw.message),
      userId: UserId(String(raw.user_id)),
      groupId: raw.group_id ? GroupId(String(raw.group_id)) : undefined,
      messageType: raw.message_type,
      messageId: MessageId(String(raw.message_id)),
      sender: mapSender(raw.sender),
    },
    raw,
  }
}

// ── 通知事件 ────────────────────────────────────────────────────────────────

function mapNoticeEvent(
  raw: OneBotNoticeEvent,
  botId: string,
): BotEvent {
  const subParts = [raw.post_type, raw.notice_type]
  if (raw.sub_type) subParts.push(raw.sub_type)

  return {
    eventId: EventId(`${botId}:notice:${raw.time}:${Math.random().toString(36).slice(2, 8)}`),
    botId: BotId(botId),
    platform: "onebot",
    type: "notice" as BotEventType,
    subtype: subParts.join("."),
    timestamp: raw.time,
    payload: {
      userId: UserId(String(raw.user_id)),
      groupId: raw.group_id ? GroupId(String(raw.group_id)) : undefined,
    },
    raw,
  }
}

// ── 请求事件 ────────────────────────────────────────────────────────────────

function mapRequestEvent(
  raw: OneBotRequestEvent,
  botId: string,
): BotEvent {
  const subParts: string[] = [raw.post_type, raw.request_type]
  if (raw.sub_type) subParts.push(raw.sub_type)

  return {
    eventId: EventId(`${botId}:request:${raw.time}:${Math.random().toString(36).slice(2, 8)}`),
    botId: BotId(botId),
    platform: "onebot",
    type: "request" as BotEventType,
    subtype: subParts.join("."),
    timestamp: raw.time,
    payload: {
      userId: UserId(String(raw.user_id)),
      groupId: raw.group_id ? GroupId(String(raw.group_id)) : undefined,
    },
    raw,
  }
}

// ── 工具函数 ────────────────────────────────────────────────────────────────

function buildEventId(
  botId: string,
  messageId: number,
  time: number,
): EventId {
  if (messageId) {
    return EventId(`${botId}:${messageId}`)
  }
  const rand = Math.random().toString(36).slice(2, 8)
  return EventId(`${botId}:${time}:${rand}`)
}

function mapSender(
  raw: OneBotMessageEvent["sender"],
): Sender {
  return {
    userId: UserId(String(raw.user_id)),
    nickname: raw.nickname,
    card: raw.card,
    role: raw.role as SenderRole | undefined,
  }
}
