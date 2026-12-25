import { t } from '../../locales/i18nHelper.js';

export function bindStage2WindowEvents(container, ctx, sync) {
  const q = (sel) => container.querySelector(sel);
  const modalOverlay2A = q('#modalOverlay2A');
  const modalOverlay2B = q('#modalOverlay2B');
  const btnModalAction2A = q('#btnModalAction2A');
  const btnModalAction2B = q('#btnModalAction2B');
  const reportStatus2A = q('#reportStatus2A');
  const reportDetails2A = q('#reportDetails2A');
  const reportStatus2B = q('#reportStatus2B');
  const reportDetails2B = q('#reportDetails2B');

  window.addEventListener('telemetryFrame', (e) => {
    const frame = e.detail;
    if (!frame || !frame.meters) return;
    const meters = frame.meters;
    const inDb = typeof meters.inDbfs === 'number'
      ? meters.inDbfs
      : (Array.isArray(meters) ? meters[0] : (typeof meters[0] === 'number' ? meters[0] : -100));
    if (typeof inDb !== 'number' || !Number.isFinite(inDb)) return;

    const pct = Math.max(0, Math.min(100, ((inDb + 60) / 60) * 100));
    const formattedLevel = inDb <= -59.5 ? '-inf dBFS' : `${inDb >= 0 ? '+' : ''}${inDb.toFixed(1)} dBFS`;

    if (modalOverlay2A && modalOverlay2A.style.display !== 'none') {
      if (q('#signalBar2A')) q('#signalBar2A').style.width = `${pct}%`;
      if (q('#signalLevelText2A')) q('#signalLevelText2A').textContent = formattedLevel;
      const badge2A = q('#signalBadge2A');
      if (badge2A) {
        if (inDb > -44) {
          badge2A.textContent = t('audiolab.stage2.highIdleWarning', '[Nivel Alto / Advertencia]');
          badge2A.style.color = 'var(--color-warning)';
        } else if (inDb < -46) {
          badge2A.textContent = t('audiolab.stage2.idleSilent', '[En reposo / Silencio]');
          badge2A.style.color = 'var(--color-accent)';
        }
      }
    }

    if (modalOverlay2B && modalOverlay2B.style.display !== 'none') {
      if (q('#signalBar2B')) q('#signalBar2B').style.width = `${pct}%`;
      if (q('#signalLevelText2B')) q('#signalLevelText2B').textContent = formattedLevel;
      const badge2B = q('#signalBadge2B');
      if (badge2B) {
        badge2B.textContent = '[Active Signal]';
        badge2B.style.color = 'var(--color-accent)';
      }
    }
  });

  window.addEventListener('calibrationProgress', (e) => {
    const detail = e.detail;
    if (!detail) return;
    if (detail.stage === 'NoiseBaseline_2A' && reportDetails2A) {
      reportDetails2A.textContent = `Analyzing noise baseline: ${detail.statusText || '400 ms silence'} (${detail.currentInDbfs ? detail.currentInDbfs.toFixed(1) + ' dBFS' : ''})`;
    } else if (detail.stage && detail.stage.includes('2B') && reportDetails2B) {
      reportDetails2B.textContent = `Loopback sweep: ${detail.statusText || 'Measuring response'} (${detail.currentInDbfs ? detail.currentInDbfs.toFixed(1) + ' dBFS' : ''})`;
    }
  });

  window.addEventListener('noiseBaselineComplete', (e) => {
    const detail = e.detail;
    if (!detail) return;
    if (btnModalAction2A) btnModalAction2A.disabled = false;
    if (detail.passed) {
      sync.updateStep2AStatus(true, detail.noiseFloorDbfs != null ? detail.noiseFloorDbfs : -51.8);
    } else {
      sync.updateStep2AStatus(false, detail.noiseFloorDbfs != null ? detail.noiseFloorDbfs : -40.0);
      if (reportStatus2A) { reportStatus2A.textContent = '[ FAILED ]'; reportStatus2A.style.color = 'var(--color-danger)'; }
      if (reportDetails2A) reportDetails2A.textContent = detail.errorReason || t('audiolab.stage2.noiseExceedsSafety', 'El suelo de ruido supera el umbral de seguridad (-45 dBFS).');
    }
  });

  window.addEventListener('calibrationComplete', (e) => {
    const detail = e.detail;
    if (!detail) return;
    if (btnModalAction2A) btnModalAction2A.disabled = false;
    if (btnModalAction2B) btnModalAction2B.disabled = false;
    if (detail.success) {
      sync.applyCompletedCalibrationMetrics(detail.metrics);
    } else {
      if (modalOverlay2A.style.display !== 'none') {
        reportStatus2A.textContent = '[ FAILED ]';
        reportStatus2A.style.color = 'var(--color-danger)';
        reportDetails2A.textContent = `Verification error: ${detail.errorReason || 'Noise level exceeds threshold. Ensure cable is unplugged.'}`;
      }
      if (modalOverlay2B.style.display !== 'none') {
        reportStatus2B.textContent = '[ FAILED ]';
        reportStatus2B.style.color = 'var(--color-danger)';
        reportDetails2B.textContent = `Sweep error: ${detail.errorReason || 'No signal detected or clipping. Check patch cable from Audio Out 1 to Audio In 1.'}`;
      }
    }
  });
}
