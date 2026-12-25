import { t } from '../../locales/i18nHelper.js';

/**
 * Renders Card 3C: Acoustic / MIDI / Manual Preflight Probe.
 */
export function renderCard3CProbe(ctx, preflightState) {
  const { probeMode, isPlugin } = ctx;
  const { executionMode, preflightMetrics, preflightPassed } = preflightState;

  return `
    <div class="stage3-card stage3-card-probe">
      <div class="stage3-card-header">
        <div class="stage3-card-title-group">
          <span class="stage3-card-step-num">3C</span>
          <div>
            <div class="stage3-card-title">
              ${probeMode === 'MIDI_NOTE' ? t('audiolab.stage3Preflight.card3CTitleMidi', 'Digital & MIDI Preflight Probe') :
                (probeMode === 'MANUAL_SYNTH_NOTE' ? t('audiolab.stage3Preflight.card3CTitleManual', 'Manual Synth Preflight Probe') : t('audiolab.stage3Preflight.card3CTitleAudio', 'Acoustic Preflight Ping Probe'))}
            </div>
            <div class="stage3-card-subtitle">
              ${probeMode === 'MIDI_NOTE' ?
                (isPlugin ? t('audiolab.stage3Preflight.card3CSubMidiVst', 'MIDI Note 60 (C4) test verifying VST3 audio generation, latency & headroom') : t('audiolab.stage3Preflight.card3CSubMidiSynth', 'MIDI Note 60 (C4) test verifying synth response, latency & audio return')) :
                (probeMode === 'MANUAL_SYNTH_NOTE' ?
                  t('audiolab.stage3Preflight.card3CSubManual', 'Sustained note listening test verifying analog synth audio output, cables & interface levels') :
                  t('audiolab.stage3Preflight.card3CSubAudio', '1.5s calibrated burst (1.0 kHz @ -12.0 dBFS) verifying continuity, headroom margin, and ground loops'))}
            </div>
          </div>
        </div>
        <span id="badgeProbeVerdict" class="badge ${preflightPassed ? 'badge-accent' : 'badge-neutral'} badge-sm">
          ${preflightPassed ? t('audiolab.stage3Preflight.probeReadyBadge', 'READY / VERIFIED') : t('audiolab.stage3Preflight.probeRequiredBadge', 'TEST REQUIRED')}
        </span>
      </div>

      <div class="probe-action-row">
        <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap;">
          <button id="btnRunPreflightPing" type="button" class="btn btn-primary" style="padding:10px 20px; font-weight:700;">
            ${renderProbeButtonContent(probeMode)}
          </button>

          ${isPlugin ? `
            <select id="selPreflightExecutionMode" class="stage3-recipe-select" style="min-width:130px; max-width:160px; height:36px; padding:4px 8px; font-size:11.5px; font-weight:600; border-radius:6px; background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); color:var(--color-text-main); cursor:pointer;" title="Execution Mode">
              <option value="realtime" ${executionMode === 'realtime' ? 'selected' : ''}>${t('audiolab.stage3Preflight.execModeLive', 'Mode: Live')}</option>
              <option value="turbo" ${executionMode === 'turbo' ? 'selected' : ''}>${t('audiolab.stage3Preflight.execModeTurbo', 'Mode: Turbo')}</option>
              <option value="safe_slow" ${executionMode === 'safe_slow' ? 'selected' : ''}>${t('audiolab.stage3Preflight.execModeSafe', 'Mode: Safe')}</option>
            </select>
          ` : ''}

          <div id="probeLiveIndicator" style="display:none; align-items:center; gap:8px; font-size:12px; color:var(--color-accent); font-weight:600;">
            <span class="spinner" style="width:14px; height:14px; border:2px solid var(--color-accent); border-top-color:transparent; border-radius:50%; animation:spin 0.6s linear infinite; display:inline-block;"></span>
            <span id="probeLiveText">${getProbeLiveText(probeMode, executionMode)}</span>
          </div>
        </div>

        <div style="display:flex; gap:8px;">
          <button id="btnBypassPreflight" type="button" class="btn btn-secondary btn-sm" title="Bypass preflight verification">
            ${t('audiolab.stage3Preflight.bypassPreflightBtn', 'Bypass Preflight')}
          </button>
        </div>
      </div>

      ${probeMode === 'MANUAL_SYNTH_NOTE' ? `
        <div style="display:flex; align-items:center; gap:10px; background:rgba(0, 230, 118, 0.08); border:1px solid rgba(0, 230, 118, 0.25); border-radius:6px; padding:8px 14px; margin-top:10px; font-size:12px; color:var(--color-text-main);">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">
            <rect x="2" y="5" width="20" height="14" rx="2"></rect>
            <line x1="6" y1="5" x2="6" y2="13"></line>
            <line x1="10" y1="5" x2="10" y2="13"></line>
            <line x1="14" y1="5" x2="14" y2="13"></line>
            <line x1="18" y1="5" x2="18" y2="13"></line>
          </svg>
          <div>${t('audiolab.stage3Preflight.manualSynthNotice', '100% Analog Synth: Play and hold a sustained note on your keyboard during the 3-second window.')}</div>
        </div>
      ` : ''}

      <div class="probe-metrics-strip" style="margin-top:14px;">
        <div class="probe-metric-cell">
          <span class="probe-metric-label">${t('audiolab.stage3Preflight.metricContinuity', 'Signal Continuity (RMS)')}</span>
          <span id="metricProbeRms" class="probe-metric-val ${preflightMetrics ? (preflightMetrics.rmsDbfs > -60 ? 'good' : 'danger') : ''}">
            ${preflightMetrics ? `${preflightMetrics.rmsDbfs.toFixed(1)} dBFS` : '-- dBFS'}
          </span>
          <span class="probe-metric-sub">${t('audiolab.stage3Preflight.thresholdContinuity', 'Threshold: > -60.0 dBFS')}</span>
        </div>

        <div class="probe-metric-cell">
          <span class="probe-metric-label">${t('audiolab.stage3Preflight.metricHeadroom', 'Converter Headroom (Peak)')}</span>
          <span id="metricProbePeak" class="probe-metric-val ${preflightMetrics ? (preflightMetrics.peakDbfs < -0.5 ? 'good' : 'danger') : ''}">
            ${preflightMetrics ? `${preflightMetrics.peakDbfs.toFixed(1)} dBFS` : '-- dBFS'}
          </span>
          <span class="probe-metric-sub">${t('audiolab.stage3Preflight.clippingThreshold', 'Clipping: < -0.5 dBFS')}</span>
        </div>

        <div class="probe-metric-cell">
          <span class="probe-metric-label">${t('audiolab.stage3Preflight.metricHum', 'Mains Hum (50/60 Hz Ratio)')}</span>
          <span id="metricProbeHum" class="probe-metric-val ${preflightMetrics ? (preflightMetrics.humEnergyRatioDbc < -24 ? 'good' : 'danger') : ''}">
            ${preflightMetrics ? `${preflightMetrics.humEnergyRatioDbc.toFixed(1)} dBc` : '-- dBc'}
          </span>
          <span class="probe-metric-sub">${t('audiolab.stage3Preflight.groundLoopThreshold', 'Ground Loop: < -24.0 dBc')}</span>
        </div>

        <div class="probe-metric-cell">
          <span class="probe-metric-label">${t('audiolab.stage3Preflight.testStimulusLabel', 'Test Stimulus & Duration')}</span>
          <span class="probe-metric-val" style="color:var(--color-text-main);">
            ${probeMode === 'MIDI_NOTE' ? 'MIDI Note 60 / 1.5s' : (probeMode === 'MANUAL_SYNTH_NOTE' ? 'Manual Note / 3.0s' : '1000 Hz / 1.5s')}
          </span>
          <span class="probe-metric-sub">
            ${probeMode === 'MIDI_NOTE' ? 'Velocity: 100 • Ch 1' : (probeMode === 'MANUAL_SYNTH_NOTE' ? 'Keyboard / Gate trigger' : 'Ramped: 50 ms cosine')}
          </span>
        </div>
      </div>

      <div id="probeDiagnosticBox" class="preflight-diag-box ${preflightPassed ? 'pass' : ''}">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="8" x2="12" y2="12"></line>
          <line x1="12" y1="16" x2="12.01" y2="16"></line>
        </svg>
        <span id="probeDiagnosticText">
          ${preflightMetrics?.diagnosticMessage || (preflightPassed ? t('audiolab.stage3Preflight.diagPathVerified', 'Preflight signal path verified. All metrological gates open.') :
            (probeMode === 'MIDI_NOTE' ? t('audiolab.stage3Preflight.diagPromptMidi', 'Click "Trigger MIDI Test Note" to verify audio output from the virtual instrument or MIDI synth.') :
              (probeMode === 'MANUAL_SYNTH_NOTE' ? t('audiolab.stage3Preflight.diagPromptManual', 'Click "Listen for Synth Note" and play/hold a key on the synthesizer to verify audio signal path.') :
                t('audiolab.stage3Preflight.diagPromptAudio', 'Click "Run Preflight Ping Test" to verify cable continuity, headroom, and ground integrity.'))))}
        </span>
      </div>
    </div>
  `;
}

function renderProbeButtonContent(probeMode) {
  if (probeMode === 'MIDI_NOTE') {
    return `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:8px;">
        <path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle>
      </svg>
      ${t('audiolab.stage3Preflight.triggerMidiNoteBtn', 'Trigger MIDI Test Note (1.5s)')}
    `;
  }
  if (probeMode === 'MANUAL_SYNTH_NOTE') {
    return `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:8px;">
        <path d="M2 10v4"></path><path d="M6 7v10"></path><path d="M10 4v16"></path><path d="M14 7v10"></path><path d="M18 10v4"></path><path d="M22 12v0"></path>
      </svg>
      ${t('audiolab.stage3Preflight.listenSynthNoteBtn', 'Listen for Synth Note (3.0s)')}
    `;
  }
  return `
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:8px;">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
    </svg>
    ${t('audiolab.stage3Preflight.runPingTestBtn', 'Run Preflight Ping Test (1.5s)')}
  `;
}

function getProbeLiveText(probeMode, executionMode) {
  if (probeMode === 'MIDI_NOTE') {
    return executionMode === 'safe_slow'
      ? t('audiolab.stage3Preflight.probingMidiSafe', 'Safe Mode: Purging buffers and stabilizing...')
      : t('audiolab.stage3Preflight.probingMidiActive', 'Sending MIDI Note 60 (C4) and sampling audio return...');
  }
  if (probeMode === 'MANUAL_SYNTH_NOTE') {
    return t('audiolab.stage3Preflight.probingManualActive', 'Listening active (3.0s window)... Please play and hold a sustained note on your synth!');
  }
  return executionMode === 'safe_slow'
    ? t('audiolab.stage3Preflight.probingAudioSafe', 'Safe Mode: Injecting tone and stabilizing...')
    : t('audiolab.stage3Preflight.probingAudioActive', 'Injecting 1 kHz stimulus and sampling response...');
}
