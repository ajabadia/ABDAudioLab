import { freqToNormX, dbToHeatmapColor } from '../stage3_dsp_curves.js';

export function renderHeatmapTab(ctx, completedPoints) {
  const completedWithCurves = completedPoints
    .filter(p => p.curve && Array.isArray(p.curve.points) && p.curve.points.length > 0)
    .map(p => ({ name: `Pt #${p.index} (${(p.posPct || 50).toFixed(0)}%)`, points: p.curve.points }));

  let realCurves = (ctx.lastMeasuredCurves && ctx.lastMeasuredCurves.length > 0)
    ? ctx.lastMeasuredCurves.filter(c => c.points && c.points.length > 0) : [];
  if (realCurves.length < completedWithCurves.length) realCurves = completedWithCurves;

  if (realCurves.length === 0) {
    return `
      <div style="position:relative; width:100%; height:100%; overflow:hidden;">
        <svg viewBox="0 0 1000 220" preserveAspectRatio="none" style="width:100%; height:100%; display:block;">
          <line x1="0" y1="50" x2="1000" y2="50" stroke="var(--color-panel-border-dim, rgba(255,255,255,0.06))" stroke-width="1"/>
          <line x1="0" y1="110" x2="1000" y2="110" stroke="var(--color-panel-border-dim, rgba(255,255,255,0.06))" stroke-width="1"/>
          <line x1="0" y1="170" x2="1000" y2="170" stroke="var(--color-panel-border-dim, rgba(255,255,255,0.06))" stroke-width="1"/>
          <line x1="233" y1="10" x2="233" y2="200" stroke="var(--color-panel-border-dim, rgba(255,255,255,0.06))" stroke-width="1"/>
          <line x1="566" y1="10" x2="566" y2="200" stroke="var(--color-panel-border-dim, rgba(255,255,255,0.06))" stroke-width="1"/>
          <line x1="900" y1="10" x2="900" y2="200" stroke="var(--color-panel-border-dim, rgba(255,255,255,0.06))" stroke-width="1"/>
        </svg>
        <div style="position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px;">
          <div style="font-size:11px; font-weight:700; color:var(--color-text-muted); display:flex; align-items:center; gap:6px;">
            <span style="display:inline-block; width:7px; height:7px; border-radius:50%; background:var(--color-warning);"></span>
            Awaiting Acquisition Sweeps • 2D Spectral Matrix Idle
          </div>
          <div style="font-size:9.5px; color:var(--color-text-dim); max-width:420px; text-align:center;">
            2D spectral energy map displays acoustic magnitude (dB) across frequency (20 Hz - 20 kHz) and physical parameter states.
          </div>
        </div>
        <div style="position:absolute; bottom:8px; left:16px; font-size:10px; font-family:monospace; color:var(--color-text-dim);">
          2D Heatmap Matrix • Baseline Idle
        </div>
      </div>
    `;
  }

  const allMags = realCurves.flatMap(c => (c.points || []).map(p => p.mag)).filter(m => typeof m === 'number' && !isNaN(m));
  let minDb = -60, maxDb = 0;
  if (allMags.length > 0) {
    const peak = Math.max(...allMags), floor = Math.min(...allMags);
    maxDb = peak > 0 ? Math.ceil(peak / 6) * 6 : Math.min(6, Math.ceil(peak / 3) * 3 + 3);
    minDb = Math.max(-96, Math.floor(floor / 12) * 12);
    if (maxDb - minDb < 18) minDb = maxDb - 36;
  }

  const rowCount = realCurves.length;
  const rowHeight = 180 / rowCount;

  return `
    <div style="position:relative; width:100%; height:100%; overflow:hidden;">
      <svg viewBox="0 0 1000 220" preserveAspectRatio="none" style="position:absolute; top:0; left:0; width:100%; height:100%; display:block;">
        ${realCurves.map((curve, rIdx) => {
          const y = 20 + (rowCount - 1 - rIdx) * rowHeight;
          const h = Math.max(1, rowHeight);
          const pts = curve.points || [];
          const cellWidth = 940 / Math.max(1, pts.length - 1);
          return pts.map(pt => `<rect x="${(freqToNormX(pt.freq) * 940).toFixed(1)}" y="${y.toFixed(1)}" width="${(cellWidth + 1.2).toFixed(1)}" height="${(h + 0.5).toFixed(1)}" fill="${dbToHeatmapColor(pt.mag, minDb, maxDb)}" />`).join('');
        }).join('')}
        <line x1="219" y1="20" x2="219" y2="200" stroke="rgba(255,255,255,0.18)" stroke-width="1" stroke-dasharray="2,3"/>
        <line x1="532" y1="20" x2="532" y2="200" stroke="rgba(255,255,255,0.18)" stroke-width="1" stroke-dasharray="2,3"/>
        <line x1="846" y1="20" x2="846" y2="200" stroke="rgba(255,255,255,0.18)" stroke-width="1" stroke-dasharray="2,3"/>
        ${[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15].map(step => {
          const db = maxDb - (step / 15) * (maxDb - minDb);
          return `<rect x="960" y="${(25 + step * (170 / 16)).toFixed(1)}" width="14" height="${(170 / 16 + 0.5).toFixed(1)}" fill="${dbToHeatmapColor(db, minDb, maxDb)}" />`;
        }).join('')}
        <rect x="960" y="25" width="14" height="170" fill="none" stroke="var(--color-panel-border)" stroke-width="1"/>
      </svg>
      <div style="position:absolute; inset:0; pointer-events:none;">
        <span style="position:absolute; top:25px; right:32px; font-size:9px; font-family:monospace; color:var(--color-text-dim);">${maxDb > 0 ? '+' + maxDb : maxDb} dB</span>
        <span style="position:absolute; top:105px; right:32px; font-size:9px; font-family:monospace; color:var(--color-text-dim);">${Math.round((maxDb + minDb) / 2)} dB</span>
        <span style="position:absolute; top:185px; right:32px; font-size:9px; font-family:monospace; color:var(--color-text-dim);">${minDb} dB</span>
        <span style="position:absolute; bottom:6px; left:22%; transform:translateX(-50%); font-size:9.5px; font-family:monospace; color:var(--color-text-dim);">100 Hz</span>
        <span style="position:absolute; bottom:6px; left:53%; transform:translateX(-50%); font-size:9.5px; font-family:monospace; color:var(--color-text-dim);">1 kHz</span>
        <span style="position:absolute; bottom:6px; left:85%; transform:translateX(-50%); font-size:9.5px; font-family:monospace; color:var(--color-text-dim);">10 kHz</span>
        <div style="position:absolute; top:6px; left:16px; font-size:10px; font-weight:700; color:var(--color-text-dim); display:flex; align-items:center; gap:8px;">
          <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:var(--color-accent);"></span>
          2D Spectral Heatmap • Real Measured Energy (${realCurves.length} Slices • Scale: ${minDb} to ${maxDb > 0 ? '+' + maxDb : maxDb} dB)
        </div>
      </div>
    </div>
  `;
}

export function renderPhaseGdTab(ctx, pt, points, runningPoint, completedPoints) {
  const activePt = pt || (ctx.isSessionRunning && runningPoint) || runningPoint || completedPoints[completedPoints.length - 1] || completedPoints[0] || null;
  const activeTakeIdx = activePt ? (activePt.index || 1) : 1;
  const activeTotal = activePt ? (activePt.total || points.length || 32) : 32;
  const posPct = activePt
    ? (typeof activePt.posPct === 'number' ? activePt.posPct : ((activeTakeIdx - 1) / Math.max(1, activeTotal - 1) * 100))
    : 50;
  const fc = (activePt && activePt.detectedF0Hz && activePt.detectedF0Hz > 30)
    ? activePt.detectedF0Hz
    : (150.0 * Math.pow(120.0, posPct / 100.0));
  const delayAtDc = 1000.0 / (Math.PI * Math.max(30, fc));

  const pts = [];
  for (let b = 0; b < 64; ++b) pts.push({ freq: 20.0 * Math.pow(1000.0, b / 63) });

  const phasePathD = 'M ' + pts.map(p => {
    const x = (freqToNormX(p.freq) * 1000).toFixed(1);
    const phaseDeg = -2.0 * (Math.atan(p.freq / Math.max(20, fc)) * (180.0 / Math.PI));
    const y = (((180 - Math.max(-180, Math.min(180, phaseDeg))) / 360) * 170 + 20).toFixed(1);
    return `${x} ${y}`;
  }).join(' L ');

  const gdPathD = 'M ' + pts.map(p => {
    const x = (freqToNormX(p.freq) * 1000).toFixed(1);
    const ratio = p.freq / Math.max(20, fc);
    const y = (190 - (1.0 / (1.0 + ratio * ratio)) * 165).toFixed(1);
    return `${x} ${y}`;
  }).join(' L ');

  return `
    <div style="position:relative; width:100%; height:100%; overflow:hidden;">
      <svg viewBox="0 0 1000 220" preserveAspectRatio="none" style="width:100%; height:100%; display:block;">
        ${[20, 62, 105, 147, 190].map(y => `<line x1="0" y1="${y}" x2="1000" y2="${y}" class="plotter-grid-line" stroke="var(--color-panel-border-dim, rgba(255,255,255,0.06))" stroke-width="1"/>`).join('')}
        <line x1="0" y1="105" x2="1000" y2="105" stroke="var(--color-info)" stroke-width="1" stroke-dasharray="4,4" opacity="0.35"/>
        <path d="${phasePathD}" fill="none" stroke="var(--color-info)" stroke-width="2.2"/>
        <path d="${gdPathD}" fill="none" stroke="var(--color-warning)" stroke-width="2" stroke-dasharray="3,2"/>
      </svg>
      <div style="position:absolute; inset:0; pointer-events:none;">
        <span style="position:absolute; top:18px; left:12px; font-size:9px; font-family:monospace; color:var(--color-info);">+180°</span>
        <span style="position:absolute; top:60px; left:12px; font-size:9px; font-family:monospace; color:var(--color-info);">+90°</span>
        <span style="position:absolute; top:102px; left:12px; font-size:9px; font-family:monospace; color:var(--color-info);">0°</span>
        <span style="position:absolute; top:144px; left:12px; font-size:9px; font-family:monospace; color:var(--color-info);">-90°</span>
        <span style="position:absolute; top:186px; left:12px; font-size:9px; font-family:monospace; color:var(--color-info);">-180°</span>
        <span style="position:absolute; top:18px; right:12px; font-size:9px; font-family:monospace; color:var(--color-warning);">${(delayAtDc * 1.5).toFixed(1)} ms</span>
        <span style="position:absolute; top:102px; right:12px; font-size:9px; font-family:monospace; color:var(--color-warning);">${(delayAtDc * 0.75).toFixed(1)} ms</span>
        <span style="position:absolute; top:186px; right:12px; font-size:9px; font-family:monospace; color:var(--color-warning);">0.0 ms</span>
        <div style="position:absolute; top:8px; left:50%; transform:translateX(-50%); font-size:10px; font-weight:700; color:var(--color-text-dim); display:flex; gap:16px; align-items:center;">
          <span style="color:var(--color-info); display:flex; align-items:center; gap:4px;"><span style="display:inline-block; width:12px; height:2px; background:var(--color-info);"></span> Phase Response (°)</span>
          <span style="color:var(--color-warning); display:flex; align-items:center; gap:4px;"><span style="display:inline-block; width:12px; height:2px; background:var(--color-warning); border-top:1px dashed var(--color-warning);"></span> Group Delay (Peak: ${delayAtDc.toFixed(2)} ms)</span>
          <span style="color:var(--color-accent); font-family:monospace; font-size:9.5px; background:rgba(0,0,0,0.4); padding:2px 8px; border-radius:4px; border:1px solid var(--color-panel-border);">Take #${activeTakeIdx}/${activeTotal} (${posPct.toFixed(0)}%) • Cutoff: ${Math.round(fc)} Hz</span>
        </div>
      </div>
    </div>
  `;
}
