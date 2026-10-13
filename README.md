# hum 交接包

一个实时合成声景的 Web 应用。设计和原型已经完成，接下来由 Codex 按文档实现成正式工程。

## 里面有什么

| 文件 | 给谁看 | 内容 |
|---|---|---|
| `AGENTS.md` | Codex（会自动读取） | 必须遵守的规则：红线、视觉、音频、无障碍、性能、代码规范、依赖白名单、完成定义 |
| `docs/DESIGN.md` | Codex 和设计方 | 完整设计方案：产品定义、信息架构、视觉系统、组件、逐页设计、交互状态机、音频和视觉引擎、数据模型、目标代码结构、文案表 |
| `docs/TASKS.md` | Codex | 8 个按顺序执行的任务，每个都有步骤和验收清单 |
| `docs/QUESTIONS.md` | Codex 写，你来答 | 实现中遇到文档没写清楚的地方 |
| `docs/CHANGELOG.md` | Codex 写 | 每个任务完成后的记录 |
| `prototype/hum.html` | 所有人 | 可运行的原型，双击即可在浏览器打开（需要联网加载字体） |

## 怎么交给 Codex

1. 把整个文件夹放进一个新的 git 仓库，提交一次。
2. 在这个仓库里打开 Codex，第一条消息发下面这段：

```
先完整阅读 AGENTS.md、docs/DESIGN.md、docs/TASKS.md，并在浏览器里打开 prototype/hum.html 把每个页面和抽屉都点一遍。
然后从 T1 开始，严格按 docs/TASKS.md 的顺序一个任务一个任务完成。
每个任务完成时：验收清单全部打勾、npm run check 通过、在 docs/CHANGELOG.md 追加记录。
遇到文档没写清楚的地方，写进 docs/QUESTIONS.md，选最接近原型的做法继续，不要停下来问我。
现在开始 T1。
```

3. 每完成一个任务，看一眼 `docs/CHANGELOG.md` 和 `docs/QUESTIONS.md`。需要改决定的，直接在 QUESTIONS.md 里回复，然后让 Codex 继续下一个任务。

## 改设计时

改 `docs/DESIGN.md`，并在 `docs/CHANGELOG.md` 里写一行「设计变更：…」，再让 Codex 按新文档调整。不要只在聊天里告诉它，文档才是唯一的依据。
