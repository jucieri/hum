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
- 状态：选段与编码指标通过，已放入 public/audio/。
- 作者：Joseph SARDIN
- 来源页：[Sea of the Beach of Dellec #2](https://bigsoundbank.com/sea-of-the-beach-of-dellec-2-s2565.html)
- 许可：[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)；来源页于 2026-10-18 核对。
- 原文件：2565.flac；[直接下载](https://bigsoundbank.com/UPLOAD/flac/2565.flac)
- 原文件 SHA-256：fae4df2405d454fe996c37de1672392e91f31ccf4e5bdbae50aed9f468f1d3e0
- 截取：26.3–146.3 秒，共 120 秒。
- 选段 400 ms 瞬时响度：中位数 -23.993 LUFS，最大 -13.357 LUFS，差 10.636 LU（通过 ≤ 12）。100 ms 步进搜索；合格窗口中方差最小。海浪的拍岸本身就比浪间高约 10 LU，突发上限按 Q18 定为 12 LU（雨仍为 6 LU）；全片最小峰中差 10.060 LU。
- 处理：highpass=f=40；两遍 loudnorm 至 −23 LUFS、编码前真峰值目标 −4.5 dBTP（为 AAC 留余量，输出验收 ≤ −3 dBTP）；首尾各 50 ms 淡入淡出。
- 编码：AAC-LC，48 kHz，立体声，128 kbps。
- 原文件积分响度 / 真峰值：-22.00 LUFS / 0.06 dBTP。
- 清理后归一化前：-22.06 LUFS / 0.06 dBTP。
- 输出积分响度 / 真峰值：-23.16 LUFS / -4.44 dBTP。
- 输出大小：1943321 字节。
- 输出 SHA-256：5170bd30dcd41c8caab5a9a0e770b71b945cddd3ed89c99ee20fe5fb98b78d1c
- 复现：设置 FFMPEG 为本机 ffmpeg 路径，执行 node scripts/process-audio.mjs。默认遇到未达标选段即报错；候选模式仅写入忽略目录。本文件与 2026-10-19 候选模式的输出逐字节相同（SHA-256 一致），按 Q18 裁定从 assets-src/ 移入。

<!-- 以下条目不由本脚本生成，重新处理时保留 -->

## sleep-sea.mp3（睡眠的海浪）

- 内容：海浪拍岸（Waves）
- 作者：Luftrum；剪辑：Porrumentzio（开源应用 Blanket 收录版）
- 来源页：[Freesound 48412](https://freesound.org/people/Luftrum/sounds/48412/)；授权登记见 [Blanket SOUNDS_LICENSING.md](https://github.com/rafaelmardojai/blanket/blob/775f2a767230a9681850d1b1e085be58656f1382/SOUNDS_LICENSING.md)（提交 775f2a767230a9681850d1b1e085be58656f1382）
- 许可：[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，需要署名（「设置 → 关于 → 声音素材」）。2026-10-23 已核实 Freesound 48412 来源页标注 Attribution 4.0，链接指向此许可（Q21 已关闭）。
- 原文件：Blanket `data/resources/sounds/waves.ogg`，SHA-256 20e1aec7c7542f71645275871650881ea33bc92bd9816b243ea920bb1daa51a0
- 处理：ffmpeg 6.1.1，`-c:a libmp3lame -b:a 160k -ar 44100`，不改电平、不剪（设计方处理，见 `dev/sleep-reference/rec/SOURCES.md`）。产品文件与 `dev/sleep-reference/rec/waves.mp3` 逐字节相同。
- 编码：MP3 160 kbps，44.1 kHz 立体声，118.07 秒。
- 输出大小：2362036 字节。
- 输出 SHA-256：c1db15b65e9f99a5a22b8a0fc3d4a3410c77b9e69d5bcf9f99a06a0ff237dba6
- 响度：不做归一化（DESIGN §8.12 例外；§8.11 的电平按原始电平标定）。

## sleep-wind.mp3（睡眠的风）

- 内容：风（Wind）
- 作者：felix.blume
- 来源页：[Freesound 217506](https://freesound.org/people/felix.blume/sounds/217506/)；Blanket 收录的同一段录音登记为 CC0（同上清单）
- 许可：CC0
- 原文件：用户 2026-10-16 提供的 `wind_217506_hq.mp3`（212.35 秒），SHA-256 dace89ad0d1e15b2bf5527a0fe8f0cbcf6a2dd18f6ee7b27c70fd3cadb2e49d7；与 Blanket 收录段波形相关 0.89（第 19.7 秒起），是同一段录音
- 处理：ffmpeg 6.1.1，① `-c:a libmp3lame -b:a 112k -ar 44100` 不改电平；② `-t 160 -c copy` 只留前 160 秒，不重新编码。产品文件与 `dev/sleep-reference/rec/wind.mp3` 逐字节相同。
- 编码：MP3 112 kbps，44.1 kHz 立体声，160.03 秒。
- 输出大小：2240775 字节。
- 输出 SHA-256：1bbe533b755675e20923f13c9dc7f5bb78f1b10937790ac096c746f41df0202a
- 响度：不做归一化（同上）。
