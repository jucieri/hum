"""Render a synthesised 早课 (morning service) as a crowd of monks: 心经 recitation or 南无阿弥陀佛 念佛.

Everything is synthesised: a glottal source through a formant cascade per voice (Mandarin syllables from pinyin),
about twenty voices with their own pitch, timing, vocal tract and breaths, plus 木鱼, 引磬 and 大磬, in a hall.
No recording of a human voice is used.

usage: python3 chant.py xinjing|nianfo seed out.wav
"""
import ctypes, sys, wave
import numpy as np
from scipy.signal import lfilter, fftconvolve, butter, sosfilt, sosfiltfilt

SR = 44100
lib = ctypes.CDLL(__file__.rsplit('/', 1)[0] + '/libvox.so')
P = np.ctypeslib.ndpointer(dtype=np.float32, flags='C_CONTIGUOUS')
PD = np.ctypeslib.ndpointer(dtype=np.float64, flags='C_CONTIGUOUS')
lib.vox_glottal.argtypes = [P, P, ctypes.c_int, ctypes.c_float, ctypes.c_float, ctypes.c_float, P]
lib.vox_cascade.argtypes = [P, ctypes.c_int, ctypes.c_float, P, P, ctypes.c_int, P, PD]
lib.vox_noise.argtypes = [ctypes.c_int, P]
lib.vox_seed.argtypes = [ctypes.c_uint64]


def glottal(f0, oq, jitter=0.006, shimmer=0.04):
    out = np.zeros(len(f0), np.float32)
    lib.vox_glottal(f0.astype(np.float32), oq.astype(np.float32), len(f0), SR, jitter, shimmer, out)
    return out


def cascade(x, F, B):
    K = F.shape[0]
    out = np.zeros(len(x), np.float32)
    lib.vox_cascade(np.ascontiguousarray(x, np.float32), len(x), SR, np.ascontiguousarray(F, np.float32),
                    np.ascontiguousarray(B, np.float32), K, out, np.zeros(2 * K))
    return out


def noise(n):
    out = np.zeros(n, np.float32)
    lib.vox_noise(n, out)
    return out


# ---------------------------------------------------------------- texts
XINJING_TITLE = 'mo2 he1 ban1 ruo4 bo1 luo2 mi4 duo1 xin1 jing1'
XINJING = """guan1 zi4 zai4 pu2 sa4 xing2 shen1 ban1 ruo4 bo1 luo2 mi4 duo1 shi2 zhao4 jian4 wu3 yun4 jie1 kong1
du4 yi2 qie4 ku3 e4 she4 li4 zi3 se4 bu4 yi4 kong1 kong1 bu4 yi4 se4 se4 ji2 shi4 kong1 kong1 ji2 shi4 se4
shou4 xiang3 xing2 shi2 yi4 fu4 ru2 shi4 she4 li4 zi3 shi4 zhu1 fa3 kong1 xiang4 bu4 sheng1 bu4 mie4
bu4 gou4 bu4 jing4 bu4 zeng1 bu4 jian3 shi4 gu4 kong1 zhong1 wu2 se4 wu2 shou4 xiang3 xing2 shi2
wu2 yan3 er3 bi2 she2 shen1 yi4 wu2 se4 sheng1 xiang1 wei4 chu4 fa3 wu2 yan3 jie4 nai3 zhi4 wu2 yi4 shi2 jie4
wu2 wu2 ming2 yi4 wu2 wu2 ming2 jin4 nai3 zhi4 wu2 lao3 si3 yi4 wu2 lao3 si3 jin4 wu2 ku3 ji2 mie4 dao4
wu2 zhi4 yi4 wu2 de2 yi3 wu2 suo3 de2 gu4 pu2 ti2 sa4 duo3 yi1 ban1 ruo4 bo1 luo2 mi4 duo1 gu4
xin1 wu2 gua4 ai4 wu2 gua4 ai4 gu4 wu2 you3 kong3 bu4 yuan3 li2 dian1 dao3 meng4 xiang3 jiu1 jing4 nie4 pan2
san1 shi4 zhu1 fo2 yi1 ban1 ruo4 bo1 luo2 mi4 duo1 gu4 de2 a1 nou4 duo1 luo2 san1 miao3 san1 pu2 ti2
gu4 zhi1 ban1 ruo4 bo1 luo2 mi4 duo1 shi4 da4 shen2 zhou4 shi4 da4 ming2 zhou4 shi4 wu2 shang4 zhou4
shi4 wu2 deng3 deng3 zhou4 neng2 chu2 yi2 qie4 ku3 zhen1 shi2 bu4 xu1
gu4 shuo1 ban1 ruo4 bo1 luo2 mi4 duo1 zhou4 ji2 shuo1 zhou4 yue1"""
XINJING_PHRASES = [5, 9, 6, 5, 3, 4, 4, 4, 4, 4, 4, 3, 5, 4, 4, 4, 6, 5, 7, 7, 3, 6, 3, 5, 5, 5, 5, 5, 5, 4, 8, 4, 4, 4,
                   6, 4, 4, 8, 10, 8, 4, 4, 4, 5, 5, 4, 9, 4]
SENTENCE_ENDS = {3, 10, 15, 21, 25, 27, 31, 35, 38, 45, 47}  # phrases that end with 。 or ：
MANTRA_PHRASES = [4, 4, 5, 5]
MANTRA = 'jie1 di4 jie1 di4 bo1 luo2 jie1 di4 bo1 luo2 seng1 jie1 di4 pu2 ti2 sa4 po2 he1'
NIANFO = 'na2 mo2 e1 mi2 tuo2 fo2'

# ---------------------------------------------------------------- phonetics
# Male formants (F1, F2, F3) for the vowel targets used by Mandarin finals.
V = {
    'a': (800, 1250, 2600), 'A': (720, 1080, 2550), 'o': (560, 900, 2500), 'e': (570, 1150, 2600),
    'E': (520, 1850, 2550), '@': (520, 1380, 2500), 'i': (280, 2350, 3100), 'I': (400, 2000, 2650),
    'u': (350, 640, 2350), 'y': (290, 1900, 2250), 'r': (520, 1400, 1700), 'z': (380, 1450, 2600),
    'Z': (400, 1500, 1850),
    'n': (260, 1650, 2600), 'N': (260, 1150, 2350), 'm': (260, 1100, 2250),  # nasal murmurs
}
FINALS = {
    'a': 'a', 'o': 'o', 'e': 'e', 'i': 'i', 'u': 'u', 'v': 'y', 'ai': 'aI', 'ei': 'EI', 'ao': 'Ao', 'ou': 'ou',
    'an': 'an', 'en': '@n', 'ang': 'AN', 'eng': '@N', 'ong': 'uN', 'ia': 'ia', 'ie': 'iE', 'iao': 'iAo', 'iou': 'iou',
    'ian': 'iEn', 'in': 'in', 'iang': 'iAN', 'ing': 'iN', 'iong': 'yuN', 'ua': 'ua', 'uo': 'uo', 'uai': 'uaI',
    'uei': 'uEI', 'uan': 'uan', 'uen': 'u@n', 'uang': 'uAN', 'ueng': 'u@N', 've': 'yE', 'van': 'yEn', 'vn': 'yn',
    'er': 'r', 'Iz': 'z', 'IZ': 'Z',
}
INITIALS = ['zh', 'ch', 'sh', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'r', 'z', 'c', 's', 'y', 'w']


def parse(syl):
    tone = int(syl[-1]) if syl[-1].isdigit() else 5
    s = syl.rstrip('012345')
    ini = next((i for i in INITIALS if s.startswith(i) and len(s) > len(i)), '')
    rest = s[len(ini):]
    if ini == 'y':
        ini = ''
        rest = {'u': 'v', 'ue': 've', 'uan': 'van', 'un': 'vn'}.get(rest, rest if rest.startswith('i') else 'i' + rest)
    elif ini == 'w':
        ini = ''
        rest = 'u' if rest == 'u' else 'u' + rest
    if ini in ('j', 'q', 'x') and rest.startswith('u'):
        rest = 'v' + rest[1:]
    rest = {'iu': 'iou', 'ui': 'uei', 'un': 'uen'}.get(rest, rest)
    if rest == 'i' and ini in ('z', 'c', 's'):
        rest = 'Iz'
    if rest == 'i' and ini in ('zh', 'ch', 'sh', 'r'):
        rest = 'IZ'
    if rest == 'o' and ini in ('b', 'p', 'm', 'f'):
        rest = 'uo'
    return ini, FINALS[rest], tone


# consonant: (kind, closure s, noise s, noise centre Hz, noise bandwidth Hz, noise level, place formants)
CONS = {
    'b': ('stop', 0.045, 0.010, 1500, 1500, 0.25, (300, 900, 2300)), 'd': ('stop', 0.040, 0.010, 4000, 2500, 0.3, (300, 1700, 2700)),
    'g': ('stop', 0.045, 0.014, 2200, 1200, 0.3, (300, 1300, 2200)),
    'p': ('asp', 0.040, 0.070, 1500, 1500, 0.3, (300, 900, 2300)), 't': ('asp', 0.035, 0.070, 4000, 2500, 0.3, (300, 1700, 2700)),
    'k': ('asp', 0.040, 0.075, 2200, 1200, 0.3, (300, 1300, 2200)),
    'z': ('aff', 0.030, 0.050, 6500, 3000, 0.35, None), 'zh': ('aff', 0.030, 0.050, 3200, 1800, 0.4, None),
    'j': ('aff', 0.030, 0.050, 4300, 2500, 0.4, None),
    'c': ('aff', 0.030, 0.085, 6500, 3000, 0.4, None), 'ch': ('aff', 0.030, 0.085, 3200, 1800, 0.45, None),
    'q': ('aff', 0.030, 0.085, 4300, 2500, 0.45, None),
    's': ('fric', 0.0, 0.095, 6500, 3000, 0.4, None), 'sh': ('fric', 0.0, 0.095, 3200, 1800, 0.45, None),
    'x': ('fric', 0.0, 0.095, 4300, 2500, 0.45, None), 'f': ('fric', 0.0, 0.080, 5000, 5000, 0.12, None),
    'h': ('h', 0.0, 0.080, 0, 0, 0.5, None),
    'm': ('nasal', 0.0, 0.070, 0, 0, 0, 'm'), 'n': ('nasal', 0.0, 0.065, 0, 0, 0, 'n'),
    'l': ('liquid', 0.0, 0.050, 0, 0, 0, (360, 1100, 2800)), 'r': ('liquid', 0.0, 0.060, 0, 0, 0, (400, 1300, 1650)),
}
TONE = {1: (0, 0, 0), 2: (-30, 0, 45), 3: (-20, -60, -30), 4: (40, 0, -70), 5: (0, 0, -10)}  # cents at start, middle, end

# ---- articulation by the textbook (2026-11-29, after a recogniser could not tell many of our syllables apart) ----
# Place of articulation is heard mainly in the formant transitions into the vowel (40-50 ms), not in the noise:
# formants start at a place-specific locus (locus equations: F2 onset = slope * F2 vowel + intercept) and glide.
PLACE = {'b': 'lab', 'p': 'lab', 'm': 'lab', 'f': 'lab', 'd': 'alv', 't': 'alv', 'n': 'alv', 'l': 'alv', 'z': 'alv', 'c': 'alv',
         's': 'alv', 'zh': 'ret', 'ch': 'ret', 'sh': 'ret', 'r': 'ret', 'j': 'pal', 'q': 'pal', 'x': 'pal', 'g': 'vel', 'k': 'vel',
         'h': 'vel'}


def fast_f1(L0, v):
    """20 ms after a release: F1 has (almost) reached the vowel, F2 and F3 are still on their way."""
    return (0.9 * v[0] + 0.1 * L0[0], 0.6 * L0[1] + 0.4 * v[1], 0.6 * L0[2] + 0.4 * v[2])


def locus(place, v):
    F1, F2, F3 = v
    if place == 'lab':
        return (260, 0.75 * F2 + 120, F3 - 250)
    if place == 'alv':
        return (280, 0.40 * F2 + 1050, 2700)
    if place == 'ret':
        return (300, 0.50 * F2 + 800, 1850)  # retroflex: low F3 is the hallmark
    if place == 'pal':
        return (260, max(F2, 2100), 2950)
    f2 = 0.85 * F2 + 450  # velar: F2 and F3 come together
    return (280, f2, max(F3 - 100, f2 + 350))


# manner: (kind, closure s, noise s, noise centre Hz (None: from the place), noise bandwidth Hz, noise dB re vowel, transition s)
# Durations are for careful speech (VOT: unaspirated 10-20 ms, aspirated 80-100 ms; fricatives 110-140 ms) and shrink
# with fast recitation. Fricative spectra: s 6-8 kHz, sh/zh/ch about 3 kHz, x/j/q about 4.3 kHz, f flat and weak.
MANNER = {
    'b': ('stop', .055, .009, 900, 1200, -15, .045), 'd': ('stop', .045, .008, 4500, 1800, -16, .045),
    'g': ('stop', .050, .012, None, 500, -14, .050),
    'p': ('asp', .045, .085, 900, 1200, -18, .045), 't': ('asp', .040, .085, 4500, 1800, -14, .045),
    'k': ('asp', .045, .090, None, 500, -13, .050),
    'z': ('aff', .040, .060, 6500, 2800, -11, .035), 'zh': ('aff', .040, .060, 3100, 1500, -12, .040),
    'j': ('aff', .040, .060, 4300, 2000, -13, .035),
    'c': ('aff', .040, .110, 6500, 2800, -9, .035), 'ch': ('aff', .040, .110, 3100, 1500, -10, .040),
    'q': ('aff', .040, .110, 4300, 2000, -11, .035),
    's': ('fric', 0, .130, 6500, 2800, -8, .035), 'sh': ('fric', 0, .130, 3100, 1500, -10, .040),
    'x': ('fric', 0, .130, 4300, 2000, -11, .035), 'f': ('fric', 0, .110, 4500, 6000, -26, .040),
    'h': ('h', 0, .100, None, None, -16, .030),
    'm': ('nasal', 0, .080, None, None, 0, .040), 'n': ('nasal', 0, .075, None, None, 0, .040),
    'l': ('liquid', 0, .060, None, None, 0, .045), 'r': ('liquid', 0, .085, 3000, 1500, -22, .060),
}
NASAL_MURMUR = {'m': (250, 1100, 2250), 'n': (250, 1650, 2550), 'N': (250, 1150, 2300)}
_REF = {}


def _refs():
    """RMS of a reference vowel /a/ and of the noise paths, so noise levels can be given in dB re the vowel."""
    if not _REF:
        n = SR // 2
        one = lambda v: np.full(n, v, np.float32)
        F = np.stack([one(800), one(1250), one(2600), one(3350), one(3900), one(4950)])
        B_ = np.stack([one(118), one(90), one(130), one(230), one(300), one(420)])
        g = glottal(one(130), one(0.6), 0, 0)
        _REF['vowel'] = float(np.sqrt(np.mean(cascade(g, F, B_)[2000:] ** 2)))
        _REF['asp'] = float(np.sqrt(np.mean(cascade(noise(n), F, B_)[2000:] ** 2)))
    return _REF


def fric_rms(fc, bw):
    key = (int(fc) // 100, int(bw) // 100)
    if key not in _REF:
        n = SR // 4
        fn = np.diff(noise(n + 1)).astype(np.float32)
        y = cascade(fn, np.full((1, n), fc, np.float32), np.full((1, n), bw, np.float32))
        _REF[key] = float(np.sqrt(np.mean(y[1000:] ** 2)))
    return _REF[key]


# ---------------------------------------------------------------- score
def score_xinjing(R):
    """List of (start s, duration s, syllable, pitch Hz, tone weight) plus 木鱼 and bowl events."""
    out, t = [], 4.2
    title = XINJING_TITLE.split()
    for k, s in enumerate(title):
        d = 0.62 - 0.01 * k
        out.append((t, d, s, 1.0, 0.35, k < 2, k, len(title), 1.0))  # start, dur, syl, pitch ratio, tone weight, leader alone, place in phrase, phrase length, final fall
        t += d
    t += 0.5
    body = XINJING.split()
    assert sum(XINJING_PHRASES) == len(body)
    pos = [(i, L, (1.0 if pi in SENTENCE_ENDS else 0.6)) for pi, L in enumerate(XINJING_PHRASES) for i in range(L)]
    for k, s in enumerate(body):
        d = max(0.445, 0.56 - 0.006 * k)
        out.append((t, d, s, 1.0, 0.55, False, *pos[k]))
        t += d
    m = MANTRA.split()
    mpos = [(i, L, 0.6 if pi < 3 else 1.0) for pi, L in enumerate(MANTRA_PHRASES) for i in range(L)]
    for rep in range(3):
        for k, s in enumerate(m):
            d = 0.46 if rep < 2 else 0.47 + 0.30 * (k / (len(m) - 1)) ** 2
            last = rep == 2 and k == len(m) - 1
            out.append((t, 1.7 if last else d, s, 2 ** (-2 / 12) if last else 1.0, 0.45, False, *mpos[k]))
            t += d
    end = t + 1.7
    return out, end


def score_nianfo(R, total=148):
    tunes = [  # (syllable index, beats, scale step) on a pentatonic scale around the reciting tone
        [(0, 1, 0), (1, 1, 1), (2, 1.5, 2), (3, 0.5, 1), (4, 1, 0), (5, 2, -1)],
        [(0, 1, 1), (1, 1, 2), (2, 1, 3), (3, 1, 2), (4, 1, 1), (5, 2, 0)],
    ]
    scale = {-2: -5, -1: -3, 0: 0, 1: 2, 2: 4, 3: 7}  # semitones: G2 A2 C3 D3 E3 G3
    syl = NIANFO.split()
    out, t, beat, ph = [], 4.6, 60 / 66, 0
    while t < total - 12:
        for i, b, step in tunes[ph % 2]:
            out.append((t, b * beat, syl[i], 2 ** (scale[step] / 12), 0.0, ph == 0 and i < 2, i, 6, 1.0))
            t += b * beat
        t += beat  # breath
        ph += 1
    for i, b, step in tunes[1]:  # last phrase broadened
        d = b * beat * 1.35
        out.append((t, d * (1.5 if i == 5 else 1), syl[i], 2 ** (scale[step] / 12), 0.0, False, i, 6, 1.4))
        t += d
    return out, t + 2.2


# ---------------------------------------------------------------- shared prosody
VOICELESS = {'b', 'd', 'g', 'p', 't', 'k', 'z', 'zh', 'j', 'c', 'ch', 'q', 's', 'sh', 'x', 'f', 'h'}


def prosody(score, sung, R):
    """For every syllable: a pitch contour [(fraction of the vowel, cents)] and a loudness shape [(fraction, gain)].
    The group follows the same contour (the leader's), so the voices stay parallel but no line is straight:
    a rise-and-ease inside each syllable, the lexical tone, a gentle fall across each phrase and a drop at its end,
    a higher start after a voiceless consonant, and small irregularities shared by everyone."""
    out = []
    prev_end = 0.0
    for (t0, d, syl, ratio, tw, solo, k, L, fall) in score:
        ini, fin, tone = parse(syl)
        x = k / max(1, L - 1)
        last = k == L - 1
        a, b, e = TONE[tone]
        if sung:  # 念佛: held notes, a scoop up into the note, a slight sag, the phrase's last note falls away
            arc = [(0, -22), (0.1, -5), (0.35, 4), (0.75, 0), (0.95, -8)]
            if last:
                arc = [(0, -22), (0.1, -5), (0.35, 4), (0.7, 0), (0.86, -15), (1.0, -90 * fall)]
            cont = [(f, c) for f, c in arc]
            amp = [(0, 0.7), (0.15, 0.95), (0.35, 1.0), (0.8, 0.86), (1.0, 0.6)]
        else:  # 诵: speech-like recitation on one reciting tone
            decl = 28 - 55 * x
            sc = R.uniform(0.7, 1.3)
            arc = {0: -16 * sc, 0.2: 7 * sc, 0.55: 0, 0.9: -16 * sc}
            tonec = {0: a * tw, 0.2: a * tw * 0.7 + b * tw * 0.3, 0.55: b * tw, 0.9: e * tw}
            micro = 16 if ini in VOICELESS else -10
            jitter = R.normal(0, 7)
            cont = [(f, decl + arc[f] + tonec[f] + jitter + (micro if f == 0 else micro * 0.3 if f == 0.2 else 0)) for f in (0, 0.2, 0.55, 0.9)]
            if last:
                cont[-1] = (0.9, cont[-1][1] - 50 * fall)
                cont[-2] = (0.55, cont[-2][1] - 15 * fall)
            acc = 1.15 if k == 0 else R.normal(1.0, 0.06)
            amp = [(0, 0.72 * acc), (0.2, 1.0 * acc), (0.6, 0.86 * acc), (1.0, (0.55 if last else 0.66) * acc)]
        if sung:
            tgt = ('note', 1200 * np.log2(ratio), k == L - 1, fall)
        else:
            K = TONE_SCALE * tw / 0.55
            s_, e_ = TONE_TARGET[tone]
            off = (28 - 55 * x) + R.normal(0, 15) + (20 if k == 0 else 0)
            start = (prev_end if s_ is None else s_ * K + off) + (25 if ini in VOICELESS else -10)
            end = e_ * K + off - (60 * fall if k == L - 1 else 0)
            prev_end = end
            tgt = ('line', start, end)
        out.append((cont, amp, wobble_params(R, sung), tgt))
    return out


# Syllable pitch targets for recitation, (start, end) in cents around the reciting tone: the four tones at roughly
# 40 % of their spoken size. They are targets the voice moves toward, never lines it sits on.
TONE_TARGET = {1: (35, 25), 2: (-50, 110), 3: (-90, -150), 4: (110, -170), 5: (None, -40)}
MUYU_GAIN = float(__import__('os').environ.get('MUYU_GAIN', 1.43))  # user's pick 2026-11-29: small 木鱼 (E), 2 dB under it
TILT_DB = float(__import__('os').environ.get('TILT_DB', 0))
MUYU_F = float(__import__('os').environ.get('MUYU_F', 520))  # 木鱼 body resonance, Hz
MUYU_DECAY = float(__import__('os').environ.get('MUYU_DECAY', 0.8))
MUYU_CLICK = float(__import__('os').environ.get('MUYU_CLICK', 1.4))
OQ_SHIFT = float(__import__('os').environ.get('OQ_SHIFT', 0))
TONE_SCALE, LAM, UND_CENTS, NOTE_DRIFT, VIB_CENTS = 1.25, 48, 13, 55, 17


def qta(m, b, y0, v0, a0, lam, tau):
    """Target approximation (Prom-on, Xu & Thipakorn 2009): F0 approaches the line m*t+b as a third-order
    critically damped system, starting from level y0, velocity v0 and acceleration a0."""
    c1 = y0 - b
    c2 = v0 - m + lam * c1
    c3 = (a0 + 2 * lam * c2 - lam ** 2 * c1) / 2
    e = np.exp(-lam * tau)
    p = c1 + c2 * tau + c3 * tau ** 2
    return m * tau + b + p * e, m + e * (c2 + 2 * c3 * tau - lam * p), e * (2 * c3 - 2 * lam * (c2 + 2 * c3 * tau) + lam ** 2 * p)


def contour(score, pros, offset, rv, dt=0.005, shared_seed=777):
    """The group's pitch in cents on a dt grid, as this voice realises it.
    诵: one continuous target-approximation track through the whole text (level, velocity and acceleration carried
    from syllable to syllable, also through consonants), strength lambda ~40/s (measured on everyday Mandarin
    speech: 34-55/s), this voice +-10 %.
    念佛: the melody as steps, a short opposite lean before each change (preparation), then a damped second-order
    response that overshoots a little (after Saitou et al. 2005), a fall-away at each phrase end and a light, late
    vibrato on long notes.
    Both: a slow undulation shared by the group, so calm stretches are never straight."""
    end_t = score[-1][0] + score[-1][1] + 4
    n = int(end_t / dt) + 1
    t = np.arange(n) * dt
    out = np.zeros(n)
    sung = pros[0][3][0] == 'note'
    S = np.random.default_rng(shared_seed)
    starts = [e[0] + offset for e in score]
    if not sung:
        lam = LAM * rv.uniform(0.9, 1.1)
        y0, v0, a0 = pros[0][3][1], 0.0, 0.0
        i0 = int(max(0, starts[0]) / dt)
        out[:i0] = y0
        for i, e in enumerate(score):
            _, s0, s1 = pros[i][3]
            d = e[1]
            seg_end = starts[i + 1] if i + 1 < len(score) else end_t
            pieces = [(starts[i], min(seg_end, starts[i] + d), (s1 - s0) / d, s0)]
            if seg_end - (starts[i] + d) > 0.25:  # a pause: drift down a little toward rest
                pieces.append((starts[i] + d, seg_end, 0.0, s1 - 40))
            for a_t, b_t, m, b in pieces:
                j0, j1 = int(a_t / dt), min(n, int(b_t / dt))
                if j1 <= j0:
                    continue
                tau = (np.arange(j0, j1) - j0) * dt
                out[j0:j1] = qta(m, b, y0, v0, a0, lam, tau)[0]
                y0, v0, a0 = [float(v[0]) for v in qta(m, b, y0, v0, a0, lam, np.array([(j1 - j0) * dt]))]
            if i == len(score) - 1:
                out[j1:] = out[j1 - 1]
    else:
        x = np.zeros(n)
        notes = [p[3][1] for p in pros]
        for i in range(len(score)):
            j0 = int(starts[i] / dt)
            j1 = int(starts[i + 1] / dt) if i + 1 < len(score) else n
            x[j0:j1] = notes[i]
            if i == 0:
                x[:j0] = notes[0]
        for i in range(1, len(score)):  # preparation: lean the other way just before a change
            dlt = notes[i] - notes[i - 1]
            if abs(dlt) > 1:
                j = int(starts[i] / dt)
                x[max(0, j - int(0.12 / dt)):j] -= np.clip(0.15 * dlt, -35, 35)
        om, zeta = 30 * rv.uniform(0.92, 1.08), 0.62
        from scipy.signal import cont2discrete
        for i in range(len(score)):  # each held note leans a little up or down on its way
            j0 = int(starts[i] / dt)
            j1 = int(starts[i + 1] / dt) if i + 1 < len(score) else n
            if j1 > j0:
                x[j0:j1] += S.normal(0, NOTE_DRIFT) * np.linspace(0, 1, j1 - j0) + S.normal(0, NOTE_DRIFT * 0.3)
        bd, ad, _ = cont2discrete(([om * om], [1, 2 * zeta * om, om * om]), dt, method='bilinear')
        out = lfilter(bd.ravel(), ad, x - x[0], zi=None) + x[0]
        for i, e in enumerate(score):  # the last note of a phrase falls away; long notes get a late, light vibrato
            a_t, d = starts[i], e[1]
            j0, j1 = int(a_t / dt), min(n, int((a_t + d) / dt))
            tau = (np.arange(j0, j1) - j0) * dt
            if pros[i][3][2]:
                fr = np.clip((tau / d - 0.82) / 0.18, 0, 1)
                out[j0:j1] += -90 * pros[i][3][3] * (1 - np.cos(np.pi * fr)) / 2
            if d >= 0.6:
                env = np.clip((tau - 0.2) / 0.25, 0, 1) * np.clip((d - 0.15 - tau) / 0.15, 0, 1)
                rate = S.uniform(4.9, 5.5)
                ph = 2 * np.pi * rate * tau + 0.8 * np.sin(2 * np.pi * 0.9 * tau + S.uniform(0, 6.3))
                out[j0:j1] += env * (S.uniform(0.75, 1.0) * VIB_CENTS * np.sin(ph) + rv.uniform(2, 4) * np.sin(ph * rv.uniform(0.9, 1.1) + rv.uniform(0, 6.3)))
    und = sosfilt(butter(2, 6, 'low', fs=1 / dt, output='sos'), S.normal(0, 1, n))
    out += und / (und.std() + 1e-9) * UND_CENTS
    return t, out


def wobble_params(R, sung):
    """How the group's pitch moves through the held part of one syllable, shared by everyone: a slow lean up or
    down, one or two gentle swells, and an irregular tremble that comes in after the onset, as when a person holds
    a vowel. 念佛's long notes tremble more."""
    return dict(slope=R.normal(0, 14 if sung else 10), a1=R.uniform(6, 14), f1=R.uniform(1.2, 2.6), p1=R.uniform(0, 6.283),
                a2=R.uniform(8, 14) if sung else R.uniform(5, 10), f2=R.uniform(4.6, 6.0), p2=R.uniform(0, 6.283),
                delay=0.18 if sung else 0.08)


def wobble_cents(tr, D, w):
    """Cents to add at tr seconds after the vowel onset of a vowel D seconds long."""
    tr = np.asarray(tr, dtype=np.float64)
    ramp = np.clip((tr - 0.03) / 0.08, 0, 1)
    env = np.clip((tr - w['delay']) / 0.15, 0, 1)
    slow = w['slope'] * tr / max(D, 0.2) + w['a1'] * (np.sin(6.283 * w['f1'] * tr + w['p1']) - np.sin(w['p1']))
    trem = w['a2'] * env * np.sin(6.283 * w['f2'] * tr + w['p2'] + 0.7 * np.sin(6.283 * 1.3 * tr))
    return ramp * slow + trem


def knock_times(kind, score, R):
    """木鱼: 心经 one strike every two characters (about 66 a minute); 念佛 one on every beat."""
    if kind == 'xinjing':
        return [(e[0], R.uniform(0.85, 1.0) * (1.15 if i == 0 else 1)) for i, e in enumerate(score) if i % 2 == 0]
    beat = 60 / 66
    t, end, out = score[0][0], score[-1][0] + score[-1][1] - 0.5, []
    while t < end:
        out.append((t, R.uniform(0.85, 1.0) * (1.15 if not out else 1)))
        t += beat
    return out


# ---------------------------------------------------------------- one voice
def render_voice(score, pros, n, R, base_f0, scale, offset, loud, breathy, oq0, leader, breath_every):
    T = np.arange(n) / SR
    bp = []  # breakpoints: (t, F1, F2, F3, av, ah, af, fc, fbw, nasal m, nasal n, nasal ng)
    f0bp = []
    spans = []
    gbp = [(0.0, 1.0)]
    parsed = [parse(e[2]) for e in score]
    next_breath = R.uniform(*breath_every)
    skip_until = -1
    for si, (t0, d, syl, ratio, tw, solo, *_r) in enumerate(score):
        if solo and not leader:
            continue
        t = t0 + offset + R.normal(0, 0.004) + 0.015
        if t0 > next_breath and not solo:
            skip_until = t0 + d * R.choice([1, 2]) - 0.01
            next_breath = t0 + R.uniform(*breath_every)
        if t0 < skip_until:
            continue
        ini, fin, tone = parsed[si]
        k = min(1.0, d / 0.55)
        ref = _refs()
        targets = [V[ch] for ch in fin]
        coda = fin[-1] if fin[-1] in 'nN' else None
        vt = targets[:-1] if coda else targets
        short_glide = ini in ('b', 'p', 'm', 'f', 'r') and fin == 'uo'
        if short_glide and ini != 'r':  # after b/p/m/f the rounding is in the lips already: go straight to o, F1 up fast like a stop
            vt = [(500, 850, 2450)]
        elif short_glide:  # ruo: a brief rounded on-glide, then o (a long u would be heard as a separate 'wo')
            vt = [tuple(0.5 * a + 0.5 * b for a, b in zip(V['u'], (500, 850, 2450))), (500, 850, 2450)]
        first = vt[0]
        Z = (0, 0, 0)  # nasal weights (m, n, ng)
        tv = t
        if ini:
            kind, clo, ns, fc, fbw, db, tr = MANNER[ini]
            clo, ns, tr = clo * k, ns * k * (0.75 if ini == 'r' and fin == 'uo' else 1), tr
            L0 = locus(PLACE[ini], first)
            if kind in ('stop', 'asp'):  # at a stop's release the jaw is already opening: F1 starts well up, unlike a nasal
                L0 = (max(L0[0], 0.65 * first[0]), L0[1], L0[2])
            lin = 10 ** (db / 20) * ref['vowel']
            if kind in ('stop', 'asp'):
                fc_ = fc or (1.1 * L0[1] if first[1] < 1500 else 0.5 * (L0[1] + L0[2]))
                afv = lin / fric_rms(fc_, fbw)
                rel = t + clo
                bp += [(t, *L0, 0, 0, 0, fc_, fbw, *Z), (rel, *L0, 0, 0, 0, fc_, fbw, *Z),
                       (rel + 0.001, *L0, 0, 0, afv, fc_, fbw, *Z), (rel + min(ns, 0.012), *L0, 0, 0, 0, fc_, fbw, *Z)]
                if kind == 'stop':
                    tv = rel + 0.015 * k
                    bp += [(tv, *L0, 0.85, breathy, 0, fc_, fbw, *Z), (tv + 0.02, *fast_f1(L0, first), 1.0, breathy, 0, fc_, fbw, *Z)]
                    tv_tr = tv + tr
                else:  # aspiration: breath through the moving vocal tract, the transition happens inside it
                    ahv = lin / ref['asp'] / 0.9
                    mid = tuple(0.5 * a + 0.5 * b for a, b in zip(L0, first))
                    bp += [(rel + 0.012, *L0, 0, ahv, 0, fc_, fbw, *Z), (rel + ns * 0.6, *mid, 0, ahv * 0.8, 0, fc_, fbw, *Z),
                           (rel + ns, *first, 0.1, ahv * 0.5, 0, fc_, fbw, *Z)]
                    tv = rel + ns
                    tv_tr = tv + 0.02
            elif kind in ('aff', 'fric'):
                afv = lin / fric_rms(fc, fbw)
                if clo:
                    bp += [(t, *L0, 0, 0, 0, fc, fbw, *Z), (t + clo, *L0, 0, 0, 0, fc, fbw, *Z)]
                on = t + clo
                Lf = (0.75 * first[0], L0[1], L0[2])
                bp += [(on + 0.001, *Lf, 0, 0, afv * (1.4 if clo else 0.15), fc, fbw, *Z), (on + (0.02 if clo else 0.035), *Lf, 0, 0, afv, fc, fbw, *Z),
                       (on + ns - 0.015, *Lf, 0, 0, afv, fc, fbw, *Z), (on + ns, *Lf, 0.8, 0, afv * 0.4, fc, fbw, *Z),
                       (on + ns + 0.02, *fast_f1(Lf, first), 1.0, 0, 0, fc, fbw, *Z)]
                tv = on + ns
                tv_tr = tv + tr
            elif kind == 'h':  # Mandarin h is a velar fricative: noise through the tract, strong-ish
                ahv = lin / ref['asp'] / 0.9
                bp += [(t, *L0, 0, 0, 0, 0, 0, *Z), (t + 0.015, *L0, 0, ahv, 0, 0, 0, *Z), (t + ns - 0.01, *L0, 0, ahv * 0.8, 0, 0, 0, *Z),
                       (t + ns, *L0, 0.3, ahv * 0.3, 0, 0, 0, *Z)]
                tv = t + ns
                tv_tr = tv + tr
            elif kind == 'nasal':  # murmur with closed mouth, then the release glides from the locus
                nm = (1, 0, 0) if ini == 'm' else (0, 1, 0)
                M = NASAL_MURMUR['m' if ini == 'm' else 'n']
                bp += [(t, *M, 0.0, 0, 0, 0, 0, *nm), (t + 0.015, *M, 0.75, 0, 0, 0, 0, *nm), (t + ns - 0.005, *M, 0.75, 0, 0, 0, 0, *nm),
                       (t + ns + 0.012, *L0, 0.9, 0, 0, 0, 0, *Z), (t + ns + 0.035, *fast_f1(L0, first), 1.0, 0, 0, 0, 0, *Z)]
                tv = t + ns + 0.012
                tv_tr = tv + tr
            else:  # liquids l, r (r with a light buzz of friction)
                if ini == 'l':
                    Lq = (360, 1150, 2800)
                    bp += [(t, *Lq, 0.0, 0, 0, 0, 0, *Z), (t + 0.015, *Lq, 0.55, 0, 0, 0, 0, *Z), (t + ns, *Lq, 0.65, 0, 0, 0, 0, *Z)]
                else:  # r = voiced retroflex: voicing and a light friction together (friction fades in), F3 held low
                    Lq = (420, 1300, 1600)
                    afv = lin / fric_rms(fc, fbw)
                    bp += [(t, *Lq, 0.0, 0, 0, fc, fbw, *Z), (t + 0.02, *Lq, 0.5, 0, afv * 0.4, fc, fbw, *Z),
                           (t + 0.045, *Lq, 0.6, 0, afv, fc, fbw, *Z), (t + ns, *Lq, 0.7, 0, afv * 0.7, fc, fbw, *Z),
                           (t + ns + 0.03, *tuple(0.6 * a + 0.4 * b for a, b in zip(Lq, first)), 0.9, 0, 0, fc, fbw, *Z),
                           (t + ns + 0.07, first[0], first[1], 0.5 * Lq[2] + 0.5 * first[2], 1.0, 0, 0, fc, fbw, *Z)]
                tv = t + ns
                tv_tr = tv + (0.06 if fin == 'uo' else 0.11) if ini == 'r' else tv + tr
        else:  # zero initial: a soft glottal onset
            bp += [(t, *first, 0.0, 0.0, 0, 0, 0, *Z)]
            tv = t + 0.03 * k
            tv_tr = tv + 0.012
        end = t0 + d + offset - 0.04
        vlen = max(0.06, end - tv)
        vend = tv + vlen * (0.76 if coda else 1.0)
        # vowel targets: the first reached after the transition, the rest spread to 75 % of the vowel
        for j_, tg in enumerate(vt):
            tt_ = min(tv_tr, vend - 0.03) if j_ == 0 else (min(tv_tr + 0.035, vend - 0.02) if short_glide else tv + (vend - tv) * (0.3 + 0.45 * j_ / max(1, len(vt) - 1)))
            bp.append((tt_, *tg, 1.0, breathy, 0, 0, 0, *Z))
        if coda:  # the vowel turns nasal, glides toward the coda's place, then a murmur
            P_ = 'alv' if coda == 'n' else 'vel'
            Lc = locus(P_, vt[-1])
            nw = (0, 0.35, 0) if coda == 'n' else (0, 0, 0.35)
            nf = (0, 1, 0) if coda == 'n' else (0, 0, 1)
            bp += [(vend - 0.04, *vt[-1], 1.0, breathy, 0, 0, 0, *Z), (vend, *Lc, 0.9, 0, 0, 0, 0, *nw),
                   (vend + 0.03, *NASAL_MURMUR[coda], 0.5, 0, 0, 0, 0, *nf), (end - 0.015, *NASAL_MURMUR[coda], 0.4, 0, 0, 0, 0, *nf)]
            bp.append((end, *NASAL_MURMUR[coda], 0.0, 0, 0, 0, 0, *nf))
        else:
            nxt = V[parsed[si + 1][1][0]] if si + 1 < len(score) else vt[-1]
            lean = tuple(0.8 * u + 0.2 * w for u, w in zip(vt[-1], nxt))
            bp.append((vend - 0.02, *lean, 1.0, breathy, 0, 0, 0, *Z))
            bp.append((end, *vt[-1], 0.0, 0, 0, 0, 0, *Z))
        # pitch and loudness follow the group's shared contour for this syllable
        p = base_f0 * ratio
        cont, amp, wob = pros[si][:3]
        spans.append((tv, end, wob))
        for frac, cc in cont:
            f0bp.append((tv + frac * (end - tv), p * 2 ** (cc / 1200)))
        gbp.append((t - 0.001, amp[0][1]))
        for frac, gg in amp:
            gbp.append((tv + frac * (end - tv), gg))
    bp.sort(key=lambda x: x[0])
    f0bp.sort(key=lambda x: x[0])
    A = np.array(bp, dtype=np.float64)
    tt = A[:, 0]
    keep = np.concatenate([[True], np.diff(tt) > 1e-6])
    A, tt = A[keep], tt[keep]
    def track(col, tau, fill=None):
        x = np.interp(T, tt, A[:, col]).astype(np.float32)
        if tau:
            a = np.exp(-1 / (tau * SR))
            x = lfilter([1 - a], [1, -a], x, zi=[x[0] * a])[0].astype(np.float32)
        return x
    # each voice's vocal tract is never quite still
    wob = sum(R.uniform(0.006, 0.012) * np.sin(2 * np.pi * R.uniform(0.3, 1.6) * T + R.uniform(0, 6.3)) for _ in range(3))
    F1, F2, F3 = (track(i, 0.007) * scale * (1 + wob * (1.3 if i == 1 else 1)) for i in (1, 2, 3))
    gb = np.array(sorted(gbp))
    gain = np.interp(T, gb[:, 0], gb[:, 1]).astype(np.float32)
    a_ = np.exp(-1 / (0.02 * SR))
    gain = lfilter([1 - a_], [1, -a_], gain, zi=[gain[0] * a_])[0].astype(np.float32)
    av, ah, af = track(4, 0.004) * gain, track(5, 0.004), track(6, 0.002)
    fc, fbw = track(7, 0.004), track(8, 0.004)
    nm, nn, nng = track(9, 0.008), track(10, 0.008), track(11, 0.008)
    nas = np.minimum(1, nm + nn + nng)
    F4 = np.full(n, 3350 * scale, np.float32)
    F5 = np.full(n, 3900 * scale, np.float32)
    F6 = np.full(n, 4950 * scale, np.float32)
    F7 = np.full(n, 5900 * scale, np.float32)
    F8 = np.full(n, 6900 * scale, np.float32)
    B1 = 70 + 40 * nas + 0.06 * F1
    B = np.stack([B1, 90 + 200 * nas, 130 + 250 * nas, 230 + 250 * nas, 300 + 300 * nas, 420 + 300 * nas,
                  500 + 300 * nas, 650 + 300 * nas]).astype(np.float32)
    F = np.stack([F1, F2, F3, F4, F5, F6, F7, F8]).astype(np.float32)
    # pitch: the group's continuous contour as this voice follows it (no per-syllable steps any more)
    tg, cg = contour(score, pros, offset + 0.015, R)
    cents = np.interp(T, tg, cg)
    f0 = (base_f0 * 2 ** (cents / 1200)).astype(np.float32)
    drift = np.cumsum(R.normal(0, 1, n // 4410 + 2))
    drift = (drift - drift.mean()) / (np.abs(drift).max() + 1e-9) * R.uniform(1, 2.5)
    drift = np.interp(T, np.arange(len(drift)) * 0.1, drift)
    # flutter: the small fast unsteadiness of a real voice, each voice its own, too small to wander apart
    fl = R.normal(0, 1, n // 441 + 2)
    fl = lfilter([0.25], [1, -0.75], fl)
    fl = fl / (fl.std() + 1e-9) * R.uniform(4.0, 6.0)  # this voice's own small tremble
    vib = np.interp(T, np.arange(len(fl)) * 0.01, fl)
    # Klatt's flutter: three unrelated slow sines (12.7, 7.1, 4.7 Hz), about 1 % of F0, each voice its own phases
    flt = sum(np.sin(2 * np.pi * fq * R.uniform(0.95, 1.05) * T + R.uniform(0, 6.3)) for fq in (12.7, 7.1, 4.7))
    vib = vib + 6.0 * flt
    # a voice is a little louder where it is higher
    loc = cents - np.interp(T, tg, sosfiltfilt(butter(2, 2, 'low', fs=200, output='sos'), cg))
    av = av * 2 ** (np.clip(loc, -200, 200) / 900)
    rise = 12 * T / T[-1]  # a group creeps sharp over a long recitation
    f0 = (f0 * 2 ** ((drift + vib + rise) / 1200)).astype(np.float32)
    oq = (oq0 + 0.08 * (1 - np.minimum(1, av / np.maximum(gain, 1e-3))) + 0.16 * (1 - np.minimum(gain, 1))).astype(np.float32)
    ah = ah + breathy * 0.8 * (1 - np.minimum(gain, 1)) * (av > 0.05)
    oq = oq + OQ_SHIFT
    g = glottal(f0, oq)
    asp = noise(n)
    src = g * av + asp * ah * 0.9
    y = cascade(src, F, B)
    if TILT_DB:  # lift 1-4 kHz, where F2/F3 and the consonant transitions live
        from scipy.signal import lfilter as _lf
        A_ = 10 ** (TILT_DB / 40); w0 = 2 * np.pi * 1200 / SR; al = np.sin(w0) / 2 * np.sqrt(2)
        cs = np.cos(w0); sA = 2 * np.sqrt(A_) * al
        b_ = [A_ * ((A_ + 1) + (A_ - 1) * cs + sA), -2 * A_ * ((A_ - 1) + (A_ + 1) * cs), A_ * ((A_ + 1) + (A_ - 1) * cs - sA)]
        a_ = [(A_ + 1) - (A_ - 1) * cs + sA, 2 * ((A_ - 1) - (A_ + 1) * cs), (A_ + 1) - (A_ - 1) * cs - sA]
        y = _lf(np.array(b_) / a_[0], np.array(a_) / a_[0], y).astype(np.float32) / A_ ** 0.5
    # nasality: the mouth cavity adds an anti-resonance (m about 1 kHz, n about 1.8 kHz, ng above 3 kHz) and the
    # highs drop
    from scipy.signal import iirnotch, tf2sos
    def nasal(y_, notch, lp_hz):
        b_, a_ = iirnotch(notch, 2.0, fs=SR)
        return sosfilt(tf2sos(b_, a_), sosfilt(butter(2, lp_hz, 'low', fs=SR, output='sos'), y_)).astype(np.float32)
    if nas.max() > 0:
        y = y * (1 - nas) + nasal(y, 1000, 2200) * nm * 1.3 + nasal(y, 1800, 2600) * nn * 1.3 + nasal(y, 3000, 1800) * nng * 1.3
    # frication: differentiated noise through one resonator at the place of articulation (levels set in dB re vowel)
    fn = np.diff(noise(n + 1)).astype(np.float32)
    fz = cascade(fn, np.maximum(fc, 300)[None, :], np.maximum(fbw, 300)[None, :])
    hp = lambda hz: sosfilt(butter(4, hz, 'high', fs=SR, output='sos'), fz).astype(np.float32)
    fz = np.where(fc > 5500, hp(4000), np.where(fc > 3700, hp(3000), np.where(fc > 2500, hp(1800), fz)))
    y = y + fz * af
    # breath high up (3.5 kHz and above), following the voicing, about 30 dB under the vowel
    hf = sosfilt(butter(2, 3500, 'high', fs=SR, output='sos'), noise(n)).astype(np.float32)
    y = y + hf * av * (10 ** (-30 / 20) * _refs()['vowel'] / 0.4)
    return y * loud


# ---------------------------------------------------------------- instruments
def muyu(n, times, R):
    out = np.zeros(n, np.float32)
    L = int(0.35 * SR)
    t = np.arange(L) / SR
    for when, vel in times:
        f = MUYU_F * R.uniform(0.99, 1.01)
        s = np.zeros(L)
        for ratio, amp, dec in [(1, 1, 0.06 * MUYU_DECAY), (1.72, 0.4, 0.035 * MUYU_DECAY), (2.86, 0.2, 0.022 * MUYU_DECAY), (4.5, 0.1, 0.014 * MUYU_DECAY)]:
            s += amp * np.sin(2 * np.pi * f * ratio * t) * np.exp(-t / dec)
        click = np.random.default_rng(int(when * 1000)).normal(0, 1, L) * np.exp(-t / 0.0015)
        s += 0.6 * MUYU_CLICK * sosfilt(butter(2, [1200, 5000], 'band', fs=SR, output='sos'), click)
        s *= np.minimum(1, t / 0.0015) * vel
        i = int(when * SR)
        out[i:i + L] += s[:max(0, min(L, n - i))]
    return out


def bowl(n, when, f, parts, R, amp=1.0):
    out = np.zeros(n, np.float32)
    dur = max(d for _, _, d in parts) * 5
    L = int(dur * SR)
    t = np.arange(L) / SR
    s = np.zeros(L)
    for ratio, a, dec in parts:
        s += a * np.sin(2 * np.pi * f * ratio * t + R.uniform(0, 6.3)) * np.exp(-t / dec)
    s *= np.minimum(1, t / 0.002) * amp
    i = int(when * SR)
    out[i:i + L] += s[:max(0, min(L, n - i))]
    return out


DAQING = [(1, 1, 3.2), (1.0035, 0.8, 3.0), (2.71, 0.45, 1.6), (2.716, 0.35, 1.5), (5.08, 0.18, 0.7), (8.2, 0.07, 0.35)]
YINQING = [(1, 1, 1.1), (1.002, 0.7, 1.0), (2.76, 0.35, 0.45), (5.4, 0.12, 0.2)]


def hall_ir(R, rt_low=2.4, rt_high=1.3, length=3.2):
    L = int(length * SR)
    t = np.arange(L) / SR
    ir = []
    for ch in range(2):
        nz = R.normal(0, 1, L)
        lo = sosfilt(butter(2, 700, 'low', fs=SR, output='sos'), nz) * np.exp(-6.9 * t / rt_low)
        hi = sosfilt(butter(2, 700, 'high', fs=SR, output='sos'), nz) * np.exp(-6.9 * t / rt_high)
        x = (lo + 0.6 * hi) * np.minimum(1, t / 0.03)
        x = sosfilt(butter(2, 5000, 'low', fs=SR, output='sos'), x)
        for d, g in [(0.011, 0.5), (0.019, 0.4), (0.027, 0.33), (0.041, 0.25), (0.053, 0.2)]:
            x[int((d + R.uniform(-0.002, 0.002)) * SR)] += g * 6
        ir.append(x / np.sqrt(np.sum(x ** 2)))
    return np.stack(ir)


def main():
    kind, seed, path = sys.argv[1], int(sys.argv[2]), sys.argv[3]
    R = np.random.default_rng(seed)
    lib.vox_seed(seed)
    score, end = (score_xinjing if kind == 'xinjing' else score_nianfo)(R)
    pros = prosody(score, kind == 'nianfo', R)
    n = int((end + 3.5) * SR)
    base = 87.365 * 1.5  # C3, a fifth above the bell's hum
    import os
    cache = path + '.voices.npy'
    if os.environ.get('REUSE') and os.path.exists(cache):
        voices = np.load(cache)
    else:
        NV = 18
        L = np.zeros(n, np.float32)
        Rr = np.zeros(n, np.float32)
        for v in range(NV):
            leader = v == 0
            y = render_voice(score, pros, n, R, base * 2 ** (R.normal(0, 7 if not leader else 0) / 1200), R.uniform(0.96, 1.05),
                             0 if leader else R.normal(0, 0.006), (1.6 if leader else R.uniform(0.6, 1.0)),
                             R.uniform(0.02, 0.05), R.uniform(0.52, 0.62), leader, (9, 16) if not leader else (30, 40))
            pan = 0 if leader else R.uniform(-0.65, 0.65)
            L += y * np.cos((pan + 1) * np.pi / 4)
            Rr += y * np.sin((pan + 1) * np.pi / 4)
            print('voice', v, file=sys.stderr)
        voices = np.stack([L, Rr]) / np.sqrt(NV)
        np.save(cache, voices.astype(np.float32))
    # 木鱼 on every syllable (the leader's grid), 大磬 and 引磬 at the opening and close
    beats = knock_times(kind, score, R)
    m = muyu(n, beats, R)
    q = (bowl(n, 0.4, 286, DAQING, R, 0.9) + bowl(n, 2.4, 1520, YINQING, R, 0.35) + bowl(n, 3.3, 1520, YINQING, R, 0.3)
         + bowl(n, end - 1.2, 1520, YINQING, R, 0.35) + bowl(n, end + 0.1, 286, DAQING, R, 0.85))
    inst = np.stack([m * 0.95 + q * 0.75, m * 1.05 + q * 0.75])
    dry = voices * 1.0 + inst * MUYU_GAIN
    ir = hall_ir(R)
    wet = np.stack([fftconvolve(dry[0], ir[0])[:n], fftconvolve(dry[1], ir[1])[:n]])
    mix = dry + 0.18 * wet  # mostly dry: the player adds the distance and the courtyard
    mix = sosfilt(butter(2, 70, 'high', fs=SR, output='sos'), mix)
    fade = np.minimum(1, (n - np.arange(n)) / (1.5 * SR))
    mix *= fade
    mix = mix / np.abs(mix).max() * 0.89
    with wave.open(path, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((mix.T * 32767).astype('<i2').tobytes())
    print('done', round(n / SR, 1), 's', file=sys.stderr)


if __name__ == '__main__':
    main()
