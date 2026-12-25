import { t } from '../../locales/i18nHelper.js';
import { ICONS, renderTabPill } from './classicIcons.js';
import { renderPlotterContent } from './classicPlotterModMatrix.js';
import { renderQueueItem } from './classicQueue.js';
import { renderRecipeAndReadinessHtml } from './classicHeaderBars.js';

export function renderClassicWorkspace(ctx) {
  const { container, suiteQueue, activeTestIndex, targetInfo, isSessionRunning, isPaused } = ctx;
  const activeTest = suiteQueue[activeTestIndex] || suiteQueue[1] || suiteQueue[0];
  const totalPointsCount = suiteQueue.reduce((acc, item) => acc + (item.totalPoints || 0), 0);
  const completedPointsCount = suiteQueue.reduce((acc, item) => acc + (item.points ? item.points.filter(p => p.status === 'COMPLETED').length : 0), 0);
  const selectedPointsCount = suiteQueue.reduce((acc, item) => acc + (item.points ? item.points.filter(p => p.isSelected).length : 0), 0);

  const isManualTarget = !!(activeTest && (activeTest.isManual || (targetInfo && !targetInfo.midi && !targetInfo.isPlugin)));
  const isPluginTarget = !!(targetInfo && (targetInfo.isPlugin || targetInfo.deviceType === 'VIRTUAL_PLUGIN' || (targetInfo.type && targetInfo.type.toLowerCase().includes('vst'))));
  const acqMode = window.__ABDAudioLab_acquisitionMode__ || 'realtime';
  let assistanceLevel = 'Configurable';
  try {
    const savedLvl = window.localStorage?.getItem('abdaudiolab_assistance_level');
    if (savedLvl === 'Quick' || savedLvl === 'Configurable' || savedLvl === 'Advanced') assistanceLevel = savedLvl;
  } catch (_) {}

  const activeTestsCount = Array.isArray(suiteQueue) ? suiteQueue.filter(x => x.enabled !== false).length : 0;
  const isSynthTarget = !!(targetInfo && (
    targetInfo.category === 'Synthesizer' || targetInfo.category === 'Synths' || targetInfo.type === 'synth' ||
    targetInfo.isPlugin || !!targetInfo.midi || (targetInfo.name && /synth|korg|ms2000|dexed|cz|juno|prophet|moog/i.test(targetInfo.name))
  ));
  const isRunning = isSessionRunning || (activeTest && activeTest.status === 'RUNNING');
  const runningPoint = activeTest && activeTest.points ? activeTest.points.find(p => p.status === 'IN_PROGRESS') : null;
  const isWaitingOperator = isRunning && isManualTarget && runningPoint !== null;

  if (isWaitingOperator && runningPoint) {
    ctx.selectedPoint = { testIndex: activeTestIndex, pointIndex: (runningPoint.index || 1) - 1 };
  }

  const queueStyle = `height:${ctx.balancedQueueH}px; flex:none; min-height:140px; max-height:60%;`;
  const plotterStyle = `flex:1; min-height:100px;`;

  container.innerHTML = `
    <div class="stage3-classic-root">
      ${renderRecipeAndReadinessHtml(ctx, { totalPointsCount, activeTestsCount, assistanceLevel, acqMode, activeTest })}

      <div class="stage3-governance-bar">
        <div class="stage3-gov-group-left">
          <div id="lblStatusBadge" style="display:flex; align-items:center; gap:8px; padding:6px 14px; background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); border-radius:var(--radius-md); font-size:11px; font-weight:700;">
            <span style="width:7px; height:7px; border-radius:50%; background:${isSessionRunning ? (isPaused ? 'var(--color-warning)' : 'var(--color-accent)') : 'var(--color-text-dim)'}; display:inline-block;"></span>
            <span style="color:var(--color-text-main);">${isSessionRunning ? (isPaused ? t('audiolab.stage4Acquisition.classic.measurementPaused', 'Measurement Paused') : t('audiolab.stage4Acquisition.classic.measurementActive', 'Measurement Active')) : t('audiolab.stage4Acquisition.classic.readyForProfiling', 'Ready for Profiling')}</span>
            <span style="color:var(--color-text-dim); font-weight:400; margin-left:4px;">|</span>
            <span style="color:var(--color-text-dim); font-size:10.5px;">${t('audiolab.stage4Acquisition.classic.takesCount', 'Takes:')} <strong style="color:var(--color-text-main); font-family:var(--font-mono, monospace);">${completedPointsCount} / ${totalPointsCount}</strong></span>
          </div>
        </div>

        <div class="stage3-gov-group-right" style="display:flex; align-items:center; gap:8px;">
          ${window.__ABDAudioLab_signalPathVerified__ ? `
            <div class="signal-path-verified-chip" style="display:flex; align-items:center; gap:6px; padding:4px 10px; background:rgba(0, 230, 118, 0.12); border:1px solid rgba(0, 230, 118, 0.4); border-radius:var(--radius-sm); font-size:11px; font-weight:700; color:var(--color-accent);" title="${t('audiolab.stage4Acquisition.classic.btnCheckSignalPathTooltip', 'Audio interface and hardware signal path verified')}">
              <span style="display:inline-block; width:6px; height:6px; border-radius:50%; background:var(--color-accent);"></span>
              ${t('audiolab.stage4Acquisition.classic.signalPathClean', '✓ Signal Path Clean (-96 dBFS)')}
              <button id="btnFreeCapture" type="button" class="btn btn-ghost btn-xs" style="padding:0 4px; font-size:10px; color:var(--color-text-dim);" title="${t('audiolab.stage4Acquisition.classic.btnCheckSignalPathTooltip', 'Re-check audio signal path')}">${t('audiolab.stage4Acquisition.classic.btnRecheck', '↻ Re-check')}</button>
            </div>
          ` : `
            <button id="btnFreeCapture" type="button" class="btn btn-outline btn-sm" ${isSessionRunning ? 'disabled' : ''} title="${t('audiolab.stage4Acquisition.classic.btnCheckSignalPathTooltip', 'Verify audio interface signal path, input levels and noise floor without modifying test queue')}">
              <span style="display:inline-block; width:6px; height:6px; border-radius:50%; background:var(--color-accent); margin-right:4px;"></span>
              ${t('audiolab.stage4Acquisition.classic.btnCheckSignalPath', 'Check Signal Path')}
            </button>
          `}

          ${isSynthTarget ? `
            <button id="btnTestPresetNote" type="button" class="btn btn-outline btn-sm" title="${t('audiolab.stage4Acquisition.classic.btnTestPresetNoteTooltip', 'Trigger Note C4 (MIDI 60) with Direct Monitoring to hear your synth preset and verify audio routing')}">
              ${ICONS.synth} ${t('audiolab.stage4Acquisition.classic.btnTestPresetNote', 'Test Preset (C4)')}
            </button>
          ` : ''}

          ${assistanceLevel !== 'Quick' ? `
            <button id="btnPromoteRecipe" type="button" class="btn btn-info btn-sm" title="${t('audiolab.stage4Acquisition.classic.btnPromoteRecipeTooltip', 'Promote and save current test battery as a reusable Recipe template for other hardware targets')}">
              ${ICONS.copy} ${t('audiolab.stage4Acquisition.classic.btnPromoteRecipe', 'Promote to Recipe')}
            </button>
          ` : ''}

          <div style="width:1px; height:20px; background:var(--color-panel-border); margin:0 4px;"></div>

          <button id="btnStartRun" type="button" class="btn ${isWaitingOperator ? 'btn-primary pulse' : 'btn-primary'} btn-sm" ${(isSessionRunning && !isPaused && !isWaitingOperator) || totalPointsCount === 0 ? 'disabled' : ''} style="${isWaitingOperator ? 'background:var(--color-accent); font-weight:700;' : ''}" title="${totalPointsCount === 0 ? 'Queue is empty. Click + Custom Test to configure a measurement battery.' : (isWaitingOperator ? `Acquire physical hardware step #${runningPoint ? runningPoint.index : 1} [Space]` : (isSessionRunning ? (isPaused ? 'Resume paused measurement battery' : 'Measurement battery actively executing') : (selectedPointsCount > 0 ? `Re-measure ${selectedPointsCount} selected measurement points` : 'Start measurement battery for active test')))}">
            ${isWaitingOperator ? t('audiolab.stage4Acquisition.classic.btnMeasureStep', 'Measure Step #{step} [Space]').replace('{step}', runningPoint ? runningPoint.index : 1) : (isSessionRunning ? (isPaused ? t('audiolab.stage4Acquisition.classic.btnResumeRun', 'Resume') : t('audiolab.stage4Acquisition.classic.btnMeasuring', 'Measuring...')) : (selectedPointsCount > 0 ? t('audiolab.stage4Acquisition.classic.btnReMeasureCount', 'Re-Measure ({count})').replace('{count}', selectedPointsCount) : (completedPointsCount === totalPointsCount && totalPointsCount > 0 ? t('audiolab.stage4Acquisition.classic.btnReRun', 'Re-Run Measurement') : t('audiolab.stage4Acquisition.classic.btnStartRun', 'Start Measurement'))))}
          </button>

          ${!isManualTarget ? `
            <button id="btnAutoRun" type="button" class="btn btn-outline btn-sm" ${(isSessionRunning && !isPaused && !isWaitingOperator) || totalPointsCount === 0 ? 'disabled' : ''} style="border-color:var(--color-accent); color:var(--color-accent);" title="${t('audiolab.stage4Acquisition.classic.btnAutoRunTooltip', 'Continuously sweep and measure all remaining points automatically')}">
              ${t('audiolab.stage4Acquisition.classic.btnAutoRun', 'Auto-Run ({count})').replace('{count}', Math.max(0, totalPointsCount - completedPointsCount))}
            </button>
          ` : ''}

          <select id="selAcquisitionMode" class="stage3-recipe-select" style="min-width:130px; max-width:160px; height:28px; padding:2px 8px; font-size:11px;" ${(isSessionRunning && !isPaused) ? 'disabled' : ''} title="${t('audiolab.stage3Preflight.execModeSelectTooltip', 'Modo de ejecución: Turbo (RAM offline), En Vivo (Audición) o Seguro (Pausas de estabilización)')}">
            <option value="realtime" ${acqMode === 'realtime' ? 'selected' : ''}>${t('audiolab.stage3Preflight.execModeLive', 'Modo: En Vivo')}</option>
            ${isPluginTarget ? `<option value="turbo" ${acqMode === 'turbo' ? 'selected' : ''}>${t('audiolab.stage3Preflight.execModeTurbo', 'Modo: Turbo')}</option>` : ''}
            <option value="safe_slow" ${acqMode === 'safe_slow' ? 'selected' : ''}>${t('audiolab.stage3Preflight.execModeSafe', 'Modo: Seguro')}</option>
          </select>

          <button id="btnPauseResume" type="button" class="btn btn-warning btn-sm ${isPaused ? 'active' : ''}" ${!isSessionRunning ? 'disabled' : ''} title="${isPaused ? t('audiolab.stage4Acquisition.classic.btnResumeRun', 'Resume measurement battery') : t('audiolab.stage4Acquisition.classic.btnPause', 'Pause measurement battery')}">
            ${isPaused ? t('audiolab.stage4Acquisition.classic.btnResumeRun', 'Resume') : t('audiolab.stage4Acquisition.classic.btnPause', 'Pause')}
          </button>

          <button id="btnStopRun" type="button" class="btn ${isSessionRunning ? 'btn-danger-solid' : 'btn-danger'} btn-sm" ${!isSessionRunning ? 'disabled' : ''} title="${t('audiolab.stage4Acquisition.classic.btnCancelTooltip', 'Cancel and abort current measurement session')}">
            ${t('audiolab.stage4Acquisition.classic.btnCancel', '■ Cancel')}
          </button>
        </div>
      </div>

      <div id="queueModule" class="module" style="display:flex; flex-direction:column; padding:0; border:1px solid var(--color-panel-border); border-radius:var(--radius-md); overflow:hidden; ${queueStyle}">
        <div class="stage3-queue-toolbar">
          <div class="stage3-queue-tools-left">
            ${ctx.hasStandardOptions ? `<button id="btnAddStandardTest" type="button" class="btn btn-outline btn-sm stage3-queue-btn" title="${t('audiolab.stage4Acquisition.classic.btnAddStandardTestTooltip', 'Add predefined standard test from catalog')}">${t('audiolab.stage4Acquisition.classic.btnAddStandardTest', '+ Standard Test')}</button>` : ''}
            <button id="btnAddCustomTest" type="button" class="btn ${ctx.hasStandardOptions ? 'btn-outline' : 'btn-accent'} btn-sm stage3-queue-btn" title="${t('audiolab.stage4Acquisition.classic.btnAddCustomTestTooltip', 'Add custom multi-dimensional matrix test')}">${t('audiolab.stage4Acquisition.classic.btnAddCustomTest', '+ Custom Test')}</button>
          </div>
          <button id="btnClearQueue" type="button" class="btn btn-ghost btn-xs" title="${t('audiolab.stage4Acquisition.classic.btnClearQueueTooltip', 'Clear all tests from queue')}">${t('audiolab.stage4Acquisition.classic.btnClearQueue', 'Clear All')}</button>
        </div>
        <div id="queueListContainer" style="flex:1; overflow-y:auto; display:flex; flex-direction:column;">
          ${suiteQueue.length === 0 ? `<div style="padding:28px 16px; text-align:center; color:var(--color-text-dim); font-size:12px;">${t('audiolab.stage4Acquisition.classic.queueEmpty', 'No measurement tests in queue for <strong>{target}</strong>.<br />Click <strong>+ Standard Test</strong> or <strong>+ Custom Test</strong> above, or load an Objective.').replace('{target}', ctx.targetDisplayName)}</div>` : suiteQueue.map((item, tIdx) => renderQueueItem(ctx, item, tIdx)).join('')}
        </div>
      </div>

      <div id="centerSplitterBar" class="center-splitter-bar" style="display:flex;" title="Drag up/down to resize Queue and Graph • Double-click to reset split">
        <div class="splitter-handle-pill"></div>
      </div>

      <div id="plotterModule" class="module" style="display:flex; flex-direction:column; padding:0; overflow:hidden; border:1px solid var(--color-panel-border); border-radius:var(--radius-md); ${plotterStyle}">
        <div class="stage3-plotter-header">
          <div class="stage3-tabs-scroll-strip">
            ${renderTabPill(ctx.activeTab, 'Curve', t('audiolab.stage4Acquisition.classic.tabCurves', 'Freq Curves (μ ± σ)'))}
            ${renderTabPill(ctx.activeTab, 'Heatmap', t('audiolab.stage4Acquisition.classic.tabHeatmap', '2D Heatmap'))}
            ${renderTabPill(ctx.activeTab, 'SpectrumFFT', t('audiolab.stage4Acquisition.classic.tabFft', 'Spectrum FFT'))}
            ${renderTabPill(ctx.activeTab, 'PhaseGD', t('audiolab.stage4Acquisition.classic.tabPhase', 'Phase / GD'))}
            ${renderTabPill(ctx.activeTab, 'Mountains3D', t('audiolab.stage4Acquisition.classic.tabMountains', '3D Mountains'))}
            ${renderTabPill(ctx.activeTab, 'ModMatrix', t('audiolab.stage4Acquisition.classic.tabModMatrix', 'Mod Matrix'))}
            ${renderTabPill(ctx.activeTab, 'SigmaBand', t('audiolab.stage4Acquisition.classic.tabSigma', '±σ Band'))}
            ${renderTabPill(ctx.activeTab, 'ThdPoints', t('audiolab.stage4Acquisition.classic.tabThd', 'THD %'))}
          </div>
          <div class="stage3-plotter-controls">
            ${ctx.activeTab === 'Mountains3D' ? `
              <select id="sel3dPalette" style="padding:2px 6px; font-size:9.5px; font-weight:700; background:var(--color-bg-base); border:1px solid var(--color-panel-border); border-radius:4px; color:var(--color-text-main);">
                <option value="RetroEmerald" ${ctx.activePalette === 'RetroEmerald' ? 'selected' : ''}>Emerald</option>
                <option value="ThermalFire" ${ctx.activePalette === 'ThermalFire' ? 'selected' : ''}>Fire</option>
                <option value="NordicFrost" ${ctx.activePalette === 'NordicFrost' ? 'selected' : ''}>Frost</option>
              </select>
            ` : ''}
          </div>
        </div>
        <div id="plotterCanvasMount" class="stage3-plotter-canvas" style="display:flex;">
          ${renderPlotterContent(ctx)}
        </div>
      </div>
    </div>
  `;
}
