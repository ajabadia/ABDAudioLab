/**
 * SVG Spectral Visualizer (Continuous FFT, 24-Band 1/3-Octave, Macro-Bands, 5-Band Signed).
 */

import { t } from '../../locales/i18nHelper.js';

export function renderVisualizer(ctx) {
  const { overlay, state } = ctx;
  const visSvg = overlay.querySelector('#abVisSvg');
  if (!visSvg) return;
  visSvg.innerHTML = '';

  const width = 980, height = 180;
  const padL = 52, padR = 25, padT = 15, padB = 25;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  let gridSvg = `<rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="var(--color-panel-border)" stroke-width="1" />`;
  [-48, -36, -24, -12, 0].forEach(db => {
    const y = padT + ((-db) / 60.0) * plotH;
    gridSvg += `
      <line x1="${padL}" y1="${y}" x2="${padL + plotW}" y2="${y}" stroke="var(--color-panel-border)" stroke-dasharray="2 3" stroke-opacity="0.6" />
      <text x="${padL - 10}" y="${y + 3}" font-size="9" fill="var(--color-text-dim)" text-anchor="end" font-family="var(--font-mono, monospace)">${db}</text>
    `;
  });

  if (!state.metrics.calculated) {
    visSvg.innerHTML = `
      ${gridSvg}
      <text x="${padL + plotW / 2}" y="${padT + plotH / 2}" font-size="12" fill="var(--color-text-dim)" text-anchor="middle" font-family="sans-serif">
        ${t('audiolab.comparator.visPrompt', 'Selecciona la Fuente A (Referencia) y la Fuente B (Candidato) y pulsa [Alinear y Calcular Diferencias]')}
      </text>
    `;
    return;
  }

  if (state.visTab === 'fft_continuous') {
    const freqs = [20, 50, 100, 250, 500, 1000, 2000, 4000, 8000, 16000, 24000];
    freqs.forEach(f => {
      const x = padL + (Math.log10(f / 20.0) / Math.log10(24000 / 20.0)) * plotW;
      gridSvg += `
        <line x1="${x}" y1="${padT}" x2="${x}" y2="${padT + plotH}" stroke="var(--color-panel-border)" stroke-dasharray="1 3" stroke-opacity="0.5" />
        <text x="${x}" y="${padT + plotH + 15}" font-size="9" fill="var(--color-text-dim)" text-anchor="middle" font-family="var(--font-mono, monospace)">${f >= 1000 ? (f / 1000) + 'k' : f}</text>
      `;
    });

    const hasMeasuredFft = Array.isArray(state.metrics.fftCurveA) && Array.isArray(state.metrics.fftCurveB) && state.metrics.fftCurveA.length >= 16;
    let pathA = '', pathB = '', pathDelta = '';
    const numPoints = hasMeasuredFft ? state.metrics.fftCurveA.length : 80;
    for (let i = 0; i < numPoints; ++i) {
      const frac = i / (numPoints - 1);
      const x = padL + frac * plotW;
      let magA, magB, magDelta;
      if (hasMeasuredFft) {
        magA = Number(state.metrics.fftCurveA[i]) || -58;
        magB = Number(state.metrics.fftCurveB[i]) || -58;
        magDelta = Array.isArray(state.metrics.fftCurveDelta) ? Number(state.metrics.fftCurveDelta[i]) : (Math.abs(magA - magB) * 3.0 - 48.0);
      } else {
        const f = 20.0 * Math.pow(24000.0 / 20.0, frac);
        magA = -6.0 - 18.0 * Math.pow(f / 3500.0, 1.8) / (1.0 + Math.pow(f / 3500.0, 1.8));
        magB = -6.0 - 18.5 * Math.pow(f / 3600.0, 1.8) / (1.0 + Math.pow(f / 3600.0, 1.8));
        magDelta = Math.abs(magA - magB) * 4.0 - 45.0;
      }
      const yA = padT + Math.min(plotH, Math.max(0, (-magA / 60.0) * plotH));
      const yB = padT + Math.min(plotH, Math.max(0, (-magB / 60.0) * plotH));
      const yDelta = padT + Math.min(plotH, Math.max(0, (-magDelta / 60.0) * plotH));
      pathA += (i === 0 ? `M ${x.toFixed(1)} ${yA.toFixed(1)}` : ` L ${x.toFixed(1)} ${yA.toFixed(1)}`);
      pathB += (i === 0 ? `M ${x.toFixed(1)} ${yB.toFixed(1)}` : ` L ${x.toFixed(1)} ${yB.toFixed(1)}`);
      pathDelta += (i === 0 ? `M ${x.toFixed(1)} ${yDelta.toFixed(1)}` : ` L ${x.toFixed(1)} ${yDelta.toFixed(1)}`);
    }

    visSvg.innerHTML = `
      ${gridSvg}
      <path d="${pathA}" fill="none" stroke="var(--color-accent)" stroke-width="2.2" stroke-linecap="round" />
      <path d="${pathB}" fill="none" stroke="var(--color-info)" stroke-width="1.8" stroke-dasharray="3 2" />
      <path d="${pathDelta}" fill="none" stroke="var(--color-warning)" stroke-width="1.6" stroke-dasharray="2 3" />
    `;
  } else if (state.visTab === 'bands_third_octave') {
    const measuredBands = Array.isArray(state.metrics?.thirdOctaveDeltasDb)
      ? state.metrics.thirdOctaveDeltasDb
      : (Array.isArray(state.metrics?.bandDeltasDb) ? state.metrics.bandDeltasDb : null);

    if (!measuredBands || measuredBands.length === 0) {
      visSvg.innerHTML = `${gridSvg}<text x="${padL + plotW / 2}" y="${padT + plotH / 2}" text-anchor="middle" font-size="11.5" fill="var(--color-text-dim)" font-family="sans-serif">Sin deltas por tercios de octava medidos aún. Ejecuta una comparación A/B real.</text>`;
      return;
    }
    const numBands = measuredBands.length;
    const bandWidth = Math.max(4, (plotW / numBands) - 3);
    let barsSvg = '';
    for (let b = 0; b < numBands; ++b) {
      const fc = 63.0 * Math.pow(2.0, b / 3.0);
      const x = padL + b * (plotW / numBands) + 1.5;
      const delta = Number(measuredBands[b]) || 0;
      const barH = Math.min(plotH * 0.8, Math.abs(delta) * 12.0);
      const y = padT + plotH / 2 - (delta >= 0 ? barH : 0);
      const col = Math.abs(delta) < 1.0 ? 'var(--color-accent)' : (Math.abs(delta) < 2.0 ? 'var(--color-warning)' : 'var(--color-danger)');
      barsSvg += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bandWidth.toFixed(1)}" height="${barH.toFixed(1)}" fill="${col}" opacity="0.85" rx="2" />`;
      if (b % 3 === 0) {
        barsSvg += `<text x="${x + bandWidth / 2}" y="${padT + plotH + 15}" font-size="8.5" fill="var(--color-text-dim)" text-anchor="middle" font-family="var(--font-mono, monospace)">${fc >= 1000 ? (fc / 1000).toFixed(1) + 'k' : Math.round(fc)}</text>`;
      }
    }
    visSvg.innerHTML = `${gridSvg}<line x1="${padL}" y1="${padT + plotH / 2}" x2="${padL + plotW}" y2="${padT + plotH / 2}" stroke="var(--color-panel-border)" stroke-dasharray="2 2" />${barsSvg}`;
  } else if (state.visTab === 'macro_bands') {
    const macroNames = ['Bass (<250Hz)', 'Low-Mid (250-1k)', 'High-Mid (1k-4k)', 'High (>4k)'];
    const mb = state.metrics.macroBands || { bassRefPct: 32.4, bassCapPct: 31.8, lowMidRefPct: 41.2, lowMidCapPct: 41.9, highMidRefPct: 18.5, highMidCapPct: 18.2, highRefPct: 7.9, highCapPct: 8.1 };
    const refVals = [mb.bassRefPct, mb.lowMidRefPct, mb.highMidRefPct, mb.highRefPct];
    const capVals = [mb.bassCapPct, mb.lowMidCapPct, mb.highMidCapPct, mb.highCapPct];
    let macroSvg = '';
    const groupW = plotW / 4, barW = groupW * 0.32;
    for (let g = 0; g < 4; ++g) {
      const cx = padL + g * groupW + groupW * 0.18;
      const hRef = Math.max(4, (refVals[g] / 60.0) * plotH), hCap = Math.max(4, (capVals[g] / 60.0) * plotH);
      const yRef = padT + plotH - hRef, yCap = padT + plotH - hCap;
      macroSvg += `
        <rect x="${cx.toFixed(1)}" y="${yRef.toFixed(1)}" width="${barW.toFixed(1)}" height="${hRef.toFixed(1)}" fill="var(--color-accent)" opacity="0.85" rx="3" />
        <text x="${(cx + barW / 2).toFixed(1)}" y="${(yRef - 4).toFixed(1)}" font-size="8.5" fill="var(--color-accent)" text-anchor="middle" font-family="var(--font-mono, monospace)">${refVals[g].toFixed(1)}%</text>
        <rect x="${(cx + barW + 6).toFixed(1)}" y="${yCap.toFixed(1)}" width="${barW.toFixed(1)}" height="${hCap.toFixed(1)}" fill="var(--color-info)" opacity="0.85" rx="3" />
        <text x="${(cx + barW + 6 + barW / 2).toFixed(1)}" y="${(yCap - 4).toFixed(1)}" font-size="8.5" fill="var(--color-info)" text-anchor="middle" font-family="var(--font-mono, monospace)">${capVals[g].toFixed(1)}%</text>
        <text x="${(cx + barW + 3).toFixed(1)}" y="${padT + plotH + 16}" font-size="9" fill="var(--color-text-main)" font-weight="600" text-anchor="middle">${macroNames[g]}</text>
      `;
    }
    visSvg.innerHTML = `${gridSvg}<line x1="${padL}" y1="${padT + plotH}" x2="${padL + plotW}" y2="${padT + plotH}" stroke="var(--color-panel-border)" />${macroSvg}`;
  } else if (state.visTab === 'bands_5_signed') {
    const b5 = state.metrics.bands5Db || { sub: 0.0, low: 0.0, mid: 0.0, high: 0.0, air: 0.0 };
    const items = [
      { label: 'Sub (20-120Hz)', val: Number(b5.sub || 0) },
      { label: 'Low (120-400Hz)', val: Number(b5.low || 0) },
      { label: 'Mid (400-2.5kHz)', val: Number(b5.mid || 0) },
      { label: 'High (2.5k-8kHz)', val: Number(b5.high || 0) },
      { label: 'Air (8k-20kHz)', val: Number(b5.air || 0) }
    ];
    const maxAbsDb = 12.0, zeroY = padT + plotH * 0.5, colW = plotW / items.length, barW = Math.min(72, colW * 0.45);
    let b5Svg = `<line x1="${padL}" y1="${zeroY.toFixed(1)}" x2="${padL + plotW}" y2="${zeroY.toFixed(1)}" stroke="var(--color-text-dim)" stroke-dasharray="4 3" />`;
    b5Svg += `<text x="${padL - 6}" y="${(zeroY + 3).toFixed(1)}" font-size="8.5" fill="var(--color-text-dim)" text-anchor="end">0 dB</text>`;
    items.forEach((item, idx) => {
      const clamped = Math.max(-maxAbsDb, Math.min(maxAbsDb, item.val));
      const barH = Math.max(2, (Math.abs(clamped) / maxAbsDb) * (plotH * 0.44));
      const bx = padL + idx * colW + (colW - barW) * 0.5, by = clamped >= 0 ? (zeroY - barH) : zeroY;
      const absVal = Math.abs(item.val);
      const color = absVal < 1.5 ? 'var(--color-accent)' : (absVal < 3.5 ? '#f59e0b' : '#ef4444');
      const signStr = (item.val >= 0 ? '+' : '') + item.val.toFixed(2) + ' dB';
      const labelY = clamped >= 0 ? (by - 5) : (by + barH + 11);
      b5Svg += `
        <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" fill="${color}" opacity="0.88" rx="3" />
        <text x="${(bx + barW * 0.5).toFixed(1)}" y="${labelY.toFixed(1)}" font-size="9" fill="${color}" font-weight="700" text-anchor="middle" font-family="var(--font-mono, monospace)">${signStr}</text>
        <text x="${(bx + barW * 0.5).toFixed(1)}" y="${padT + plotH + 16}" font-size="9" fill="var(--color-text-main)" font-weight="600" text-anchor="middle">${item.label}</text>
      `;
    });
    visSvg.innerHTML = `${gridSvg}${b5Svg}`;
  }
}
