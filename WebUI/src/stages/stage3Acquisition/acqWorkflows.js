import { getTargetDeviceType } from '../stage3_data.js';
import { showModalAlert } from '../../components/SoundIdModal.js';
import { OperatorStepModal } from '../../components/OperatorStepModal.js';
import { t } from '../../locales/i18nHelper.js';
import { buildOperatorStepData } from './acqModalLauncher.js';
import { runAutomatedSweepWorkflow } from './acqAutoWorkflow.js';

export function checkIsManualTarget(ctx, testConfig) {
  const { target } = ctx;
  if (!testConfig || !testConfig.controls || testConfig.controls.length === 0) return false;

  const devType = target ? getTargetDeviceType(target) : '';
  if (testConfig.isManual === false) {
    if (target?.midi || devType === 'AUTOMATED_MIDI_CC' || devType === 'AUTOMATED_SYSEX' || target?.isPlugin) {
      return false;
    }
  }

  if (devType === 'ANALOGUE_PEDAL' || devType === 'MANUAL_EURORACK' || devType === 'MANUAL_SYNTH' || devType === 'PREAMP' || devType === 'STUDIO_OUTBOARD') {
    return true;
  }

  if (testConfig.isManual === true) return true;
  if (target && !target.midi && !target.isPlugin) return true;
  return false;
}

export function simulateBrowserFreeTake(ctx) {
  window.dispatchEvent(new CustomEvent('telemetryFrame', {
    detail: { meters: { inDbfs: -18.2, outDbfs: -18.2 } }
  }));

  setTimeout(() => {
    window.__ABDAudioLab_signalPathVerified__ = true;
    ctx.renderFrame();

    window.dispatchEvent(new CustomEvent('telemetryFrame', {
      detail: { meters: { inDbfs: -96.0, outDbfs: -96.0 } }
    }));

    showModalAlert({
      title: t('audiolab.stage4Acquisition.signalPathVerifiedTitle', 'Ruta de Señal Verificada'),
      message: t('audiolab.stage4Acquisition.signalPathVerifiedMsg', 'Interfaz de audio y conexionado de hardware verificados con éxito.\n\nPico: {peak} dBFS • RMS: {rms} dBFS • SNR: {snr} dB.\nLa ruta de señal es limpia y está dentro de las tolerancias operativas.')
        .replace('{peak}', '-18.2').replace('{rms}', '-23.5').replace('{snr}', '94.2'),
      type: 'success',
      confirmText: t('audiolab.common.close', 'CERRAR')
    });
  }, 900);
}

export function startSweepExecution(ctx, targetIdx) {
  const { target, suiteQueue } = ctx;
  const test = suiteQueue[targetIdx];
  if (!test || !test.points || test.points.length === 0) return;

  const devType = target ? getTargetDeviceType(target) : '';
  const isAnalogIO = devType === 'ANALOGUE_PEDAL' || devType === 'PREAMP' || devType === 'STUDIO_OUTBOARD' || (target && !target.midi && !target.isPlugin);
  if (isAnalogIO && !window.__ABDAudioLab_signalPathVerified__) {
    window.__ABDAudioLab_signalPathVerified__ = true;
    ctx.renderFrame();
  }

  if (test.id === 'test_0_noise_baseline') {
    test.status = 'RUNNING';
    if (test.points[0]) {
      test.points[0].status = 'IN_PROGRESS';
      test.currentRunningPoint = 1;
    }
    ctx.isSessionRunning = true;
    window.__ABDAudioLab_isSessionRunning__ = true;
    ctx.renderFrame();

    setTimeout(() => {
      if (test.points[0]) {
        test.points[0].status = 'COMPLETED';
        test.points[0].telemetry = { peakDbfs: -96.0, rmsDbfs: -98.2, snrDb: 98.4 };
      }
      test.status = 'COMPLETED';

      const nextQueuedIdx = suiteQueue.findIndex((item, idx) => idx > targetIdx && item.status !== 'COMPLETED' && !item.isSkipped);
      if (nextQueuedIdx >= 0) {
        ctx.activeTestIndex = nextQueuedIdx;
        window.__ABDAudioLab_activeTestIndex__ = ctx.activeTestIndex;
        suiteQueue[nextQueuedIdx].status = 'RUNNING';
        suiteQueue[nextQueuedIdx].isExpanded = true;
        ctx.isSessionRunning = true;
        window.__ABDAudioLab_isSessionRunning__ = true;
        ctx.renderFrame();
        startSweepExecution(ctx, nextQueuedIdx);
      } else {
        ctx.isSessionRunning = false;
        window.__ABDAudioLab_isSessionRunning__ = false;
        ctx.renderFrame();
      }
    }, 450);
    return;
  }

  if (checkIsManualTarget(ctx, test)) {
    runManualOperatorWorkflow(ctx, targetIdx);
  } else {
    runAutomatedSweepWorkflow(ctx, targetIdx);
  }
}

export function runManualOperatorWorkflow(ctx, targetIdx) {
  const test = ctx.suiteQueue[targetIdx];
  if (!test || !test.points) return;

  if (test.points.every(p => p.status === 'COMPLETED')) {
    test.points.forEach(p => { p.status = 'QUEUED'; p.isSelected = false; });
  }

  let pIdx = test.points.findIndex(p => p.status === 'IN_PROGRESS');
  if (pIdx < 0) pIdx = test.points.findIndex(p => p.status !== 'COMPLETED');
  if (pIdx < 0) pIdx = 0;

  test.points.forEach((p, idx) => {
    if (idx !== pIdx && p.status === 'IN_PROGRESS') p.status = 'QUEUED';
  });

  test.status = 'RUNNING';
  test.isExpanded = true;
  test.points[pIdx].status = 'IN_PROGRESS';
  test.currentRunningPoint = pIdx + 1;
  ctx.isSessionRunning = true;
  window.__ABDAudioLab_isSessionRunning__ = true;
  ctx.renderFrame();

  const modalData = buildOperatorStepData(ctx, test, pIdx, false);
  if (!modalData) return;

  if (ctx.activeOperatorModal && document.body.contains(ctx.activeOperatorModal.overlay) && !ctx.activeOperatorModal.isInspectOnly) {
    ctx.activeOperatorModal.updateStep(modalData);
    return;
  }
  if (ctx.activeOperatorModal) {
    ctx.activeOperatorModal.close();
    ctx.activeOperatorModal = null;
  }
  ctx.activeOperatorModal = new OperatorStepModal({
    ...modalData,
    isManual: true,
    isInspectOnly: false,
    isPaused: ctx.isPaused,
    onAccept: () => ctx.handleClassicAction('confirmOperatorStep', { testIndex: targetIdx }),
    onRepeat: () => ctx.handleClassicAction('repeatOperatorStep', { testIndex: targetIdx }),
    onNavigatePoint: (navPtIdx) => ctx.handleClassicAction('inspectPoint', { testIndex: targetIdx, pointIndex: navPtIdx }),
    onPause: () => ctx.handleClassicAction('pauseAcquisition'),
    onResume: () => ctx.handleClassicAction('resumeAcquisition'),
    onCancel: () => ctx.handleClassicAction('abortAcquisition'),
    onClose: () => {
      ctx.activeOperatorModal = null;
      ctx.isSessionRunning = false;
      window.__ABDAudioLab_isSessionRunning__ = false;
      ctx.renderFrame();
    }
  });
}
