# Pull the one loud foreground songbird in birds-a down toward the rest: a smooth, band-keyed
# downward compressor (key 1.6-5 kHz), ratio 2.5:1 above median+12 dB, 15 ms attack, 250 ms release.
import numpy as np, sys
from scipy.signal import butter, sosfiltfilt
sr = 44100
x = np.fromfile(sys.argv[1], dtype=np.float32).astype(float).reshape(-1, 2)
key = sosfiltfilt(butter(4, [1600, 5000], btype='band', fs=sr, output='sos'), x.mean(1))
w = int(0.02 * sr); env = np.sqrt(np.convolve(key ** 2, np.ones(w) / w, 'same')) + 1e-9
db = 20 * np.log10(env)
thr = np.median(db) + 12
red = np.where(db > thr, (db - thr) * (1 - 1 / 2.5), 0.0)
g = np.zeros_like(red); a, r = np.exp(-1 / (0.015 * sr)), np.exp(-1 / (0.25 * sr)); cur = 0.0
for i, v in enumerate(red):
    cur = a * cur + (1 - a) * v if v > cur else r * cur + (1 - r) * v
    g[i] = cur
y = x * (10 ** (-g / 20))[:, None]
print('max reduction %.1f dB, mean over loud parts %.1f dB' % (g.max(), g[red > 0].mean()))
y.astype(np.float32).tofile(sys.argv[2])
