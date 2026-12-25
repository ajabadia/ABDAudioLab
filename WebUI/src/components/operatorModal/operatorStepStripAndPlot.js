/**
 * Takes strip & mini-plotter telemetry strip HTML builders for OperatorStepModal.
 */
import { t } from '../../locales/i18nHelper.js';
import { computeSvgCurvePath } from './operatorStepMath.js';

export function buildTakesStripHtml(pointsList, currentStep, isInspectOnly) {
  if (!pointsList || pointsList.length === 0) return '';
  return `
    <div class="operator-modal-takes-strip" title="Measurement Points Matrix (Click point to navigate/inspect)">
      ${pointsList.map((pt, idx) => {
        const ptNum = pt.index || (idx + 1);
        const isCurrent = ptNum === currentStep;
        let statusClass = 'chip-queued';
        let icon = '○';

        if (pt.status === 'COMPLETED') {
          statusClass = 'chip-completed';
          icon = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
        } else if (pt.status === 'INVALID') {
          statusClass = 'chip-invalid';
          icon = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;
        } else if ((!isInspectOnly && isCurrent) || (pt.status === 'IN_PROGRESS' && !isInspectOnly)) {
          statusClass = 'chip-running';
          icon = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="6"></circle></svg>`;
        }

        return `
          <div class="op-take-pill ${statusClass} ${isCurrent ? 'active' : ''}" data-modal-point-idx="${idx}" role="button" tabindex="0" title="Point #${ptNum} — Status: ${pt.status || 'QUEUED'} (${(pt.posPct || 0).toFixed(0)}%)">
            <span>${icon}</span>
            <span>${ptNum}</span>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

export function buildTelemetryStripHtml(d, isExecuted, isCompleted, isInvalid, currentStatus) {
  const currentCurve = computeSvgCurvePath(d.curve, 480, 95);
  const historyCurves = (d.historyPoints || []).map(hp => {
    const p = computeSvgCurvePath(hp.curve, 480, 95);
    return p ? `<path d="${p}" fill="none" stroke="rgba(0, 230, 118, 0.22)" stroke-width="1.2" />` : '';
  }).join('');

  return `
    <div class="operator-modal-telemetry-strip">
      <div class="operator-mini-plotter-box">
        <svg viewBox="0 0 480 100" preserveAspectRatio="none" style="width:100%; height:100%; display:block;">
          <line x1="0" y1="25" x2="480" y2="25" stroke="var(--color-panel-border)" stroke-width="0.8" opacity="0.4"/>
          <line x1="0" y1="50" x2="480" y2="50" stroke="var(--color-panel-border)" stroke-width="1.2" opacity="0.6"/>
          <line x1="0" y1="75" x2="480" y2="75" stroke="var(--color-panel-border)" stroke-width="0.8" opacity="0.4"/>
          <line x1="120" y1="0" x2="120" y2="100" stroke="var(--color-panel-border)" stroke-width="0.8" opacity="0.4"/>
          <line x1="240" y1="0" x2="240" y2="100" stroke="var(--color-panel-border)" stroke-width="0.8" opacity="0.4"/>
          <line x1="360" y1="0" x2="360" y2="100" stroke="var(--color-panel-border)" stroke-width="0.8" opacity="0.4"/>
          ${historyCurves}
          ${currentCurve ? (isExecuted
            ? `<path d="${currentCurve}" fill="none" stroke="var(--color-accent)" stroke-width="2.2" />`
            : `<path d="${currentCurve}" fill="none" stroke="var(--color-accent)" stroke-width="1.8" stroke-dasharray="4 3" opacity="0.5" />`) : ''}
        </svg>
        <span style="position:absolute; top:4px; left:8px; font-size:9px; font-family:var(--font-mono, monospace); color:var(--color-text-dim);">
          ${isExecuted ? `Measured Response • Point #${d.currentStep}` : `Target Reference Profile (Unmeasured) • Point #${d.currentStep}`}
        </span>
        <span style="position:absolute; bottom:4px; right:8px; font-size:9px; font-family:var(--font-mono, monospace); color:var(--color-text-dim);">20Hz — 20kHz Log</span>
      </div>

      <div class="operator-telemetry-metrics">
        <div style="font-size:9.5px; font-weight:800; color:var(--color-text-dim); text-transform:uppercase; letter-spacing:0.5px;">
          ${isExecuted ? 'Measured Metrology' : 'Expected Metrology (Pending)'}
        </div>
        <div style="display:flex; justify-content:space-between; font-size:11px; font-family:var(--font-mono, monospace);">
          <span style="color:var(--color-text-dim);">${t('audiolab.stage4Acquisition.operatorModal.peakLabel', 'Peak Level:')}</span>
          <span style="color:var(--color-text-main); font-weight:700;">
            ${isExecuted && d.telemetry && typeof d.telemetry.peakDbfs === 'number' ? d.telemetry.peakDbfs.toFixed(1) + ' dBFS' : '— (Pending)'}
          </span>
        </div>
        <div style="display:flex; justify-content:space-between; font-size:11px; font-family:var(--font-mono, monospace);">
          <span style="color:var(--color-text-dim);">${t('audiolab.stage4Acquisition.operatorModal.rmsLabel', 'RMS Level:')}</span>
          <span style="color:var(--color-text-main); font-weight:700;">
            ${isExecuted && d.telemetry && typeof d.telemetry.rmsDbfs === 'number' ? d.telemetry.rmsDbfs.toFixed(1) + ' dBFS' : '— (Pending)'}
          </span>
        </div>
        <div style="display:flex; justify-content:space-between; font-size:11px; font-family:var(--font-mono, monospace);">
          <span style="color:var(--color-text-dim);">${t('audiolab.common.status', 'Status')}:</span>
          <span style="color:${isCompleted ? 'var(--color-accent)' : (isInvalid ? 'var(--color-danger)' : 'var(--color-text-dim)')}; font-weight:700;">
            ${currentStatus}
          </span>
        </div>
      </div>
    </div>
  `;
}
