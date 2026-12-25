import { registerWorkspaceRecipes } from '../stage3_data.js';
import { computePointTransferFunction, generateFftSpectrum } from '../stage3_dsp_curves.js';
import { createProgressEventHandlers } from './classicProgressEvents.js';

export function bindClassicHostEvents(ctx) {
  const { container, targetInfo, onActionTriggered } = ctx;
  const { onAcquisitionProgress, onMeasurementComplete } = createProgressEventHandlers(ctx);

  const onTelemetry = (e) => {
    const frame = e.detail;
    if (!frame || !frame.meters) return;
    const inDb = typeof frame.meters.inDbfs === 'number'
      ? frame.meters.inDbfs
      : (Array.isArray(frame.meters) ? frame.meters[0] : -100);

    ctx.lastMeters.inDbfs = inDb;
    const valNoise = container.querySelector('#valNoiseLive');
    if (valNoise) valNoise.textContent = inDb <= -59.5 ? '-inf dBFS' : `${inDb.toFixed(1)} dBFS`;

    if (ctx.activeTab === 'SpectrumFFT') {
      const spec = frame && frame.spectrum;
      const pathEl = container.querySelector('#svgFftPath');
      const fillEl = container.querySelector('path[fill="url(#fftFillGrad)"]');
      if (pathEl && Array.isArray(spec) && spec.length >= 16) {
        const width = 1000, height = 220;
        const pts = spec.map((dbVal, idx) => {
          const x = (idx / (spec.length - 1)) * width;
          const normY = Math.max(0, Math.min(1, (dbVal - (-100)) / 100));
          return `${x.toFixed(1)},${(height - normY * (height - 25) - 10).toFixed(1)}`;
        });
        const strokeD = 'M ' + pts.join(' L ');
        pathEl.setAttribute('d', strokeD);
        if (fillEl) fillEl.setAttribute('d', strokeD + ` L ${width},${height} L 0,${height} Z`);
      } else if (pathEl && ctx.isSessionRunning) {
        const curActiveTest = ctx.suiteQueue[ctx.activeTestIndex];
        const curPt = curActiveTest?.points?.find(p => p.status === 'IN_PROGRESS' || p.status === 'COMPLETED');
        const posPct = curPt ? (typeof curPt.posPct === 'number' ? curPt.posPct : 50) : 50;
        const ptTf = computePointTransferFunction(posPct, curActiveTest?.typologyId || 'vcf_ladder_ota_svf');
        const liveFft = generateFftSpectrum(ptTf.fc, inDb > -30 ? -36 : -52, Math.max(-105, Math.min(-65, inDb - 30)), 1000, 220);
        pathEl.setAttribute('d', liveFft.strokePath);
        if (fillEl) fillEl.setAttribute('d', liveFft.fillPath);
      }
    }
  };

  const onWorkspaceRecipes = (evt) => {
    const list = evt?.detail?.recipes;
    if (Array.isArray(list) && list.length > 0) { registerWorkspaceRecipes(list); ctx.render(); }
  };

  const onKeyDown = (e) => {
    if (e.code === 'Space' || e.key === ' ') {
      if (document.activeElement && ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      const curActiveTest = ctx.suiteQueue[ctx.activeTestIndex];
      const curRunningPoint = curActiveTest?.points?.find(p => p.status === 'IN_PROGRESS') || null;
      if (ctx.isSessionRunning && curActiveTest && (curActiveTest.isManual || (targetInfo && !targetInfo.midi && !targetInfo.isPlugin)) && curRunningPoint) {
        e.preventDefault();
        onActionTriggered?.('confirmOperatorStep', { testIndex: ctx.activeTestIndex, pointIndex: (curRunningPoint?.index || 1) - 1 });
      }
    }
  };

  const onTakeAudioLoaded = (evt) => {
    const data = evt?.detail;
    if (data && data.wavBase64) {
      try {
        if (window.__ABDAudioLab_currentAudio__) {
          window.__ABDAudioLab_currentAudio__.pause();
          window.__ABDAudioLab_currentAudio__ = null;
        }
        const audio = new Audio('data:audio/wav;base64,' + data.wavBase64);
        window.__ABDAudioLab_currentAudio__ = audio;
        audio.play().catch(err => console.warn('[WebUI] Audio play failed:', err));
      } catch (err) {
        console.warn('[WebUI] Audio load error:', err);
      }
    }
  };

  window.addEventListener('telemetryFrame', onTelemetry);
  window.addEventListener('acquisitionProgress', onAcquisitionProgress);
  window.addEventListener('measurementComplete', onMeasurementComplete);
  window.addEventListener('takeAudioLoaded', onTakeAudioLoaded);

  const cleanupFn = () => {
    window.removeEventListener('telemetryFrame', onTelemetry);
    window.removeEventListener('acquisitionProgress', onAcquisitionProgress);
    window.removeEventListener('measurementComplete', onMeasurementComplete);
    window.removeEventListener('workspaceRecipesLoaded', onWorkspaceRecipes);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('takeAudioLoaded', onTakeAudioLoaded);
    if (window.__ABDAudioLab_currentAudio__) {
      window.__ABDAudioLab_currentAudio__.pause();
      window.__ABDAudioLab_currentAudio__ = null;
    }
  };

  cleanupFn.update = (newQueue, newActiveIdx, newTransportState) => {
    if (newQueue) ctx.suiteQueue = newQueue;
    if (typeof newActiveIdx === 'number') ctx.activeTestIndex = newActiveIdx;
    if (newTransportState) {
      if (typeof newTransportState.isSessionRunning === 'boolean') ctx.isSessionRunning = newTransportState.isSessionRunning;
      if (typeof newTransportState.isPaused === 'boolean') ctx.isPaused = newTransportState.isPaused;
    }
    ctx.render();
  };

  return cleanupFn;
}
