# Claude 复核交接 — T13 完成，T11／T12 等待前提

当前规则为 AGENTS 新版、DESIGN v0.4。先读 `docs/SOUND_PLAN-2026-10-14.md`，再核对 TASKS 的 T13 与 VALIDATION 的本轮证据。T1–T10 已完成；根据用户安排及 AGENTS §2，先做与声音无关的 T13。T11 等用户确认睡眠 v2 试听通过，T12 等用户将处理好的素材及许可记录放进 public/audio/，本轮没有开展这两项。

## 本轮实现

- 开屏品牌的三圈涟漪 scale 0.6→1、opacity 0→1→0，错开 0 / 0.4 / 0.8 秒，周期 1.6 秒；落点轻微呼吸。只新增 CSS，范围限定在开屏，复用现有 motion token。
- 减少动效开启时恢复静态 SVG，两视口截图与 T10 冻结 PNG 字节完全相同。原有 1.6 秒开始淡出、2.25 秒隐藏不变；隐藏后无残留动画。
- T13 三项验收全部勾选。check 111 项通过，规定纯函数行覆盖率 100%；完整 e2e 94 项通过，0 失败、0 跳过、0 重试后通过。两视口 CLS 均为 0。
- 新增 DEVICE_CHECK 第 9 项：iPhone 系统减少动效开／关对应静态／动态开屏。九项真机专项均未逐项确认，桌面自动测试不替代真机证据。
- 已阅读用户提供的外部声音参考目录；本轮未引入音频素材。目录、参考描述和用户持有文件不作为 CC0 许可证明，后续接入时按实际来源与授权记录。

核心改动：src/styles/screens/splash-motion.css、src/styles/additions.css、tests/e2e/splash-motion.spec.ts。测试数字、截图路径及计时方法见 VALIDATION.md；变更与原始导入提交见 CHANGELOG.md；私有站点版本见 DEPLOYMENT.md。

## 交付包

- hum-t13-review-20261014.zip：已提交源码、测试、T13 截图、规则、设计方案和设计方的只读睡眠参考实现。
- hum-t13-single-20261014.zip：解压后直接打开 index.html。
- hum-t13-web-20261014.zip：普通静态站点构建，供 HTTPS 托管。

复跑 npm ci、npm run check、npm run e2e；需本机 Chrome，5173 / 4175 端口空闲。dev/sleep-v2-reference 按原字节保留并从 Prettier 排除，不进入正式构建。T5–T10 历史截图保留；T13 专项截图使用 t13- 前缀。

## 给复核方

请检查 SVG 缩放原点、错开周期、减少动效覆盖范围，以及隐藏后的动画清理；核对截图比对和 CLS／淡出时间测试是否覆盖 T13 原验收条件。不要把任务中的待定试听或自然声素材描述成已落地；保持真机未测状态。发现问题请给文件行号和触发步骤。
