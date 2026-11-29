# HTTPS 手机测试部署

## 晨钟微信网页版 — 2026-11-30

- 在项目根目录运行 `npm run build:wechat`。将 `dist-wechat/` **里面的文件**打成 ZIP，`index.html` 应在压缩包最外层。同层包含 `assets/`、`audio/`、`icons/` 和 `manifest.webmanifest`。
- 更新已有 EdgeOne Makers 站点时，进入「构建部署 → 新建部署」，选择要更新的环境，上传 ZIP 并开始部署。[EdgeOne Makers 直接上传说明](https://pages.edgeone.ai/zh/document/direct-upload)
- 微信版在首次播放时提示锁屏或切走可能停止播放。该构建跳过 Service Worker，减少微信读到旧版的情况。普通构建仍提供离线缓存。
- 本地用 Chrome 验证过微信版的第一段早课和睡眠实录加载。腾讯云由用户上传、发布和试开。

## 腾讯云 EdgeOne Makers 预览 — 2026-11-29

- 用户完成部署，项目默认域名为 `hum2-vzpuilba.edgeone.cool`。用户报告其大陆手机已打开控制台生成的完整预览链接。
- 北京时间约 12:10 用本机无代理、新会话请求裸域名，返回 HTTP 401，响应头提示 `eo_time missing`。同一路线访问控制台生成的完整链接，先收到 HTTP 302 并建立预览会话，随后正常加载首页（HTTP 200）。
- 在该会话内核对部署内容：首页引用与本站构建一致的 JS 和 CSS。其余 11 个文件均返回 HTTP 200，内容与本地构建逐字节相同，包含四段录音、图标、素材许可、manifest 和离线脚本。
- 腾讯云文档给大陆网络的默认域名预览链接标注 3 小时有效期。默认域名用于有时效的试用，长期分享地址待绑定自定义域名。[Makers 域名说明](https://cloud.tencent.com/document/product/1552/127403)

## 当前：公开网页试用 — 2026-10-26

- 用户确认按公开网页方案实施。13:25（北京时间）Sites 返回 `access_mode: public`，访问策略 revision 2，任何持有链接的人可访问。
- 分享地址：[hum 声景](https://hum-soundscapes-xzy.racing-sloth-1300.chatgpt.site/)。仍使用原项目和第 3 版；应用、录音与部署提交保持下文记录的版本，本次只改变访问权限。
- 全新 Chrome 155.0.8059.85 会话、390×844 视口，无登录、无认证头：首页 HTTP 200，完成引导；12 个资源请求成功，11 个静态资源校验值匹配，平台处理后的 HTML 引用正确的新 JS / CSS；四条署名可见。
- 睡眠在线播放记录到 5 个长录音声源启动。Service Worker 激活，缓存 `hum-shell-fe6ce9e467345147`；切断网络后刷新成功，再次播放睡眠记录到 4 个长录音声源启动。Q24 已关闭。
- 证据：`output/t16-public-qa.json`、`output/t16-public-sleep.png`、`output/t16-public-credits.png`、`output/t16-public-offline.png`。分享文字：`output/hum-share-20261026.txt`。
- 实体微信、国内手机流量和锁屏播放待朋友试用反馈；记录入口见 DEVICE_CHECK。

## 历史：T16 睡眠 v10 私有更新 — 2026-10-23

北京时间 19:27，Sites 返回 succeeded。用户本轮明确「确认，更新」，复用原项目、原地址和仅所有者权限，已发布睡眠 v10、四段自然录音及 Q23 定时淡出修复。

- HTTPS 地址：[hum 声景](https://hum-soundscapes-xzy.racing-sloth-1300.chatgpt.site)。
- 项目 ID：`appgprj_6ace40c165008191b9a5603319d73b92`。
- 应用验收提交：`ba3e9d8fd7b590717c9b6b70e1db489494cee261`；部署准备提交：`669d1a8`。
- 部署仓库提交：`2c4e8084788ec29ab4ddc2ebf31e73ca3c347bae`。
- Sites 第 3 版：`appgprj_6ace40c165008191b9a5603319d73b92~appgver_f345a0cd69b48191a35880569635cb5c`。
- 部署 ID：`appgdep_6adb4477b6a881918bbb6ab31131a5d4`。
- 归档：`output/hum-t16-sites-20261023.tar.gz`；SHA-256：`571eb1ab0bb0ab90810c56ba99df0c9b73c99f0244c15242018ef7fd37ac6ee2`。
- 载荷：12 个已验收网站文件加托管配置；包含 `audio/rain-a.m4a`、`sea-a.m4a`、`sleep-sea.mp3`、`sleep-wind.mp3` 和 `LICENSES.md`。四段录音合计 8,166,158 字节，没有重新编码。12 个文件与验收构建逐一 SHA-256 相同，清单在 `output/t16-payload-manifest-20261023.json`。
- 权限：发布前确认 owner、custom、1 位所有者、0 个群组、0 个外部访客；私有发布接口确认成功，没有修改受众。
- 上传过程中出现存储通道超时；重试后成功保存第 3 版，再对该版本发布，没有重复创建站点。
- 应用壳缓存版本：`hum-shell-fe6ce9e467345147`。旧标签页可能继续运行旧缓存：联网打开一次后关闭所有 hum 标签页，再重新进入；不需要清除收藏或浏览器数据。
- 真机十项仍待用户在此正式版本测试，不能将发布成功记为手机验收通过。
- 线上桌面 Chrome 155.0.8059.85：12 个文件均 HTTP 200；除托管平台改写的 index.html 外，11 个文件 SHA-256 与本地一致；HTML 引用正确的新 JS / CSS。睡眠进入播放态，探针记录到 5 个长录音 BufferSource 启动；四条署名可见。证据：`output/t16-online-qa.json`、`output/t16-online-sleep.png`、`output/t16-online-credits.png`。
- 线上离线缓存未验收：自动验证使用临时访问头，Service Worker 脚本注册请求仍返回 401，未产生缓存或 controller。普通页面和同一路径的 fetch 为 200；不能把此结果直接等同于用户正常登录后的行为，也不能宣称离线通过。Q24 留待实际登录会话复核，DEVICE_CHECK 第 6 项保持未实测。

## 历史：T16 发布前准备 — 2026-10-23

- 设计方复核已合并为 `666fe2f`；T15 按用户决定结项，不再单独测量中端 Android 性能。实体手机十项仍待正式站点测试。
- 现网读取确认：原项目 `appgprj_6ace40c165008191b9a5603319d73b92`，原地址不变；权限为 custom，仅所有者，外部访客和群组均为 0，当前版本号 2。
- 本地重新 `npm run build` 成功。12 个网站文件逐字节等于已通过 check 127 项、e2e 140 项的构建；本次只更新文档，未改应用代码，不重复跑长时段测试。`npm run format:check` 通过。
- 待上传：index.html、编译后的 JS / CSS、manifest、sw.js、两个图标，加 `audio/rain-a.m4a`、`sea-a.m4a`、`sleep-sea.mp3`、`sleep-wind.mp3` 和 `LICENSES.md`。四段录音合计 8,166,158 字节；连同托管配置和打包脚本的预览 ZIP 为 8,197,332 字节。
- 可审阅包：`output/hum-t16-upload-preview-20261023.zip`；逐文件清单：`output/t16-payload-manifest-20261023.json`。打包脚本已包含 audio 目录。
- 尚未上传、推送部署源码或发布；按 TASKS T16 步骤 2 等待用户确认新增四段录音。确认后使用 Sites 官方工作流，保留原项目、地址和仅所有者权限。部署完成再记录版本 ID、部署 ID、最终归档哈希并做线上验收。

## 历史：T13 私有更新 — 2026-10-14

北京时间 14:34，Sites 私有发布接口返回 succeeded。复用原项目、原地址和原访问权限，仍仅所有者可访问。发布前已通过 check 111 项和完整 e2e 94 项；本轮新增开屏涟漪，声音保持 T10 实现。

- HTTPS 地址：[hum 声景](https://hum-soundscapes-xzy.racing-sloth-1300.chatgpt.site)。
- 项目 ID：`appgprj_6ace40c165008191b9a5603319d73b92`。
- 部署源码提交：`1c163a72c3e93d20d10558c566b6089f0cf982bf`。
- Sites 版本：`appgprj_6ace40c165008191b9a5603319d73b92~appgver_d6ed8da170d48191a3498668dac18376`。
- 部署 ID：`appgdep_6acf224ebe6c81918c040a88745d8861`。
- 归档：`output/hum-t13-sites.tar.gz`；SHA-256：75ef37292d41baef8cdf5757c2853ab36bc35c42a339f545d58c9b356c544a1b。
- 载荷：与完整验收普通构建逐个 SHA-256 相同的 7 个静态文件，加原有托管配置和打包脚本。没有上传设计参考目录、外部素材、项目文档、浏览器数据或凭据。
- 权限：发布前 get_site 返回 custom，仅含 owner、0 个群组；私有发布接口确认成功。沿用用户之前对同一私有地址及静态载荷的明确授权。

手机重新打开后，如仍看到旧版，可等离线缓存更新后再关闭标签页，在新标签页打开地址。开屏每个会话只显示一次，同一标签页直接刷新会跳过。先将 hum「减少动效」设为「跟随系统」，再按 DEVICE_CHECK 的第 9 项切换 iPhone 系统设置。九项真机专项仍等实测；部署成功及桌面回归不代表这些手机验证已通过。

## 历史：T10 首次私有部署

T10 已完成本地验收并私有部署。2026-10-13 23:01（北京时间），Sites 返回 succeeded。站点仅所有者可访问，没有开放公开访问或新增其他用户。

- HTTPS 地址：https://hum-soundscapes-xzy.racing-sloth-1300.chatgpt.site
- 项目 ID：`appgprj_6ace40c165008191b9a5603319d73b92`。后续复用，不能重复创建。
- 本机部署目录：`output/hum-site/`，身份保存在该目录的 `.openai/hosting.json`。部署目录和本机凭据不进入源码复核 ZIP；凭据没有写入磁盘。
- 已上传：普通构建的 index.html、编译后 JS/CSS、品牌图标、manifest、离线缓存脚本，以及静态托管配置和打包脚本。未上传浏览器本地数据、聊天记录、测试报告、文档、原始 TypeScript 或 node_modules。
- 权限记录：第一次自动审批要求明确载荷与目的地；用户随后明确回复“允许上传并私有部署”，再执行上传和私有发布。
- 应用实现提交：2441e2d；部署专用源码提交：2fee23139a777ee07ebbae75db66a0e01b6939b0。部署静态文件已逐个校验，与通过 111 项单元／契约测试、88 项 E2E 的普通构建 SHA-256 相同。
- Sites 版本：`appgprj_6ace40c165008191b9a5603319d73b92~appgver_83811d3435888191898cd556934b4072`。
- 部署 ID：`appgdep_6ace47c0a2c881919ec8979eef0c0cd6`。
- 归档：`output/hum-t10-sites.tar.gz`；SHA-256：d5b43e4ca9c567d87ac31b7ce05a9c8e63d5c28fb875f14fb3b38caa743b9883。

手机用 Safari／Chrome 打开上述地址；若要求登录，使用拥有此站点的同一账号。按 DEVICE_CHECK.md 的八项分别测试 iPhone 和 Android，并填写型号、系统／浏览器版本、日期和结果。真机八项仍未实测；部署成功不代表大陆手机流量的连接速度、锁屏、来电或耗电验证通过。

后续更新复用同一项目与权限。Windows 上调用 Sites 官方打包助手时，给当前进程设置 TAR_OPTIONS=--force-local，归档路径使用 C:/... 形式，避免 GNU tar 把盘符误判为远程主机。该兼容设置不修改站点文件或访问权限。
