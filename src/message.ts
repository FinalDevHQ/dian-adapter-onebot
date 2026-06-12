// ---------------------------------------------------------------------------
// 消息段处理 — 从 OneBot 消息段提取文本
// ---------------------------------------------------------------------------

import type { OneBotMessageSegment } from "./types.js"

/**
 * 从 OneBot 消息段数组中提取纯文本
 *
 * @example
 * extractText([
 *   { type: "text", data: { text: "Hello " } },
 *   { type: "at", data: { qq: "10001" } },
 *   { type: "text", data: { text: " world" } },
 * ])
 * // => "Hello  world"
 */
export function extractText(
  message: OneBotMessageSegment[] | string,
): string {
  if (typeof message === "string") return message

  const parts: string[] = []
  for (const seg of message) {
    switch (seg.type) {
      case "text":
        parts.push(String(seg.data.text ?? ""))
        break
      case "at":
        parts.push(`[CQ:at,qq=${seg.data.qq}]`)
        break
      case "reply":
        parts.push(`[CQ:reply,id=${seg.data.id}]`)
        break
      // 其他段类型（image/face/forward 等）不提取文本
    }
  }
  return parts.join("")
}

/**
 * 将纯文本字符串转为消息段数组
 */
export function textToSegments(text: string): OneBotMessageSegment[] {
  return [{ type: "text", data: { text } }]
}

/**
 * 判断消息是否包含 at 某用户
 */
export function isAt(
  message: OneBotMessageSegment[] | string,
  userId: string,
): boolean {
  if (typeof message === "string") {
    return message.includes(`[CQ:at,qq=${userId}]`)
  }
  return message.some(
    (seg) => seg.type === "at" && String(seg.data.qq) === userId,
  )
}

/**
 * 获取消息中的 reply 消息 ID
 */
export function getReplyId(
  message: OneBotMessageSegment[] | string,
): string | undefined {
  if (typeof message === "string") {
    const match = message.match(/\[CQ:reply,id=(\d+)\]/)
    return match?.[1]
  }
  const replySeg = message.find((seg) => seg.type === "reply")
  return replySeg ? String(replySeg.data.id) : undefined
}
