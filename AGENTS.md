# AGENTS.md — hum 项目给 Codex 的工作规则

你是这个项目的**实现者**。产品、交互、视觉、声音的设计已经定好，写在 `docs/DESIGN.md` 里，原型在 `prototype/hum.html`。你的工作是把原型变成结构清楚、经过测试的工程，并补完 `docs/TASKS.md` 里列出的功能。**不要重新设计。**

本文件里的规则是硬规则。和其他文档冲突时，优先级：

1. 本文件 `AGENTS.md`
2. `docs/DESIGN.md`
3. `docs/TASKS.md`
4. `prototype/hum.html`（文档没写到的视觉和交互细节，照原型做）

---

## 1. 开工前必读（按顺序）

1. 本文件全文。
2. `docs/DESIGN.md` 全文。尤其是 §4 视觉系统、§7 交互逻辑、§8 音频引擎、§11 代码结构。
3. `docs/TASKS.md` 里你要做的那个任务。
4. `prototype/hum.html`：在浏览器里打开，把每个页面、每个抽屉都点一遍，听每个声景至少 30 秒。

## 2. 工作方式

- **按 TASKS.md 的顺序一个任务一个任务做**：T1 → T10 → T11 → T12 → T15 → T14（T13 已完成）。前一个任务的验收没全部通过，不开始下一个。例外：T12 可以在 T11 之前做；T14 只依赖 T11。
- 每个任务开始前，在 `docs/CHANGELOG.md` 末尾写一行「开始 Tn」；结束时写完成记录（格式见 §14）。
- **遇到文档没说清楚的地方：** 不要停下来等人。把问题写进 `docs/QUESTIONS.md`（格式见 §14），选一个**最保守、最接近原型**的做法继续，并在代码里留 `// QUESTION(Qn): ...` 注释。
- **不确定某个视觉细节：** 打开原型对照。原型里怎么做就怎么做。
- 完成任务的定义见 §15。

## 3. 红线（任何情况下都不准做）

1. **不准使用 Endel 的任何资产或名称**：名字、Logo、图标、插画、截图、声景名（AI Lullaby、Wiggly Wisdom 等）、音频。我们自己的对应物是「摇篮曲 Cradle」和「扭扭 Wobble」。代码、注释、文案、测试数据里都不能出现 Endel 的资产；`docs/DESIGN.md §1.3` 里作为参考说明的提及除外。这包括从它安装包里提取的音频和配置、录下的它的播放输出。也不准照搬它的标志性旋律和提示音的音高。
2. **不准加入音频文件或采样，下面三处除外：** `public/audio/` 里按 `DESIGN.md §8.12` 登记的 CC0、CC BY（必须在「设置 → 关于 → 声音素材」里署名）或自录的自然声；`dev/sleep-reference/rec/` 里设计方给的两段录音（和 `public/audio/sleep-*.mp3` 是同一份文件，参考实现用）；晨钟的六个文件（`public/audio/temple-*.m4a`，`DESIGN.md §8.15`：钟、两种鸟声、檐铃是登记过的录音，两段早课是本项目用 `dev/temple-chant/` 离线合成的诵经）。乐器、旋律、噪声床都由 Web Audio 实时合成。不准有人声录音（包括 TTS 生成的语音）、音乐录音或任何商业来源的音频；来源核对不了的文件不准用，文件名不算来源。
3. **不准引入 UI 框架**（React、Vue、Svelte、Preact、Lit 等）和手势库、动画库、状态管理库。用原生 DOM + TypeScript。
4. **不准在运行时请求任何网络资源**，Google Fonts 除外。不准加统计、埋点、错误上报、CDN 脚本。
5. **不准新增运行时依赖。** 开发依赖只能用 §11 白名单里的。
6. **不准修改 `prototype/hum.html`。** 它是参照物。
7. **不准改设计 token 的值**，不准新增颜色。确实需要时，先写 QUESTIONS.md，用最接近的已有 token。
8. **不准做浅色主题**，不准跟随系统切换浅色。
9. **不准用 `alert()` `confirm()` `prompt()` 和 `window.print()`。** 需要确认的操作在页面里原地展开确认按钮（参考设置页「清除本地数据」）。
10. **不准新增 localStorage / sessionStorage 键。** 只有 `hum:v1` 和 `hum:splash`。数据结构变更走 `migrate()`。
11. **不准在声音配方里用 `Math.random()`。** 只能用模块的种子随机 `M.rand()`。引擎里的噪声缓冲和混响脉冲也要用可注入的种子随机（见 §6）。
12. **不准宣称疗效。** 不写「提升专注力」「治疗失眠」「科学证明」这类话。
13. **不准删除或重排 `WISDOM` 数组已有的项**（收藏按下标存）。只能在末尾追加。
14. **不准在没有用户手势的情况下创建 AudioContext**（要求瞬时用户激活）。恢复只要求页面曾经有过用户激活：锁屏、通知栏、耳机按键的「播放」属于用户操作（见 §6）。

## 4. 视觉规则

- 颜色只用 `src/styles/tokens.css` 里的 CSS 变量。组件 CSS 里不准出现 `#xxx`、`rgb()`、`rgba()` 字面量。唯一例外：Canvas 绘制用的 `FG` 常量，必须和 `--fg` 相等，并在 `visual/renderer.ts` 顶部注释说明。
- 字号只用 `DESIGN.md §4.2` 的阶梯；字体栈不准删回退项。
- 线宽：分隔线 1px，图标 1.5，Canvas 主线 1.5–1.6、辅助线 1。
- 声景图标遵守 64 网格、外圈 r30.5、内容在 36×36 安全区（`DESIGN.md §4.4`）。新图标先画在原型同样的网格里。
- 可点区域 ≥ 40×40px。主播放按钮 54–60px。
- 动效时长和缓动只用 `--t-press` `--t-state` `--t-sheet` `--t-layer` 和 `--ease`。
- 必须支持「减少动效」（`DESIGN.md §4.7`）：`.rm` 类关掉 CSS 动效，Canvas 时间流速 × 0.3。
- 布局：手机优先，390×844 为基准，内容列最大宽 520px，侧边距 16px。页面任何宽度都不准出现横向滚动条（转盘、圆盘行、场景行这些横向滚动容器除外，它们自己滚）。
- 安全区：固定在顶部或底部的元素自己加 `env(safe-area-inset-*)`。
- **像素一致性：** T5 完成时，每个页面在 390×844 下的截图和原型对比，布局位置偏差不超过 4px，颜色和字号完全一致。

## 5. 文案规则

- 所有界面文字放在 `src/content/copy.ts`（声景描述、场景、小道理放在各自的 content 文件）。组件里不准硬编码中文。
- 语气按 `DESIGN.md §4.8`：短句、主动语态、不用感叹号、不用 emoji、不道歉。
- 中文标点全角，引号用「」。数字和单位之间空一格：「25 分钟」「10 Hz」「66 BPM」。
- 英文只出现在等宽小标签里。
- toast 写结果（「已复制到剪贴板」），按钮写动作（「复制」）。错误说清楚怎么办（「声音被系统打断了，点播放继续」）。

## 6. 音频规则

- 信号流、分层、增益预算、调度器按 `DESIGN.md §8` 实现，**不准改动已有配方的声音参数**（根音候选、BPM、电平、概率、包络）。例外只有：所有模块的噪声床按 §8.14 换成随机片段播放，滤波、电平、LFO 参数不变（T11）；恢复、放松的环境声按 §8.12 换成实录（T12）；睡眠按 `DESIGN.md §8.11` 整体替换成 v10（T15）；专注、深度专注、摇篮曲按 §8.14 去掉噪声床，深度专注改用单正弦 pad；晨钟按 §8.15 实现。
- **确定性：** 同一个 `(声景, 种子, 时段, 偏置, 音质)` 必须产生完全相同的音符序列。实现方式：
  - 配方内只用 `M.rand()`；
  - 噪声缓冲用固定种子生成：T11 起白 11、粉 12、棕 13，各 13 秒（T11 之前是 1 / 2 / 3、6 秒），左右声道再各加 100；噪声床的片段随机数用独立子流，不消费 `M.rand()`（DESIGN §8.14）；
  - 睡眠 v10 打开「有序调度」（DESIGN §8.4）：每个序列自己的随机流、跨序列按时间先后执行。其他模块不打开。**睡眠的序列注册顺序必须和参考实现完全一致**（包括有录音时不出声的合成浪序列、每个素材播放器和噪声床自己的序列），否则同一编号的前景会变；
  - 混响脉冲用固定种子 4；
  - 引擎构造函数接受一个可选的 `BaseAudioContext`（测试时传 `OfflineAudioContext`）。
- **无爆音：** 正在发声的 AudioParam 只能用 `linearRampToValueAtTime` / `exponentialRampToValueAtTime` / `setTargetAtTime` / `setValueCurveAtTime` 改，时长 ≥ 10ms。只有节点刚创建、还没开始发声时才能直接写 `.value`。指数 ramp 的目标用 0.0001，不用 0。
- **不准重接正在发声的连线：** 声部直接 connect 到所属层的增益（普通扇入）。播放中只允许新增连接、断开已经结束的声部或整个已停止的模块；不准为了固定求和顺序等目的断开再重接正在发声的节点（复核 F1）。
- **每个发声函数必须声明所属层**（`amb` `harm` `mel` `bass`）。
- **新写的持续声部不准让基音、二次谐波失谐**：这两部分由一个音高绝对准的「芯」承担；要合唱感，只能在三次谐波以上用失谐（先过 2.6 × 基频的 4 阶高通，DESIGN §8.13）。两条等幅、只差几音分的振荡器会周期性抵消，听起来是几秒一次的断点。已有模块的 pad 先不改（T14 只测量）。
- **低于 1 Hz 的滤波用 `IIRFilterNode`**，不用 `BiquadFilterNode`（双二阶在这么低的频率上会因为舍入失效，DESIGN §8.11）。
- 一个模块所有声部峰值相加 ≤ 0.35（进压缩器前；睡眠 v10 有实录素材，改用 TASKS T15 的离线测量）。离线渲染 8 秒的峰值 ≤ 0.89（约 -1 dBFS），RMS ≥ 0.003（不是静音），没有 NaN。
- 调度：只用提前量调度（1.2 秒窗口、120ms 间隔）。不准用 `setTimeout` 直接触发音符。
- 清理：模块停止后必须清掉所有 interval、停止所有常驻节点、断开总增益。切换 50 次后，`AudioContext` 上挂着的活跃振荡器数要回到单个模块的水平（≤ 64；睡眠 v10 标准模式 ≤ 110，DESIGN §8.10）。
- AudioContext 只在瞬时用户激活里创建（`navigator.userActivation.isActive`）；resume 只要求 `navigator.userActivation.hasBeenActive`；属性不存在时不检查。创建时设置 `navigator.audioSession.type = 'playback'`（存在时）。

## 7. 画面规则

- Canvas 只用一种颜色 `FG`，用透明度做层次；不准用 `shadowBlur`、滤镜、渐变色（背景径向光除外）。
- 所有尺寸用 `R = min(宽, 高) × 0.4` 的倍数，任何长宽比都不出界。
- 只在播放器打开且页面可见时跑 rAF。
- DPR 上限 2。每帧路径点 ≤ 1200。
- 涟漪事件来自音频引擎（`DESIGN.md §9.2`），视觉层不准自己造假涟漪。

## 8. 无障碍规则

- 所有图标按钮有 `aria-label`（中文）。装饰性 SVG 加 `aria-hidden="true"`。
- 选中态用 `aria-pressed` / `aria-current` / `aria-checked` / `aria-expanded`，跟原型一致。
- 播放器和抽屉打开时，下层设 `inert`；抽屉打开时焦点移到第一个可操作元素；关闭后焦点回到触发它的按钮。
- `:focus-visible` 必须可见（原型样式）。
- 所有功能都能只用键盘完成（Tab、Enter、空格、Esc、方向键）。
- 文字对比度：正文 ≥ 4.5:1。`--faint` 不准用在需要阅读的文字上。
- toast 区域 `role="status" aria-live="polite"`。
- E2E 里跑 axe，不准有 serious / critical 级别问题。

## 9. 性能规则

- 首屏 JS ≤ 60 KB，CSS ≤ 15 KB，都按 gzip 计。
- 音频素材：单个 ≤ 2.4 MB，`public/audio/` 合计 ≤ 12.5 MB（2026-11-29 为晨钟从 9.5 MB 提高）；不进首屏，第一次用到时才下载；解码后的缓冲同时最多 3 个（睡眠要 2 个；只有晨钟可以到 6 个，它同时要 5 个）。
- 中端手机播放中主线程占用 < 15%；Canvas 稳定 60fps（桌面 Chrome 性能面板验证）。
- 噪声缓冲、混响脉冲只生成一次。
- 存储写入防抖 400ms；播放统计每 10 秒写一次。
- 不准在每秒的 tick 里重建整页 DOM；只更新变化的文字节点（原型里 `homeLive()` 先比较再写，照这个思路）。

## 10. 代码规范

- TypeScript `strict: true`。不准用 `any`；确实需要时用 `unknown` 再收窄，或写 `// eslint-disable-next-line` 级别的注释说明原因。
- 一个文件不超过 300 行；超过就拆。
- 纯函数（theory、rng、phase、intent、bias、lullaby、store 的序列化）不准碰 DOM 和 Web Audio，必须有单元测试。
- 模块边界按 `DESIGN.md §11`：`audio/` 不 import `ui/` `app/`；`ui/` 不直接调 Web Audio。
- 事件处理沿用原型的 `data-act` 委托模式：元素上写 `data-act="xxx"`，`ui/dom.ts` 里一个表分发。
- 拼 HTML 字符串时，任何来自用户输入的内容（问句输入、导入的 JSON）必须转义，或者用 `textContent`。
- 命名：文件 kebab-case，类型 PascalCase，函数和变量 camelCase，CSS 类沿用原型。
- 代码注释用英文；界面文字用中文且只放在 content 目录。
- 不准留 `console.log`。调试输出用 `import.meta.env.DEV` 包住。
- 不准有被注释掉的大段旧代码。

## 11. 依赖白名单（全部是 devDependencies，版本写死，不用 ^ ~）

| 包 | 版本 |
|---|---|
| vite | 5.4.10 |
| typescript | 5.6.3 |
| vitest | 2.1.4 |
| @vitest/coverage-v8 | 2.1.4 |
| @playwright/test | 1.48.2 |
| @axe-core/playwright | 4.10.0 |
| vite-plugin-singlefile | 2.0.3 |
| prettier | 3.3.3 |

某个版本装不上时，换成能装上的最接近的版本，并记在 QUESTIONS.md。不准加白名单以外的包。

处理音频素材可以用系统里的 `ffmpeg`（外部工具，不进 package.json，不提交二进制），版本号写进 `public/audio/LICENSES.md`。

## 12. 命令

`package.json` 里必须有：

| 命令 | 作用 |
|---|---|
| `npm run dev` | 本地开发 |
| `npm run build` | 普通构建到 `dist/` |
| `npm run build:single` | 用 vite-plugin-singlefile 构建成一个自包含的 `dist-single/index.html` |
| `npm run test` | vitest 单元测试 |
| `npm run e2e` | playwright（冒烟流程、离线渲染检查、axe、截图） |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run format:check` | prettier 检查 |
| `npm run check` | typecheck + test + format:check，全部通过才算过 |

## 13. 测试要求

- 单元测试：`tests/unit/`，覆盖 theory、rng、phase、intent、bias、lullaby、store、scenes、timer。这些文件行覆盖率 ≥ 90%。
- 摇篮曲测试必须验证 `DESIGN.md §8.8` 末尾列的五条性质。
- 离线渲染测试（Playwright 里跑 `OfflineAudioContext`）：每个声景用种子 427 渲染 8 秒，验证峰值、RMS、无 NaN（§6）；同参数渲染两次，音符事件轨迹逐项相同，采样最大绝对差 ≤ 1e-6。睡眠在「注入解码好的录音」和「没有录音（合成替身）」两种情况下各测一次。
- 实时断音测试（Playwright 里跑实时 `AudioContext`，用 AudioWorklet 录制）：一条恒定正弦作为第一个声部，再以 120 声部/秒加入并结束无声短音，持续 20 秒，录到的静音块必须为 0。
- 晨钟：`tests/e2e/temple.spec.ts`（注入六个文件的离线渲染：8 秒检查、开场顺序和响度、满音量峰值、现场开关）；画面在 `visual.spec.ts` 单独查（没有原型可比）。
- 声音指标测试：离线指标移植自 `dev/sleep-reference/metrics.js`（T11），结构检查移植自 `checks.js`（T15）；睡眠 v10 按 TASKS T15 的指标表和结构检查测量；噪声床按 DESIGN §8.14 测重复和计时器停住时不断音；素材层按 T12、T15 测量响度对齐、交叉处无凹陷、缺素材时回退。
- E2E 冒烟：启动 → 引导 → 首页 → 点专注 → 播放器 → 换一段 → 收藏 → 定时 10 分钟 → 混音拖动 → 关闭 → 收藏页能看到条目 → 记录页 → 设置清除数据回到引导。
- 截图：390×844 和 1280×800 两种尺寸，每个页面和每个抽屉各一张，存到 `tests/e2e/__screenshots__/`。

## 14. 记录格式

`docs/CHANGELOG.md`，每个任务结束追加：

```
## Tn 任务名 — YYYY-MM-DD
- 做了：…
- 和文档不同的地方：…（没有就写「无」）
- 截图：tests/e2e/__screenshots__/…
- 遗留问题：Q3、Q5（没有就写「无」）
```

`docs/QUESTIONS.md`，每个问题：

```
## Qn 一句话问题
- 位置：文件和行号，或 DESIGN.md 章节
- 我的选择：…
- 理由：…
- 状态：待确认
```

## 15. 任务完成的定义

一个任务只有同时满足下面全部条件才算完成：

1. TASKS.md 里该任务的验收清单全部打勾（在 TASKS.md 里把 `- [ ]` 改成 `- [x]`）。
2. `npm run check` 通过；涉及界面或声音的任务 `npm run e2e` 也通过。
3. 该任务范围内没有残留的 `TODO(codex)`。
4. CHANGELOG 已追加记录；有疑问的已写进 QUESTIONS.md。
5. 没有违反本文件任何一条红线。
6. 没有改写验收条目原文。需要补充说明时，在该条目下方缩进写「说明：…」。

## 16. 提交

- 每个任务至少一个提交，大任务按子项拆成多个提交。
- 提交信息格式：`T3: port audio engine and recipes`（英文，任务号开头，一行说清楚做了什么）。
- 不准改写已推送的历史；不准提交 `dist/`、`dist-single/`、`node_modules/`、测试报告。
