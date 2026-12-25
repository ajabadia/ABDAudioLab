/**
 * Radix-2 FFT and averaged power spectrum computation for client-side A/B analysis.
 */

export function radix2FftMagSquared(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2.0 * Math.PI) / len;
    const wlenRe = Math.cos(ang);
    const wlenIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wRe = 1.0;
      let wIm = 0.0;
      const half = len >> 1;
      for (let j = 0; j < half; j++) {
        const uRe = re[i + j];
        const uIm = im[i + j];
        const vRe = re[i + j + half] * wRe - im[i + j + half] * wIm;
        const vIm = re[i + j + half] * wIm + im[i + j + half] * wRe;
        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + half] = uRe - vRe;
        im[i + j + half] = uIm - vIm;
        const nextWRe = wRe * wlenRe - wIm * wlenIm;
        wIm = wRe * wlenIm + wIm * wlenRe;
        wRe = nextWRe;
      }
    }
  }
  const halfBins = (n >> 1) + 1;
  const magSq = new Float32Array(halfBins);
  for (let k = 0; k < halfBins; k++) {
    magSq[k] = re[k] * re[k] + im[k] * im[k];
  }
  return magSq;
}

export function computeAvgSpectrum(signal, fftSize = 2048) {
  const bins = (fftSize >> 1) + 1;
  const avg = new Float64Array(bins);
  if (!signal || signal.length === 0) return avg;
  const hop = fftSize >> 1;
  const re = new Float64Array(fftSize);
  const im = new Float64Array(fftSize);
  const hann = new Float64Array(fftSize);
  for (let i = 0; i < fftSize; i++) {
    hann[i] = 0.5 * (1.0 - Math.cos((2.0 * Math.PI * i) / (fftSize - 1)));
  }
  let frames = 0;
  for (let offset = 0; offset + fftSize <= signal.length || frames === 0; offset += hop) {
    re.fill(0);
    im.fill(0);
    const limit = Math.min(fftSize, signal.length - offset);
    for (let i = 0; i < limit; i++) {
      re[i] = signal[offset + i] * hann[i];
    }
    const magSq = radix2FftMagSquared(re, im);
    for (let k = 0; k < bins; k++) avg[k] += magSq[k];
    frames++;
    if (offset + fftSize >= signal.length || frames >= 32) break;
  }
  const norm = frames > 0 ? 1.0 / (frames * fftSize) : 1.0;
  for (let k = 0; k < bins; k++) avg[k] *= norm;
  return avg;
}
