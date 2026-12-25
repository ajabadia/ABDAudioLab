import { t } from '../../locales/i18nHelper.js';
import { getNoiseFloorImage, getLoopbackImage, getMetrologyImage } from './stage2Theme.js';

export function renderStage2CardsHtml(ctx) {
  const { target, isVirtual, isSynth, isAudioCompleted, step2APassed, step2BPassed, currentNoiseFloor, metrics, sampleRate } = ctx;
  const fmtNum = (val, digits = 2, fallback = '--') => (typeof val === 'number' && Number.isFinite(val)) ? val.toFixed(digits) : fallback;

  const rtlSamplesText = metrics && metrics.latencySamples != null ? `${metrics.latencySamples}` : '--';
  const rtlMsText = metrics && typeof metrics.latencyMs === 'number' ? `${fmtNum(metrics.latencyMs, 2)} ms @ ${sampleRate} kHz` : `-- ms @ ${sampleRate} kHz`;
  const snrText = metrics ? fmtNum(metrics.snrDb, 1) : '--';
  const noiseFloorText = metrics ? fmtNum(metrics.noiseFloorDbfs, 1) : '--';
  const trimText = metrics ? fmtNum(metrics.gainTrimDb, 2) : '--';

  let lcdLine1Text = isAudioCompleted
    ? t('audiolab.stage2.statusVerified', 'CALIBRATION STATUS: VERIFIED & ACTIVE')
    : t('audiolab.stage2.statusPending', 'CALIBRATION STATUS: PENDING HARDWARE MEASUREMENT');

  let lcdLine2Text = isAudioCompleted && metrics
    ? t('audiolab.stage2.alignedDesc', 'Hardware loopback aligned ({samples} spls, {ms} ms) • SNR: {snr} dB')
        .replace('{samples}', metrics.latencySamples != null ? metrics.latencySamples : '--')
        .replace('{ms}', fmtNum(metrics.latencyMs, 2))
        .replace('{snr}', fmtNum(metrics.snrDb, 1))
    : t('audiolab.stage2.step2APendingDesc', 'Step 2A: Check input noise baseline. Step 2B: Connect loopback cable and run sweep.');

  if (isVirtual) {
    lcdLine1Text = t('audiolab.stage2.statusVst', 'CALIBRATION STATUS: ZERO PHYSICAL LATENCY (VST3)');
    lcdLine2Text = t('audiolab.stage2.vstExplanation', 'Direct memory block call • Analogue converters & loopback calibration bypassed.');
  } else if (isSynth) {
    lcdLine1Text = isAudioCompleted ? t('audiolab.stage2.statusVerified', 'CALIBRATION STATUS: VERIFIED & ACTIVE') : t('audiolab.stage2.statusSynth', 'CALIBRATION STATUS: SYNTH LINE INPUT MODE');
    lcdLine2Text = t('audiolab.stage2.synthExplanation', 'Check baseline input noise (2A). Physical audio loopback is optional for hardware synthesizers.');
  }

  return `
    <div class="stage-header" style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:14px;">
      <div>
        <h2>${t('audiolab.stage2.title', 'Paso 2: Calibración de tu Tarjeta de Sonido (Loopback)')}</h2>
        <p>${t('audiolab.stage2.subtitle', 'Conecta la salida de tu tarjeta directamente a su entrada con un cable de audio para medir su retardo y restar su color acústico.')}</p>
      </div>
    </div>

    ${isVirtual ? `
      <div class="module" style="background:linear-gradient(135deg, rgba(0, 230, 118, 0.05) 0%, rgba(0, 195, 255, 0.05) 100%); border:1px solid rgba(0, 230, 118, 0.3); padding:20px; border-radius:var(--radius-lg); text-align:center; margin-bottom:16px;">
        <div style="font-size:15px; font-weight:700; color:var(--color-text-main); margin-bottom:6px;">${target ? target.name : 'VST3 Plugin'}</div>
        <div style="display:inline-block; font-size:10px; font-weight:800; letter-spacing:0.8px; text-transform:uppercase; background:rgba(0, 230, 118, 0.15); color:var(--color-accent); border:1px solid rgba(0, 230, 118, 0.4); padding:4px 12px; border-radius:9999px; margin-bottom:10px;">
          ${t('audiolab.stage2.bypassNotice', 'CALIBRACIÓN ANALÓGICA OMITIDA (PROCESAMIENTO DIRECTO EN MEMORIA C++)')}
        </div>
        <p style="font-size:12px; color:var(--color-text-muted); max-width:620px; margin:0 auto; line-height:1.5;">
          ${t('audiolab.stage2.vstExplanation', 'Al medir un plugin VST3 digital interno, los bloques de audio se transfieren directamente en RAM con exactitud a nivel de muestra. No intervienen convertidores DAC/ADC ni cables físicos.')}
        </p>
      </div>
    ` : ''}

    <div class="stage2-steps-grid">
      <div class="module stage2-step-card">
        <div class="stage2-card-art-wrap">
          <img src="${getNoiseFloorImage()}" class="stage2-card-art-img theme-img-calibration-noise" alt="Noise Floor Artwork" />
          <div class="stage2-card-art-fade"></div>
        </div>
        <div class="stage2-card-content">
          <div>
            <div class="stage2-card-header">
              <div style="display:flex; align-items:center; gap:8px;">
                <span class="badge badge-accent badge-pill">2A</span>
                <strong class="stage2-step-title">${t('audiolab.stage2.card2ATitle', 'Input Noise Baseline')}</strong>
              </div>
              <span id="badgeStep2A" class="badge ${step2APassed ? 'badge-pass' : 'badge-pending'}">
                ${step2APassed ? t('audiolab.stage2.badgePass', 'PASS') : t('audiolab.stage2.badgePending', 'PENDING')}
              </span>
            </div>
            <div class="stage2-step-subtitle">${t('audiolab.stage2.card2ASubtitle', 'Safety Baseline Check')}</div>
            <p class="stage2-step-desc">${t('audiolab.stage2.card2ADesc', 'Disconnect the loopback cable and leave the input idle with no signal. The digital output remains at -inf dBFS. Measures 400 ms of input to verify noise floor is below -45 dBFS and prevent overload.')}</p>
          </div>
          <div class="stage2-card-footer">
            <span id="infoBaseline2A" class="stage2-card-status-info">
              ${step2APassed ? t('audiolab.stage2.measuredFloorPass', 'Measured floor: {floor} dBFS [PASS]').replace('{floor}', typeof currentNoiseFloor === 'number' ? currentNoiseFloor.toFixed(1) : '--') : t('audiolab.stage2.statusPendingShort', 'Status: Measurement pending')}
            </span>
            <button id="btnOpenModal2A" type="button" class="btn btn-primary stage2-action-btn" ${isVirtual ? 'disabled' : ''}>
              ${isVirtual ? t('audiolab.stage2.btnNoiseBypassed', 'Noise Baseline Bypassed (VST3)') : t('audiolab.stage2.btnCheckNoise2A', 'Check Noise Floor (Step 2A)...')}
            </button>
          </div>
        </div>
      </div>

      <div class="module stage2-step-card">
        <div class="stage2-card-art-wrap">
          <img src="${getLoopbackImage()}" class="stage2-card-art-img theme-img-calibration-loop" alt="Loopback Sweep Artwork" />
          <div class="stage2-card-art-fade"></div>
        </div>
        <div class="stage2-card-content">
          <div>
            <div class="stage2-card-header">
              <div style="display:flex; align-items:center; gap:8px;">
                <span class="badge badge-info badge-pill">2B</span>
                <strong class="stage2-step-title">${t('audiolab.stage2.card2BTitle', 'Physical Loopback Sweep')}</strong>
              </div>
              <span id="badgeStep2B" class="badge ${step2BPassed ? 'badge-pass' : (step2APassed ? 'badge-ready' : 'badge-locked')}">
                ${isVirtual ? t('audiolab.stage2.badgeBypassed', 'BYPASSED') : (isSynth ? t('audiolab.stage2.badgeOptional', 'OPTIONAL') : (step2BPassed ? t('audiolab.stage2.badgePass', 'PASS') : (step2APassed ? t('audiolab.stage2.badgeReady', 'READY') : t('audiolab.stage2.badgeRequires2A', 'REQUIRES 2A'))))}
              </span>
            </div>
            <div class="stage2-step-subtitle">${t('audiolab.stage2.card2BSubtitle', 'Latency Compensation & SNR')}</div>
            <p class="stage2-step-desc">${t('audiolab.stage2.card2BDesc', 'Connect a balanced patch cable directly from Audio Out 1 to Audio In 1 on your audio interface. The Farina sine sweep will measure exact fractional delay and frequency response for compensation.')}</p>
          </div>
          <div class="stage2-card-footer">
            <span id="infoLoopback2B" class="stage2-card-status-info">
              ${step2BPassed && metrics ? `RTL: ${metrics.latencySamples} spls (${metrics.latencyMs.toFixed(2)} ms) • SNR: ${metrics.snrDb.toFixed(1)} dB` : (step2APassed ? t('audiolab.stage2.statusReadyConnect', 'Status: Ready to connect patch cable') : t('audiolab.stage2.statusLockedRequires2A', 'Locked: Requires noise baseline 2A'))}
            </span>
            <button id="btnOpenModal2B" type="button" class="btn btn-primary stage2-action-btn" ${(!step2APassed && !isSynth) || isVirtual ? 'disabled' : ''}>
              ${isVirtual ? t('audiolab.stage2.btnLoopbackBypassed', 'Loopback Bypassed (VST3)') : t('audiolab.stage2.btnRunLoopback2B', 'Run Loopback Sweep (Step 2B)...')}
            </button>
          </div>
        </div>
      </div>
    </div>

    <div class="module stage2-merged-metrics-module">
      <div class="stage2-metrics-art-wrap">
        <img src="${getMetrologyImage()}" class="stage2-metrics-art-img theme-img-calibration-metrology" alt="Interface Metrology Artwork" />
        <div class="stage2-metrics-art-fade"></div>
      </div>
      <div class="stage2-metrics-content">
        <div class="stage2-metrics-subheading">${t('audiolab.stage2.metrologyTitle', 'INTERFACE METROLOGY METRICS')}</div>
        <div class="metrics-grid stage2-metrics-4col">
          <div class="metric-tile">
            <span class="metric-label">${t('audiolab.stage2.metricRtl', 'Round-Trip Latency')}</span>
            <div class="metric-value ${metrics ? 'good' : ''}" id="valLatencySamples">${rtlSamplesText}<span class="metric-unit">spls</span></div>
            <span id="valLatencyMs" style="font-size:10px; color:var(--color-text-dim);">${rtlMsText}</span>
          </div>
          <div class="metric-tile">
            <span class="metric-label">${t('audiolab.stage2.metricSnr', 'Signal-to-Noise (SNR)')}</span>
            <div class="metric-value ${metrics ? 'good' : ''}" id="valSnr">${snrText}<span class="metric-unit">dB</span></div>
            <span style="font-size:10px; color:var(--color-text-dim);">${t('audiolab.stage2.snrTolerance', '> 90 dB tolerance')}</span>
          </div>
          <div class="metric-tile">
            <span class="metric-label">${t('audiolab.stage2.metricNoiseFloor', 'Thermal Noise Floor (2A)')}</span>
            <div class="metric-value ${metrics ? 'good' : ''}" id="valNoiseFloor">${noiseFloorText}<span class="metric-unit">dBFS</span></div>
            <span style="font-size:10px; color:var(--color-text-dim);">${t('audiolab.stage2.noiseBaselineRms', 'RMS baseline')}</span>
          </div>
          <div class="metric-tile">
            <span class="metric-label">${t('audiolab.stage2.metricTrim', 'Calibrated Return Level')}</span>
            <div class="metric-value ${metrics ? 'good' : ''}" id="valGainTrim">${trimText}<span class="metric-unit">dBFS</span></div>
            <span style="font-size:10px; color:var(--color-text-dim);">${t('audiolab.stage2.autoTrimComp', 'Auto-trim compensation')}</span>
          </div>
        </div>
        <div class="stage2-merged-footer">
          <div class="stage2-status-console">
            <div class="stage2-console-header">
              <span class="stage2-console-dot"></span>
              <span class="stage2-console-title" id="lcdStatusLine1">${lcdLine1Text}</span>
            </div>
            <div class="stage2-console-desc" id="lcdStatusLine2">${lcdLine2Text}</div>
          </div>
          <div class="stage2-merged-actions">
            <button id="btnOpenStimulusModal" type="button" class="btn btn-sm btn-outline stage2-action-profile-btn" style="border-color:var(--color-accent); color:var(--color-accent);" title="${t('audiolab.stage2.btnExportStimulusTooltip', 'Sintetizar y exportar archivo de calibración WAV a disco')}">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:middle; margin-right:4px;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              <span>${t('audiolab.stage2.btnExportStimulus', 'Generar Estímulo WAV...')}</span>
            </button>
            <button id="btnSaveCalProfile" type="button" class="btn btn-sm btn-outline stage2-action-profile-btn" ${!isAudioCompleted ? 'disabled' : ''}>
              ${t('audiolab.stage2.btnSaveProfile', 'Save Calibrated Profile')}
            </button>
            <button id="btnBypassCalibration" type="button" class="btn btn-sm btn-outline stage2-action-bypass-btn">
              ${t('audiolab.stage2.btnBypass', 'Bypass Calibration')}
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}
