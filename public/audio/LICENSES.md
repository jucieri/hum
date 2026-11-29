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

## 晨钟（temple-\*.m4a，六个文件）

晨钟模块的素材。四段是实录（钟、两种鸟鸣、檐铃），两段早课是离线合成的（没有任何人声录音，也没有 TTS）。四段实录的来源页 2026-11-29 逐一核对过。上游文件和本地副本的 git blob 号逐字节一致。

处理工具：ffmpeg 6.1.1、Python（numpy、scipy）。编码统一为 AAC-LC（ffmpeg 自带的 `aac` 编码器）。Freesound 的上游文件本身就是公开的 HQ 预览 MP3，所以实录这几段都是多代有损：预览 MP3 → 上游 MP3 → 本地浮点处理 → AAC。

### temple-bell.m4a（钟）

- 内容：东京增上寺钟楼的梵钟，一次撞击和余韵。
- 作者：Echograin（Gerhard Funabiki-Senz）
- 来源页：[Freesound 843521](https://freesound.org/people/Echograin/sounds/843521/)，「BELLLrg_Temple_Japan_Tokyo_Zojo_Ji_Bell_Tower_VerdiMic_260101」
- 取自：开源项目 alexgaoth/agent-afterlife 的 `temple/sounds/bell.mp3`（提交 7a1cddc841745dbef5f8799baf840084bd334a13，blob 0eda253d）。它取原录音前 13 秒，转成单声道，加了 2.5 秒淡出。
- 上游文件 SHA-256：2511aee560e8f9e8b91d18790783f625485e46c7fe9cdebe69352ac23cbf9644
- 许可：[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，需要署名。
- 处理：`dev/temple-chant/bell_extend.py` 把余韵接长。它在 4.5–8.5 秒拟合钟的嗡鸣（约 87.37 Hz 附近两条相差约 0.3 Hz、互相拍动的分音）和实测的衰减，在 8–10 秒等功率交叉进模型，只替换这条窄带；带外仍是原录音自己的衰减。末尾 5 秒淡出，总长 52 秒。
- 编码：AAC-LC，48 kHz 单声道，96 kbps，52.00 秒。
- 输出积分响度 / 真峰值：−27.2 LUFS / −3.5 dBTP。余韵很长，所以积分响度比其他文件低。撞击的峰值是按播放器里的电平标定的。
- 输出大小：634445 字节。
- 输出 SHA-256：966551a7d0be8c4fe188b8037d391406c08ee9fef054acac53466b9b07777212

### temple-birds.m4a（晨鸟，主鸟声）

- 内容：清晨林中的鸟鸣，主角是一只棕林鸫（Wood Thrush），录于美国 Shawnee 森林。
- 作者：kvgarlic；剪辑：Porrumentzio（开源应用 Blanket 收录版）
- 来源页：[Freesound 156826](https://freesound.org/people/kvgarlic/sounds/156826/)，「WoodThrushinMorningShawneeForestMay272012.wav」。授权登记见 [Blanket SOUNDS_LICENSING.md](https://github.com/rafaelmardojai/blanket/blob/2eaca9ba5a1b624adf90b6ccee1008efc46f0273/SOUNDS_LICENSING.md)。
- 取自：Blanket `data/resources/sounds/birds.ogg`（提交 2eaca9ba5a1b624adf90b6ccee1008efc46f0273，blob 87f926da）。
- 上游文件 SHA-256：e59b19c2a377d5835d07e7ec8f8c876b9f40ae7f703738b55d616ef96a1638b2
- 许可：[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)
- 处理：`dev/temple-chant/tame.py` 把最响的那只前景鸣禽往下压。它是按 1.6–5 kHz 频带检测的平滑压缩：超过中位数 12 dB 的部分按 2.5:1 压，attack 15 ms，release 250 ms。之后整体调低，归一到约 −23 LUFS。全长保留，不剪。
- 编码：AAC-LC，48 kHz 立体声，96 kbps，129.81 秒。
- 输出积分响度 / 真峰值：−23.1 LUFS / −5.8 dBTP。
- 输出大小：1602928 字节。
- 输出 SHA-256：9ef10379e440ab119d23eb5e9cad93ea3c509f69b9064faf62ba782cf8345c47

### temple-birds-b.m4a（远处鸟群）

- 内容：北京天坛公园的鸟群。
- 作者：xserra
- 来源页：[Freesound 162105](https://freesound.org/people/xserra/sounds/162105/)，「birds.wav」
- 取自：alexgaoth/agent-afterlife 的 `temple/sounds/birds-day.mp3`（同上提交，blob 561d991b）。它把 19.3 秒的原录音做成 17.8 秒的循环，交叉 1.4 秒。
- 上游文件 SHA-256：a07fff3f0d3939a8c8ef40e795113eddcfb628b624eab79c591251a5ea64e9fb
- 许可：[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，需要署名。
- 处理：不剪，只归一到约 −23 LUFS 后重新编码。
- 编码：AAC-LC，48 kHz 立体声，96 kbps，17.80 秒。
- 输出积分响度 / 真峰值：−23.1 LUFS / −10.3 dBTP。
- 输出大小：219746 字节。
- 输出 SHA-256：871b3fc406db20399adb84e1042282597b2cf1875171bd2e2b5284efe2f7f249

### temple-eave.m4a（檐铃）

- 内容：山寺的铜风铃（韩国的 풍경，即汉地的风铎、檐铃）在微风里响。录于韩国江原道春川，2021-01-24。
- 作者：abyssence（Radio Aporee，Internet Archive）
- 来源页：[archive.org aporee_51964_59337](https://archive.org/details/aporee_51964_59337)，「산절의 풍경\_Wind bells at a mountain temple」
- 取自：alexgaoth/agent-afterlife 的 `temple/sounds/eave-bells.mp3`（同上提交，blob 311f74b5）。它从 16 分钟的录音里截了 1:00–1:23 风稳、没有阵风峰的一段，做成 21 秒的循环。
- 上游文件 SHA-256：3cc098324d4ff9e01df5bb65d475cd0e7332e0fcd3b60800b87a08a4e15bec96
- 许可：[Public Domain Mark 1.0](https://creativecommons.org/publicdomain/mark/1.0/)
- 处理：不剪，只归一到约 −23 LUFS 后重新编码。
- 编码：AAC-LC，48 kHz 立体声，96 kbps，21.00 秒。
- 输出积分响度 / 真峰值：−23.1 LUFS / −9.2 dBTP。
- 输出大小：257487 字节。
- 输出 SHA-256：dca5db868249dc6fc9c53709851bbcef61c4bf281afa656f56b11b5ec85ba783

### temple-xinjing.m4a、temple-nianfo.m4a（早课：心经、念佛）

- 内容：远处大殿里约 18 位僧人齐诵《般若波罗蜜多心经》，以及「南无阿弥陀佛」念佛，配木鱼、引磬、大磬。
- 来源：本项目自制，**全部离线合成，不含任何人声录音或 TTS**（AGENTS §3 第 2 条）。合成器源码在 `dev/temple-chant/`：`chant.py` 和 `vox.c`。每个声部由声门源和共振峰级联合成，按拼音发音。木鱼、磬和殿堂混响也都是合成的。经文是公有领域文本（玄奘译本），「般若」按 bān ruò 读。
- 许可：本项目自有。
- 复现：`gcc -O2 -shared -fPIC dev/temple-chant/vox.c -o dev/temple-chant/libvox.so -lm`，然后执行 `python3 dev/temple-chant/chant.py xinjing 11 xj.wav` 和 `python3 dev/temple-chant/chant.py nianfo 12 nf.wav`。木鱼参数用脚本内的默认值（小木鱼，比初版低 2 dB）。之后转成单声道、24 kHz，归一到约 −23 LUFS，编码。
- 编码：AAC-LC，24 kHz 单声道，40 kbps；心经 151.37 秒，念佛 157.07 秒。
- 输出积分响度 / 真峰值：心经 −22.9 LUFS / −4.4 dBTP；念佛 −23.0 LUFS / −6.8 dBTP。
- 输出大小：778496 字节 / 807021 字节。
- 输出 SHA-256：心经 df99f0cbf7f961a2717390f9ce3f56dbdd57af5d913d1b791b0c8f4a7308d4bb；念佛 1c258decf029d4b9617665702030b9d79d7cc9e646caa4577c4e9166c47e120b
