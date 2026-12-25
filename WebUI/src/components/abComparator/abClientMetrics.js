/**
 * Client-side spectral and metrological A/B comparison metrics.
 */

import { computeAvgSpectrum } from './abFftMath.js';
import { alignAndComputeTimeMetrics } from './abAlignmentMath.js';

export function computeClientSideAbMetrics(pcmA, pcmB, matchLoudness) {
  const t = alignAndComputeTimeMetrics(pcmA, pcmB, matchLoudness);
  const { sr, alignedAMono, alignedBMono } = t;

  const fftSize = 2048;
  const specA = computeAvgSpectrum(alignedAMono, fftSize);
  const specB = computeAvgSpectrum(alignedBMono, fftSize);
  const binHz = sr / fftSize;

  let sDot = 0, sNa = 0, sNb = 0;
  for (let k = 1; k < specA.length; k++) {
    const la = Math.log10(specA[k] + 1e-12) + 12;
    const lb = Math.log10(specB[k] + 1e-12) + 12;
    sDot += la * lb;
    sNa += la * la;
    sNb += lb * lb;
  }
  const spectralCorrelation = Math.sqrt(sNa * sNb) > 1e-12 ? sDot / Math.sqrt(sNa * sNb) : 0;

  const thirdOctaveDeltasDb = [];
  let bandDot = 0, bandNa = 0, bandNb = 0;
  for (let b = 0; b < 24; b++) {
    const fc = 63.0 * Math.pow(2.0, b / 3.0);
    const fLo = fc * Math.pow(2.0, -1.0 / 6.0);
    const fHi = fc * Math.pow(2.0, 1.0 / 6.0);
    const kLo = Math.max(1, Math.floor(fLo / binHz));
    const kHi = Math.min(specA.length - 1, Math.ceil(fHi / binHz));
    let ea = 1e-12, eb = 1e-12;
    for (let k = kLo; k <= kHi; k++) {
      ea += specA[k];
      eb += specB[k];
    }
    const la = Math.max(0, 10 * Math.log10(ea) + 120);
    const lb = Math.max(0, 10 * Math.log10(eb) + 120);
    bandDot += la * lb;
    bandNa += la * la;
    bandNb += lb * lb;
    thirdOctaveDeltasDb.push(Math.max(-24, Math.min(24, 10 * Math.log10(eb / ea))));
  }
  const specSimPct = Math.sqrt(bandNa * bandNb) > 1e-12 ? (bandDot / Math.sqrt(bandNa * bandNb)) * 100.0 : 100.0;

  const bandEnergy = (spec, fLo, fHi) => {
    const kLo = Math.max(1, Math.floor(fLo / binHz));
    const kHi = Math.min(spec.length - 1, Math.ceil(fHi / binHz));
    let sum = 1e-12;
    for (let k = kLo; k <= kHi; k++) sum += spec[k];
    return sum;
  };
  const bA1 = bandEnergy(specA, 20, 250), bA2 = bandEnergy(specA, 250, 1000), bA3 = bandEnergy(specA, 1000, 4000), bA4 = bandEnergy(specA, 4000, 20000);
  const totA = Math.max(1e-12, bA1 + bA2 + bA3 + bA4);
  const bB1 = bandEnergy(specB, 20, 250), bB2 = bandEnergy(specB, 250, 1000), bB3 = bandEnergy(specB, 1000, 4000), bB4 = bandEnergy(specB, 4000, 20000);
  const totB = Math.max(1e-12, bB1 + bB2 + bB3 + bB4);

  const macroBands = {
    bassRefPct: (bA1 / totA) * 100, bassCapPct: (bB1 / totB) * 100,
    lowMidRefPct: (bA2 / totA) * 100, lowMidCapPct: (bB2 / totB) * 100,
    highMidRefPct: (bA3 / totA) * 100, highMidCapPct: (bB3 / totB) * 100,
    highRefPct: (bA4 / totA) * 100, highCapPct: (bB4 / totB) * 100
  };

  const bands5Db = {
    sub: 10 * Math.log10(bandEnergy(specB, 20, 120) / bandEnergy(specA, 20, 120)),
    low: 10 * Math.log10(bandEnergy(specB, 120, 400) / bandEnergy(specA, 120, 400)),
    mid: 10 * Math.log10(bandEnergy(specB, 400, 2500) / bandEnergy(specA, 400, 2500)),
    high: 10 * Math.log10(bandEnergy(specB, 2500, 8000) / bandEnergy(specA, 2500, 8000)),
    air: 10 * Math.log10(bandEnergy(specB, 8000, 20000) / bandEnergy(specA, 8000, 20000))
  };

  const fftCurveA = [], fftCurveB = [], fftCurveDelta = [];
  for (let i = 0; i < 80; i++) {
    const f = 20.0 * Math.pow(24000.0 / 20.0, i / 79.0);
    const k = Math.max(1, Math.min(specA.length - 1, Math.round(f / binHz)));
    const dba = Math.max(-58, Math.min(0, 10 * Math.log10(specA[k] + 1e-12)));
    const dbb = Math.max(-58, Math.min(0, 10 * Math.log10(specB[k] + 1e-12)));
    fftCurveA.push(dba);
    fftCurveB.push(dbb);
    fftCurveDelta.push(Math.max(-58, Math.min(0, Math.abs(dba - dbb) * 3.0 - 48.0)));
  }

  return {
    metrics: {
      esrDb: t.esrDb,
      correlationRho: Math.max(0, Math.min(1, t.timeRho)),
      spectralCorrelation: Math.max(0, Math.min(1, spectralCorrelation)),
      specSimPct: Math.max(0, Math.min(100, specSimPct)),
      subSampleOffset: t.subSampleOffset,
      timeOffsetMs: t.timeOffsetMs,
      envelopeSlopeDeltaDb: t.envelopeSlopeDeltaDb,
      thirdOctaveDeltasDb,
      macroBands,
      bands5Db,
      fftCurveA,
      fftCurveB,
      fftCurveDelta,
      stereoMetrics: {
        candLrBalanceDb: 10 * Math.log10((t.bR2 + 1e-12) / (t.bL2 + 1e-12)),
        candStereoCorrelation: Math.sqrt(t.bL2 * t.bR2) > 1e-12 ? t.bLR / Math.sqrt(t.bL2 * t.bR2) : 1.0
      },
      calculated: true
    },
    aligned: t.aligned
  };
}
