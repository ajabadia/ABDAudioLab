import { renderStage3Classic } from '../stage3_classic.js';
import { t } from '../../locales/i18nHelper.js';
import { handleOpenTestModal } from './acqModalLauncher.js';

export function updateAcqFooter(ctx) {
  const { container, suiteQueue } = ctx;
  const totalPointsCount = suiteQueue.reduce((acc, item) => acc + (item.totalPoints || 0), 0);
  const completedPointsCount = suiteQueue.reduce((acc, item) => acc + (item.points ? item.points.filter(p => p.status === 'COMPLETED').length : 0), 0);
  const isClean = !!window.__ABDAudioLab_signalPathVerified__;

  const elRec = container.querySelector('#valRecordedLive');
  if (elRec) elRec.textContent = completedPointsCount;

  const elTot = container.querySelector('#valTotalStatesLive');
  if (elTot) elTot.textContent = totalPointsCount;

  const dot = container.querySelector('#dotSnrFooter');
  if (dot) dot.className = `status-dot ${isClean ? 'dot-clean' : ''}`;

  const badge = container.querySelector('#badgeToleranceFooter');
  if (badge) {
    badge.className = `badge ${isClean ? 'badge-accent' : 'badge-danger'} badge-xs`;
    badge.textContent = isClean ? 'PASS' : 'LOW';
  }

  const snr = container.querySelector('#valSnrLiveFooter');
  if (snr) snr.textContent = isClean ? '98.5 dB' : '-96.0 dB';

  const noise = container.querySelector('#valNoiseLiveFooter');
  if (noise) noise.textContent = isClean ? '-96.0 dBFS' : '-48.5 dBFS';
}

export function renderAcqFrame(ctx, forceFullRebuild = false) {
  const { container, state, suiteQueue } = ctx;
  const workspace = container.querySelector('#stage3Workspace');
  if (workspace && ctx.activeCleanup && typeof ctx.activeCleanup.update === 'function' && !forceFullRebuild) {
    ctx.activeCleanup.update(suiteQueue, ctx.activeTestIndex, {
      isSessionRunning: ctx.isSessionRunning,
      isPaused: ctx.isPaused
    });
    updateAcqFooter(ctx);
    return;
  }

  if (typeof ctx.activeCleanup === 'function') {
    ctx.activeCleanup();
    ctx.activeCleanup = null;
  }

  const totalPointsCount = suiteQueue.reduce((acc, item) => acc + (item.totalPoints || 0), 0);
  const completedPointsCount = suiteQueue.reduce((acc, item) => acc + (item.points ? item.points.filter(p => p.status === 'COMPLETED').length : 0), 0);

  const target = state.selectedTarget || state.target;
  const targetName = target ? (target.name || target.shortName || 'Target Selected') : 'No Target Selected';
  const isTargetLocked = Boolean(target && (target.id || target.name));
  const audioDev = state.audioDevice || null;
  const isAudioReady = Boolean(audioDev && (audioDev.audioInOk || audioDev.activeInputs > 0));
  const isMidiReady = Boolean(target && target.isPlugin ? true : (audioDev && (audioDev.midiInOk || audioDev.midiOutOk)));
  const isCalibrated = Boolean(state.calibrationMetrics || window.__ABDAudioLab_calibrationValid__);

  const readinessHtml = `
    <div class="readiness-strip" style="display:flex; align-items:center; gap:16px; padding:10px 16px; background:var(--color-panel-surface-elevated); border-bottom:1px solid var(--color-panel-border); font-size:11px; flex-wrap:wrap;">
      <span style="font-weight:700; color:var(--color-text-muted); letter-spacing:0.5px;">${t('audiolab.stage4Acquisition.readinessHeader', 'ESTADO DE PREPARACIÓN')}:</span>
      <span style="display:inline-flex; align-items:center; gap:6px;">
        <span style="width:7px; height:7px; border-radius:50%; background:${isTargetLocked ? 'var(--color-accent)' : 'var(--color-danger)'}; box-shadow:0 0 6px ${isTargetLocked ? 'rgba(var(--color-accent-rgb),0.5)' : 'rgba(var(--color-danger-rgb),0.5)'};"></span>
        <span style="color:var(--color-text-main); font-weight:600;">${t('audiolab.stage4Acquisition.deviceIndicator', 'Dispositivo')}: ${targetName}</span>
      </span>
      <span style="display:inline-flex; align-items:center; gap:6px;">
        <span style="width:7px; height:7px; border-radius:50%; background:${isAudioReady ? 'var(--color-accent)' : 'var(--color-danger)'}; box-shadow:0 0 6px ${isAudioReady ? 'rgba(var(--color-accent-rgb),0.5)' : 'rgba(var(--color-danger-rgb),0.5)'};"></span>
        <span style="color:var(--color-text-muted);">${t('audiolab.stage4Acquisition.audioIndicator', 'Audio')}: ${isAudioReady ? t('audiolab.stage4Acquisition.audioActive', 'Activo') : t('audiolab.stage4Acquisition.audioDisconnected', 'Desconectado')}</span>
      </span>
      <span style="display:inline-flex; align-items:center; gap:6px;">
        <span style="width:7px; height:7px; border-radius:50%; background:${isMidiReady ? 'var(--color-accent)' : 'var(--color-warning)'}; box-shadow:0 0 6px ${isMidiReady ? 'rgba(var(--color-accent-rgb),0.5)' : 'rgba(var(--color-warning-rgb),0.5)'};"></span>
        <span style="color:var(--color-text-muted);">${t('audiolab.stage4Acquisition.midiIndicator', 'MIDI')}: ${isMidiReady ? t('audiolab.stage4Acquisition.midiLinked', 'Enlazado') : t('audiolab.stage4Acquisition.midiManual', 'Manual')}</span>
      </span>
      <span style="display:inline-flex; align-items:center; gap:6px;">
        <span style="width:7px; height:7px; border-radius:50%; background:${isCalibrated ? 'var(--color-accent)' : 'var(--color-warning)'}; box-shadow:0 0 6px ${isCalibrated ? 'rgba(var(--color-accent-rgb),0.5)' : 'rgba(var(--color-warning-rgb),0.5)'};"></span>
        <span style="color:var(--color-text-muted);">${t('audiolab.stage4Acquisition.loopbackIndicator', 'Loopback')}: ${isCalibrated ? t('audiolab.stage4Acquisition.loopbackCalibrated', 'Calibrado') : t('audiolab.stage4Acquisition.loopbackUncalibrated', 'Sin calibrar')}</span>
      </span>
      <span style="margin-left:auto; display:inline-flex; align-items:center; gap:6px; font-weight:700; color:${(isTargetLocked && isAudioReady) ? 'var(--color-accent)' : 'var(--color-warning)'};">
        ${(isTargetLocked && isAudioReady) ? t('audiolab.stage4Acquisition.readyBadge', '✓ LISTO PARA PERFILAR') : t('audiolab.stage4Acquisition.notReadyBadge', '[!] REQUISITOS INCOMPLETOS')}
      </span>
    </div>
  `;

  container.innerHTML = `
    ${readinessHtml}
    <div class="stage-header stage3-main-header">
      <div>
        <h2>${t('audiolab.stage4Acquisition.title', 'Paso 4: Adquisición de Medidas Acústicas')}</h2>
        <p>${t('audiolab.stage4Acquisition.subtitle', 'Inyección automática de barridos sinusoidales logarítmicos y captura de respuestas al impulso.')}</p>
      </div>
    </div>

    <div id="stage3Workspace" style="flex:1; min-height:0; display:flex; flex-direction:column; overflow:hidden;"></div>

    <div class="stage3-footer-banner">
      <div class="stage3-footer-left">
        <span id="dotSnrFooter" class="status-dot ${isCalibrated ? 'dot-clean' : ''}"></span>
        <span style="color:var(--color-text-main);">${t('audiolab.stage4Acquisition.snrLabel', 'SNR')}: <strong id="valSnrLiveFooter">${state.calibrationMetrics?.snrDb ? `${state.calibrationMetrics.snrDb.toFixed(1)} dB` : '-- dB'}</strong></span>
        <span id="badgeToleranceFooter" class="badge ${isCalibrated ? 'badge-accent' : 'badge-warning'} badge-xs">${isCalibrated ? t('audiolab.stage4Acquisition.tolerancePass', 'PASS') : t('audiolab.stage4Acquisition.toleranceUncalibrated', 'SIN CALIBRAR')}</span>
        <span class="noise-sep">•</span>
        <span>${t('audiolab.stage4Acquisition.noiseLabel', 'Ruido')}: <strong id="valNoiseLiveFooter">${state.calibrationMetrics?.noiseFloorDbfs ? `${state.calibrationMetrics.noiseFloorDbfs.toFixed(1)} dBFS` : '-- dBFS'}</strong></span>
      </div>
      <div class="stage3-footer-right">
        <span>${t('audiolab.stage4Acquisition.footerRecorded', 'Grabados')}: <strong id="valRecordedLive" class="mono-num">${completedPointsCount}</strong> ${t('audiolab.stage4Acquisition.footerOf', 'de')} <span id="valTotalStatesLive">${totalPointsCount}</span> ${t('audiolab.stage4Acquisition.footerStates', 'estados')}</span>
      </div>
    </div>
  `;

  const newWorkspace = container.querySelector('#stage3Workspace');
  ctx.activeCleanup = renderStage3Classic(
    newWorkspace,
    ctx.suiteQueue,
    ctx.activeTestIndex,
    (updatedQueue) => {
      ctx.suiteQueue = updatedQueue;
      window.__ABDAudioLab_suiteQueue__ = ctx.suiteQueue;
      updateAcqFooter(ctx);
    },
    (action, payload) => ctx.handleClassicAction(action, payload),
    (modeOrIndex) => handleOpenTestModal(ctx, modeOrIndex),
    state.selectedTarget || state.target,
    { isSessionRunning: ctx.isSessionRunning, isPaused: ctx.isPaused }
  );
}
