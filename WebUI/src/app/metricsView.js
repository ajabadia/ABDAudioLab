export const metricsViewMethods = {
  onMetricsReceived(data) {
    this.currentData = data;
    if (this.currentStage === 4) {
      this.renderCurrentStage();
    }
  },

  updateMetersView(meters) {
    if (this.vuMeter) this.vuMeter.setLevels(meters);
    const readout = document.getElementById('telemetryPeakReadout');
    if (!readout || !meters) return;

    const inVal = typeof meters.inDbfs === 'number' ? meters.inDbfs : (Array.isArray(meters) ? meters[0] : -100);
    const outVal = typeof meters.outDbfs === 'number' ? meters.outDbfs : (Array.isArray(meters) ? meters[1] : -100);
    const maxPeak = Math.max(inVal, outVal);

    if (maxPeak <= -59.5) {
      readout.textContent = '-inf dBFS';
      readout.style.color = 'var(--color-text-dim)';
    } else {
      readout.textContent = `${maxPeak >= 0 ? '+' : ''}${maxPeak.toFixed(1)} dBFS`;
      if (maxPeak >= -0.5) readout.style.color = 'var(--color-danger)';
      else if (maxPeak >= -6.0) readout.style.color = 'var(--color-warning)';
      else readout.style.color = 'var(--color-accent)';
    }
  },

  updateTelemetryStatus(status, type = 'ready') {
    const chip = document.getElementById('telemetryStatusChip');
    if (!chip) return;
    if (type === 'clip') {
      chip.textContent = status || 'INPUT CLIPPING';
      chip.style.background = 'rgba(255, 82, 82, 0.15)';
      chip.style.color = 'var(--color-danger)';
      chip.style.borderColor = 'rgba(255, 82, 82, 0.4)';
    } else if (type === 'active') {
      chip.textContent = status || 'ACQUIRING...';
      chip.style.background = 'rgba(0, 195, 255, 0.15)';
      chip.style.color = 'var(--color-info)';
      chip.style.borderColor = 'rgba(0, 195, 255, 0.4)';
    } else if (type === 'warn') {
      chip.textContent = status || 'CALIBRATING...';
      chip.style.background = 'rgba(255, 177, 66, 0.15)';
      chip.style.color = 'var(--color-warning)';
      chip.style.borderColor = 'rgba(255, 177, 66, 0.4)';
    } else {
      chip.textContent = status || 'IDLE / READY';
      chip.style.background = 'rgba(0, 230, 118, 0.12)';
      chip.style.color = 'var(--color-accent)';
      chip.style.borderColor = 'rgba(0, 230, 118, 0.3)';
    }
  }
};
