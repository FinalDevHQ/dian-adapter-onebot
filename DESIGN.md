# @dian/adapter-onebot 设计文档

## 概述

OneBot v11 协议适配器，连接 NapCat、LLOneBot、Snowluma 等协议实现。

## 依赖

```json
{
  "@myfinal/dian-shared": "^0.1.0",
  "@myfinal/dian-logger": "^0.1.0"
}
```

## 架构

```
createOneBotAdapter(config) → OneBotAdapter
  ├── OneBotWsClient      # 事件入口（正向 WebSocket）
  └── OneBotHttpClient     # 动作出口（HTTP API）
```

## 文件结构

```
src/
├── index.ts              # 导出 createOneBotAdapter + 类型
├── types.ts              # OneBot v11 原始事件/动作类型
├── adapter.ts            # 主适配器（生命周期管理）
├── ws-client.ts          # 正向 WebSocket 客户端
├── http-client.ts        # HTTP API 客户端
├── event-mapper.ts       # OneBotEvent → BotEvent 映射
└── message.ts            # 消息段处理（text/at/reply/image）
```

## 连接模式

| 模式 | 说明 |
|---|---|
| `hybrid` | **推荐** — WS 接收事件 + HTTP 发送动作 |
| `ws` | 仅 WS（事件 + 动作都走 WS，需要 echo 回调） |
| `http` | 仅 HTTP（轮询事件，不推荐） |

## 配置格式

```yaml
botId: my-bot
enabled: true
platform: onebot
mode: hybrid

ws:
  url: ws://127.0.0.1:6700/
  accessToken: ""
  heartbeatIntervalMs: 30000
  reconnectIntervalMs: 5000

http:
  baseUrl: http://127.0.0.1:5700/
  accessToken: ""
  timeoutMs: 5000
```

## 事件映射

OneBot v11 → Dian V2 BotEvent：

| OneBot post_type | BotEvent.type | BotEvent.subtype 示例 |
|---|---|---|
| `message` | `message` | `message.group`, `message.private` |
| `notice` | `notice` | `notice.group_increase`, `notice.friend_add` |
| `request` | `request` | `request.friend`, `request.group` |
| `meta_event` | 跳过 | 心跳/生命周期不转发 |

### 字段映射

| BotEvent 字段 | 来源 |
|---|---|
| `eventId` | `{botId}:{message_id}` 或 `{botId}:{time}:{random}` |
| `botId` | 配置中的 `botId` |
| `platform` | `"onebot"` |
| `type` | `post_type` |
| `subtype` | `{post_type}.{message_type/notice_type/request_type}` |
| `timestamp` | `time` 字段（秒级） |
| `payload.text` | 从 message 段提取纯文本 |
| `payload.userId` | `user_id` 转字符串 |
| `payload.groupId` | `group_id` 转字符串 |
| `payload.messageId` | `message_id` 转字符串 |
| `payload.messageType` | `message_type`（private/group） |
| `payload.sender` | 从 `sender` 对象映射 |
| `raw` | 原始 OneBot 事件对象 |

## 动作 API

通过 `adapter.sendAction(action, params)` 调用：

```ts
// 发送群消息
await adapter.sendAction("send_group_msg", {
  group_id: 123456,
  message: "Hello!"
})

// 禁言
await adapter.sendAction("set_group_ban", {
  group_id: 123456,
  user_id: 789,
  duration: 60
})
```

### 常用动作

| 动作 | 参数 | 说明 |
|---|---|---|
| `send_private_msg` | `user_id, message` | 私聊消息 |
| `send_group_msg` | `group_id, message` | 群消息 |
| `send_msg` | `message_type?, user_id?, group_id?, message` | 自动判断类型 |
| `delete_msg` | `message_id` | 撤回消息 |
| `get_login_info` | — | 获取登录信息 |
| `get_friend_list` | — | 好友列表 |
| `get_group_list` | — | 群列表 |
| `get_group_info` | `group_id` | 群信息 |
| `set_group_kick` | `group_id, user_id` | 踢人 |
| `set_group_ban` | `group_id, user_id, duration` | 禁言 |
| `set_group_whole_ban` | `group_id, enable` | 全员禁言 |
| `set_friend_add_request` | `flag, approve, remark` | 处理好友请求 |
| `set_group_add_request` | `flag, sub_type, approve, reason` | 处理入群请求 |

### 返回值

```ts
interface ActionResult<T = unknown> {
  ok: boolean
  status: "ok" | "failed" | "timeout"
  retcode?: number
  message?: string
  data?: T
}
```

## 消息段支持

### 接收（OneBot → Dian）

从 `message` 数组提取文本：

| 段类型 | 提取方式 |
|---|---|
| `text` | 直接拼接 |
| `at` | 转为 `[CQ:at,qq=XXX]` |
| `reply` | 转为 `[CQ:reply,id=XXX]` |
| 其他 | 跳过（保留 raw） |

### 发送（Dian → OneBot）

`message` 参数支持：
- `string` — 纯文本（自动转为 `[{type: "text", data: {text}}]`）
- `MessageSegment[]` — 结构化消息段

## 生命周期

```
adapter.connect()
  → wsClient.connect()     # 建立 WS 连接
  → 注册 message 处理器    # 收到事件 → 映射 → 回调
  → 心跳保活               # 每 30s 发 WS ping

adapter.sendAction(action, params)
  → httpClient.post(action, params)  # HTTP POST
  → 返回 ActionResult

adapter.disconnect()
  → wsClient.close()       # 关闭 WS
  → httpClient.abort()     # 终止进行中的请求
```

## 错误处理

| 场景 | 行为 |
|---|---|
| WS 连接失败 | 自动重连（固定间隔 5s） |
| WS 断开 | 自动重连 |
| HTTP 超时 | 返回 `{ ok: false, status: "timeout" }` |
| HTTP 业务错误 | 返回 `{ ok: false, status: "failed", retcode }` |
| HTTP 网络错误 | 重试 2 次（共 3 次），线性退避 300ms |
| JSON 解析失败 | 静默丢弃，不影响连接 |

## 工厂函数

```ts
import { createOneBotAdapter } from "@dian/adapter-onebot"

const adapter = createOneBotAdapter({
  botId: "my-bot",
  platform: "onebot",
  mode: "hybrid",
  ws: { url: "ws://127.0.0.1:6700/" },
  http: { baseUrl: "http://127.0.0.1:5700/" },
  logger: myLogger,
})

// 注册事件回调
adapter.onEvent(async (event) => {
  console.log(event.type, event.payload.text)
})

// 连接
await adapter.connect()

// 发送动作
const result = await adapter.sendAction("send_group_msg", {
  group_id: 123,
  message: "Hello!"
})

// 断开
await adapter.disconnect()
```

## 多 Bot 支持

每个 adapter 实例对应一个 Bot 连接。DianServer 可同时管理多个 adapter：

```ts
const bots = [
  createOneBotAdapter({ botId: "bot-1", ... }),
  createOneBotAdapter({ botId: "bot-2", ... }),
]

for (const bot of bots) {
  bot.onEvent(handleEvent)
  await bot.connect()
}
```

## 兼容性

| 协议实现 | 兼容性 |
|---|---|
| NapCat | ✅ 完全兼容 |
| LLOneBot | ✅ 完全兼容 |
| Snowluma | ✅ 完全兼容 |
| go-cqhttp | ✅ 兼容（已停更） |
| Lagrange | ✅ 兼容 |

所有实现均遵循 OneBot v11 标准，适配器无需特殊处理。

## 后续扩展

- [ ] 反向 WebSocket 支持
- [ ] HTTP POST 回调（webhook）事件入口
- [ ] 消息段完整支持（image/face/forward/music 等发送）
- [ ] 速率限制与队列
- [ ] 多 Bot 实例管理器
