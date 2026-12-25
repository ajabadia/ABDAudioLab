import { t } from '../locales/i18nHelper.js';

export const sessionSummaryMethods = {
  updateSessionSummary() {
    this.syncDeviceImages();

    const targetEl = document.getElementById('summaryTargetName');
    const loopbackEl = document.getElementById('summaryLoopbackStatus');
    const progressEl = document.getElementById('summaryProgressLine');

    let targetName = t('audiolab.navBar.summary.noneSelected', 'None Selected');
    if (this.selectedTarget && this.selectedTarget.name) {
      targetName = this.selectedTarget.name;
    } else if (this.currentSnapshot?.target?.targetName) {
      targetName = this.currentSnapshot.target.targetName;
    } else if (this.currentSnapshot?.summary?.hardwareName) {
      targetName = this.currentSnapshot.summary.hardwareName;
    }

    if (targetEl) { targetEl.textContent = targetName; targetEl.title = targetName; }
    const popupTargetEl = document.getElementById('popupSummaryTargetName');
    if (popupTargetEl) { popupTargetEl.textContent = targetName; popupTargetEl.title = targetName; }

    const navBtn = document.getElementById('navTargetDeviceBtn');
    if (navBtn) navBtn.title = `${t('audiolab.common.targetDevice', 'Target Device')}: ${targetName}`;

    const summaryCardTitles = document.querySelectorAll('.summary-card-title');
    if (summaryCardTitles.length >= 2) {
      summaryCardTitles[0].textContent = t('audiolab.navBar.summary.audioInterfaceTitle', 'AUDIO INTERFACE');
      summaryCardTitles[1].textContent = t('audiolab.navBar.summary.sessionSummaryTitle', 'SESSION SUMMARY');
    }

    if (loopbackEl) {
      const isCalibrated = (this.currentSnapshot?.calibration?.audioCompleted) || !!this.currentCalibrationMetrics;
      const calibStr = isCalibrated
        ? `${t('audiolab.navBar.summary.loopbackCalibrated', '• Loopback: Calibrated')} (${this.currentCalibrationMetrics && typeof this.currentCalibrationMetrics.snrDb === 'number' ? `SNR ${this.currentCalibrationMetrics.snrDb.toFixed(1)} dB` : 'Verified'})`
        : t('audiolab.navBar.summary.loopbackUncalibrated', '• Loopback: Uncalibrated');
      const loopbackColor = isCalibrated ? 'var(--color-accent-active)' : 'var(--color-warning)';
      loopbackEl.textContent = calibStr;
      loopbackEl.style.color = loopbackColor;

      const popupLoopbackEl = document.getElementById('popupSummaryLoopbackStatus');
      if (popupLoopbackEl) {
        popupLoopbackEl.textContent = calibStr;
        popupLoopbackEl.style.color = loopbackColor;
      }
    }

    if (progressEl) {
      const progText = (this.currentSnapshot?.summary && typeof this.currentSnapshot.summary.pointsMeasured === 'number')
        ? t('audiolab.navBar.summary.progressPoints', 'Progress: {points} / {total} pts')
            .replace('{points}', this.currentSnapshot.summary.pointsMeasured)
            .replace('{total}', this.currentSnapshot.summary.totalPointsPlanned || 32)
        : t('audiolab.navBar.summary.progressSteps', 'Progress: {stage} / 5 steps')
            .replace('{stage}', this.currentStage);
      progressEl.textContent = progText;
      const popupProgressEl = document.getElementById('popupSummaryProgressLine');
      if (popupProgressEl) popupProgressEl.textContent = progText;
    }

    const dev = this.currentAudioDevice;
    const devName = dev?.deviceName || 'Active Audio Interface';
    const sampleRate = (dev && typeof dev.sampleRate === 'number' && dev.sampleRate > 0) ? Math.round(dev.sampleRate) : 48000;
    const bufferSize = (dev && typeof dev.bufferSize === 'number' && dev.bufferSize > 0) ? dev.bufferSize : 256;
    const bufferMs = ((bufferSize / sampleRate) * 1000).toFixed(2);

    const audioDevEl = document.getElementById('summaryAudioDeviceName');
    if (audioDevEl) { audioDevEl.textContent = devName; audioDevEl.title = devName; }
    const popupAudioDevEl = document.getElementById('popupAudioDeviceName');
    if (popupAudioDevEl) popupAudioDevEl.textContent = devName;

    const audioRateEl = document.getElementById('summaryAudioSampleRate');
    if (audioRateEl) audioRateEl.textContent = `• ${sampleRate} Hz`;
    const popupAudioRateEl = document.getElementById('popupAudioSampleRate');
    if (popupAudioRateEl) popupAudioRateEl.textContent = `• ${sampleRate} Hz`;

    const audioBufferValEl = document.getElementById('summaryAudioBufferVal');
    if (audioBufferValEl) audioBufferValEl.textContent = `${bufferSize} spls (${bufferMs} ms)`;
    const popupAudioBufferValEl = document.getElementById('popupAudioBufferVal');
    if (popupAudioBufferValEl) popupAudioBufferValEl.textContent = `${bufferSize} spls (${bufferMs} ms)`;
  }
};
