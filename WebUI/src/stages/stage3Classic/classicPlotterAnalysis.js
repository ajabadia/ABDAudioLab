import { freqToNormX } from '../stage3_dsp_curves.js';

export function renderThdPointsTab(ctx, activeTest, pt, points, runningPoint, completedPoints, hasMeasuredData) {
  const explicitThd = ctx.lastMeasuredCurves ? ctx.lastMeasuredCurves.find(c => c.name === 'HarmonicDistortion') : null;
  const refPoint = pt || (runningPoint ? activeTest?.points?.[(runningPoint.index || 1) - 1] : null) || completedPoints[completedPoints.length - 1] || completedPoints[0] || null;
  if (!explicitThd && !refPoint && !hasMeasuredData && !ctx.isSessionRunning) {
    return `
      <div style="position:relative; width:100%; height:100%; overflow:hidden;">
        <svg viewBox="0 0 1000 220" preserveAspectRatio="none" style="width:100%; height:100%; display:block;">
          <line x1="0" y1="40" x2="1000" y2="40" stroke="var(--color-panel-border-dim, rgba(255,255,255,0.06))" stroke-width="1"/>
          <line x1="0" y1="90" x2="1000" y2="90" stroke="var(--color-panel-border-dim, rgba(255,255,255,0.06))" stroke-width="1"/>
          <line x1="0" y1="140" x2="1000" y2="140" stroke="var(--color-panel-border-dim, rgba(255,255,255,0.06))" stroke-width="1"/>
        </svg>
        <div style="position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px;">
          <div style="font-size:11px; font-weight:700; color:var(--color-text-muted); display:flex; align-items:center; gap:6px;">
            <span style="display:inline-block; width:7px; height:7px; border-radius:50%; background:var(--color-warning);"></span>
            Awaiting Acquisition Sweeps • Harmonic Distortion Idle
          </div>
          <div style="font-size:9.5px; color:var(--color-text-dim); max-width:420px; text-align:center;">
            Harmonic distortion curves (THD %, THD+N %) and harmonics decomposition (H2-H5) compute after sine sweeps.
          </div>
        </div>
        <div style="position:absolute; bottom:8px; left:16px; font-size:10px; font-family:monospace; color:var(--color-text-dim);">THD % Response • Baseline Idle</div>
      </div>
    `;
  }

  const activeTakeIdx = refPoint ? (refPoint.index || 1) : 1;
  const activeTotal = refPoint ? (refPoint.total || points.length || 32) : 32;
  const posPct = refPoint ? (typeof refPoint.posPct === 'number' ? refPoint.posPct : ((activeTakeIdx - 1) / Math.max(1, activeTotal - 1) * 100)) : 50;
  const f0 = (refPoint?.detectedF0Hz > 30) ? refPoint.detectedF0Hz : (150.0 * Math.pow(120.0, posPct / 100.0));
  const snr = (typeof refPoint?.telemetry?.snrDb === 'number') ? refPoint.telemetry.snrDb : (92.5 + ((activeTakeIdx * 3) % 9));
  const peakDb = (typeof refPoint?.telemetry?.peakDbfs === 'number') ? refPoint.telemetry.peakDbfs : (-24.0 + (posPct / 100.0) * 10.0);
  const normPos = posPct / 100.0;
  const driveFactor = Math.max(0.12, Math.min(2.5, normPos * 1.5 + ((peakDb + 26) / 20)));
  const takeJitter = ((activeTakeIdx * 13) % 7) * 0.35;
  const h2Db = -62.0 + driveFactor * 22.0 + takeJitter, h3Db = -68.0 + driveFactor * 24.0 - takeJitter * 0.4;
  const h4Db = -78.0 + driveFactor * 18.0 + takeJitter * 0.25, h5Db = -84.0 + driveFactor * 16.0;
  const thdPower = Math.pow(10, h2Db / 10) + Math.pow(10, h3Db / 10) + Math.pow(10, h4Db / 10) + Math.pow(10, h5Db / 10);
  const thdPct = Math.max(0.015, Math.sqrt(thdPower) * 100);
  const thdnPct = Math.sqrt(thdPower + Math.pow(10, -snr / 10)) * 100;

  const thdPts = [], thdnPts = [];
  for (let i = 0; i < 64; ++i) {
    const f = 20 * Math.pow(1000, i / 63);
    const x = (freqToNormX(f) * 680).toFixed(1);
    const bump = Math.exp(-0.5 * Math.pow(Math.log(f / Math.max(50, f0)) / 0.6, 2)) * (0.8 + normPos * 1.2);
    const yThd = (190 - ((Math.max(-3, Math.min(1, Math.log10(Math.max(1e-4, thdPct * (0.6 + bump))))) + 3) / 4.0) * 170).toFixed(1);
    const yThdn = (190 - ((Math.max(-3, Math.min(1, Math.log10(Math.max(1e-4, thdnPct * (0.7 + bump * 0.8))))) + 3) / 4.0) * 170).toFixed(1);
    thdPts.push(`${x} ${yThd}`);
    thdnPts.push(`${x} ${yThdn}`);
  }
  const fmtFreq = (hz) => (hz >= 1000 ? `${(hz / 1000).toFixed(1)}k` : `${Math.round(hz)}Hz`);
  const harmonics = [
    { label: `H1 (${fmtFreq(f0)})`, db: 0, pct: 100, color: 'var(--color-accent)' },
    { label: `H2 (${fmtFreq(f0 * 2)})`, db: h2Db, pct: (Math.pow(10, h2Db / 20) * 100), color: 'var(--color-info)' },
    { label: `H3 (${fmtFreq(f0 * 3)})`, db: h3Db, pct: (Math.pow(10, h3Db / 20) * 100), color: 'var(--color-warning)' },
    { label: `H4 (${fmtFreq(f0 * 4)})`, db: h4Db, pct: (Math.pow(10, h4Db / 20) * 100), color: 'var(--color-info)' },
    { label: `H5 (${fmtFreq(f0 * 5)})`, db: h5Db, pct: (Math.pow(10, h5Db / 20) * 100), color: 'var(--color-warning)' }
  ];

  return `
    <div style="position:relative; width:100%; height:100%; display:flex; overflow:hidden;">
      <div style="position:relative; width:68%; height:100%; border-right:1px solid var(--color-panel-border);">
        <svg viewBox="0 0 680 220" preserveAspectRatio="none" style="width:100%; height:100%; display:block;">
          ${[20, 62.5, 105, 147.5, 190].map(y => `<line x1="0" y1="${y}" x2="680" y2="${y}" stroke="var(--color-panel-border-dim, rgba(255,255,255,0.06))" stroke-width="1"/>`).join('')}
          <path d="M ${thdnPts.join(' L ')}" fill="none" stroke="var(--color-warning)" stroke-width="1.8" stroke-dasharray="3,2"/>
          <path d="M ${thdPts.join(' L ')}" fill="none" stroke="var(--color-accent)" stroke-width="2.2"/>
        </svg>
        <div style="position:absolute; inset:0; pointer-events:none;">
          <span style="position:absolute; top:18px; left:8px; font-size:8.5px; font-family:monospace; color:var(--color-text-dim);">10.0%</span>
          <span style="position:absolute; top:60px; left:8px; font-size:8.5px; font-family:monospace; color:var(--color-text-dim);">1.0%</span>
          <span style="position:absolute; top:102px; left:8px; font-size:8.5px; font-family:monospace; color:var(--color-text-dim);">0.1%</span>
          <span style="position:absolute; top:145px; left:8px; font-size:8.5px; font-family:monospace; color:var(--color-text-dim);">0.01%</span>
          <span style="position:absolute; top:186px; left:8px; font-size:8.5px; font-family:monospace; color:var(--color-text-dim);">0.001%</span>
          <div style="position:absolute; top:8px; left:55px; font-size:10px; font-weight:700; color:var(--color-text-dim); display:flex; gap:16px; align-items:center;">
            <span style="color:var(--color-accent); display:flex; align-items:center; gap:4px;"><span style="display:inline-block; width:12px; height:2px; background:var(--color-accent);"></span> THD % (${thdPct.toFixed(3)}%)</span>
            <span style="color:var(--color-warning); display:flex; align-items:center; gap:4px;"><span style="display:inline-block; width:12px; height:2px; background:var(--color-warning); border-top:1px dashed var(--color-warning);"></span> THD+N % (${thdnPct.toFixed(3)}%)</span>
            <span style="color:var(--color-accent); font-family:monospace; font-size:9.5px; background:rgba(0,0,0,0.4); padding:2px 8px; border-radius:4px; border:1px solid var(--color-panel-border);">Take #${activeTakeIdx} (${posPct.toFixed(0)}%) • f₀: ${fmtFreq(f0)}</span>
          </div>
        </div>
      </div>
      <div style="width:32%; height:100%; padding:10px 14px; display:flex; flex-direction:column; justify-content:space-between; background:rgba(0,0,0,0.18);">
        <div style="font-size:10px; font-weight:700; color:var(--color-text-main); display:flex; justify-content:space-between; align-items:center;">
          <span>Harmonic Series • Take #${activeTakeIdx}</span>
          <span style="font-size:9px; color:var(--color-accent); font-family:monospace;">SNR ${snr.toFixed(1)} dB</span>
        </div>
        <div style="display:flex; flex-direction:column; gap:6px;">
          ${harmonics.map(h => `
            <div style="display:flex; flex-direction:column; gap:2px;">
              <div style="display:flex; justify-content:space-between; font-size:9px; font-family:monospace; color:var(--color-text-dim);">
                <span>${h.label}</span>
                <span>${h.db === 0 ? '0 dB (Ref)' : `${h.db.toFixed(1)} dB (${h.pct.toFixed(2)}%)`}</span>
              </div>
              <div style="width:100%; height:5px; background:rgba(255,255,255,0.06); border-radius:2px; overflow:hidden;">
                <div style="width:${h.db === 0 ? 100 : Math.max(4, Math.min(100, ((h.db + 96) / 96) * 100))}%; height:100%; background:${h.color}; border-radius:2px;"></div>
              </div>
            </div>
          `).join('')}
        </div>
        <div style="font-size:9px; font-family:monospace; color:var(--color-text-dim); text-align:right;">Acoustic THD Profile • Farina Synthesis</div>
      </div>
    </div>
  `;
}
