# 自然声素材许可与处理记录

处理工具：ffmpeg version 2026-08-20-git-7d77562d2a-essentials_build-www.gyan.dev Copyright (c) 2000-2026 the FFmpeg developers

原文件由任务指定页面下载；两个页面均标注 CC0。原文件和完整机器记录保留在不提交的 assets-src/。

## rain-a.m4a

- 内容：Summer Rain on Terrace
- 状态：选段与编码指标通过，已放入 public/audio/。
- 作者：Joseph SARDIN
- 来源页：[Summer Rain on Terrace](https://bigsoundbank.com/summer-rain-on-terrace-s1019.html)
- 许可：[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)；来源页于 2026-10-18 核对。
- 原文件：1019.flac；[直接下载](https://bigsoundbank.com/UPLOAD/flac/1019.flac)
- 原文件 SHA-256：b702cdfd7cec24204c86f66249d2071a7b91308b603d2d74b9b3546014aac060
- 截取：0–100.0 秒，共 100 秒。
- 选段 400 ms 瞬时响度：中位数 -28.845 LUFS，最大 -23.996 LUFS，差 4.849 LU（通过 ≤ 6）。100 ms 步进搜索；合格窗口中方差最小。
- 处理：highpass=f=40,highshelf=f=8000:g=-3；两遍 loudnorm 至 −23 LUFS、编码前真峰值目标 −4.5 dBTP（为 AAC 留余量，输出验收 ≤ −3 dBTP）；首尾各 50 ms 淡入淡出。
- 编码：AAC-LC，48 kHz，立体声，128 kbps。
- 原文件积分响度 / 真峰值：-29.71 LUFS / -0.29 dBTP。
- 清理后归一化前：-28.82 LUFS / -1.92 dBTP。
- 输出积分响度 / 真峰值：-23.25 LUFS / -3.52 dBTP。
- 输出大小：1620026 字节。
- 输出 SHA-256：c34f290284c72db0a711f61fe46bc59e99fb1423baa7e3b0cc2d0c32a37bac55
- 复现：设置 FFMPEG 为本机 ffmpeg 路径，执行 node scripts/process-audio.mjs。默认遇到未达标选段即报错；候选模式仅写入忽略目录。

## sea-a.m4a

- 内容：Sea of the Beach of Dellec #2
- 状态：选段未通过，仅保留 assets-src/ 候选，不进入产品；见 Q18。
- 作者：Joseph SARDIN
- 来源页：[Sea of the Beach of Dellec #2](https://bigsoundbank.com/sea-of-the-beach-of-dellec-2-s2565.html)
- 许可：[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)；来源页于 2026-10-18 核对。
- 原文件：2565.flac；[直接下载](https://bigsoundbank.com/UPLOAD/flac/2565.flac)
- 原文件 SHA-256：fae4df2405d454fe996c37de1672392e91f31ccf4e5bdbae50aed9f468f1d3e0
- 截取：26.3–146.3 秒，共 120 秒。
- 选段 400 ms 瞬时响度：中位数 -23.993 LUFS，最大 -13.357 LUFS，差 10.636 LU（未通过 ≤ 6）。100 ms 步进搜索；没有合格窗口，全片最小峰中差 10.060 LU；这里只保留全片最小方差候选。
- 处理：highpass=f=40；两遍 loudnorm 至 −23 LUFS、编码前真峰值目标 −4.5 dBTP（为 AAC 留余量，输出验收 ≤ −3 dBTP）；首尾各 50 ms 淡入淡出。
- 编码：AAC-LC，48 kHz，立体声，128 kbps。
- 原文件积分响度 / 真峰值：-22.00 LUFS / 0.06 dBTP。
- 清理后归一化前：-22.06 LUFS / 0.06 dBTP。
- 输出积分响度 / 真峰值：-23.16 LUFS / -4.44 dBTP。
- 输出大小：1943321 字节。
- 输出 SHA-256：5170bd30dcd41c8caab5a9a0e770b71b945cddd3ed89c99ee20fe5fb98b78d1c
- 复现：设置 FFMPEG 为本机 ffmpeg 路径，执行 node scripts/process-audio.mjs --candidate。默认遇到未达标选段即报错；候选模式仅写入忽略目录。
