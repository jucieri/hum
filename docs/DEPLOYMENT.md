# HTTPS 手机测试部署

## T16 已准备，等待新增录音上传确认 — 2026-10-23

- 设计方复核已合并为 `666fe2f`；T15 按用户决定结项，不再单独测量中端 Android 性能。实体手机十项仍待正式站点测试。
- 现网读取确认：原项目 `appgprj_6ace40c165008191b9a5603319d73b92`，原地址不变；权限为 custom，仅所有者，外部访客和群组均为 0，当前版本号 2。
- 本地重新 `npm run build` 成功。12 个网站文件逐字节等于已通过 check 127 项、e2e 140 项的构建；本次只更新文档，未改应用代码，不重复跑长时段测试。`npm run format:check` 通过。
- 待上传：index.html、编译后的 JS / CSS、manifest、sw.js、两个图标，加 `audio/rain-a.m4a`、`sea-a.m4a`、`sleep-sea.mp3`、`sleep-wind.mp3` 和 `LICENSES.md`。四段录音合计 8,166,158 字节；连同托管配置和打包脚本的预览 ZIP 为 8,197,332 字节。
- 可审阅包：`output/hum-t16-upload-preview-20261023.zip`；逐文件清单：`output/t16-payload-manifest-20261023.json`。打包脚本已包含 audio 目录。
- 尚未上传、推送部署源码或发布；按 TASKS T16 步骤 2 等待用户确认新增四段录音。确认后使用 Sites 官方工作流，保留原项目、地址和仅所有者权限。部署完成再记录版本 ID、部署 ID、最终归档哈希并做线上验收。

## 当前：T13 私有更新 — 2026-10-14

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
