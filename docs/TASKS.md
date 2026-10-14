# hum 任务单

按顺序做。每个任务的「验收」全部打勾才算完成（打勾方式：把 `- [ ]` 改成 `- [x]`）。规则见根目录 `AGENTS.md`，设计见 `docs/DESIGN.md`。

当前状态（2026-10-13）：T1–T10 验收清单全部勾选。T9 与 Q15 已获设计方接受；T10 的 111 项单元／契约测试、88 项浏览器测试及真实字体截图对照通过。实体手机验证仍未完成，HTTPS 部署状态见 `docs/DEPLOYMENT.md`。

2026-10-13 复核：结论、问题清单和 Q1–Q14 裁定见 `docs/REVIEW-2026-10-13.md`。新增 T9，完成前不对外发布。

| 任务 | 内容                   | 依赖 | 规模 |
| ---- | ---------------------- | ---- | ---- |
| T1   | 工程脚手架和设计 token | —    | 小   |
| T2   | 纯函数和单元测试       | T1   | 中   |
| T3   | 音频引擎迁移           | T2   | 大   |
| T4   | 视觉引擎迁移           | T3   | 中   |
| T5   | 界面迁移和小补充       | T4   | 大   |
| T6   | 交互逻辑补全           | T5   | 大   |
| T7   | 手势和系统集成         | T6   | 中   |
| T8   | 质量、测试和交付       | T7   | 中   |
| T9   | 复核修复               | T8   | 中   |
| T10  | T9 复核后的两处修正    | T9   | 小   |
| T11  | 睡眠 v2 与声部调色板   | T10  | 中   |
| T12  | 自然声素材层           | T11  | 中   |
| T13  | 开屏动效               | T10  | 小   |

---

## T1 工程脚手架和设计 token

**目标：** 一个能跑起来的空工程，样式 token 和原型完全一致。

**步骤：**

1. 按 `DESIGN.md §11` 建目录。`prototype/hum.html` 已经在了，不动它。
2. `package.json`：只装 `AGENTS.md §11` 白名单里的包，版本写死；加齐 `AGENTS.md §12` 的命令。
3. `tsconfig.json`：`strict: true`，`noUncheckedIndexedAccess: true`，`noImplicitOverride: true`。
4. `vite.config.ts`：普通构建；`build:single` 用 vite-plugin-singlefile 输出到 `dist-single/`。
5. 从原型的 `<style>` 里把 CSS 拆到 `src/styles/`：
   - `tokens.css`：`:root` 里全部变量，原样复制；
   - `base.css`：`*` 盒模型、`html/body`、`button`、`:focus-visible`、`[hidden]`、`.rm`；
   - `components.css`：`.round` `.pill` `.seg` `.btn` `.switch` `.chip` `.row` `.list` `.empty` `.tl` `.sheet*` `.toast` `.mix-row` `.face` 等；
   - `screens.css`：首页、子页、引导、启动页、迷你播放条、播放器。
6. `index.html`：Google Fonts 链接（和原型相同）、`<title>hum 声景</title>`、viewport 带 `viewport-fit=cover`。
7. `src/main.ts`：引入样式，渲染一个空的 `#app`。
8. 建 `docs/QUESTIONS.md`、`docs/CHANGELOG.md`（已有模板就沿用）。

**验收：**

- [x] `npm run dev` 打开是纯黑页面，没有控制台报错。
- [x] `npm run check` 通过。
- [x] `src/styles/` 里的 CSS 规则和原型逐条核对，组件 CSS 里没有颜色字面量。遵循更高优先级 AGENTS.md 的 24 项声明差异已逐项记录在 `tests/unit/style-exceptions.json` 和 Q1–Q3；其余选择器和声明一致，token 值全部一致。
- [x] `package.json` 依赖全部在白名单内且版本写死。
- [x] `npm run build:single` 产出单个 HTML 文件。

---

## T2 纯函数和单元测试

**目标：** 先把不依赖 DOM 和 Web Audio 的逻辑抽出来并测好，后面的迁移都踩在它上面。

**步骤：**

1. `audio/rng.ts`：`rng(seed)`（mulberry32，和原型完全一致）、`newSeed(avoid?: number[])`。
2. `audio/theory.ts`：`mtof`、`KEYS`、`SCALES`（maj、min）、`deg(scale, i)`。
3. `audio/phase.ts`：`phaseOf(date)`，返回 `DESIGN.md §8.6` 表格里的字段，含 `i`、`zh`、`line`、`greet`、`tempo`、`bright`；另加 `phaseById('morning' | …)`，供渐醒强制使用晨间参数。
4. `audio/lullaby.ts`：把原型 `RECIPES.cradle` 里的 `snap`、`phrase` 抽成纯函数 `makePhrase(rand, prog): Note[]` 和 `makeForm(rand)`；返回 `{ bar, off, dur, idx }[]`。
5. `audio/bias.ts`：`deriveBias(feedback, id, now): Bias`，按 `DESIGN.md §8.7` 实现（权重衰减、夹紧、mix 增量）。同文件导出 `seedPrefs(feedback, id)` 返回 `{ liked, avoided }`。
6. `app/intent.ts`：`matchIntent(q)`，返回 `{ kind: 'module', id } | { kind: 'scene', id } | { kind: 'fallback' }`，外加 `minutes?: number`。按 `DESIGN.md §7.9` 的顺序表，并实现「待补」部分：
   - 场景词优先：午睡 → nap、番茄 → pomo、睡前 → bed、冥想 → calm、哄睡 → baby；
   - 时长：`(\d+)\s*分钟`、`半小时` = 30、`(\d+)\s*小时` = 60×n、`一小时` = 60。
7. `app/store.ts`：`Store` 类型（`DESIGN.md §10`）、`defaults()`、`load(storage)`、`save(storage, store)`、`migrate(raw)`、`mixOf`、`minutesOn`、`streak`、`pruneStats(store, keepDays = 400)`、`capLists(store)`。`storage` 参数可注入（测试用内存实现）。
8. `content/`：`modules.ts`、`scenes.ts`、`wisdom.ts`、`copy.ts`，内容从原型和 `DESIGN.md §12` 搬。

**验收：**

- [x] `rng(427)` 前 5 个值和原型（在浏览器控制台里跑原型的 `rng`）完全一致，写成快照测试。
- [x] 摇篮曲：对种子 1–200 逐个生成，五条性质（`DESIGN.md §8.8` 末尾）全部成立。
- [x] `matchIntent` 至少 30 条用例，包括：「写代码」→ deep、「哄宝宝睡」→ cradle（不是 sleep）、「午睡 20 分钟」→ scene nap + 20、「读论文半小时」→ deep + 30、「随便」→ fallback。
- [x] `deriveBias`：无反馈 → 默认值；「太吵」×3 → mix.amb 在 −0.3 到 −0.15 之间；14 天前的反馈权重是今天的 1/4；结果永远在夹紧范围内。
- [x] `store`：损坏的 JSON、`v: 0`、缺字段、storage 抛异常，都能返回可用的默认值且不抛错。
- [x] 这些文件行覆盖率 ≥ 90%。

---

## T3 音频引擎迁移

**目标：** 和原型听起来一模一样的音频引擎，结构清楚、可测试、确定性。

**步骤：**

1. `audio/engine.ts`：构造函数 `createEngine({ context?: BaseAudioContext })`。主链路、压缩器、analyser、卷积混响（种子 4）、噪声缓冲（种子见 `AGENTS.md §6`）、`start(id, seed, opts)`、`pause(fade)`、`resume()`、`setVolume`、`setMix`、`setQuality`、`level()`、`now()`、`events`、`current`。
2. `audio/module.ts`：`ModuleCtx`，搬原型 `makeModule` 里的 `noise / drone / pad / pluck / boing / seq / fadeIn / stop / setMix`。每个发声函数带 `layer`。
3. `audio/recipes/*.ts`：7 个配方逐行搬，参数一个不改。签名改成 `(M, ph, bias)`，并把 bias 接上：
   - `density` 乘到每个 `M.rand() < p` 的 p 上（结果夹到 0–1）；
   - `tempo` 乘到 BPM；
   - `bright` 乘到 pad 截止频率和 focus 拨弦截止频率；
   - `bias.mix` 加到层默认增益（用户手动混音值优先，见 `DESIGN.md §8.7`）。
4. 摇篮曲配方改为调用 T2 的 `lullaby.ts`。
5. 省电模式按 `DESIGN.md §8.10`：混响 0、雨滴概率减半、pad 每音 1 个振荡器。
6. `start()` 的 `opts` 支持 `{ phaseOverride?: PhaseId, crossfade?: number, bias?: Bias }`（渐醒和午睡要用）。
7. 种子回避：`newSeed` 不生成 `avoided` 里的值；「换一段」30% 概率取 `liked` 某个值 ±50（夹到 1–9999）。

**验收：**

- [x] 离线渲染测试：7 个声景 × 种子 427 × 午后时段，各渲染 8 秒：峰值 ≤ 0.89、RMS ≥ 0.003、无 NaN；同参数渲染两次哈希相同。
- [x] 连续 `start()` 切换 50 次后，活跃振荡器 ≤ 64，interval 数量回到单模块水平（写一个调试计数器，只在 DEV 下启用）。
- [x] 切换、暂停、恢复、音量和混音拖动都没有爆音（离线渲染里检查相邻采样差值 ≤ 0.25）。
- [x] `audio/` 目录没有 import `ui/` 或 `app/`。

2026-10-13 用户明确授权：T3 的人耳试听集中到 T8 最终验收，先继续 T4–T8。该项已移至 T8；后续总体试听反馈与覆盖边界见 `docs/AUDIO_REVIEW.md`。

---

## T4 视觉引擎迁移

**目标：** 播放器中间的 7 个画面和涟漪，和原型一致。

**步骤：**

1. `visual/renderer.ts`：Canvas 尺寸（ResizeObserver、DPR ≤ 2）、rAF 循环、音量平滑、背景径向光、减少动效倍数。对外 `mount(canvas)`、`setScene(id)`、`start()`、`stop()`。
2. `visual/ripples.ts`：读引擎 `events` 画涟漪（`DESIGN.md §9.2`）。
3. `visual/scenes/*.ts`：7 个 draw 函数逐行搬。
4. 页面隐藏（`visibilitychange`）时停止，回来时如果播放器开着就继续。

**验收：**

- [x] 390×844 下每个声景播放 3 秒后的截图和原型同一时刻截图在视觉上一致（主题物位置、大小、线宽；Q10 的硬规则差异单独记录）。
- [x] 播放器关闭后 rAF 不再运行（Chrome CDP 性能指标及帧计数确认，页面隐藏同样停止）。
- [x] 桌面 Chrome 下 60fps 稳定，单帧脚本时间 < 4ms。
- [x] 减少动效开启后，画面速度变为 0.3 倍。

---

## T5 界面迁移和小补充

**目标：** 所有页面、播放器、抽屉迁移到组件化结构，和原型像素一致；补上几个小功能。

**步骤：**

1. `ui/dom.ts`：`$`、`$$`、`data-act` 事件委托、`data-input` 委托、`setInert()`、焦点归还。
2. `ui/icons.ts`：搬 `ICON`、`UI`、`FACE`、`brand()`。
3. `ui/components/`：每个组件一个返回 HTML 字符串（或元素）的函数，类名与原型一致。
4. `ui/screens/`：启动页、引导、首页、全部声景、收藏、记录、设置。
5. `ui/player-view.ts`、`ui/sheets/`：播放器和 5 个抽屉。
6. 状态更新拆细：每秒 tick 只更新状态行、迷你条、时钟、环形进度这些文字节点。
7. 小补充：
   - 收藏移除后 toast 带「撤销」按钮，5 秒内可恢复（toast 这种情况下允许点击，其余时候不拦截点击）；
   - 设置 → 数据 → 「导入数据」：页面内展开一个文本框，粘贴 JSON → 校验（用 `migrate`）→ 合并收藏和统计 → toast；
   - 快捷键 T（定时抽屉）、M（混音抽屉）；
   - 宽度 ≥ 900px 时，播放器底部显示一行等宽小字：「空格 播放/暂停 · ← → 切换 · R 换一段 · T 定时 · M 混音 · Esc 关闭」；
   - 抽屉关闭后焦点回到打开它的按钮。

**验收：**

- [x] 每个页面、每个抽屉在 390×844 下和原型截图对比：布局偏差 ≤ 4px，颜色和字号一致。对照排除 Q1–Q3、Q11 明确列出的硬规则替换和新增功能；未经替换的原型不宣称逐像素相同。
- [x] 1280×800 下所有页面居中、不拉伸、没有横向滚动。
- [x] 只用键盘能完成：进入播放器、切换声景、打开每个抽屉并操作、关闭。
- [x] 收藏撤销、导入数据、T/M 快捷键、桌面提示行可用。
- [x] 组件里没有硬编码中文，全部来自 `content/`。

---

## T6 交互逻辑补全

**目标：** 把 `DESIGN.md §7` 的状态机和规则完整实现。

**步骤：**

1. `app/player.ts`：状态机 `idle / playing / paused / fading / interrupted`（`DESIGN.md §7.1`），事件表（§7.2）。`fading` 中点播放 → 取消淡出、1.2s 淡回。
2. `app/timer.ts`：只算播放时间的定时（§7.3）、渐醒（§7.4）。用 `performance.now()` 差值计时，后台节流回来后能补偿，而不是简单每秒减 1。
3. `app/scenes.ts`：场景运行器（§7.5），包括：
   - 午睡最后一段用晨间参数（`phaseOverride: 'morning'`）；
   - 番茄钟「循环 4 轮」开关（放在场景抽屉里番茄钟那一行下方，默认关）：开启后 深度专注 25 → 放松 5 重复 4 次，第 4 轮的放松改为 15 分钟；状态行显示「第 2/4 轮」。
4. 问句：接入 T2 的 `matchIntent`，场景词开始场景，时长设定时。
5. 反馈：提交后写入 `feedback`，并更新 `seedPrefs`；下一次 `start()` 时传入 `deriveBias()` 的结果。反馈抽屉的引导语在已有偏置时改为「已根据你之前的反馈调整过」。
6. 屏幕常亮策略按 §7.7：睡眠、摇篮曲以及哄睡、睡前场景不申请。
7. 默认定时、定时结束方式、音质、减少动效、触感这些设置全部生效。

**验收：**

- [x] 单元测试：定时在暂停时不走；渐醒在剩 120 秒时触发且定时 < 5 分钟时不触发；场景在暂停时不走；手动切换声景退出场景；设定时退出场景；番茄钟 4 轮总时长 = 4×25 + 3×5 + 15 = 130 分钟。
- [x] 手动测试（时间可以在 DEV 下用 `?speed=60` 之类的调试开关加速，开关只在 DEV 存在）：午睡、番茄钟、哄睡完整跑完，toast 顺序正确，最后淡出。
- [x] 淡出过程中点播放能接回来，没有爆音。
- [x] 提交「音符太多」×3 后，同一声景新生成的一段，每分钟音符数明显减少（离线渲染统计 events 数量，下降 ≥ 15%）。
- [x] 「不喜欢」的种子不会再被「换一段」生成。

---

## T7 手势和系统集成

**目标：** 手机上用起来像个 App。

**步骤：**

1. `app/gestures.ts`：按 `DESIGN.md §7.6` 实现三种手势，用 Pointer Events，跟手位移和弹回。
2. `app/system.ts`：
   - Media Session（§7.7）：metadata、artwork（离屏 Canvas 画声景图标，512×512，白线黑底，生成一次缓存 data URL）、play / pause / nexttrack / previoustrack / stop；
   - `AudioContext` 的 `interrupted` 处理；
   - Wake Lock 申请、释放和回前台重新申请；
   - 触感：设置开启且浏览器支持时，播放/暂停、切换、收藏 `vibrate(8)`。
3. 页面回到前台时立即刷新时钟、状态行；计时补偿（T6 已做）在这里联调。

**验收：**

- [x] 手机（或 Chrome 设备模拟 + 触摸）上：左右滑切换声景，下拉关闭播放器，下拉关闭抽屉，误触率低（纵向滚动抽屉内容时不会关闭抽屉）。
- [x] 锁屏界面 / 系统媒体控制里能看到声景名和图标，能播放、暂停、换一段。已核对 Chrome 原生 Media Session 元数据及注册动作；手机系统锁屏外观未做实体设备目视验证。
- [x] 睡眠类声景播放时屏幕可以正常熄灭；专注类播放时屏幕常亮。Chrome 原生 WakeLockSentinel 的取得和释放已实测；实体手机的熄屏表现未目视验证。
- [x] 减少动效开启时，手势仍可用，弹回瞬时完成。

---

## T8 质量、测试和交付

**目标：** 可以交给别人用的版本。

**步骤：**

1. E2E 冒烟流程（`AGENTS.md §13`）。
2. axe 检查每个页面和抽屉。
3. 截图：390×844 和 1280×800，每个页面、每个抽屉、每个声景的播放器各一张。
4. 性能：记录首屏 JS/CSS 体积、播放中主线程占用（Chrome 性能面板，写进 CHANGELOG）。
5. 构建：`npm run build:single` 产物能直接双击打开使用（不依赖服务器）。
6. PWA（只用于 `npm run build` 的普通产物，single 版本不带）：`manifest.webmanifest`（名称 hum，背景和主题色 `#000000`，图标用品牌标志生成 192/512 PNG）+ 一个手写的 service worker，缓存应用壳，离线可打开。
7. 把根目录现有的 `README.md`（交接说明）原样移到 `docs/HANDOFF.md`，再重写 `README.md`：怎么运行、怎么构建、目录说明、致谢里说明界面风格受功能音乐 App 启发、所有声音为实时合成。

**验收：**

- [x] 人耳对比（由 T3 移入，2026-10-13 用户授权延期）：同一种子、同一时段，新引擎和原型在两个浏览器标签里逐个对比 7 个声景；结合 Q8、Q9 的已记录差异填写 `docs/AUDIO_REVIEW.md`，在 CHANGELOG 记录实际结论。

  2026-10-13 用户最终确认所有声景都已听过，结论为「没区别」。本项按用户实际试听反馈勾选，不把主观听感等同于原型与新引擎逐采样相同。

- [x] `npm run check` 和 `npm run e2e` 全部通过。
- [x] axe 无 serious / critical。
- [x] 首屏 JS（gzip）≤ 60 KB，CSS ≤ 15 KB（按 gzip 传输口径；原始 CSS 为 20.2 KB，该歧义及选择见 Q14）。
- [x] 断网后刷新普通构建版本，应用能打开并播放。
- [x] `dist-single/index.html` 双击打开可用。
- [x] 全仓库搜索不到 `Endel`、`AI Lullaby`、`Wiggly Wisdom`（`AGENTS.md`、`docs/DESIGN.md §1.3` 和本文件除外）。
- [x] 交付实现源码中的 `TODO(codex)` 都已清除（只读原型的四处原有标记及规则示例保留，见 Q14）；QUESTIONS.md 里每个问题都有「我的选择」。

---

## T9 复核修复

2026-10-13 已完成：13 项验收全部通过，证据见 CHANGELOG 与 VALIDATION。新增数值稳定性取舍 Q15 待设计方确认；实体设备项目独立记录在 DEVICE_CHECK.md。

**目标：** 修掉 `docs/REVIEW-2026-10-13.md` 列出的 F1–F9，并让测试覆盖实时播放路径。先读那份报告的第 3、4 节。

**步骤：**

0. 用 `npx prettier --write docs/TASKS.md docs/QUESTIONS.md docs/REVIEW-2026-10-13.md` 格式化本次复核新增的文档，单独提交一次（`T9: format review docs`）。
1. F1：删除 `src/audio/stable-sum.ts` 及其全部使用。声部输出直接 connect 到所属层的 dry / wet 增益；声部结束时只断开它自己创建的节点。离线和实时走同一条连接路径，NodePool 的 deferCleanup 只决定什么时候断开，不改变连接方式。
2. F1 测试：
   - 改写离线确定性测试：同参数两次渲染，音符事件轨迹逐项相同，采样最大绝对差 ≤ 1e-6，替换原来的哈希相等。
   - 新增实时断音回归测试：Playwright 打开实时 `AudioContext`，用 AudioWorklet 录制。先放一条 220 Hz、增益 0.5 的恒定正弦作为第一个声部，再通过引擎真实的声部接入路径，以 120 声部/秒加入并结束增益为 0 的短音（时长 0–0.4 秒随机），持续 20 秒。录制端第 200 块之后，RMS < 0.05 或没有输入通道的块都算静音块，必须为 0。
   - 先在 F1 修改前的提交上跑一次这个测试，确认它会失败，把静音块数写进 CHANGELOG。
3. F2：创建 AudioContext 时要求 `navigator.userActivation.isActive`；`resume()` 只要求 `navigator.userActivation.hasBeenActive`；两个属性不存在时都不检查。
4. F3：耳机测试音经自己的增益直接接 `destination`，音量 = 当前音量 × 2。`test()` 只在需要时唤醒 AudioContext，不改 master 增益、不改 `playing`；原本没在播放的，1.4 秒后重新 suspend。
5. F4：新增文案 `playFailed: '没能开始播放，再点一次播放试试'`。`play()`、`startScene()`、耳机测试的 catch 分支改用它；`audioFailed` 只留给 `interrupt()`。
6. Q3：启动页字标改回 46px（DESIGN §4.2 的 brand 一档）。
7. F5：触感只在播放/暂停、切换声景、收藏三类动作里调用，去掉全局按钮点击监听。
8. F6：摇篮曲伴奏（每小节第 2、3 拍）按 density 决定是否发声，概率 min(1, density)，用独立随机流 `rng(seed + 50000)`，不消费 `M.rand()`（DESIGN §8.7）。
9. F7：午睡场景不申请屏幕常亮。
10. F8：处于 `interrupted` 时，如果 AudioContext 自己变回 `running`，立刻 `pause(0.05)` 并保持 `interrupted`，等用户点播放。
11. F9：带时长开始场景时，带 `phaseOverride` 的段保持原时长，其余段按原比例分配剩余时间；总时长短于固定段时，所有段整体按比例缩放。
12. 更新 `docs/VALIDATION.md`（离线确定性口径、实时断音测试结果）和 `docs/CHANGELOG.md`。

**验收：**

- [x] 仓库里没有 `StableSum`；`src/audio/` 里每一处 `disconnect(` 都有一行注释说明它断开的是已结束的声部或已停止的整个模块。

  说明：实现与测试源码无该类及其引用；本验收条目、设计方复核报告和历史记录里的名称按原文保留。四层固定输出与和弦内部仅在发声前连接，详见 Q15。

- [x] 实时断音测试：在 F1 修改前的代码上失败（CHANGELOG 记录了静音块数），修改后 mobile、desktop 两个项目都是 0 个静音块。
- [x] 7 个声景离线渲染：峰值、RMS、无 NaN、相邻采样差仍满足 AGENTS §6；同参数两次渲染事件轨迹相同、采样差 ≤ 1e-6。
- [x] 7 个声景用种子 427、午后、无反馈时，事件轨迹与 T8 交付版本逐项相同（证明 F1、F6 没有改变声音内容）。
- [x] 单元测试：「曾有激活、当前无瞬时激活」时 resume 成功；「从未激活」时 resume 失败；没有瞬时激活时不能创建 AudioContext。
- [x] 浏览器测试：播放后暂停 → 重看引导 → 点左右测试，暂停中的声景不出声（录制端只有测试音），引擎 `playing` 保持 false。
- [x] 单元测试：非打断失败显示 `playFailed`，系统打断显示 `audioFailed`。
- [x] 启动页字标为 46px，截图已更新。
- [x] 单元测试：`vibrate` 只在播放/暂停、切换、收藏时被调用；点其他按钮不调用。
- [x] 摇篮曲提交三次「音符太多」后，离线 60 秒内伴奏音数量下降，旋律音数量和音高序列不变。
- [x] 单元测试：午睡场景 `shouldWakeLock` 为 false；`interrupted` 时收到 `running` 会静音并保持 `interrupted`。
- [x] 单元测试：「午睡 60 分钟」= 恢复 58 分钟 + 晨间专注 2 分钟；「番茄 50 分钟」= 深度专注 41.67 分钟 + 放松 8.33 分钟。
- [x] `npm run check` 和 `npm run e2e` 全部通过；CHANGELOG、VALIDATION 已更新。

---

## T10 T9 复核后的两处修正

**目标：** 修掉 `docs/REVIEW-2026-10-13-T9.md` 里的 F10、F11，然后进入实体手机验证。

**步骤：**

1. F10：`src/app/system.ts` 的 `engine.onState` 监听：
   - `interrupted`：当 `s.playback` 是 `playing` 或 `fading` 时，按打断处理（保持现状）。
   - `suspended`：只有 `app.engine.playing === true`（不是我们自己请求的暂停）时，才按打断处理。引擎自己的 `pause()` 会先把 `playing` 设为 false 再 suspend，以此区分。
   - `running` 且 `s.playback === 'interrupted'` 的处理保持不变。
2. F11：把 Google Fonts 样式表从 `index.html` 的 `<head>` 移出，改为 `main.ts` 启动后用脚本插入 `<link rel="stylesheet">`。两个 preconnect 保留。普通构建和单文件构建都要生效。
3. `docs/DEVICE_CHECK.md` 已加上 HTTPS 要求和第 8 项，Codex 不用改，只在 README 的运行说明里补一句「手机实测请用 HTTPS 部署地址」。
4. 更新 `docs/CHANGELOG.md` 和 `docs/VALIDATION.md`。

**验收：**

- [x] 单元测试：`fading` 中、`engine.playing` 为 false 时收到 `suspended`，不调用 `interrupt()`，不弹任何提示；之后状态正常变成 `paused`。
- [x] 单元测试：`playing` 中、`engine.playing` 为 true 时收到 `suspended` 或 `interrupted`，进入 `interrupted` 并提示 `audioFailed`。
- [x] 浏览器测试：用真实 AudioContext 跑 10 次「1 分钟定时 → 到点淡出」（可用 DEV 加速，但 8 秒淡出和 8.15 秒 suspend 必须是真实时间），10 次都只出现「定时到了，声音正在淡出」，没有出现 `audioFailed` 文案。
- [x] 浏览器测试：把 `fonts.googleapis.com` 的请求挂起、永不返回，首页在 2 秒内出现、能点播放；普通构建和单文件构建各测一次。
- [x] 字体可用时，界面字体和截图与 T9 一致。
- [x] `npm run check` 和 `npm run e2e` 全部通过；CHANGELOG、VALIDATION 已更新。

---

## T11 睡眠 v2 与声部调色板

**目标：** 按 `DESIGN.md §8.11`、§8.13 把睡眠换成 v2。参考实现在 `dev/sleep-v2-reference/sleep-engine.js`（`candidate` 配方），先读 `docs/SOUND_PLAN-2026-10-14.md` 第 3 节。

**前提：** 用户已用 `dev/sleep-v2-reference/sleep-ab.html` 试听并同意（看 CHANGELOG 里设计方的记录；没有记录就先问用户，不要开工）。

**步骤：**

0. 把 `dev/sleep-v2-reference/` 加进 `.prettierignore`（参考文件保持原样，不格式化）；用 `npx prettier --write docs/TASKS.md docs/SOUND_PLAN-2026-10-14.md` 格式化本次新增的文档，单独提交一次。
1. 在 `src/audio/` 加三个声部：`padWarm`（暖铺底）、`bell`（钟音），以及按模块开关的合唱和大厅混响（`graph.ts` 增加第二个卷积器，固定种子 40）、模块输出音色（28 Hz 高通 + 7 kHz 高架 −3 dB）。只有睡眠打开这些开关。
2. `pad` 的包络增加 `curve: 'eqpow'`（等功率交叉，用 `setValueCurveAtTime`，64 点）。
3. 用参考实现的 `candidate` 重写 `src/audio/recipes/sleep.ts`，参数逐行对照。改成 TypeScript、接入四层混音、反馈偏置（density 乘钟音间隔的倒数，bright 乘截止频率）和省电模式（§8.13）。
4. 噪声起点偏移只给睡眠用，并且用独立子流 `rng(seed + 60000)`，不改其他配方的随机消费顺序。
5. DEV 下支持 `?age=秒数`：模块年龄从这个值开始（用于试听和测试），生产构建里不存在。
6. 把 `dev/sleep-v2-reference/metrics.js` 移植成 Playwright 测试，跑下面的指标表。
7. 更新 T8 冻结轨迹里睡眠的那一份（其他 6 个声景的轨迹必须不变），在 CHANGELOG 写明原因。
8. `docs/AUDIO_REVIEW.md` 追加：睡眠 v2 的用户试听结论（由设计方或用户提供，不要自己写听感）。

**指标表**（编号 427 和另外 9 个固定编号，深夜参数，24 kHz 离线渲染，响度按近似 K 加权）：

| 片段                | 和声状态 | 30 秒相似度 | 逐秒响度变化 | 其他                                                          |
| ------------------- | -------- | ----------- | ------------ | ------------------------------------------------------------- |
| 开头 4 分钟         | ≥ 4      | ≤ 0.75      | ≤ 2.5 dB     | 10 个编号的平均积分响度与旧睡眠相差 ≤ 0.5 LU，单个编号 ≤ 1 LU |
| 第 25 分钟起 150 秒 | ≥ 2      | ≤ 0.88      | ≤ 2.5 dB     | 没有远浪事件                                                  |
| 第 45 分钟起 200 秒 | ≥ 2      | —           | ≤ 2.5 dB     | 钟音 0 个；积分响度比同编号开头低 ≥ 1.5 LU                    |

设计方用参考实现测过的 10 个编号（427、11、222、1234、3333、4567、5555、7001、8080、9999）：开头和声状态 6–10、30 秒相似度 0.48–0.64；第 25 分钟 3–6、0.62–0.84；第 45 分钟 3–5；逐秒响度变化最大 1.93 dB；第 45 分钟比开头低 1.85–3.26 LU。模块输出增益 1.10 时平均响度与旧睡眠对齐。移植后的数值应落在这些范围附近，明显偏离说明移植有误。

**验收：**

- [ ] 指标表上面 10 个编号全部达标；峰值 ≤ 0.89、RMS ≥ 0.003、无 NaN；同编号两次渲染事件轨迹相同、采样差 ≤ 1e-6。
- [ ] 单元测试：和弦序列 1000 步里没有 A→B→A；钟音不重复前 3 个音；P3 只有 3 个铺底声部；23 分钟后没有远浪；40 分钟后没有钟音。
- [ ] 单元测试：低音层每次只有一个相位的振荡器（不准有失谐对）。
- [ ] 其他 6 个声景的冻结轨迹与 T10 完全相同。
- [ ] 睡眠模块同时存在的振荡器 ≤ 64（含 LFO）；省电模式下 ≤ 32。
- [ ] 中端设备性能沿用 T8 方法测一次睡眠 v2，主线程占用 < 15%。
- [ ] `npm run check` 和 `npm run e2e` 全部通过；CHANGELOG、VALIDATION 已更新。

---

## T12 自然声素材层

**目标：** 按 `DESIGN.md §8.12` 加入实录自然声：恢复用雨声，放松用海浪，睡眠前 20 分钟可选雨声。

**前提：** `public/audio/` 里已有设计方处理好的 `rain-a.m4a`、`sea-a.m4a` 和 `LICENSES.md`。如果没有，按 `docs/SOUND_PLAN-2026-10-14.md` 第 4 节自己下载 CC0 原文件并处理，处理参数和记录格式照那一节，不准换来源。

**步骤：**

1. `src/audio/samples.ts`：按需加载、解码、缓存（最多 2 个，停止 30 秒后释放）；失败返回空，不抛错。
2. 随机片段交叉循环（§8.12）：每段 30–50 秒，6 秒等功率交叉，起点随机，随机数用 `rng(seed + 70000)`。
3. 合成替身：素材没就绪时播原来的合成环境声，就绪后 4 秒交叉切换。
4. 恢复：雨声替换合成雨；放松：海浪替换潮汐噪声；睡眠 P1：按 §8.11 二选一。各自调好增益，使模块整体响度与替换前相差 ≤ 1 LU。
5. service worker：`audio/` 运行时缓存；单文件构建不带 `public/audio/`。
6. 设置 → 关于 → 增加「声音素材」一行，列出素材名、作者和许可（文案放 content）。

**验收：**

- [ ] `public/audio/` 合计 ≤ 6 MB、单个 ≤ 2.4 MB；`LICENSES.md` 每个文件的字段齐全，许可全部是 CC0 或自录。
- [ ] 离线渲染（把解码好的缓冲注入引擎）：恢复、放松各 3 分钟，逐秒响度变化 ≤ 2 dB，段与段交叉处没有超过 1.5 dB 的凹陷；与替换前的积分响度相差 ≤ 1 LU。
- [ ] 浏览器测试：素材请求被拦截时，恢复、放松照常出声（合成替身），没有提示、没有报错。
- [ ] 浏览器测试：普通构建第一次播放恢复后断网刷新，再播恢复能听到实录（缓存命中）；单文件版本播放恢复用替身。
- [ ] 同一编号两次离线渲染，片段起点和长度序列相同。
- [ ] 首屏没有请求 `audio/` 下的任何文件。
- [ ] `npm run check` 和 `npm run e2e` 全部通过；CHANGELOG、VALIDATION 已更新。

---

## T13 开屏动效

**目标：** 开屏现在是静止的（设计如此），改成品牌标志的涟漪动起来，和产品母题一致。

**步骤：**

1. 开屏圆盘里的品牌标志：三圈涟漪从落点向外扩散（缩放 0.6 → 1、透明度 0 → 1 → 0），三圈依次错开 0.4 秒，1.6 秒一轮；落点轻微呼吸。只用 `transform` 和 `opacity`。
2. 时长和缓动只用现有 token（可以用 calc 倍数，Q2 的做法）。
3. 减少动效开启时保持静止（现在的样子）。
4. 在 DEVICE_CHECK 里加一项：iPhone 关闭「设置 → 辅助功能 → 动态效果 → 减弱动态效果」后，开屏有涟漪；打开后静止。

**验收：**

- [x] 两种视口的开屏截图（动画进行到 0.8 秒）能看到扩散中的涟漪；减少动效时与 T10 截图一致。
      说明：390×844、1280×800 的 0.8 秒截图已保存；减少动效截图与 T10 冻结基线 PNG 字节相同。见 VALIDATION.md。
- [x] 动画期间没有布局抖动（CLS = 0），不影响 1.6 秒后淡出。
      说明：两视口 CLS 均为 0；真实时间淡出开始为 1606.5 / 1602.5 ms；受控时钟另验证恰在 1600 ms 添加淡出状态。
- [x] `npm run check` 和 `npm run e2e` 全部通过；CHANGELOG 已更新。
      说明：111 项单元／契约测试、94 项 E2E 全部通过，0 失败、0 跳过、0 重试后通过；CHANGELOG、VALIDATION 和 DEVICE_CHECK 已更新。
