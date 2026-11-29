# 晨钟的离线工具

这里是晨钟模块素材的离线处理脚本。产品不运行它们，只用它们生成好的 `public/audio/temple-*.m4a`。来源、许可和哈希见 `public/audio/LICENSES.md`。

- `chant.py` 和 `vox.c`：早课合成器。约 18 个声部，每个声部是声门源（KLGLOTT88）加 Klatt 式共振峰级联，按拼音发音；音高用目标逼近模型（qTA）。木鱼、引磬、大磬和殿堂混响也都在这里合成。**不用任何人声录音，不用 TTS。**
  - 编译：`gcc -O2 -shared -fPIC vox.c -o libvox.so -lm`（和 `chant.py` 放在同一目录）
  - 渲染：`python3 chant.py xinjing 11 xj.wav`，`python3 chant.py nianfo 12 nf.wav`
  - 依赖：Python 3、numpy、scipy
- `bell_extend.py`：把钟声余韵接长到 52 秒（拟合嗡鸣的两条拍动分音和衰减）。输入输出都是 44.1 kHz 单声道 float32 裸数据：`python3 bell_extend.py in.f32 out.f32 52`。
- `tame.py`：把主鸟声里最响的那只前景鸣禽压下去。输入输出都是 44.1 kHz 立体声 float32 裸数据。
