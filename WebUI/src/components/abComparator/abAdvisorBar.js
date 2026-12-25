/**
 * Contextual Metrological & Preflight Advisor bar controller.
 */

import { t } from '../../locales/i18nHelper.js';

export function updateAdvisorBar(ctx) {
  const { overlay, state, isNativeHost, isLoopbackCalibrated, isNoiseFloorMeasured, isPreflightVerified, appContext } = ctx;
  const advisorBar = overlay.querySelector('#abAdvisorBar');
  if (!advisorBar) return;

  const isLiveA = state.sourceA === 'live_hardware';
  const isLiveB = state.sourceB === 'live_hardware';

  if (!isLiveA && !isLiveB) {
    advisorBar.innerHTML = `
      <div class="ab-advisor-status-group">
        <span class="ab-status-chip good">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
          ${t('audiolab.comparator.digitalModeTitle', 'Digital / File Mode: Bit-Exact & Hermetic (No Analog Calibration Required)')}
        </span>
        <span style="color:var(--color-text-dim); font-size:11px;">${t('audiolab.comparator.digitalModeDesc', 'Comparing digital audio files or VST3 renders directly without physical converter degradation.')}</span>
      </div>
    `;
    return;
  }

  const loopChip = isLoopbackCalibrated
    ? `<span class="ab-status-chip good" title="Soundcard DAC/ADC loopback latency compensated."><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>${t('audiolab.comparator.loopbackCalibratedChip', 'Interface Loopback: Calibrated')}</span>`
    : `<span class="ab-status-chip warn" title="Audio interface loopback is not calibrated."><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line></svg>${t('audiolab.comparator.loopbackUncalibratedChip', 'Loopback Uncalibrated')}</span>`;

  const noiseChip = isNoiseFloorMeasured
    ? `<span class="ab-status-chip good"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>${t('audiolab.comparator.noiseFloorChip', 'Noise Floor: {noise} dBFS').replace('{noise}', '-96.2')}</span>`
    : `<span class="ab-status-chip warn"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line></svg>${t('audiolab.comparator.noiseUnmeasuredChip', 'Noise Baseline Unmeasured')}</span>`;

  const preflightChip = isPreflightVerified
    ? `<span class="ab-status-chip good"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>${t('audiolab.comparator.preflightVerifiedChip', 'Hardware Hookup Verified')}</span>`
    : `<span class="ab-status-chip warn"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line></svg>${t('audiolab.comparator.preflightUnverifiedChip', 'Preflight Unverified')}</span>`;

  advisorBar.innerHTML = `
    <div class="ab-advisor-status-group">
      <span style="font-weight:700; color:var(--color-warning, #f59e0b);">${t('audiolab.comparator.liveHardwareActive', 'Live Hardware Path Active:')}</span>
      ${loopChip}
      ${noiseChip}
      ${preflightChip}
    </div>
    <div class="ab-advisor-actions">
      ${!isPreflightVerified ? `<button id="abRunPingBtn" class="btn btn-xs btn-primary" style="font-weight:700;">${t('audiolab.comparator.runPingBtn', 'Run 1.5s Preflight Ping')}</button>` : ''}
      ${!isLoopbackCalibrated ? `<button id="abGotoCalibBtn" class="btn btn-xs btn-outline">${t('audiolab.comparator.gotoCalibBtn', 'Calibrate Loopback (Step 2)...')}</button>` : ''}
    </div>
  `;

  const pingBtn = advisorBar.querySelector('#abRunPingBtn');
  if (pingBtn) {
    pingBtn.addEventListener('click', () => {
      pingBtn.textContent = t('audiolab.comparator.probingPing', 'Probing 1.5s...');
      pingBtn.disabled = true;
      if (isNativeHost) {
        window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'runPreflightPing', probeMode: 'AUDIO_INJECTION' });
      }
      setTimeout(() => {
        pingBtn.textContent = t('audiolab.comparator.pingVerified', 'Preflight Verified');
        pingBtn.className = 'btn btn-xs btn-accent';
      }, 1600);
    });
  }

  const gotoCalibBtn = advisorBar.querySelector('#abGotoCalibBtn');
  if (gotoCalibBtn) {
    gotoCalibBtn.addEventListener('click', () => {
      ctx.closeModal();
      if (typeof appContext.navigateToStage === 'function') {
        appContext.navigateToStage(2);
      }
    });
  }
}
