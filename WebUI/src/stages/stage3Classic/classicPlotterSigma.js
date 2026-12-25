import { freqToNormX } from '../stage3_dsp_curves.js';

export function renderSigmaBandTab(ctx, completedPoints) {
  const completedWithCurves = completedPoints
    .filter(p => p.curve && Array.isArray(p.curve.points) && p.curve.points.length > 0)
    .map(p => ({ name: `Pt #${p.index}`, points: p.curve.points }));

  let realCurves = (ctx.lastMeasuredCurves && ctx.lastMeasuredCurves.length >= 2)
    ? ctx.lastMeasuredCurves.filter(c => c.points && c.points.length > 0) : [];
  if (realCurves.length < completedWithCurves.length) realCurves = completedWithCurves;

  if (realCurves.length < 2) {
    return `
      <div style="position:relative; width:100%; height:100%; overflow:hidden;">
        <svg viewBox="0 0 1000 220" preserveAspectRatio="none" style="width:100%; height:100%; display:block;">
          <line x1="0" y1="70" x2="1000" y2="70" stroke="var(--color-panel-border-dim, rgba(255,255,255,0.06))" stroke-width="1"/>
          <line x1="0" y1="140" x2="1000" y2="140" stroke="var(--color-panel-border-dim, rgba(255,255,255,0.06))" stroke-width="1"/>
        </svg>
        <div style="position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px;">
          <div style="font-size:11px; font-weight:700; color:var(--color-text-muted); display:flex; align-items:center; gap:6px;">
            <span style="display:inline-block; width:7px; height:7px; border-radius:50%; background:var(--color-warning);"></span>
            Awaiting Acquisition Sweeps • Uncertainty Corridor Idle
          </div>
          <div style="font-size:9.5px; color:var(--color-text-dim); max-width:420px; text-align:center;">
            Metrological ±σ uncertainty band and standard deviation curve compute across multiple measured takes to verify hardware repeatability.
          </div>
        </div>
        <div style="position:absolute; bottom:8px; left:16px; font-size:10px; font-family:monospace; color:var(--color-text-dim);">
          ±σ Uncertainty Band • Baseline Idle
        </div>
      </div>
    `;
  }

  const allMags = realCurves.flatMap(c => (c.points || []).map(p => p.mag)).filter(m => typeof m === 'number' && !isNaN(m));
  let minDb = -72, maxDb = 0;
  if (allMags.length > 0) {
    const peak = Math.max(...allMags), floor = Math.min(...allMags);
    maxDb = peak > -6 ? Math.ceil(peak / 6) * 6 : Math.min(6, Math.ceil(peak / 3) * 3 + 3);
    minDb = Math.max(-96, Math.floor(floor / 12) * 12);
    if (maxDb - minDb < 24) minDb = maxDb - 36;
  }

  const mapNormY = (val) => (((maxDb - Math.max(minDb, Math.min(maxDb, val))) / (maxDb - minDb)) * 160 + 25).toFixed(1);
  const numPts = realCurves[0].points.length;
  const meanPts = [], s1Up = [], s1Low = [], s2Up = [], s2Low = [];

  for (let i = 0; i < numPts; ++i) {
    const x = (freqToNormX(realCurves[0].points[i].freq) * 1000).toFixed(1);
    const mags = realCurves.map(c => (c.points[i] ? c.points[i].mag : 0));
    const mean = mags.reduce((a, b) => a + b, 0) / mags.length;
    const sigma = Math.sqrt(mags.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / mags.length);
    meanPts.push(`${x} ${mapNormY(mean)}`);
    s1Up.push(`${x} ${mapNormY(mean + sigma)}`);
    s1Low.unshift(`${x} ${mapNormY(mean - sigma)}`);
    s2Up.push(`${x} ${mapNormY(mean + 2 * sigma)}`);
    s2Low.unshift(`${x} ${mapNormY(mean - 2 * sigma)}`);
  }

  return `
    <div style="position:relative; width:100%; height:100%; overflow:hidden;">
      <svg viewBox="0 0 1000 220" preserveAspectRatio="none" style="width:100%; height:100%; display:block;">
        ${[25, 105, 185].map(y => `<line x1="0" y1="${y}" x2="1000" y2="${y}" class="plotter-grid-line" stroke="var(--color-panel-border-dim, rgba(255,255,255,0.06))" stroke-width="1"/>`).join('')}
        <path d="M ${s2Up.join(' L ')} L ${s2Low.join(' L ')} Z" fill="rgba(0, 230, 118, 0.08)"/>
        <path d="M ${s1Up.join(' L ')} L ${s1Low.join(' L ')} Z" fill="rgba(0, 230, 118, 0.18)"/>
        <path d="M ${meanPts.join(' L ')}" fill="none" stroke="var(--color-accent)" stroke-width="2.2"/>
      </svg>
      <div style="position:absolute; inset:0; pointer-events:none;">
        <span style="position:absolute; top:20px; left:12px; font-size:9px; font-family:monospace; color:var(--color-text-dim);">${maxDb > 0 ? '+' + maxDb : maxDb} dB</span>
        <span style="position:absolute; top:100px; left:12px; font-size:9px; font-family:monospace; color:var(--color-text-dim);">${Math.round((maxDb + minDb) / 2)} dB</span>
        <span style="position:absolute; top:180px; left:12px; font-size:9px; font-family:monospace; color:var(--color-text-dim);">${minDb} dB</span>
        <div style="position:absolute; top:8px; left:16px; font-size:10px; font-weight:700; color:var(--color-text-dim); display:flex; gap:16px;">
          <span style="color:var(--color-accent); display:flex; align-items:center; gap:4px;"><span style="display:inline-block; width:12px; height:2px; background:var(--color-accent);"></span> Mean Curve μ(f)</span>
          <span style="color:rgba(0, 230, 118, 0.85); display:flex; align-items:center; gap:4px;"><span style="display:inline-block; width:10px; height:8px; background:rgba(0, 230, 118, 0.25); border:1px solid rgba(0, 230, 118, 0.6);"></span> ±1σ Envelope (68%)</span>
          <span style="color:rgba(0, 230, 118, 0.55); display:flex; align-items:center; gap:4px;"><span style="display:inline-block; width:10px; height:8px; background:rgba(0, 230, 118, 0.1); border:1px dashed rgba(0, 230, 118, 0.4);"></span> ±2σ Envelope (95%)</span>
        </div>
        <div style="position:absolute; bottom:8px; left:16px; font-size:10px; font-family:monospace; color:var(--color-text-dim);">
          Metrological Repeatability Corridor • ${realCurves.length} Measured Slices • Dynamic Corridor (${minDb} to ${maxDb > 0 ? '+' + maxDb : maxDb} dB)
        </div>
      </div>
    </div>
  `;
}
