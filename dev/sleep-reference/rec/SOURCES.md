# 睡眠 v10 的两段录音：来源、授权、处理

这两个文件是试听页和参考引擎用的录音，也是产品里要用的文件：按 `docs/DESIGN.md` §8.12 **原样复制**成 `public/audio/sleep-sea.mp3` 和 `public/audio/sleep-wind.mp3`，并把下面的信息登记进 `public/audio/LICENSES.md`。

| 文件 | 内容 | 作者 | 原始来源 | 授权 | App 里署名 |
|---|---|---|---|---|---|
| `waves.mp3` | 海浪拍岸 | Luftrum | Freesound 第 48412 号，https://freesound.org/people/Luftrum/sounds/48412/ ；本文件取自开源应用 Blanket 收录的剪辑版（Porrumentzio 剪辑） | CC BY（版本以 Freesound 页面为准，写署名前打开核对） | 需要：「海浪：Luftrum（freesound.org），CC BY」 |
| `wind.mp3` | 风 | felix.blume | Freesound 第 217506 号，https://freesound.org/people/felix.blume/sounds/217506/ ；本文件是用户 2026-10-16 提供的完整版（Freesound 高质量试听版） | CC0 | 不需要（可以写，写的话：「风：felix.blume（freesound.org），CC0」） |

Blanket 的授权清单：仓库 https://github.com/rafaelmardojai/blanket 的 `SOUNDS_LICENSING.md`（取用时的提交 `775f2a767230a9681850d1b1e085be58656f1382`），其中写明 Waves = Luftrum，CC BY；Wind = felix.blume，CC0。

## 处理记录

| 文件 | 输入 | 输入 SHA-256 | 处理 | 输出规格 | 输出 SHA-256 |
|---|---|---|---|---|---|
| `waves.mp3` | Blanket `data/resources/sounds/waves.ogg`（Vorbis，44.1 kHz 立体声，118.0 秒） | `20e1aec7c7542f71645275871650881ea33bc92bd9816b243ea920bb1daa51a0` | ffmpeg 6.1.1：`-c:a libmp3lame -b:a 160k -ar 44100`，不改电平、不剪 | MP3 160 kbps，44.1 kHz 立体声，118.07 秒，2.36 MB | `c1db15b65e9f99a5a22b8a0fc3d4a3410c77b9e69d5bcf9f99a06a0ff237dba6` |
| `wind.mp3` | 用户提供的 `wind_217506_hq.mp3`（MP3 179 kbps，48 kHz 立体声，212.35 秒） | `dace89ad0d1e15b2bf5527a0fe8f0cbcf6a2dd18f6ee7b27c70fd3cadb2e49d7` | ffmpeg 6.1.1 两步：① `-c:a libmp3lame -b:a 112k -ar 44100`，不改电平（得到 212.35 秒、2.97 MB，SHA-256 `53fe61ed2307b77bffe897bc3f92971eeeceb6a69527abb5be1e98917897f33c`）；② `-t 160 -c copy` 只留前 160 秒，不重新编码（让单个文件 ≤ 2.4 MB） | MP3 112 kbps，44.1 kHz 立体声，160.03 秒，2.24 MB | `1bbe533b755675e20923f13c9dc7f5bb78f1b10937790ac096c746f41df0202a` |

参考引擎里各层的电平（`RL`）是按这两个文件的原始电平调的，所以复制进产品时**不要重新编码，也不要做响度归一化**（§8.12 的例外），否则要重新标定。

## 来源核对

- 风：把用户提供的文件和 Blanket 收录的那段（来源登记为 Freesound 217506）做波形比对，用户文件第 19.7 秒起与 Blanket 那段的波形相关 0.89，是同一段录音。
- 海浪：Blanket 收录版，来源登记为 Freesound 48412。
