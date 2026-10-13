# Claude 复核交接

建议交整个源码复核包，不只交 QUESTIONS.md。原文件没有规定必须等 T8，也没有规定某个阶段必须找 Claude；原 README（现 HANDOFF.md）只要求每完成一个任务查看 CHANGELOG.md 和 QUESTIONS.md。

## 必需材料

1. `AGENTS.md`、`docs/DESIGN.md`：核对实现边界和硬规则。
2. `docs/TASKS.md`、`docs/CHANGELOG.md`：核对逐任务结果、测试证据与未完成项。
3. `docs/QUESTIONS.md`：逐条确认 Q1 起的实际选择，重点看 Q8、Q9 的声音差异和 Q13 的交互取舍。
4. `docs/AUDIO_REVIEW.md`：保留未完成的人耳验收，不把自动测试当作试听结论。
5. `prototype/hum.html`：不可修改的原始参照。
6. `src/`、`tests/`（含截图）、`dev/`、`build/`、`public/`、`scripts/`，以及 package.json、锁文件、TypeScript/Vite/Vitest/Playwright 配置：审阅实际代码与可复跑证据。

源码压缩包包含这些文件和 README，不包含 node_modules、构建目录或临时测试报告。单文件体验版另行提供。

## 建议给 Claude 的指令

> 按 AGENTS.md → DESIGN.md → TASKS.md → 原型的优先级复核当前实现。先检查 TASKS 的已勾选项是否有真实证据，再检查 QUESTIONS 的选择是否符合产品意图，最后检查状态机、音频确定性与节点清理、导入安全、无障碍和离线缓存。对每项问题给出具体文件与行号、触发条件、影响和最小修正建议。保留不可修改的原型；不重新设计，不新增依赖，不以模型无法听音为理由编造主观试听结果。

## 当前证据边界

- 人耳试听已由用户明确授权从 T3 延到 T8，仍需用户实际比较七个声景并填写 AUDIO_REVIEW.md。
- 六个声音配方与原型的调用轨迹已核对；摇篮曲按 Q8 修正跳进。固定噪声和固定求和按 Q9 处理，不声称与原型的非确定噪声逐采样相同。
- 页面比较区分硬规则引起的样式替换、文档明确新增的功能和其余布局，不声称整个未经调整的原型逐像素相同。
- 系统集成验证包含 Chrome 原生媒体元数据、真实 WakeLockSentinel，以及动作与中断分支测试。没有实体手机锁屏、真实来电或物理振动证据。
