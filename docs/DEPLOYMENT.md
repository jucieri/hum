# HTTPS 手机测试部署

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
