/**
 * Stimulus, Audition Monitor, Metrics Grid, and Spectral Visualizer HTML sections.
 */

import { t } from '../../locales/i18nHelper.js';
import { escapeForensicHtml } from './abHelpers.js';

export function buildStimulusAndAuditionHtml() {
  return `
    <div class="ab-stimulus-bar">
      <div class="ab-stimulus-info">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--color-accent)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
        </svg>
        <div>
          <div style="font-size:11.5px; font-weight:700; color:var(--color-text-main); text-transform:uppercase; letter-spacing:0.4px;">
            ${t('audiolab.comparator.stimulusTitle', 'Synchronous Stimulus Generator (Shared MIDI Trigger)')}
          </div>
          <div style="font-size:10.5px; color:var(--color-text-dim);">
            ${t('audiolab.comparator.stimulusDesc', 'Dispara la misma nota MIDI a Deck A y Deck B al mismo tiempo para comparar sintes hardware o plugins.')}
          </div>
        </div>
      </div>

      <div class="ab-stimulus-controls">
        <label for="abStimulusNoteSelect" style="font-size:11px; font-weight:600; color:var(--color-text-dim);">${t('audiolab.comparator.noteLabel', 'Note:')}</label>
        <select id="abStimulusNoteSelect" name="stimulusNote" class="ab-source-select"></select>

        <label for="abStimulusVelInput" style="font-size:11px; font-weight:600; color:var(--color-text-dim);">${t('audiolab.comparator.velLabel', 'Vel:')}</label>
        <input id="abStimulusVelInput" name="stimulusVelocity" type="text" inputmode="numeric" autocorrect="off" autocapitalize="none" spellcheck="false" value="100" aria-describedby="abStimulusVelHint" class="ab-source-select" style="width:52px; text-align:center;" />
        <span id="abStimulusVelHint" class="visually-hidden">${escapeForensicHtml(t('audiolab.comparator.velHint', 'MIDI velocity 1 to 127'))}</span>

        <label for="abStimulusPatternSelect" style="font-size:11px; font-weight:600; color:var(--color-text-dim);">${t('audiolab.comparator.patternLabel', 'Pattern:')}</label>
        <select id="abStimulusPatternSelect" name="stimulusPattern" class="ab-source-select">
          <option value="sustained_c3" selected>${t('audiolab.comparator.patternSustained', 'Sustained Note (1.2s + tail)')}</option>
          <option value="staccato_c3">${t('audiolab.comparator.patternStaccato', 'Staccato Burst (120 ms)')}</option>
          <option value="arpeggio">${t('audiolab.comparator.patternArp', 'Octave Sweep (C2 -> C5, 2.0s)')}</option>
          <option value="velocity_step">${t('audiolab.comparator.patternVelStep', 'Triple Velocity Steps (40 / 80 / 120)')}</option>
        </select>

        <button id="abFireStimulusBtn" type="button" class="btn btn-xs btn-primary" style="font-weight:700; white-space:nowrap; padding:5px 14px;">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle; margin-right:4px;" aria-hidden="true">
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
          </svg>
          <span>${t('audiolab.comparator.fireDualStimulus', 'Fire Dual Stimulus')}</span>
        </button>
      </div>

      <div id="abSamplerRootBar" style="display:none; width:100%; align-items:center; flex-wrap:wrap; gap:6px; padding-top:8px; border-top:1px solid var(--color-panel-border); font-size:11px;"></div>
      <div id="abSamplerStretchNotice" role="status" aria-live="polite" style="display:none; width:100%; padding:8px 10px; border-radius:6px; font-size:11px; line-height:1.45;"></div>
    </div>

    <div class="ab-audition-bar">
      <div class="ab-audition-title-row">
        <span class="chart-title" style="font-size:12px; font-weight:700;">${t('audiolab.comparator.monitorTitle', 'INSTANT AUDITION MONITOR (Seamless 5ms Crossfade)')}</span>
        <div style="display:flex; align-items:center; gap:12px; font-size:11px;">
          <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">
            <input type="checkbox" id="abLoopToggle" checked />
            <span>${t('audiolab.comparator.loopPlayback', 'Loop Playback')}</span>
          </label>
          <button id="abPlayPauseBtn" class="btn btn-xs btn-outline" style="font-weight:700; padding:4px 12px;">
            <svg id="abPlayIcon" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="none" style="vertical-align:middle; margin-right:4px;"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
            <span id="abPlayLabel">${t('audiolab.comparator.play', 'Play')}</span>
          </button>
        </div>
      </div>

      <div class="ab-buttons-group">
        <button id="auditionBtnA" class="ab-audition-btn btn-a active" title="Shortcut: Key 1">
          <span class="ab-btn-main">${t('audiolab.comparator.listenA', '[ 1 ] LISTEN A (Reference)')}</span>
          <span class="ab-btn-sub">${t('audiolab.comparator.listenASub', 'Hardware / Master Audio')}</span>
        </button>
        <button id="auditionBtnB" class="ab-audition-btn btn-b" title="Shortcut: Key 2">
          <span class="ab-btn-main">${t('audiolab.comparator.listenB', '[ 2 ] LISTEN B (Candidate)')}</span>
          <span class="ab-btn-sub">${t('audiolab.comparator.listenBSub', 'Emulated VST3 / Model')}</span>
        </button>
        <button id="auditionBtnDelta" class="ab-audition-btn btn-delta" title="Shortcut: Key 3">
          <span class="ab-btn-main">${t('audiolab.comparator.listenDelta', '[ 3 ] LISTEN Δ (Residual)')}</span>
          <span class="ab-btn-sub">${t('audiolab.comparator.listenDeltaSub', 'Null-Test Discrepancy Error')}</span>
        </button>
      </div>

      <div class="ab-audition-sub-controls">
        <div class="ab-boost-group">
          <span style="color:var(--color-text-dim); font-weight:600;">${t('audiolab.comparator.deltaBoost', 'Δ Residual Gain Boost:')}</span>
          <button class="btn btn-xs btn-outline ab-boost-btn active" data-boost="0">0 dB</button>
          <button class="btn btn-xs btn-outline ab-boost-btn" data-boost="12">+12 dB</button>
          <button class="btn btn-xs btn-outline ab-boost-btn" data-boost="24">+24 dB</button>
          <span style="font-size:10px; color:var(--color-text-dim); margin-left:6px;">${t('audiolab.comparator.boostDesc', '(Amplifies subtle residual differences below -35 dB)')}</span>
        </div>
        <div style="display:flex; align-items:center; gap:12px;">
          <button id="abAutoLoudnessBtn" class="btn btn-xs btn-outline" style="font-weight:600;" title="Auto-match candidate RMS to reference">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="vertical-align:middle; margin-right:4px;"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>
            <span id="abAutoLoudnessLabel">${t('audiolab.comparator.autoMatchLoudness', 'Auto-Match Loudness')}</span>
          </button>
          <div style="font-family:var(--font-mono, monospace); font-size:11px; color:var(--color-text-dim);">
            <span id="abTimeDisplay">00:01.22 / 00:03.50</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function buildMetricsAndVisHtml() {
  return `
    <div class="ab-metrics-grid">
      <div class="ab-metric-card">
        <span class="ab-metric-title">${t('audiolab.comparator.metricEsrTitle', 'Error-to-Signal Ratio (ESR)')}</span>
        <div id="metricEsr" class="ab-metric-val grade-green">-41.8 dB</div>
        <span id="metricEsrDesc" class="ab-metric-desc">Fidelity: Indistinguishable (&lt; -40 dB)</span>
      </div>
      <div class="ab-metric-card">
        <span class="ab-metric-title">${t('audiolab.comparator.metricSpecSimTitle', 'Spectral Sim (ABDMS2000)')}</span>
        <div id="metricSpecSim" class="ab-metric-val grade-green">99.8%</div>
        <span id="metricSpecSimDesc" class="ab-metric-desc">${t('audiolab.comparator.specSimDesc', '24-Band 1/3-Octave Cosine Match')}</span>
      </div>
      <div class="ab-metric-card">
        <span class="ab-metric-title">${t('audiolab.comparator.metricRhoTitle', 'Spectral Correlation ρ')}</span>
        <div id="metricRho" class="ab-metric-val grade-green">0.9992</div>
        <span id="metricPhaseBadge" class="ab-metric-desc">${t('audiolab.comparator.phaseAligned', 'Sub-sample Phase Aligned')}</span>
      </div>
      <div class="ab-metric-card">
        <span class="ab-metric-title">${t('audiolab.comparator.metricOffsetTitle', 'Sub-Sample Offset')}</span>
        <div id="metricOffset" class="ab-metric-val">+0.18 samples</div>
        <span id="metricTimeOffset" class="ab-metric-desc">&Delta;t = 0.04 ms (Fractional sinc compensated)</span>
      </div>
      <div class="ab-metric-card">
        <span class="ab-metric-title">${t('audiolab.comparator.metricSlopeTitle', 'ADSR Slope Δ dB / Stereo')}</span>
        <div id="metricSlope" class="ab-metric-val">+0.4 dB</div>
        <span id="metricSlopeDesc" class="ab-metric-desc">${t('audiolab.comparator.slopeDesc', 'Early (10-110ms) vs Late (200-400ms)')}</span>
      </div>
    </div>

    <div class="ab-visualizer-card">
      <div class="ab-vis-header">
        <span class="chart-title" style="font-size:12px; font-weight:700;">${t('audiolab.comparator.visTitle', 'SPECTRAL DISCREPANCY & RESIDUAL TRANSFER FUNCTION')}</span>
        <div class="ab-vis-tabs">
          <button id="visTabFft" class="ab-vis-tab-btn active">${t('audiolab.comparator.tabFft', 'Continuous FFT (1024 Bins)')}</button>
          <button id="visTabBands" class="ab-vis-tab-btn">${t('audiolab.comparator.tabBands', '24-Band 1/3-Octave (ABDMS2000)')}</button>
          <button id="visTabMacro" class="ab-vis-tab-btn">${t('audiolab.comparator.tabMacro', '4 Macro-Bands (Bass/Mid/High)')}</button>
          <button id="visTabBands5" class="ab-vis-tab-btn">${t('audiolab.comparator.tabBands5', '5-Band Signed Δ (Sub..Air)')}</button>
        </div>
      </div>
      <svg id="abVisSvg" class="ab-svg-canvas" viewBox="0 0 980 180"></svg>
    </div>
  `;
}
