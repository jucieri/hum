# hum 声景

原生 DOM + TypeScript 的实时合成声景应用。七个声景、定时与渐醒、五种场景、收藏、反馈和本地统计。所有声音都由 Web Audio 实时合成，没有音频文件或采样，也没有运行时依赖。

## 运行

本次验收环境为 Windows、Node.js 24、Chrome。先安装锁文件中的开发依赖：

```sh
npm ci
npm run dev
```

打开命令输出的本地地址。首次播放需要点击播放按钮；数据保存在当前浏览器的 `hum:v1`，启动页标记只使用会话键 `hum:splash`。

## 检查与构建

```sh
npm run check
npm run e2e
npm run build
npm run build:single
```

- `check`：TypeScript、单元测试与覆盖率、格式检查。
- `e2e`：构建两种版本，在本机 Chrome 运行界面、音频离线渲染、Canvas、无障碍、手势和离线缓存检查。
- `dist/`：普通站点版本。通过 HTTPS 或 localhost 提供服务，首次打开后缓存应用壳；后续断网也可打开和播放。开发服务器不注册缓存。
- `dist-single/index.html`：自包含单文件，可直接双击。没有 manifest 或 service worker。

字体链接保留原型的 Google Fonts；断网时使用本机回退字体。声音、收藏和统计不依赖联网，不上传数据。普通版本首次缓存完成前不能保证离线打开。

键盘：空格播放／暂停，方向键切换声景，R 换一段，T 定时，M 混音，Esc 关闭。输入框中不会触发这些播放快捷键。

## 目录

| 目录                    | 内容                                   |
| ----------------------- | -------------------------------------- |
| `src/audio/`            | 确定性音频引擎、四层混音与七个配方     |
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

原交接 README 按原字节保存在 `docs/HANDOFF.md`。实现状态看 `docs/TASKS.md`，差异及取舍看 `docs/QUESTIONS.md`，测试证据看 `docs/CHANGELOG.md`。交给 Claude 的材料说明见 `docs/REVIEW.md`。

**T1–T8 验收清单已全部勾选。** 用户确认七个声景全部听过、两版没区别，人耳验收记录见 `docs/AUDIO_REVIEW.md`；90 项单元／契约测试与 76 项浏览器测试通过。设计取舍仍待独立复核，尤其是 Q14 的 CSS 体积口径。手机锁屏外观、真实来电和物理触感未做实体设备观察，浏览器接口与触摸模拟已有测试。

## 致谢

界面风格受功能音乐 App 启发。品牌、图标、文案及声音使用本项目自己的实现；所有声音均为浏览器内实时合成。
