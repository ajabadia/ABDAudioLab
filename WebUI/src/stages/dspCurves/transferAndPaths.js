/**
 * Stage 3 DSP Curves: Coordinate Mapping, Transfer Functions & SVG Paths
 */

const MIN_FREQ = 20.0;
const MAX_FREQ = 20000.0;
const LOG_DECIMAL_SPAN = Math.log10(MAX_FREQ / MIN_FREQ);

/**
 * Maps frequency in Hz to normalized 0..1 X coordinate (logarithmic scale)
 */
export function freqToNormX(f) {
  const clamped = Math.max(MIN_FREQ, Math.min(MAX_FREQ, f));
  return Math.log10(clamped / MIN_FREQ) / LOG_DECIMAL_SPAN;
}

/**
 * Maps normalized 0..1 X to frequency in Hz
 */
export function normXToFreq(normX) {
  return MIN_FREQ * Math.pow(10, normX * LOG_DECIMAL_SPAN);
}

/**
 * Maps dB to normalized Y (0 at maxDb, 1 at minDb)
 */
export function dbToNormY(db, minDb = -18, maxDb = 18) {
  const clamped = Math.max(minDb, Math.min(maxDb, db));
  return (maxDb - clamped) / (maxDb - minDb);
}

/**
 * Computes transfer function magnitude H(f) in dB for a point from real measured data
 */
export function computePointTransferFunction(pt = null, typologyId = '', numBins = 64) {
  if (pt && pt.curve && Array.isArray(pt.curve.points) && pt.curve.points.length > 0) {
    const freqs = pt.curve.points.map(p => p.freq);
    const magsDb = pt.curve.points.map(p => p.mag);
    return { freqs, magsDb, phasesDeg: [], groupDelaysMs: [], fc: pt.detectedF0Hz || 1000, hasData: true };
  }
  return { freqs: [], magsDb: [], phasesDeg: [], groupDelaysMs: [], fc: 1000, hasData: false };
}

/**
 * Computes mean curve and confidence envelope (+- sigma) across completed points with real data
 */
export function computeSuiteAggregate(points = [], typologyId = '', numBins = 64) {
  const completed = points.filter(p => p.status === 'COMPLETED' && p.curve && Array.isArray(p.curve.points));

  if (completed.length === 0) {
    const freqs = [];
    const meanDbs = [];
    const sigmaDbs = [];
    for (let i = 0; i < numBins; ++i) {
      freqs.push(normXToFreq(i / (numBins - 1)));
      meanDbs.push(0.0);
      sigmaDbs.push(0.0);
    }
    return { freqs, meanDbs, sigmaDbs, hasData: false };
  }

  const curves = completed.map(p => p.curve.points);
  const freqs = curves[0].map(pt => pt.freq);
  const meanDbs = [];
  const sigmaDbs = [];

  for (let i = 0; i < freqs.length; ++i) {
    let sum = 0;
    for (let c = 0; c < curves.length; ++c) {
      sum += (curves[c][i] ? curves[c][i].mag : 0);
    }
    const mean = sum / curves.length;
    meanDbs.push(mean);

    let varSum = 0;
    for (let c = 0; c < curves.length; ++c) {
      const diff = (curves[c][i] ? curves[c][i].mag : 0) - mean;
      varSum += diff * diff;
    }
    sigmaDbs.push(Math.sqrt(varSum / curves.length));
  }

  return { freqs, meanDbs, sigmaDbs, hasData: true };
}

/**
 * Generates an SVG path string from frequency and dB magnitude arrays
 */
export function generateSvgPath(freqs, dBs, width = 1000, height = 220, minDb = -18, maxDb = 18) {
  if (!freqs || freqs.length === 0 || !dBs || dBs.length === 0) return '';

  const points = freqs.map((f, i) => {
    const x = (freqToNormX(f) * width).toFixed(1);
    const y = (dbToNormY(dBs[i], minDb, maxDb) * (height - 30) + 16).toFixed(1);
    return `${x} ${y}`;
  });

  return 'M ' + points.join(' L ');
}

/**
 * Generates closed polygon path for confidence band (mean +- sigma)
 */
export function generateConfidencePolygon(freqs, meanDbs, sigmaDbs, width = 1000, height = 220, minDb = -18, maxDb = 18) {
  if (!freqs || freqs.length === 0) return '';

  const upperPoints = [];
  const lowerPoints = [];

  for (let i = 0; i < freqs.length; ++i) {
    const x = (freqToNormX(freqs[i]) * width).toFixed(1);
    const yUpper = (dbToNormY(meanDbs[i] + sigmaDbs[i], minDb, maxDb) * (height - 30) + 16).toFixed(1);
    const yLower = (dbToNormY(meanDbs[i] - sigmaDbs[i], minDb, maxDb) * (height - 30) + 16).toFixed(1);
    upperPoints.push(`${x} ${yUpper}`);
    lowerPoints.unshift(`${x} ${yLower}`);
  }

  return 'M ' + upperPoints.join(' L ') + ' L ' + lowerPoints.join(' L ') + ' Z';
}

/**
 * Generates FFT spectrum baseline or maps real spectrum bins into SVG paths
 */
export function generateFftSpectrum(spectrumBins = [], width = 1000, height = 220, noiseFloorDb = -96) {
  if (!spectrumBins || spectrumBins.length === 0) {
    const strokePath = `M 0 185 L ${width} 185`;
    const fillPath = `M 0 185 L ${width} 185 L ${width} ${height} L 0 ${height} Z`;
    return {
      strokePath,
      fillPath,
      h2Badge: { x: -100, y: -100 },
      h3Badge: { x: -100, y: -100 },
      hasData: false
    };
  }

  const numBins = spectrumBins.length;
  const points = spectrumBins.map((dbVal, idx) => {
    const x = ((idx / (numBins - 1)) * width).toFixed(1);
    const clampedDb = Math.max(-100, Math.min(0, dbVal));
    const normY = (clampedDb - (-100)) / 100.0;
    const y = (height - normY * (height - 35) - 15).toFixed(1);
    return `${x} ${y}`;
  });

  const strokePath = 'M ' + points.join(' L ');
  const fillPath = `M 0 185 L ` + points.join(' L ') + ` L ${width} 185 Z`;

  return {
    strokePath,
    fillPath,
    h2Badge: { x: -100, y: -100 },
    h3Badge: { x: -100, y: -100 },
    hasData: true
  };
}
