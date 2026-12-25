/**
 * Forensic Diagnostic, Metrological Probes, Parity Gate, and Footer HTML templates.
 */

import { t } from '../../locales/i18nHelper.js';

export function buildForensicAndProbesHtml() {
  return `
    <div id="abForensicCard" class="module" style="display:none; padding:12px 16px; background:var(--color-bg-card); border:1px solid var(--color-panel-border); border-radius:6px; margin-top:8px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
        <div style="display:flex; align-items:center; gap:8px;">
          <span class="chart-title" style="font-size:12px; font-weight:700;">${t('audiolab.comparator.forensicTitle', 'DIAGNÓSTICO FORENSE DE DISCREPANCIAS')}</span>
          <span id="abForensicEngineBadge" class="badge badge-outline badge-xs">${t('audiolab.comparator.forensicBadgeDeterministic', '100% DETERMINISTA')}</span>
        </div>
        <button id="abCloseForensicBtn" class="btn btn-xs btn-outline">${t('audiolab.comparator.forensicHide', 'Ocultar')}</button>
      </div>
      <div id="abForensicContent" style="font-size:11.5px; line-height:1.5; color:var(--color-text-main);"></div>
    </div>

    <div id="abProbesCard" class="module" style="display:none; padding:12px 16px; background:var(--color-bg-card); border:1px solid var(--color-panel-border); border-radius:6px; margin-top:8px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
        <div style="display:flex; align-items:center; gap:8px;">
          <span class="chart-title" style="font-size:12px; font-weight:700;">${t('audiolab.comparator.probesTitle', 'METROLOGICAL PROBES: STAGE DIFF & KNOB LAW')}</span>
          <span class="badge badge-accent badge-xs">ABDShared DSP</span>
        </div>
        <button id="abCloseProbesBtn" class="btn btn-xs btn-outline">${t('audiolab.comparator.forensicHide', 'Ocultar')}</button>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
        <div style="padding:10px; border:1px solid var(--color-panel-border); border-radius:6px; background:rgba(0,0,0,0.16);">
          <div style="font-size:11.5px; font-weight:700; margin-bottom:8px; color:var(--color-accent);">Stage Diff / Wet Isolator (stage_diff)</div>
          <div style="display:flex; flex-direction:column; gap:6px; font-size:11px;">
            <input id="probeStageWetPath" type="text" placeholder="Wet+Dry Candidate WAV path..." style="width:100%; padding:5px 8px; background:var(--color-bg-panel); color:var(--color-text-main); border:1px solid var(--color-panel-border); border-radius:4px; font-family:var(--font-mono, monospace); font-size:11px;" />
            <input id="probeStageDryPath" type="text" placeholder="Dry Reference WAV path..." style="width:100%; padding:5px 8px; background:var(--color-bg-panel); color:var(--color-text-main); border:1px solid var(--color-panel-border); border-radius:4px; font-family:var(--font-mono, monospace); font-size:11px;" />
            <div style="display:flex; gap:6px;">
              <input id="probeStageLagMs" type="number" step="0.5" min="0.5" max="100" value="10.0" title="Max Alignment Lag (ms)" style="width:90px; padding:5px 8px; background:var(--color-bg-panel); color:var(--color-text-main); border:1px solid var(--color-panel-border); border-radius:4px; font-family:var(--font-mono, monospace); font-size:11px;" />
              <input id="probeStageExportPath" type="text" placeholder="Optional Export Wet WAV path..." style="flex:1; padding:5px 8px; background:var(--color-bg-panel); color:var(--color-text-main); border:1px solid var(--color-panel-border); border-radius:4px; font-family:var(--font-mono, monospace); font-size:11px;" />
            </div>
            <button id="probeStageRunBtn" class="btn btn-sm btn-primary" style="align-self:flex-start; font-weight:600;">Run Stage Diff</button>
            <div id="probeStageResult" style="font-family:var(--font-mono, monospace); font-size:10.5px; line-height:1.45; color:var(--color-text-dim); margin-top:4px;">Ready. Enter Wet+Dry and Dry WAV paths.</div>
          </div>
        </div>

        <div style="padding:10px; border:1px solid var(--color-panel-border); border-radius:6px; background:rgba(0,0,0,0.16);">
          <div style="font-size:11.5px; font-weight:700; margin-bottom:8px; color:var(--color-info);">Knob Law Curve Fitter (knob_law)</div>
          <div style="display:flex; flex-direction:column; gap:6px; font-size:11px;">
            <textarea id="probeKnobPoints" rows="4" placeholder="knob, value (one pair per line)" style="width:100%; padding:5px 8px; background:var(--color-bg-panel); color:var(--color-text-main); border:1px solid var(--color-panel-border); border-radius:4px; font-family:var(--font-mono, monospace); font-size:10.5px; resize:vertical;">0.0, 20.0
0.25, 110.0
0.5, 620.0
0.75, 3400.0
1.0, 18000.0</textarea>
            <button id="probeKnobRunBtn" class="btn btn-sm btn-accent" style="align-self:flex-start; font-weight:600;">Fit Knob Law</button>
            <div id="probeKnobResult" style="font-family:var(--font-mono, monospace); font-size:10.5px; line-height:1.45; color:var(--color-text-dim); margin-top:4px;">Ready. Enter normalized knob [0..1] and measured values.</div>
          </div>
        </div>

        <div style="padding:10px; border:1px solid var(--color-panel-border); border-radius:6px; background:rgba(0,0,0,0.16);">
          <div style="font-size:11.5px; font-weight:700; margin-bottom:8px; color:var(--color-accent);">Spectral Envelope STFT (spectral_envelope)</div>
          <div style="display:flex; flex-direction:column; gap:6px; font-size:11px;">
            <input id="probeSpecEnvWav" type="text" placeholder="Audio WAV path..." style="width:100%; padding:5px 8px; background:var(--color-bg-panel); color:var(--color-text-main); border:1px solid var(--color-panel-border); border-radius:4px; font-family:var(--font-mono, monospace); font-size:11px;" />
            <div style="display:flex; gap:6px;">
              <input id="probeSpecEnvRefWav" type="text" placeholder="Optional Reference WAV path..." style="flex:1; padding:5px 8px; background:var(--color-bg-panel); color:var(--color-text-main); border:1px solid var(--color-panel-border); border-radius:4px; font-family:var(--font-mono, monospace); font-size:11px;" />
              <input id="probeSpecEnvHopMs" type="number" step="5" min="5" max="200" value="25" title="Hop (ms)" style="width:76px; padding:5px 8px; background:var(--color-bg-panel); color:var(--color-text-main); border:1px solid var(--color-panel-border); border-radius:4px; font-family:var(--font-mono, monospace); font-size:11px;" />
            </div>
            <button id="probeSpecEnvRunBtn" class="btn btn-sm btn-primary" style="align-self:flex-start; font-weight:600;">Run Spectral Envelope</button>
            <div id="probeSpecEnvResult" style="font-family:var(--font-mono, monospace); font-size:10.5px; line-height:1.45; color:var(--color-text-dim); margin-top:4px;">Ready. Enter WAV path to track f_c(t) &amp; rolloff.</div>
          </div>
        </div>

        <div style="padding:10px; border:1px solid var(--color-panel-border); border-radius:6px; background:rgba(0,0,0,0.16);">
          <div style="font-size:11.5px; font-weight:700; margin-bottom:8px; color:var(--color-info);">Glide &amp; Vibrato f0(t) (glide_tracking)</div>
          <div style="display:flex; flex-direction:column; gap:6px; font-size:11px;">
            <input id="probeGlideWav" type="text" placeholder="Monophonic WAV path..." style="width:100%; padding:5px 8px; background:var(--color-bg-panel); color:var(--color-text-main); border:1px solid var(--color-panel-border); border-radius:4px; font-family:var(--font-mono, monospace); font-size:11px;" />
            <div style="display:flex; gap:6px;">
              <input id="probeGlideNomHz" type="number" step="1" min="0" placeholder="Nominal Hz (opt)" style="flex:1; padding:5px 8px; background:var(--color-bg-panel); color:var(--color-text-main); border:1px solid var(--color-panel-border); border-radius:4px; font-family:var(--font-mono, monospace); font-size:11px;" />
              <input id="probeGlideHopMs" type="number" step="2" min="4" max="100" value="10" title="Hop (ms)" style="width:76px; padding:5px 8px; background:var(--color-bg-panel); color:var(--color-text-main); border:1px solid var(--color-panel-border); border-radius:4px; font-family:var(--font-mono, monospace); font-size:11px;" />
            </div>
            <button id="probeGlideRunBtn" class="btn btn-sm btn-accent" style="align-self:flex-start; font-weight:600;">Run Glide Tracking</button>
            <div id="probeGlideResult" style="font-family:var(--font-mono, monospace); font-size:10.5px; line-height:1.45; color:var(--color-text-dim); margin-top:4px;">Ready. Measure portamento 10%-90% time &amp; vibrato.</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function buildParityGateAndFooterHtml() {
  return `
    <div id="abParityGateCard" class="module" style="display:none; padding:12px 16px; background:var(--color-bg-card); border:1px solid var(--color-panel-border); border-radius:6px; margin-top:8px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
        <div style="display:flex; align-items:center; gap:8px;">
          <span class="chart-title" style="font-size:12px; font-weight:700;">BISECTION (P1) &amp; CORPUS PARITY GATE (P4)</span>
          <span class="badge badge-outline badge-xs">MCP In-Memory C++</span>
        </div>
        <button id="abCloseParityGateBtn" class="btn btn-xs btn-outline">${t('audiolab.comparator.forensicHide', 'Ocultar')}</button>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
        <div style="padding:10px; border:1px solid var(--color-panel-border); border-radius:6px; background:rgba(0,0,0,0.16);">
          <div style="font-size:11.5px; font-weight:700; margin-bottom:6px; color:var(--color-accent);">P1 Orthogonal Bisection Attribution</div>
          <div style="display:flex; flex-direction:column; gap:6px; font-size:11px;">
            <textarea id="abBisectStepsJson" rows="4" placeholder='[{"stepId":"P1.1","subsystem":"Oscillator","refWav":"...","candWav":"...","maxEsrDb":-15}]' style="width:100%; padding:5px 8px; background:var(--color-bg-panel); color:var(--color-text-main); border:1px solid var(--color-panel-border); border-radius:4px; font-family:var(--font-mono, monospace); font-size:10.5px; resize:vertical;">[]</textarea>
            <button id="abRunBisectBtn" class="btn btn-sm btn-primary" style="align-self:flex-start; font-weight:600;">Run Bisection (P1)</button>
            <div id="abBisectResult" style="font-family:var(--font-mono, monospace); font-size:10.5px; line-height:1.45; color:var(--color-text-dim); margin-top:4px;">Define steps JSON (stepId, subsystem, refWav, candWav) to locate first culprit block.</div>
          </div>
        </div>
        <div style="padding:10px; border:1px solid var(--color-panel-border); border-radius:6px; background:rgba(0,0,0,0.16);">
          <div style="font-size:11.5px; font-weight:700; margin-bottom:6px; color:var(--color-info);">P4 Multi-Preset Corpus Parity Gate</div>
          <div style="display:flex; flex-direction:column; gap:6px; font-size:11px;">
            <textarea id="abCorpusPairsJson" rows="4" placeholder='[{"id":"P01","name":"Preset 01","refWav":"...","candWav":"...","baselineScore":85.0}]' style="width:100%; padding:5px 8px; background:var(--color-bg-panel); color:var(--color-text-main); border:1px solid var(--color-panel-border); border-radius:4px; font-family:var(--font-mono, monospace); font-size:10.5px; resize:vertical;">[]</textarea>
            <button id="abRunCorpusGateBtn" class="btn btn-sm btn-accent" style="align-self:flex-start; font-weight:600;">Run Corpus Parity Gate (P4)</button>
            <div id="abCorpusGateResult" style="font-family:var(--font-mono, monospace); font-size:10.5px; line-height:1.45; color:var(--color-text-dim); margin-top:4px;">Define corpus JSON array and evaluate against 10% regression gate via audiolab_compare_audio.</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function buildModalFooterHtml() {
  return `
    <div class="ab-modal-footer">
      <div style="display:flex; align-items:center; gap:8px;">
        <button id="abRealignBtn" class="btn btn-md btn-primary" style="font-weight:700;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle; margin-right:6px;"><polyline points="1 4 1 10 7 10"></polyline><polyline points="23 20 23 14 17 14"></polyline><path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15"></path></svg>
          ${t('audiolab.comparator.realignBtn', 'Re-Align & Compute Diffs')}
        </button>
        <button id="abForensicBtn" class="btn btn-md btn-accent" style="font-weight:700;">
          ${t('audiolab.comparator.forensicBtn', 'Explicar Diferencias (Forense)')}
        </button>
        <button id="abProbesToggleBtn" class="btn btn-md btn-outline" style="font-weight:600;">
          ${t('audiolab.comparator.probesBtn', 'Stage Diff & Knob Law')}
        </button>
        <button id="abParityGateToggleBtn" class="btn btn-md btn-outline" style="font-weight:600;">
          Bisection &amp; Parity Gate
        </button>
        <button id="abExportDiffWavBtn" class="btn btn-md btn-outline" style="font-weight:600;">
          ${t('audiolab.comparator.exportDiffWav', 'Export Δ Residual WAV...')}
        </button>
      </div>
      <button id="abFooterCloseBtn" class="btn btn-md btn-outline">${t('audiolab.common.close', 'Close')}</button>
    </div>
  `;
}
