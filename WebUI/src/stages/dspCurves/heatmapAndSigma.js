/**
 * Stage 3 DSP Curves: 2D Spectral Heatmap & +-Sigma Confidence Corridors
 */
import { freqToNormX, dbToNormY } from './transferAndPaths.js';

/**
 * Maps dB value to scientific heatmap RGB color string (-18 dB to +18 dB)
 */
export function dbToHeatmapColor(db, minDb = -18, maxDb = 18) {
  const norm = Math.max(0, Math.min(1, (db - minDb) / (maxDb - minDb)));
  if (norm < 0.25) {
    const t = norm / 0.25;
    return `rgb(${Math.round(10 + t * 0)},${Math.round(25 + t * 140)},${Math.round(75 + t * 135)})`;
  } else if (norm < 0.5) {
    const t = (norm - 0.25) / 0.25;
    return `rgb(${Math.round(0 + t * 0)},${Math.round(165 + t * 65)},${Math.round(210 - t * 90)})`;
  } else if (norm < 0.75) {
    const t = (norm - 0.5) / 0.25;
    return `rgb(${Math.round(0 + t * 245)},${Math.round(230 - t * 40)},${Math.round(120 - t * 120)})`;
  }
  const t = (norm - 0.75) / 0.25;
  return `rgb(${Math.round(245 + t * 10)},${Math.round(190 - t * 130)},${Math.round(0 + t * 70)})`;
}

/**
 * Generates 2D spectral heatmap matrix data from real measurement points
 */
export function generateHeatmapSlices(points = [], typologyId = '', numFreqBins = 50) {
  const completed = points.filter(p => p.status === 'COMPLETED' && p.curve && Array.isArray(p.curve.points));
  if (completed.length === 0) {
    return {
      rows: [],
      hasData: false,
      totalCompleted: 0,
      totalPoints: points.length
    };
  }

  const rows = completed.map((pt, rowIdx) => {
    const cells = pt.curve.points.map((p) => ({
      freq: p.freq,
      normX: freqToNormX(p.freq),
      magDb: p.mag,
      color: dbToHeatmapColor(p.mag, -18, 18)
    }));
    return {
      pointIndex: pt.index || (rowIdx + 1),
      posPct: pt.posPct || 50,
      isCompleted: true,
      cells
    };
  });

  return {
    rows,
    hasData: true,
    totalCompleted: completed.length,
    totalPoints: points.length
  };
}

/**
 * Computes metrological confidence corridor and deviation data for +-sigma band view
 */
export function generateSigmaBandData(agg, width = 1000, height = 220) {
  if (!agg || !agg.hasData || !agg.freqs || agg.freqs.length === 0) return null;

  const minDb = -18;
  const maxDb = 18;
  const splitY = height * 0.65;

  const meanPoints = agg.freqs.map((f, i) => {
    const x = (freqToNormX(f) * width).toFixed(1);
    const y = (dbToNormY(agg.meanDbs[i], minDb, maxDb) * (splitY - 25) + 15).toFixed(1);
    return `${x} ${y}`;
  });
  const meanPathD = 'M ' + meanPoints.join(' L ');

  const innerUpper = [];
  const innerLower = [];
  const outerUpper = [];
  const outerLower = [];
  for (let i = 0; i < agg.freqs.length; ++i) {
    const x = (freqToNormX(agg.freqs[i]) * width).toFixed(1);
    const yUp1 = (dbToNormY(agg.meanDbs[i] + agg.sigmaDbs[i], minDb, maxDb) * (splitY - 25) + 15).toFixed(1);
    const yLow1 = (dbToNormY(agg.meanDbs[i] - agg.sigmaDbs[i], minDb, maxDb) * (splitY - 25) + 15).toFixed(1);
    innerUpper.push(`${x} ${yUp1}`);
    innerLower.unshift(`${x} ${yLow1}`);

    const yUp2 = (dbToNormY(agg.meanDbs[i] + 2.0 * agg.sigmaDbs[i], minDb, maxDb) * (splitY - 25) + 15).toFixed(1);
    const yLow2 = (dbToNormY(agg.meanDbs[i] - 2.0 * agg.sigmaDbs[i], minDb, maxDb) * (splitY - 25) + 15).toFixed(1);
    outerUpper.push(`${x} ${yUp2}`);
    outerLower.unshift(`${x} ${yLow2}`);
  }
  const innerCorridorD = 'M ' + innerUpper.join(' L ') + ' L ' + innerLower.join(' L ') + ' Z';
  const outerCorridorD = 'M ' + outerUpper.join(' L ') + ' L ' + outerLower.join(' L ') + ' Z';

  const devTopY = splitY + 15;
  const devHeight = height - devTopY - 18;
  const devPoints = agg.freqs.map((f, i) => {
    const x = (freqToNormX(f) * width).toFixed(1);
    const normDev = Math.max(0, Math.min(1, agg.sigmaDbs[i] / 2.0));
    const y = (devTopY + (1 - normDev) * devHeight).toFixed(1);
    return `${x} ${y}`;
  });
  const devCurveD = 'M ' + devPoints.join(' L ');
  const devAreaD = `M 0 ${(devTopY + devHeight).toFixed(1)} L ` + devPoints.join(' L ') + ` L ${width} ${(devTopY + devHeight).toFixed(1)} Z`;

  const avgSigma = agg.sigmaDbs.reduce((acc, s) => acc + s, 0) / Math.max(1, agg.sigmaDbs.length);
  const maxSigma = agg.sigmaDbs.length > 0 ? Math.max(...agg.sigmaDbs) : 0;

  return {
    meanPathD,
    innerCorridorD,
    outerCorridorD,
    devCurveD,
    devAreaD,
    splitY,
    devTopY,
    devHeight,
    avgSigma,
    maxSigma
  };
}
