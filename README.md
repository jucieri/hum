# hum 声景

**项目创作者与维护者：[@jucieri](https://github.com/jucieri)。** hum 是我发起并持续迭代的个人声景网页项目。从最初的 HTML 原型到可公开试用的网页，我参与了产品取舍、试听和验收，开发和复核使用了 AI 辅助。

[打开 hum，免登录体验](https://hum-soundscapes-xzy.racing-sloth-1300.chatgpt.site) · [GitHub 源码与版本历史](https://github.com/jucieri/hum)

原生 DOM + TypeScript 的实时合成声景应用。八个声景、定时与渐醒、五种场景、收藏、反馈和本地统计。乐器和旋律由 Web Audio 实时合成；恢复、放松、睡眠和晨钟按需加载声音素材，来源与许可见设置中的「声音素材」。没有运行时依赖。

## 开发历程

- **2026-10-13 · 最早的仓库记录。** 首次提交保留了 HTML 原型、设计文档和任务计划。随后逐步加入实时音频引擎、播放器、七个声景和离线构建。[最早提交](https://github.com/jucieri/hum/commit/7e9052d3ad6661518908acae36514494d4166386)
- **2026-10-14 · 动效迭代。** 通过 iPhone 试用收集反馈，补充开屏涟漪和减少动效支持。[开屏动效提交](https://github.com/jucieri/hum/commit/a4738ab58fc5f002c2ce5d9e6932f466664e5a47)
- **2026-10-23 · 睡眠 v10。** 更新睡眠声景，引入已登记许可的自然录音，并修正定时淡出。[睡眠验收提交](https://github.com/jucieri/hum/commit/ba3e9d8fd7b590717c9b6b70e1db489494cee261)
- **2026-10-26 · 公开试用。** 网页开放免登录访问，并验证匿名访问和离线播放。[公开试用提交](https://github.com/jucieri/hum/commit/cbb8a775d422a7be3c7ba51b8e345cc595349c9f)
- **2026-11-29 · 腾讯云预览。** EdgeOne Makers 上部署了同一版网页。大陆手机已试开带授权参数的预览，访问条件和资源校验见[部署记录](docs/DEPLOYMENT.md)。

- **2026-11-30 · 晨钟。** 首页列出全部八个声景，晨钟可调远近与早课频率。新增微信网页构建。

## 运行

本次验收环境为 Windows、Node.js 24、Chrome。先安装锁文件中的开发依赖：

```sh
npm ci
npm run dev
```

打开命令输出的本地地址。首次播放需要点击播放按钮；数据保存在当前浏览器的 `hum:v1`，启动页标记只使用会话键 `hum:splash`。

手机实测请用 HTTPS 部署地址。

公开试用入口：[hum 声景](https://hum-soundscapes-xzy.racing-sloth-1300.chatgpt.site)。2026-10-26 已开放免登录访问，可直接复制链接发给朋友；包含睡眠 v10 和四段自然录音。首次使用联网打开并点击播放，已缓存内容支持离线使用。旧标签页请联网打开一次后全部关闭，再重新进入。

## 检查与构建

```sh
npm run check
npm run e2e
npm run build
npm run build:wechat
npm run build:single
```

- `check`：TypeScript、单元测试与覆盖率、格式检查。
- `e2e`：构建三种版本，在本机 Chrome 运行界面、音频离线渲染、Canvas、无障碍、手势和离线缓存检查。
- `dist/`：普通站点版本。通过 HTTPS 或 localhost 提供服务，首次打开后缓存应用壳；后续断网也可打开和播放。开发服务器不注册缓存。
- `dist-wechat/`：供腾讯云等静态托管的微信网页版，含晨钟和音频，跳过 Service Worker 注册以减少旧版本缓存。打包时将目录内的文件放在 ZIP 根层。
- `dist-single/index.html`：自包含单文件，可直接双击。没有 manifest、Service Worker 或需要音频素材的晨钟。

字体链接保留原型的 Google Fonts；断网时使用本机回退字体。声音、收藏和统计不依赖联网，不上传数据。普通版本首次缓存完成前不能保证离线打开。

键盘：空格播放／暂停，方向键切换声景，R 换一段，T 定时，M 混音，Esc 关闭。输入框中不会触发这些播放快捷键。

## 目录

| 目录                    | 内容                                   |
| ----------------------- | -------------------------------------- |
| `src/audio/`            | 确定性音频引擎、混音与八个声景配方     |
| `src/visual/`           | Canvas 画面与音频事件涟漪              |
| `src/app/`              | 状态、计时、场景、存储、手势与系统集成 |
| `src/ui/`               | 页面、播放器、抽屉和事件委托           |
| `src/content/`          | 界面文案、声景、场景、小道理           |
| `src/styles/`           | 原型 token 和组件样式                  |
| `prototype/hum.html`    | 不可修改的原始参照                     |
| `dev/audio-review.html` | 原型／新引擎的同种子试听入口           |
| `tests/`                | 单元、浏览器测试及截图                 |
| `build/`、`public/`     | 手写离线缓存模板、manifest、品牌图标   |
| `docs/`                 | 设计、任务、疑问、变更及验收记录       |

## 验收与复核

保存和备份项目的入门流程见 [GitHub 保存指南](docs/GITHUB_GUIDE.md)：保存文件、提交存档、推送备份，以及应包含和排除哪些文件。

原交接 README 按原字节保存在 `docs/HANDOFF.md`。实现状态看 `docs/TASKS.md`，差异及取舍看 `docs/QUESTIONS.md`，测试证据看 `docs/CHANGELOG.md`。交给 Claude 的材料说明见 `docs/REVIEW.md`。

设计方复核见 `docs/REVIEW-2026-10-13.md` 和 `docs/REVIEW-2026-10-13-T9.md`，当前规则为 DESIGN v0.7，新增方案见 `docs/SOUND_PLAN-2026-10-14.md`。T10 修复定时结束的中断误报和字体阻塞首屏；T13 新增开屏涟漪，开启减少动效时仍静止。最新测试结果见 `docs/VALIDATION.md`。T8 用户确认七个声景两版没区别，历史听感记录见 `docs/AUDIO_REVIEW.md`。

T11、T12、T15 已完成；T15 的独立中端手机性能测量按用户决定免除。T14 沿用设计方的测量记录。T16 已按用户授权开放公开试用，匿名访问和离线播放通过，手机锁屏等十项记录继续收集。睡眠参考试听入口是 `/dev/sleep-reference/sleep-ab.html`，正式应用从 `/` 进入。当前结果见 `docs/VALIDATION.md`。

公开试用期间按 `docs/DEVICE_CHECK.md` 收集手机、微信和锁屏体验。HTTPS 分享入口及发布记录见 `docs/DEPLOYMENT.md`。重看开屏时关闭原标签页，再从新标签页打开地址；同一标签页刷新会跳过已经看过的开屏。

## 本地接收复核文件

项目根目录是包含 `package.json` 和 `AGENTS.md` 的文件夹；当前机器上是桌面的 `hum` 文件夹。此次复核压缩包的内容直接合并到这里，结果应为 `hum/AGENTS.md`、`hum/docs/REVIEW-2026-10-13.md`，不要额外套一层 `hum-review-result/`。

下次自行解压前，先用 `git status --short` 查看有无未提交改动；有改动先保留，再按压缩包目录结构合并。也可以直接把压缩包交给 Codex，让它检查结构、导入并提交。Git 提交保存本机可回溯的版本，不会自动上传到远程。

## 设计参考与素材许可

界面风格参考了同类功能音乐应用，参考范围见 [设计文档 §1.3](docs/DESIGN.md)。hum 使用自己的品牌、图标、文案和合成声音。

项目源码目前未提供开源许可。随项目提供的第三方自然录音适用各自的 CC0 或 CC BY 4.0 许可，作者、来源和处理方式见 [自然声素材许可](public/audio/LICENSES.md)，网页「设置 → 关于 → 声音素材」也有署名。
