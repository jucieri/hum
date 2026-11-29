# Extend the CC BY bell recording's natural tail: fit its hum (two close partials that beat) and
# continue it with the measured decay, crossfading before the source's own fade-out begins.
import numpy as np, sys
from scipy.signal import butter, sosfiltfilt
sr = 44100
x = np.fromfile(sys.argv[1], dtype=np.float32).astype(float)
t = np.arange(len(x)) / sr
band = sosfiltfilt(butter(4, [75, 100], btype='band', fs=sr, output='sos'), x)
w0, w1 = 4.5, 8.5
m = (t >= w0) & (t < w1)
best = None
for fc in np.arange(87.30, 87.48, 0.005):
    for split in np.arange(0.20, 0.40, 0.005):
        for k in (0.075, 0.085, 0.095):
            fs = (fc - split / 2, fc + split / 2)
            cols = []
            for f in fs:
                cols += [np.exp(-k * t[m]) * np.cos(2 * np.pi * f * t[m]), np.exp(-k * t[m]) * np.sin(2 * np.pi * f * t[m])]
            A = np.stack(cols, 1)
            c, *_ = np.linalg.lstsq(A, band[m], rcond=None)
            r = np.sum((A @ c - band[m]) ** 2) / np.sum(band[m] ** 2)
            if best is None or r < best[0]: best = (r, fc, split, k, c)
r, fc, split, k, c = best
print(f'fit residual {r:.3f}  hum {fc:.3f} Hz  beat {split:.3f} Hz  decay {k*8.686:.2f} dB/s')
L = int(float(sys.argv[3]) * sr)
tt = np.arange(L) / sr
fs = (fc - split / 2, fc + split / 2)
synth = np.zeros(L)
for i, f in enumerate(fs):
    synth += np.exp(-k * tt) * (c[2 * i] * np.cos(2 * np.pi * f * tt) + c[2 * i + 1] * np.sin(2 * np.pi * f * tt))
x2 = np.zeros(L); x2[:len(x)] = x
a, b = int(8.0 * sr), int(10.0 * sr)
g = np.zeros(L); g[:a] = 1
ramp = np.linspace(0, 1, b - a); g[a:b] = np.cos(ramp * np.pi / 2)
h = np.sqrt(np.clip(1 - g ** 2, 0, 1)); h[:a] = 0
# Above the hum the source keeps fading; only the band-limited part is replaced by the model.
out = x2 * g + synth * h
fade = int(5 * sr); out[-fade:] *= np.cos(np.linspace(0, np.pi / 2, fade)) ** 2
out /= np.abs(out).max() / 0.891
out.astype(np.float32).tofile(sys.argv[2])
hop = int(0.25 * sr)
env = [20 * np.log10(np.sqrt(np.mean(out[i:i + hop] ** 2)) + 1e-9) for i in range(0, L - hop, hop)]
print('env 6-14s', ' '.join(f'{v:.0f}' for v in env[24:56]))
print('env every 5s', ' '.join(f'{env[i]:.0f}' for i in range(0, len(env), 20)))
