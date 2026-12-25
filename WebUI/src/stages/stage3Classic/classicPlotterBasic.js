import { freqToNormX } from '../stage3_dsp_curves.js';
import { t } from '../../locales/i18nHelper.js';

export function renderSpectrumFftTab(ctx) {
  const spec = ctx.lastSpectrum;
  const width = 1000, height = 220;
  let strokePath = 'M 0 185 L 1000 185';
  let fillPath = 'M 0 185 L 1000 185 L 1000 220 L 0 220 Z';
  const hasLiveSignal = Array.isArray(spec) && spec.length >= 16;

  if (hasLiveSignal) {
    const pts = spec.map((dbVal, idx) => {
      const x = ((idx / (spec.length - 1)) * width).toFixed(1);
      const clampedDb = Math.max(-100, Math.min(0, dbVal));
      const normY = (clampedDb - (-100)) / 100.0;
      const y = (height - normY * (height - 35) - 15).toFixed(1);
      return `${x} ${y}`;
    });
    strokePath = 'M ' + pts.join(' L ');
    fillPath = strokePath + ` L ${width} 185 L 0 185 Z`;
  }

  return `
    <div style="position:relative; width:100%; height:100%; overflow:hidden;">
      <svg viewBox="0 0 1000 220" preserveAspectRatio="none" style="position:absolute; top:0; left:0; width:100%; height:100%; display:block;">
        <defs>
          <linearGradient id="fftFillGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="var(--color-accent)" stop-opacity="0.25"/>
            <stop offset="100%" stop-color="var(--color-accent)" stop-opacity="0.0"/>
          </linearGradient>
        </defs>
        ${[25, 65, 105, 145, 185].map(y => `<line x1="0" y1="${y}" x2="1000" y2="${y}" class="plotter-grid-line" stroke="var(--color-panel-border-dim, rgba(255,255,255,0.06))" stroke-width="1"/>`).join('')}
        ${[100, 200, 320, 450, 580, 720, 860].map(x => `<line x1="${x}" y1="10" x2="${x}" y2="200" class="plotter-grid-line" stroke="var(--color-panel-border-dim, rgba(255,255,255,0.06))" stroke-width="1"/>`).join('')}
        <path d="${fillPath}" fill="url(#fftFillGrad)" />
        <path id="svgFftPath" d="${strokePath}" fill="none" stroke="var(--color-accent)" stroke-width="2" stroke-linejoin="round"/>
      </svg>
      <div style="position:absolute; inset:0; pointer-events:none;">
        <span style="position:absolute; top:20px; right:12px; font-size:9px; font-family:monospace; color:var(--color-text-dim);">0 dB</span>
        <span style="position:absolute; top:60px; right:12px; font-size:9px; font-family:monospace; color:var(--color-text-dim);">-24 dB</span>
        <span style="position:absolute; top:100px; right:12px; font-size:9px; font-family:monospace; color:var(--color-text-dim);">-48 dB</span>
        <span style="position:absolute; top:140px; right:12px; font-size:9px; font-family:monospace; color:var(--color-text-dim);">-72 dB</span>
        <span style="position:absolute; top:180px; right:12px; font-size:9px; font-family:monospace; color:var(--color-text-dim);">-96 dB</span>
        <span style="position:absolute; bottom:6px; left:10%; transform:translateX(-50%); font-size:9px; font-family:monospace; color:var(--color-text-dim);">50</span>
        <span style="position:absolute; bottom:6px; left:20%; transform:translateX(-50%); font-size:9px; font-family:monospace; color:var(--color-text-dim);">100</span>
        <span style="position:absolute; bottom:6px; left:32%; transform:translateX(-50%); font-size:9px; font-family:monospace; color:var(--color-text-dim);">200</span>
        <span style="position:absolute; bottom:6px; left:45%; transform:translateX(-50%); font-size:9px; font-family:monospace; color:var(--color-text-dim);">500</span>
        <span style="position:absolute; bottom:6px; left:58%; transform:translateX(-50%); font-size:9px; font-family:monospace; color:var(--color-text-dim);">1k</span>
        <span style="position:absolute; bottom:6px; left:72%; transform:translateX(-50%); font-size:9px; font-family:monospace; color:var(--color-text-dim);">2k</span>
        <span style="position:absolute; bottom:6px; left:86%; transform:translateX(-50%); font-size:9px; font-family:monospace; color:var(--color-text-dim);">10k</span>
        <div style="position:absolute; top:8px; left:16px; font-size:10px; font-weight:700; color:var(--color-text-dim); display:flex; align-items:center; gap:8px;">
          <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:${hasLiveSignal ? 'var(--color-accent)' : 'var(--color-text-dim)'};"></span>
          <span id="fftPeakInfo">${t('audiolab.stage4Acquisition.classic.liveFftTitle', 'Live FFT Spectrum')} • ${hasLiveSignal ? t('audiolab.stage4Acquisition.classic.fftRealAudio', 'Acquiring Real Audio Bins') : t('audiolab.stage4Acquisition.classic.fftIdle', 'Baseline Idle (-inf dBFS)')}</span>
        </div>
      </div>
    </div>
  `;
}

export function renderMountains3dTab(ctx, completedPoints) {
  const { activePalette, lastMeasuredCurves } = ctx;
  const isEmerald = activePalette === 'RetroEmerald';
  const isFire = activePalette === 'ThermalFire';
  const wireCol = isEmerald ? 'var(--color-accent)' : (isFire ? 'var(--color-warning)' : 'var(--color-info)');
  const fillCol = isEmerald ? 'rgba(0, 230, 118, 0.08)' : (isFire ? 'rgba(255, 171, 0, 0.08)' : 'rgba(0, 176, 255, 0.08)');

  const completedWithCurves = completedPoints
    .filter(p => p.curve && Array.isArray(p.curve.points) && p.curve.points.length > 0)
    .map(p => ({ name: `Pt #${p.index} (${(p.posPct || 50).toFixed(0)}%)`, points: p.curve.points }));

  let realCurves = (lastMeasuredCurves && lastMeasuredCurves.length > 0)
    ? lastMeasuredCurves.filter(c => c.points && c.points.length > 0) : [];
  if (realCurves.length < completedWithCurves.length) realCurves = completedWithCurves;

  if (realCurves.length === 0) {
    return `
      <div style="position:relative; width:100%; height:100%; overflow:hidden;">
        <svg viewBox="0 0 1000 220" preserveAspectRatio="none" style="width:100%; height:100%; display:block;">
          ${[0, 1, 2, 3, 4].map(i => `<line x1="${30 + i * 35}" y1="${180 - i * 28}" x2="${1000 - (30 + i * 35)}" y2="${180 - i * 28}" stroke="var(--color-panel-border-dim, rgba(255,255,255,0.06))" stroke-width="1" stroke-dasharray="2,4"/>`).join('')}
        </svg>
        <div style="position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px;">
          <div style="font-size:11px; font-weight:700; color:var(--color-text-muted); display:flex; align-items:center; gap:6px;">
            <span style="display:inline-block; width:7px; height:7px; border-radius:50%; background:var(--color-warning);"></span>
            Awaiting Acquisition Sweeps • 0 Real Slices Acquired
          </div>
          <div style="font-size:9.5px; color:var(--color-text-dim); max-width:420px; text-align:center;">
            3D waterfall matrix populates with measured transfer function slices once session sweeps are captured.
          </div>
        </div>
        <div style="position:absolute; bottom:8px; left:16px; font-size:10px; font-family:monospace; color:var(--color-text-dim);">
          3D Waterfall Matrix • Baseline Idle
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

  return `
    <div style="position:relative; width:100%; height:100%; overflow:hidden;">
      <svg viewBox="0 0 1000 220" preserveAspectRatio="none" style="width:100%; height:100%; display:block;">
        ${realCurves.map((curve, i) => {
          const yOff = 175 - (i * (115 / Math.max(1, realCurves.length)));
          const xOff = 25 + (i * (180 / Math.max(1, realCurves.length)));
          const op = Math.max(0.35, ((i + 1) / realCurves.length)).toFixed(2);
          const pts = (curve.points || []).map(pt => {
            const normX = freqToNormX(pt.freq);
            const normY = (maxDb - Math.max(minDb, Math.min(maxDb, pt.mag))) / (maxDb - minDb);
            return `${(xOff + normX * (1000 - xOff - 40)).toFixed(1)} ${(yOff - (1 - normY) * 65).toFixed(1)}`;
          });
          if (pts.length === 0) return '';
          const firstPt = pts[0].split(' '), lastPt = pts[pts.length - 1].split(' ');
          return `
            <path d="M ${firstPt[0]} ${yOff} L ${pts.join(' L ')} L ${lastPt[0]} ${yOff} Z" fill="${fillCol}" fill-opacity="${(op * 0.6).toFixed(2)}" />
            <path d="M ${pts.join(' L ')}" fill="none" stroke="${wireCol}" stroke-opacity="${op}" stroke-width="1.8" />
          `;
        }).join('')}
      </svg>
      <div style="position:absolute; bottom:8px; left:16px; font-size:10px; font-family:monospace; color:var(--color-text-dim);">
        3D Waterfall Matrix • ${realCurves.length} Real Measured Slices • Scale: ${minDb} to ${maxDb > 0 ? '+' + maxDb : maxDb} dB • Palette: ${activePalette}
      </div>
    </div>
  `;
}
