# dsh-permission-auto-default

每个**全新会话**直接以 DSH 的「自动审查」（Auto review）权限预设启动。

![新会话直接进入自动审查，恢复与委派的会话不在其中](docs/preview.svg)

## 介绍

启用 `@deepseek-ai/dsh-experimental-auto-review` 后，DSH 在会话里能选择`「自动审查」(auto)` 权限模型, 但无法配置为新会话的默认值.
本插件用于支持在每次新会话创建时把默认值切换到 `「自动审查」(auto)`，省去手动选择的步骤。
它只调整新会话的起始权限预设，不影响已有的会话，具体行为如下：

- 全新会话自动进入`「自动审查」(auto)`。
- fork 会话保持原来的选择。
- 子会话不处理，继续沿用运行时固定的 `never` 审批策略。
- 检测不到`「自动审查」(auto)` 权限类型时只打一条警告并保留原默认预设，不会让会话创建失败。
- 只影响新会话，不改变已有的会话。

## 前置条件

必须启用 `@deepseek-ai/dsh-experimental-auto-review`。

## 安装

在 DSH 的 **插件 → 添加插件** 里填入仓库地址 `https://github.com/chliny/dsh-permission-auto-default`，或：

```sh
dsh plugin --profile web add github:chliny/dsh-permission-auto-default
```

安装后需要重启以加载新的 JavaScript 模块代次。

## 限制

- 不弹出风险确认对话框：手动选择自动审查时客户端会要求确认「当前会话风险」，本插件自动切换时没有这一步。这就是把默认值改掉本身的代价。
- 每次工具调用会多一次审查模型请求，额外消耗 token，并可能误放行或误拒绝，这是自动审查本身的已知限制。
