import { t } from '../../locales/i18nHelper.js';

export function createStage2StateSync(container, ctx) {
  const q = (sel) => container.querySelector(sel);

  function updateStep2AStatus(passed, noiseDbfs) {
    ctx.step2APassed = passed;
    ctx.currentNoiseFloor = noiseDbfs;
    const safeFloor = typeof noiseDbfs === 'number' ? noiseDbfs.toFixed(1) : '--';

    const badgeStep2A = q('#badgeStep2A');
    const badgeStep2B = q('#badgeStep2B');
    const infoBaseline2A = q('#infoBaseline2A');
    const infoLoopback2B = q('#infoLoopback2B');
    const reportStatus2A = q('#reportStatus2A');
    const reportDetails2A = q('#reportDetails2A');
    const reportStatus2B = q('#reportStatus2B');
    const reportDetails2B = q('#reportDetails2B');
    const btnModalAction2A = q('#btnModalAction2A');
    const btnOpenModal2B = q('#btnOpenModal2B');
    const valNoiseFloor = q('#valNoiseFloor');
    const lcdStatusLine1 = q('#lcdStatusLine1');
    const lcdStatusLine2 = q('#lcdStatusLine2');

    badgeStep2A.textContent = passed ? t('audiolab.stage2.badgePass', 'PASS') : 'FAILED';
    badgeStep2A.style.background = passed ? 'rgba(0, 230, 118, 0.15)' : 'rgba(255, 82, 82, 0.15)';
    badgeStep2A.style.color = passed ? 'var(--color-accent)' : 'var(--color-danger)';

    infoBaseline2A.textContent = passed
      ? t('audiolab.stage2.measuredFloorPass', 'Measured floor: {floor} dBFS [PASS]').replace('{floor}', safeFloor)
      : 'Baseline measurement failed';

    reportStatus2A.textContent = passed ? '[ PASS ]' : '[ FAILED ]';
    reportStatus2A.style.color = passed ? 'var(--color-accent)' : 'var(--color-danger)';
    reportDetails2A.textContent = passed
      ? t('audiolab.stage2.reportPassed2A', 'Input noise baseline verified ({floor} dBFS). Idle level is nominal and safe.').replace('{floor}', safeFloor)
      : 'Noise floor exceeds the -45 dBFS safety threshold. Ensure no cables or instruments are plugged into the input.';

    if (btnModalAction2A) btnModalAction2A.textContent = t('audiolab.stage2.btnAcceptClose', 'Accept & Close');

    if (!ctx.step2BPassed) {
      badgeStep2B.textContent = t('audiolab.stage2.badgeReady', 'READY');
      badgeStep2B.style.background = 'var(--color-info-dim, rgba(0, 195, 255, 0.15))';
      badgeStep2B.style.color = 'var(--color-info)';
      infoLoopback2B.textContent = t('audiolab.stage2.statusReadyConnect', 'Status: Ready to connect patch cable');
      btnOpenModal2B.disabled = false;
      reportStatus2B.textContent = '[ READY ]';
      reportStatus2B.style.color = 'var(--color-info)';
      reportDetails2B.textContent = t('audiolab.stage2.reportPending2B', 'Step 2A verified ({floor} dBFS). Connect patch cable from Audio Out 1 to Audio In 1 and click [Run Farina Sweep (1300 ms)].').replace('{floor}', safeFloor);
    }

    if (valNoiseFloor) {
      valNoiseFloor.className = 'metric-value good';
      valNoiseFloor.innerHTML = `${safeFloor}<span class="metric-unit">dBFS</span>`;
    }

    lcdStatusLine1.textContent = 'CALIBRATION STATUS: STEP 2A VERIFIED';
    lcdStatusLine2.textContent = `Baseline noise floor: ${safeFloor} dBFS. Proceed to Step 2B with loopback cable.`;
  }

  function applyCompletedCalibrationMetrics(m) {
    if (!m) return;
    ctx.step2APassed = true;
    ctx.step2BPassed = true;

    const safeLatencySamples = m.latencySamples != null ? m.latencySamples : '--';
    const safeLatencyMs = typeof m.latencyMs === 'number' ? m.latencyMs.toFixed(2) : '--';
    const safeSnrDb = typeof m.snrDb === 'number' ? m.snrDb.toFixed(1) : '--';
    const safeNoiseFloor = typeof m.noiseFloorDbfs === 'number' ? m.noiseFloorDbfs.toFixed(1) : (typeof ctx.currentNoiseFloor === 'number' ? ctx.currentNoiseFloor.toFixed(1) : '--');
    const safeGainTrim = typeof m.gainTrimDb === 'number' ? m.gainTrimDb.toFixed(2) : '0.00';

    const badgeStep2A = q('#badgeStep2A');
    const badgeStep2B = q('#badgeStep2B');
    badgeStep2A.textContent = t('audiolab.stage2.badgePass', 'PASS');
    badgeStep2A.style.background = 'rgba(0, 230, 118, 0.15)';
    badgeStep2A.style.color = 'var(--color-accent)';
    badgeStep2B.textContent = t('audiolab.stage2.badgePass', 'PASS');
    badgeStep2B.style.background = 'rgba(0, 230, 118, 0.15)';
    badgeStep2B.style.color = 'var(--color-accent)';

    q('#infoLoopback2B').textContent = `RTL: ${safeLatencySamples} spls (${safeLatencyMs} ms) • SNR: ${safeSnrDb} dB`;
    const reportStatus2B = q('#reportStatus2B');
    reportStatus2B.textContent = '[ PASS ]';
    reportStatus2B.style.color = 'var(--color-accent)';
    q('#reportDetails2B').innerHTML = t('audiolab.stage2.reportPassed2B', 'Farina sweep verified successfully.<br/>• Latency: {samples} spls ({ms} ms)<br/>• SNR: {snr} dB • Trim: {trim} dBFS')
      .replace('{samples}', safeLatencySamples)
      .replace('{ms}', safeLatencyMs)
      .replace('{snr}', safeSnrDb)
      .replace('{trim}', safeGainTrim);

    const btnModalAction2B = q('#btnModalAction2B');
    if (btnModalAction2B) btnModalAction2B.textContent = t('audiolab.stage2.btnApplyClose', 'Apply Calibration & Close');

    const setMetric = (sel, html) => {
      const el = q(sel);
      if (el) { el.className = 'metric-value good'; el.innerHTML = html; }
    };
    setMetric('#valLatencySamples', `${safeLatencySamples}<span class="metric-unit">spls</span>`);
    if (q('#valLatencyMs')) q('#valLatencyMs').textContent = `${safeLatencyMs} ms @ ${ctx.sampleRate} kHz`;
    setMetric('#valSnr', `${safeSnrDb}<span class="metric-unit">dB</span>`);
    setMetric('#valNoiseFloor', `${safeNoiseFloor}<span class="metric-unit">dBFS</span>`);
    setMetric('#valGainTrim', `${safeGainTrim}<span class="metric-unit">dBFS</span>`);

    q('#lcdStatusLine1').textContent = t('audiolab.stage2.statusVerified', 'CALIBRATION STATUS: VERIFIED & ACTIVE');
    q('#lcdStatusLine2').textContent = t('audiolab.stage2.alignedDesc', 'Hardware loopback aligned ({samples} spls, {ms} ms) • SNR: {snr} dB')
      .replace('{samples}', safeLatencySamples)
      .replace('{ms}', safeLatencyMs)
      .replace('{snr}', safeSnrDb);

    if (q('#btnSaveCalProfile')) q('#btnSaveCalProfile').disabled = false;
  }

  function handleBypass() {
    if (window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'skipCalibration' });
    }
    ctx.step2APassed = true;
    ctx.step2BPassed = true;
    q('#badgeStep2A').textContent = t('audiolab.stage2.badgeBypassed', 'BYPASSED');
    q('#badgeStep2B').textContent = t('audiolab.stage2.badgeBypassed', 'BYPASSED');
    q('#infoBaseline2A').textContent = 'Noise Baseline: Calibration bypassed';
    q('#infoLoopback2B').textContent = 'Loopback: Calibration bypassed';
    q('#lcdStatusLine1').textContent = 'CALIBRATION STATUS: BYPASSED';
    q('#lcdStatusLine2').textContent = 'Calibration bypassed by user. Nominal unity gain and 0 samples latency.';
    q('#modalOverlay2A').style.display = 'none';
    q('#modalOverlay2B').style.display = 'none';
  }

  return { updateStep2AStatus, applyCompletedCalibrationMetrics, handleBypass };
}
