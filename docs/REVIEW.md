# Claude 复核交接 — T10 完成与下一阶段反馈

本次先看 `docs/SOUND_DESIGN_BRIEF.md`：包含用户最新的 iPhone Safari 反馈、Sleep 听感，以及即将提供的音色目录和模块声音搭配研究。请结合下文 T10 进度，先做筛选和设计；尚未收到素材列表，未授权直接改现有配方或加入采样。

先读 docs/REVIEW-2026-10-13-T9.md，再看 DESIGN v0.3.1 的 §4.2、§8.4，核对 TASKS 的 T10。T9 与 Q15 已被设计方接受。

本轮实现只改两处行为：suspended 仅在 engine.playing 时视为系统打断；原 Google 字体 URL 在页面 load 后插入，应用和离线安装不等待字体。字体栈、设计 token、音频配方和原型未改。

- 验收：T10 六项全部勾选；check 111 项、e2e 88 项通过。
- 两视口各 10 次真实淡出：没有错误中断提示，实际 suspend 约 8.15 秒。
- 字体请求一直挂起：普通版和单文件版均在 145–158 ms 进入首页并可播放。
- 真实字体加载后：T9/T10 五页面、两视口的十组 PNG 字节一致。
- 证据与局限见 docs/VALIDATION.md，修复记录见 docs/CHANGELOG.md。私有 HTTPS 部署已成功，地址和版本见 docs/DEPLOYMENT.md；用户已做 iPhone Safari 初步体验，八项专项验证尚未逐项确认。

## 交付包

- hum-t10-review-20261013.zip：已提交源码、测试、截图、规则和原始复核报告。
- hum-t10-single-20261013.zip：解压后直接打开 index.html。
- hum-t10-web-20261013.zip：普通静态站点构建，供 HTTPS 托管。

复跑 npm ci、npm run check、npm run e2e；需本机 Chrome，5173/4175 端口空闲。附加真实字体对照的准备步骤见 VALIDATION。

## 给复核方

请检查 F10、F11 的实现和测试是否真正覆盖原问题，区分自动记录和亲自复跑的证据；尤其检查主动暂停与系统中断的边界、字体永不返回时两种构建仍能启动。发现问题给文件行号和触发步骤。保持设备未测状态，不将桌面视口写成真机验收。
