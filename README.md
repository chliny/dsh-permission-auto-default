# dsh-permission-auto-default

每个**全新会话**直接以 DSH 的「自动审查」（Auto review）权限预设启动。

## 为什么需要它

DSH 的 `permissionPresets.defaultPreset` 只能取配置表里的预设。`auto` 是保留名，写进 `presets` 或 `defaultPreset` 会让 `dsh-permission-presets` 在加载时抛错，自动审查插件也只把 `auto` 注册成「仅限当前会话」的选项。所以「新会话默认自动审查」只能靠插件在会话创建后覆盖默认值，本项目就是那个插件。

## 它做什么

在 `agent/created` 事件里，对满足全部条件的 agent 调用 `ctx.permissionPresets.set(session, 'auto')`：

| 条件 | 取值 | 说明 |
| --- | --- | --- |
| `source` | `startup` | 只处理全新会话；`resume` / `clear` / `compact` 不动 |
| `session.header.isSeeded` | 非 `true` | 排除 fork 出来的已预置会话 |
| `session.header.origin` | 非 `subagent` | 排除子会话，保住委派固定写入的 `never` 审批策略 |

`dsh-permission-presets` 自己的初始化监听器用 `prepend: true` 注册，本插件注册在它之后，所以是在默认预设写完之后再覆盖，创建流程无需等待。

## 前置条件

必须启用 `@deepseek-ai/dsh-experimental-auto-review`。`auto` 只有在它存活时才出现在可选列表里；本插件检测不到 `auto` 时只打一条警告并保留原默认预设，不会让会话创建失败。

## 安装

在 DSH 的 **插件 → 添加插件** 里选择本目录，或：

```sh
dsh plugin --profile web add /path/to/dsh-permission-auto-default
```

安装后需要重启以加载新的 JavaScript 模块代次。

## 限制

- 只影响新会话，不改变已有的会话。
- 不弹出风险确认对话框：手动选择自动审查时客户端会要求确认「当前会话风险」，本插件自动切换时没有这一步。这就是把默认值改掉本身的代价。
- 每次工具调用会多一次审查模型请求，额外消耗 token，并可能误放行或误拒绝，这是自动审查本身的已知限制。
- 关闭 `@deepseek-ai/dsh-experimental-auto-review` 时，它会把存活的自动审查会话迁回 `danger-full-access`；本插件只负责新会话的起点。
