import { interpolateAtFreq } from './spiceParser.js';

export function drawDecimatedCurves(svgEl, curves, overlayPoints = null) {
  if (!svgEl) return null;

  const w = 720;
  const h = 210;
  const padL = 42;
  const padR = 16;
  const padT = 16;
  const padB = 24;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const minF = 20;
  const maxF = 20000;
  const minDb = -60;
  const maxDb = 12;

  const xFromFreq = (f) => padL + ((Math.log10(Math.max(minF, Math.min(maxF, f))) - Math.log10(minF)) / (Math.log10(maxF) - Math.log10(minF))) * plotW;
  const yFromDb = (db) => padT + ((maxDb - Math.max(minDb, Math.min(maxDb, db))) / (maxDb - minDb)) * plotH;

  let gridSvg = `
    <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="var(--color-panel-border-dim)" stroke-width="1"/>
  `;

  [0, -20, -40].forEach(db => {
    const y = yFromDb(db);
    gridSvg += `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${padL + plotW}" y2="${y.toFixed(1)}" stroke="var(--color-panel-border-dim)" stroke-width="0.8" stroke-dasharray="${db === 0 ? 'none' : '2 4'}"/>
      <text x="${padL - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end" font-size="9" fill="var(--color-text-dim)" font-family="monospace">${db} dB</text>
    `;
  });

  const freqLines = [100, 1000, 10000];
  const freqLabels = ['100 Hz', '1 kHz', '10 kHz'];
  freqLines.forEach((f, idx) => {
    const x = xFromFreq(f);
    gridSvg += `
      <line x1="${x.toFixed(1)}" y1="${padT}" x2="${x.toFixed(1)}" y2="${padT + plotH}" stroke="var(--color-panel-border-dim)" stroke-width="0.8" stroke-dasharray="2 4"/>
      <text x="${x.toFixed(1)}" y="${(padT + plotH + 15).toFixed(1)}" text-anchor="middle" font-size="9" fill="var(--color-text-dim)" font-family="monospace">${freqLabels[idx]}</text>
    `;
  });

  let targetPoints = [];
  let modelPoints = [];
  const curvesToUse = (Array.isArray(curves) && curves.length > 0)
    ? curves
    : (window.__ABDAudioLab_measuredCurves__ || []);

  if (Array.isArray(curvesToUse) && curvesToUse.length > 0) {
    const cTarget = curvesToUse.find(c => c.name === 'FrequencyResponse' || c.name === 'FilterResponse') || curvesToUse[0];
    if (cTarget && Array.isArray(cTarget.points)) {
      targetPoints = cTarget.points;
    }
    const cModel = curvesToUse.find(c => c.name === 'ModelResponse');
    if (cModel && Array.isArray(cModel.points)) {
      modelPoints = cModel.points;
    }
  }

  if (targetPoints.length === 0) {
    svgEl.innerHTML = `
      ${gridSvg}
      <text x="${padL + plotW / 2}" y="${padT + plotH / 2}" text-anchor="middle" font-size="12" fill="var(--color-text-dim)" font-family="sans-serif">
        No completed frequency response curves captured yet. Complete a profiling session in Step 4 to visualize the hardware transfer function.
      </text>
    `;
    return null;
  }

  const makePathD = (pts) => {
    if (!pts || pts.length === 0) return '';
    return pts.map((pt, idx) => {
      const x = xFromFreq(pt.freq || pt.f);
      const y = yFromDb(typeof pt.mag === 'number' ? pt.mag : (pt.magDb || 0));
      return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join(' ');
  };

  const targetPathD = makePathD(targetPoints);
  const modelPathD = makePathD(modelPoints.length > 0 ? modelPoints : []);

  let overlayPathD = '';
  let residualPathD = '';
  let metrics = null;

  if (Array.isArray(overlayPoints) && overlayPoints.length > 0) {
    overlayPathD = makePathD(overlayPoints);
    const residualPoints = [];
    let sumSq = 0;
    let maxAbsDelta = 0;
    let count = 0;

    targetPoints.forEach(pt => {
      const freq = pt.freq || pt.f;
      const measMag = typeof pt.mag === 'number' ? pt.mag : (pt.magDb || 0);
      const refMag = interpolateAtFreq(overlayPoints, freq);
      if (refMag !== null && Number.isFinite(refMag)) {
        const delta = measMag - refMag;
        residualPoints.push({ freq, mag: delta });
        sumSq += delta * delta;
        maxAbsDelta = Math.max(maxAbsDelta, Math.abs(delta));
        count++;
      }
    });

    if (count > 0) {
      metrics = { rmse: Math.sqrt(sumSq / count), maxAbsDelta, count };
      residualPathD = makePathD(residualPoints);
    }
  }

  svgEl.innerHTML = `
    ${gridSvg}
    <path d="${targetPathD}" fill="none" stroke="var(--color-accent)" stroke-width="2" stroke-linecap="round"/>
    ${modelPathD ? `<path d="${modelPathD}" fill="none" stroke="var(--color-info)" stroke-width="1.6" stroke-dasharray="3 2"/>` : ''}
    ${overlayPathD ? `<path d="${overlayPathD}" fill="none" stroke="var(--color-info)" stroke-width="2" stroke-linecap="round"/>` : ''}
    ${residualPathD ? `<path d="${residualPathD}" fill="none" stroke="var(--color-warning)" stroke-width="1.4" stroke-dasharray="2 3"/>` : ''}
  `;

  return metrics;
}
