import { freqToNormX } from '../stage3_dsp_curves.js';

export function renderCurveDefaultTab(ctx, points) {
  const dbGridLevels = [
    { db: '+18 dB', y: 16 }, { db: '+12 dB', y: 44 }, { db: '+6 dB', y: 72 },
    { db: '0 dB', y: 100, isZero: true }, { db: '-6 dB', y: 128 }, { db: '-12 dB', y: 156 }, { db: '-18 dB', y: 184 }
  ];
  const logFreqTicks = [30, 40, 50, 60, 70, 80, 90, 200, 300, 400, 500, 600, 700, 800, 900, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 20000];
  const majorFreqTicks = [{ f: 100, x: 233.0 }, { f: 1000, x: 566.3 }, { f: 10000, x: 899.7 }];
  const freqCurve = ctx.lastMeasuredCurves?.find(c => c.name === 'FrequencyResponse' || c.name === 'FilterResponse') || null;
  const hasCurve = !!(freqCurve && freqCurve.points && freqCurve.points.length > 0);

  const gridSvg = `
    ${dbGridLevels.map(lvl => `<line x1="0" y1="${lvl.y}" x2="1000" y2="${lvl.y}" class="${lvl.isZero ? 'plotter-grid-zero-line' : 'plotter-grid-line'}" stroke="${lvl.isZero ? 'var(--color-panel-border)' : 'var(--color-panel-border-dim, rgba(255,255,255,0.06))'}" stroke-width="${lvl.isZero ? '1.2' : '0.8'}"/>`).join('')}
    ${logFreqTicks.map(f => `<line x1="${((Math.log10(f / 20) / 3) * 1000).toFixed(1)}" y1="10" x2="${((Math.log10(f / 20) / 3) * 1000).toFixed(1)}" y2="195" class="plotter-grid-line" stroke="var(--color-panel-border-dim, rgba(255,255,255,0.06))" stroke-width="0.6" stroke-dasharray="1 3" opacity="0.45"/>`).join('')}
    ${majorFreqTicks.map(m => `<line x1="${m.x}" y1="10" x2="${m.x}" y2="195" class="plotter-grid-line-major" stroke="var(--color-panel-border)" stroke-width="1.1"/>`).join('')}
  `;
  const labelsHtml = `
    ${dbGridLevels.map(lvl => `<span style="position:absolute; top:${lvl.y - 6}px; right:12px; font-size:9px; font-family:monospace; color:${lvl.isZero ? 'var(--color-text-main)' : 'var(--color-text-dim)'}; font-weight:${lvl.isZero ? '700' : '400'};">${lvl.db}</span>`).join('')}
    <span style="position:absolute; bottom:6px; left:23.3%; transform:translateX(-50%); font-size:9.5px; font-family:monospace; color:var(--color-text-dim); font-weight:600;">100 Hz</span>
    <span style="position:absolute; bottom:6px; left:56.6%; transform:translateX(-50%); font-size:9.5px; font-family:monospace; color:var(--color-text-dim); font-weight:600;">1 kHz</span>
    <span style="position:absolute; bottom:6px; left:90.0%; transform:translateX(-50%); font-size:9.5px; font-family:monospace; color:var(--color-text-dim); font-weight:600;">10 kHz</span>
  `;

  if (!hasCurve) {
    return `
      <div style="position:relative; width:100%; height:100%; overflow:hidden;">
        <svg viewBox="0 0 1000 220" preserveAspectRatio="none" style="position:absolute; top:0; left:0; width:100%; height:100%; display:block;">
          ${gridSvg}
          <line x1="0" y1="100" x2="1000" y2="100" stroke="var(--color-info)" stroke-width="1.8" stroke-dasharray="4,4" opacity="0.55"/>
        </svg>
        <div style="position:absolute; inset:0; pointer-events:none;">
          ${labelsHtml}
          <div style="position:absolute; top:8px; left:16px; font-size:10px; font-weight:700; color:var(--color-text-dim); display:flex; align-items:center; gap:8px;">
            <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:var(--color-info);"></span>
            Baseline Idle • ${points.filter(p => p.status === 'COMPLETED').length}/${points.length} Takes Completed
          </div>
          <div style="position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px;">
            <div style="font-size:11px; font-weight:700; color:var(--color-text-muted); display:flex; align-items:center; gap:6px;">
              <span style="display:inline-block; width:7px; height:7px; border-radius:50%; background:var(--color-info);"></span>
              Awaiting Acquisition Sweep • No Physical Data Yet
            </div>
            <div style="font-size:9.5px; color:var(--color-text-dim); max-width:380px; text-align:center;">
              Flat 0 dB reference baseline • Run Farina sine sweeps to measure frequency response and confidence bands.
            </div>
          </div>
        </div>
      </div>
    `;
  }

  const activeCurveD = 'M ' + freqCurve.points.map(pt => {
    const x = (freqToNormX(pt.freq) * 1000).toFixed(1);
    const clampedMag = Math.max(-60, Math.min(18, typeof pt.mag === 'number' ? pt.mag : 0));
    const y = (((18 - clampedMag) / 78) * 190 + 16).toFixed(1);
    return `${x} ${y}`;
  }).join(' L ');

  return `
    <div style="position:relative; width:100%; height:100%; overflow:hidden;">
      <svg viewBox="0 0 1000 220" preserveAspectRatio="none" style="position:absolute; top:0; left:0; width:100%; height:100%; display:block;">
        ${gridSvg}
        <path d="${activeCurveD}" fill="none" stroke="var(--color-info)" stroke-width="2.2" stroke-linecap="round"/>
      </svg>
      <div style="position:absolute; inset:0; pointer-events:none;">
        ${labelsHtml}
        <div style="position:absolute; top:8px; left:16px; font-size:10px; font-weight:700; color:var(--color-text-dim); display:flex; align-items:center; gap:8px;">
          <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:var(--color-info);"></span>
          Measured Transfer Function H(f) • ${freqCurve.points.length} Physical Frequency Points
        </div>
      </div>
    </div>
  `;
}
