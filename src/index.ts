// ---------------------------------------------------------------------------
// @dian/adapter-onebot — OneBot v11 协议适配器
// ---------------------------------------------------------------------------

export { createOneBotAdapter } from "./adapter.js"
export type { OneBotAdapter, EventCallback } from "./adapter.js"

export type {
  OneBotAdapterConfig,
  OneBotEvent,
  OneBotMessageEvent,
  OneBotNoticeEvent,
  OneBotRequestEvent,
  OneBotMetaEvent,
  OneBotMessageSegment,
  OneBotSender,
} from "./types.js"

export { extractText, textToSegments, isAt, getReplyId } from "./message.js"
export { mapOneBotEvent } from "./event-mapper.js"
