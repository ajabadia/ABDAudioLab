/**
 * Full modal HTML template & footer builder for OperatorStepModal.
 */
import { renderOperatorCardsContainer } from '../hardwareControls.js';
import { t } from '../../locales/i18nHelper.js';
import { calculateParamSteps } from './operatorStepMath.js';
import { buildTakesStripHtml, buildTelemetryStripHtml } from './operatorStepStripAndPlot.js';

function buildPromptText(d, isInspectOnly, isManual) {
  if (d.promptMessage) return d.promptMessage;
  const posStr = (d.posPct || 0).toFixed(1);
  if (isInspectOnly) {
    return t('audiolab.stage4Acquisition.operatorModal.promptInspect', 'State Inspection: Point #{current} of {total} ({pos}% Position)')
      .replace('{current}', d.currentStep)
      .replace('{total}', d.totalSteps)
      .replace('{pos}', posStr);
  }
  if (isManual) {
    return t('audiolab.stage4Acquisition.operatorModal.promptManual', 'Step #{current} of {total}: Set physical hardware knobs to indicated positions, then press [Space] to acquire.')
      .replace('{current}', d.currentStep)
      .replace('{total}', d.totalSteps);
  }
  return t('audiolab.stage4Acquisition.operatorModal.promptAuto', 'Step #{current} of {total}: Sweeping hardware parameters automatically...')
    .replace('{current}', d.currentStep)
    .replace('{total}', d.totalSteps);
}

function buildOperatorFooterHtml({ d, isInspectOnly, isManual, isMeasuring, isPaused, isExecuted, isInvalid, hasRecording }) {
  const resetDisabled = !isExecuted;
  const resetTooltip = resetDisabled
    ? 'This point has not been measured yet (already queued)'
    : 'Clear recorded telemetry and reset point back to Queued status';

  const invalidateDisabled = !isExecuted || isInvalid;
  let invalidateTooltip = 'Mark this point as invalid and flag for re-take';
  let invalidateText = `${t('audiolab.stage4Acquisition.operatorModal.invalidatePointBtn', 'Invalidate (Re-Take)')}`;
  if (!isExecuted) {
    invalidateTooltip = 'Cannot invalidate a point that has not been measured yet';
  } else if (isInvalid) {
    invalidateTooltip = 'This point is already marked as invalid for re-take';
    invalidateText = 'Already Flagged (Re-Take)';
  }

  const measureText = isExecuted ? '↻ Re-Measure this Point' : 'Measure this Point';
  const measureTooltip = isExecuted
    ? `Re-acquire acoustic response for Point #${d.currentStep}`
    : `Acquire acoustic response for Point #${d.currentStep}`;

  return `
    <div class="operator-modal-footer">
      <div style="display:flex; align-items:center; gap:8px;">
        ${!isInspectOnly ? `
          <button id="btnOpCancel" type="button" class="btn btn-danger btn-sm">
            ${t('audiolab.stage4Acquisition.operatorModal.btnCancel', 'Cancel Measurement')}
          </button>
          <button id="btnOpPause" type="button" class="btn btn-warning btn-sm">
            ${isPaused ? t('audiolab.common.resume', 'REANUDAR') : t('audiolab.common.pause', 'PAUSAR')}
          </button>
        ` : `
          <button id="btnOpReset" type="button" class="btn btn-outline btn-sm" ${resetDisabled ? 'disabled' : ''} style="${resetDisabled ? 'opacity:0.38; cursor:not-allowed; border-color:var(--color-panel-border); color:var(--color-text-dim); pointer-events:none;' : ''}" title="${resetTooltip}">
            ↺ ${t('audiolab.stage4Acquisition.operatorModal.resetPointBtn', 'Reset Point')}
          </button>
          <button id="btnOpInvalidate" type="button" class="btn btn-outline btn-sm" ${invalidateDisabled ? 'disabled' : ''} style="${invalidateDisabled ? 'opacity:0.38; cursor:not-allowed; border-color:var(--color-panel-border); color:var(--color-text-dim); pointer-events:none;' : 'color:var(--color-danger); border-color:var(--color-danger);'}" title="${invalidateTooltip}">
            ${invalidateText}
          </button>
        `}
        <button id="btnOpPlayTake" type="button" class="btn btn-outline btn-sm" ${!hasRecording ? 'disabled style="opacity:0.38; cursor:not-allowed; border-color:var(--color-panel-border); color:var(--color-text-dim); pointer-events:none;"' : ''} title="${hasRecording ? `Play recorded take audio for Point #${d.currentStep}` : 'No audio recording available for this point yet'}">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" style="display:inline-block; vertical-align:middle; margin-right:4px;"><polygon points="5 3 19 12 5 21 5 3"/></svg> ${t('audiolab.stage4Acquisition.operatorModal.btnPlayTake', 'Play Recorded Take')}
        </button>
      </div>

      <div style="display:flex; align-items:center; gap:8px;">
        ${isInspectOnly ? `
          <button id="btnOpReMeasure" type="button" class="btn btn-primary btn-sm" title="${measureTooltip}">
            ${measureText}
          </button>
          <button id="btnOpDone" type="button" class="btn btn-outline btn-sm" title="Close inspection dialog">
            ${t('audiolab.stage4Acquisition.operatorModal.btnDone', 'Close Inspection')}
          </button>
        ` : (isManual ? `
          <button id="btnOpRepeat" type="button" class="btn btn-outline btn-sm" ${isMeasuring ? 'disabled' : ''} title="Re-measure current point">
            ${t('audiolab.stage4Acquisition.operatorModal.btnRepeat', '↻ Repeat Step')}
          </button>
          <button id="btnOpAccept" type="button" class="btn btn-primary btn-sm" ${isMeasuring || isPaused ? 'disabled' : ''}>
            ${isMeasuring ? t('audiolab.stage4Acquisition.operatorModal.btnMeasureAudio', 'Measuring Audio...') : t('audiolab.stage4Acquisition.operatorModal.btnMeasureStep', 'Measure Step #{step} [Space] →').replace('{step}', d.currentStep)}
          </button>
        ` : `
          <div style="font-size:11.5px; font-weight:700; color:var(--color-info); display:flex; align-items:center; gap:6px;">
            <span class="pulse" style="width:7px; height:7px; border-radius:50%; background:var(--color-info); display:inline-block;"></span>
            Automated Sweeping in progress...
          </div>
        `)}
      </div>
    </div>
  `;
}

export function buildOperatorModalHtml(modal) {
  const d = modal.currentData;
  const steps = calculateParamSteps(d.controls, d.currentStep, d.totalSteps, d.posPct);
  const promptMsg = buildPromptText(d, modal.isInspectOnly, modal.isManual);
  const pctProgress = Math.round((d.currentStep / Math.max(1, d.totalSteps)) * 100);
  const takesStripHtml = buildTakesStripHtml(d.pointsList, d.currentStep, modal.isInspectOnly);

  const currentPt = (d.pointsList && d.pointsList[d.currentStep - 1]) || null;
  const currentStatus = currentPt ? (currentPt.status || 'QUEUED') : 'QUEUED';
  const isCompleted = currentStatus === 'COMPLETED';
  const isInvalid = currentStatus === 'INVALID';
  const isExecuted = isCompleted || isInvalid;
  const hasRecording = isCompleted || (currentPt && (currentPt.status === 'COMPLETED' || currentPt.hasRecording)) || (d.telemetry && typeof d.telemetry.peakDbfs === 'number' && d.telemetry.peakDbfs > -90 && isExecuted);

  let pointStatusBadge = '';
  if (modal.isInspectOnly) {
    if (isCompleted) {
      pointStatusBadge = `<span class="badge badge-success badge-xs" style="margin-left:4px;">MEASURED</span>`;
    } else if (isInvalid) {
      pointStatusBadge = `<span class="badge badge-danger badge-xs" style="margin-left:4px; color:var(--color-danger); border-color:var(--color-danger);">INVALID</span>`;
    } else {
      pointStatusBadge = `<span class="badge badge-neutral badge-xs" style="margin-left:4px; opacity:0.75;">UNMEASURED</span>`;
    }
  }

  const modeBadge = modal.isInspectOnly
    ? t('audiolab.stage4Acquisition.operatorModal.inspectTitle', 'POINT INSPECTION')
    : (modal.isManual
      ? t('audiolab.stage4Acquisition.operatorModal.manualTitle', 'MANUAL OPERATOR STEP')
      : t('audiolab.stage4Acquisition.operatorModal.autoTitle', 'AUTOMATED SWEEP'));

  return `
    <div class="operator-modal-header">
      <div style="display:flex; flex-direction:column; gap:3px;">
        <div style="display:flex; align-items:center; gap:8px;">
          <span class="badge ${modal.isInspectOnly ? 'badge-info' : (modal.isManual ? 'badge-accent' : 'badge-info')} badge-xs">${modeBadge}</span>
          <span style="font-size:13px; font-weight:800; color:var(--color-text-main); text-transform:uppercase; letter-spacing:0.5px;">${d.testTitle}</span>
        </div>
        <div style="font-size:11px; color:var(--color-text-dim);">
          ${modal.isInspectOnly ? 'Review calibrated parameter positions and measured acoustic response' : 'Acoustic excitation and physical parameter alignment matrix'}
        </div>
      </div>

      <div style="display:flex; align-items:center; gap:10px;">
        <div style="padding:4px 12px; background:var(--color-bg-base); border:1px solid var(--color-panel-border); border-radius:6px; font-size:12px; font-weight:800; color:var(--color-accent); font-family:var(--font-mono, monospace); display:flex; align-items:center;">
          ${t('audiolab.stage4Acquisition.operatorModal.stepIndicator', 'STEP {current} / {total}').replace('{current}', d.currentStep).replace('{total}', d.totalSteps)} <span style="font-weight:600; opacity:0.75; margin-left:4px;">(${d.posPct.toFixed(1)}%)</span>
          ${pointStatusBadge}
        </div>
        <button id="btnOpClose" type="button" class="btn btn-sm btn-ghost" title="${t('audiolab.stage4Acquisition.operatorModal.btnDone', 'Close inspection')}">✕</button>
      </div>
    </div>

    ${takesStripHtml}

    <div class="operator-modal-progress-bar">
      <div class="operator-modal-progress-fill" style="width:${pctProgress}%;"></div>
    </div>

    <div id="operatorCardsMount" class="operator-modal-cards-mount">
      ${renderOperatorCardsContainer(steps, promptMsg, modal.selectedParamIndex, 'operatorModalCardsContainer')}
    </div>

    ${buildTelemetryStripHtml(d, isExecuted, isCompleted, isInvalid, currentStatus)}

    ${buildOperatorFooterHtml({
      d,
      isInspectOnly: modal.isInspectOnly,
      isManual: modal.isManual,
      isMeasuring: modal.isMeasuring,
      isPaused: modal.isPaused,
      isExecuted,
      isInvalid,
      hasRecording
    })}
  `;
}
