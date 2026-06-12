# @dian/adapter-onebot

OneBot v11 协议适配器，用于 Dian V2 模块化 Bot 框架。

兼容 NapCat、LLOneBot、Snowluma、go-cqhttp、Lagrange 等协议实现。

## 安装

```bash
npm install @dian/adapter-onebot
```

## 使用

```ts
import { createOneBotAdapter } from "@dian/adapter-onebot"
import { Logger } from "@myfinal/dian-logger"

const logger = new Logger("onebot", { level: "info", pretty: true })

const adapter = createOneBotAdapter({
  botId: "my-bot",
  mode: "hybrid",          // ws | http | hybrid
  ws: {
    url: "ws://127.0.0.1:6700/",
    accessToken: "",
    heartbeatIntervalMs: 30000,
    reconnectIntervalMs: 5000,
  },
  http: {
    baseUrl: "http://127.0.0.1:5700/",
    accessToken: "",
    timeoutMs: 5000,
  },
  logger,
})

// 注册事件回调
adapter.onEvent(async (event) => {
  if (event.type === "message") {
    console.log(`[${event.payload.messageType}] ${event.payload.text}`)
  }
})

// 启动连接
await adapter.connect()

// 发送消息
await adapter.sendAction("send_group_msg", {
  group_id: 123456,
  message: "Hello!",
})

// 断开连接
adapter.disconnect()
```

## 连接模式

| 模式 | 事件接收 | 动作发送 | 推荐场景 |
|---|---|---|---|
| `hybrid` | WebSocket | HTTP | 默认，推荐 |
| `ws` | WebSocket | WebSocket | HTTP 端口被禁用时 |
| `http` | 不支持 | HTTP | 仅需发送动作时 |

## API

### `createOneBotAdapter(config)`

创建适配器实例，返回 `OneBotAdapter` 对象。

### `adapter.onEvent(callback)`

注册事件回调。每次收到 OneBot 事件时触发。

事件为统一的 `BotEvent` 类型：

```ts
interface BotEvent {
  eventId: EventId       // 幂等 ID
  botId: BotId           // 机器人标识
  platform: "onebot"
  type: BotEventType     // message | notice | request
  subtype: string        // 如 message.group, notice.group_increase
  timestamp: number      // Unix 秒级时间戳
  payload: EventPayload  // 结构化载荷
  raw: unknown           // 原始 OneBot 事件
}
```

### `adapter.sendAction(action, params)`

调用 OneBot v11 HTTP API。返回 `ActionResult`：

```ts
interface ActionResult {
  ok: boolean            // 是否成功
  status: "ok" | "failed" | "timeout"
  retcode?: number       // OneBot 返回码
  message?: string       // 错误描述
  data?: unknown         // 返回数据
}
```

### `adapter.connect()`

建立 WebSocket 连接。连接失败时自动重试（固定间隔 5s）。

### `adapter.disconnect()`

断开 WebSocket 连接并清理资源。

## 事件映射

| OneBot post_type | BotEvent.type | BotEvent.subtype |
|---|---|---|
| `message` | `message` | `message.group`, `message.private` |
| `notice` | `notice` | `notice.group_increase`, `notice.friend_add` |
| `request` | `request` | `request.friend`, `request.group` |
| `meta_event` | — | 心跳/生命周期不转发 |

## 开发

```bash
# 安装依赖
npm install

# 构建
npm run build

# 监听模式
npm run dev
```

## 许可证

MIT
