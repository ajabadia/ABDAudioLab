/**
 * Sub-sample cross-correlation alignment and time-domain metric calculation.
 */

import { resampleAudioChannel } from '@abdsynths/shared/formats/neuron';

export function alignAndComputeTimeMetrics(pcmA, pcmB, matchLoudness) {
  const sr = pcmA.sampleRate || 48000;
  const monoFromPcm = (p) => {
    if (!p.right) return p.left;
    const out = new Float32Array(p.left.length);
    for (let i = 0; i < out.length; i++) out[i] = 0.5 * (p.left[i] + p.right[i]);
    return out;
  };

  let bLeft = pcmB.left;
  let bRight = pcmB.right || pcmB.left;
  if (pcmB.sampleRate && pcmB.sampleRate !== sr) {
    bLeft = resampleAudioChannel(bLeft, pcmB.sampleRate, sr);
    bRight = resampleAudioChannel(bRight, pcmB.sampleRate, sr);
  }
  const aLeft = pcmA.left;
  const aRight = pcmA.right || pcmA.left;
  const aMono = monoFromPcm(pcmA);
  const bMono = pcmB.right ? new Float32Array(bLeft.length) : bLeft;
  if (pcmB.right) {
    for (let i = 0; i < bLeft.length; i++) bMono[i] = 0.5 * (bLeft[i] + bRight[i]);
  }

  const searchLen = Math.min(aMono.length, bMono.length, Math.min(sr, 24000));
  const maxLag = Math.min(2048, Math.floor(searchLen / 4));
  let bestLag = 0;
  let bestCorr = -Infinity;
  const lagCorr = (lag) => {
    let dot = 0, ea = 0, eb = 0;
    for (let i = maxLag; i < searchLen - maxLag; i++) {
      const av = aMono[i];
      const bv = bMono[i + lag];
      dot += av * bv;
      ea += av * av;
      eb += bv * bv;
    }
    const denom = Math.sqrt(ea * eb);
    return denom > 1e-12 ? dot / denom : 0;
  };
  for (let lag = -maxLag; lag <= maxLag; lag++) {
    const c = lagCorr(lag);
    if (c > bestCorr) { bestCorr = c; bestLag = lag; }
  }
  const cPrev = lagCorr(Math.max(-maxLag, bestLag - 1));
  const cNext = lagCorr(Math.min(maxLag, bestLag + 1));
  const denomP = 2 * (cPrev - 2 * bestCorr + cNext);
  const fracLag = Math.abs(denomP) > 1e-9 ? Math.max(-0.5, Math.min(0.5, (cPrev - cNext) / denomP)) : 0;
  const subSampleOffset = bestLag + fracLag;
  const timeOffsetMs = (subSampleOffset / sr) * 1000.0;

  const aStart = bestLag < 0 ? -bestLag : 0;
  const bStart = bestLag > 0 ? bestLag : 0;
  const alignedLen = Math.max(1, Math.min(aLeft.length - aStart, bLeft.length - bStart));

  const alL = new Float32Array(alignedLen), alR = new Float32Array(alignedLen);
  const blL = new Float32Array(alignedLen), blR = new Float32Array(alignedLen);
  let sumSqA = 0, sumSqB = 0;
  for (let i = 0; i < alignedLen; i++) {
    alL[i] = aLeft[aStart + i]; alR[i] = aRight[aStart + i];
    blL[i] = bLeft[bStart + i]; blR[i] = bRight[bStart + i];
    const ma = 0.5 * (alL[i] + alR[i]);
    const mb = 0.5 * (blL[i] + blR[i]);
    sumSqA += ma * ma; sumSqB += mb * mb;
  }

  const rmsA = Math.sqrt(sumSqA / alignedLen);
  const rmsB = Math.sqrt(sumSqB / alignedLen);
  const scaleB = matchLoudness && rmsB > 1e-9 ? rmsA / rmsB : 1.0;

  const resL = new Float32Array(alignedLen), resR = new Float32Array(alignedLen);
  const alignedAMono = new Float32Array(alignedLen), alignedBMono = new Float32Array(alignedLen);
  let errSq = 0, sigSq = 0, dotTime = 0, sigBSq = 0;
  let earlyA = 0, earlyB = 0, lateA = 0, lateB = 0;
  const s10 = Math.floor(sr * 0.01), s110 = Math.min(alignedLen, Math.floor(sr * 0.11));
  const s200 = Math.min(alignedLen, Math.floor(sr * 0.2)), s400 = Math.min(alignedLen, Math.floor(sr * 0.4));
  let bL2 = 0, bR2 = 0, bLR = 0;

  for (let i = 0; i < alignedLen; i++) {
    const scL = blL[i] * scaleB, scR = blR[i] * scaleB;
    blL[i] = scL; blR[i] = scR;
    resL[i] = alL[i] - scL; resR[i] = alR[i] - scR;
    const ma = 0.5 * (alL[i] + alR[i]), mb = 0.5 * (scL + scR);
    alignedAMono[i] = ma; alignedBMono[i] = mb;
    const diff = ma - mb;
    errSq += diff * diff; sigSq += ma * ma; sigBSq += mb * mb; dotTime += ma * mb;
    bL2 += scL * scL; bR2 += scR * scR; bLR += scL * scR;
    if (i >= s10 && i < s110) { earlyA += ma * ma; earlyB += mb * mb; }
    else if (i >= s200 && i < s400) { lateA += ma * ma; lateB += mb * mb; }
  }

  const esrRatio = errSq / Math.max(1e-12, sigSq);
  const esrDb = Math.max(-120, Math.min(40, 10 * Math.log10(Math.max(1e-12, esrRatio))));
  const timeRho = Math.sqrt(sigSq * sigBSq) > 1e-12 ? dotTime / Math.sqrt(sigSq * sigBSq) : 0;
  const ratioA = 10 * Math.log10((earlyA + 1e-12) / (lateA + 1e-12));
  const ratioB = 10 * Math.log10((earlyB + 1e-12) / (lateB + 1e-12));
  const envelopeSlopeDeltaDb = s400 > s200 ? ratioB - ratioA : 0.0;

  return {
    sr, esrDb, timeRho, subSampleOffset, timeOffsetMs, envelopeSlopeDeltaDb,
    bL2, bR2, bLR, alignedAMono, alignedBMono,
    aligned: { leftA: alL, rightA: alR, leftB: blL, rightB: blR, resL, resR, sampleRate: sr }
  };
}
