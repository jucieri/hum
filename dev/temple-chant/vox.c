/* Voice core for the chant renderer: a glottal source and a Klatt-style cascade of formant resonators. */
#include <math.h>
#include <stdint.h>

static uint64_t s_rng = 88172645463325252ULL;
static double urand(void) { s_rng ^= s_rng << 13; s_rng ^= s_rng >> 7; s_rng ^= s_rng << 17; return (s_rng >> 11) * (1.0 / 9007199254740992.0); }
static double grand(void) { double u = urand() + 1e-12, v = urand(); return sqrt(-2 * log(u)) * cos(6.283185307179586 * v); }
void vox_seed(uint64_t s) { s_rng = s * 2654435761ULL + 1; for (int i = 0; i < 10; i++) urand(); }

/* Glottal flow derivative (KLGLOTT88 shape over the open phase, closed after), polyBLEP at the closure step.
   f0, oq per sample; jitter/shimmer are per-period relative deviations. Peak about 2 at closure. */
void vox_glottal(const float *f0, const float *oq, int n, float sr, float jitter, float shimmer, float *out) {
  double ph = urand(), per_f = 1, per_a = 1, q = 0.6;
  for (int i = 0; i < n; i++) {
    double inc = f0[i] * per_f / sr;
    double prev = ph; ph += inc;
    if (ph >= 1) {
      ph -= 1; prev -= 1;
      per_f = 1 + jitter * grand(); per_a = 1 + shimmer * grand();
      if (per_f < 0.9) per_f = 0.9; if (per_f > 1.1) per_f = 1.1;
      q = oq[i]; if (q < 0.3) q = 0.3; if (q > 0.9) q = 0.9;
    }
    double x = ph / q, v = 0;
    if (ph >= 0 && x < 1) v = (2 * x - 3 * x * x) * 2.0 * per_a;
    out[i] = (float)v;
    if (prev < q && ph >= q && inc > 0) { /* closure step of +2 happened t samples before this one */
      double t = (ph - q) / inc, h = 2.0 * per_a;
      out[i] += (float)(-h * (1 - t) * (1 - t) / 2);
      if (i > 0) out[i - 1] += (float)(h * t * t / 2);
    }
  }
}

/* Cascade of K two-pole resonators with unity gain at DC; F and B are K rows of n samples. */
void vox_cascade(const float *in, int n, float sr, const float *F, const float *B, int K, float *out, double *st) {
  double a[8], b[8], c[8];
  for (int i = 0; i < n; i++) {
    if ((i & 7) == 0)
      for (int k = 0; k < K; k++) {
        double f = F[k * n + i], bw = B[k * n + i];
        if (f > sr * 0.45) f = sr * 0.45;
        c[k] = -exp(-2 * M_PI * bw / sr);
        b[k] = 2 * exp(-M_PI * bw / sr) * cos(2 * M_PI * f / sr);
        a[k] = 1 - b[k] - c[k];
      }
    double x = in[i];
    for (int k = 0; k < K; k++) {
      double y = a[k] * x + b[k] * st[2 * k] + c[k] * st[2 * k + 1];
      st[2 * k + 1] = st[2 * k]; st[2 * k] = y; x = y;
    }
    out[i] = (float)x;
  }
}

/* White noise, uniform -1..1. */
void vox_noise(int n, float *out) { for (int i = 0; i < n; i++) out[i] = (float)(urand() * 2 - 1); }
