import { t } from '../../locales/i18nHelper.js';
import { ICONS } from './classicIcons.js';

export function renderQueueItem(ctx, item, tIdx) {
  const { suiteQueue, activeTestIndex, selectedPoint } = ctx;
  const isExpanded = !!item.isExpanded;
  const completedPts = item.points ? item.points.filter(p => p.status === 'COMPLETED').length : 0;
  const pct = item.totalPoints > 0 ? Math.round((completedPts / item.totalPoints) * 100) : 0;
  const isActive = tIdx === activeTestIndex;

  return `
    <div class="stage3-queue-item ${isActive ? 'is-active-task' : ''}" style="border-bottom:1px solid var(--color-panel-border); background:${isActive ? 'var(--color-panel-surface-elevated)' : 'var(--color-bg-base)'}; ${isActive ? 'border-left: 3px solid var(--color-accent);' : ''} transition:background var(--transition-fast, 0.15s ease);">
      <div class="stage3-queue-item-header" data-act="select-test" data-tidx="${tIdx}" style="cursor:pointer;" title="Click to view and inspect this measurement test">
        <div class="stage3-queue-item-left">
          ${item.isPinned ? `
            <span class="badge badge-neutral badge-xs">PIN</span>
          ` : `
            <button type="button" data-act="move-up" data-tidx="${tIdx}" class="btn btn-ghost btn-xs" style="padding:0 2px;" ${tIdx <= 1 ? 'disabled' : ''}>▲</button>
            <button type="button" data-act="move-down" data-tidx="${tIdx}" class="btn btn-ghost btn-xs" style="padding:0 2px;" ${tIdx === suiteQueue.length - 1 ? 'disabled' : ''}>▼</button>
          `}

          <span class="badge badge-info badge-sm">${item.badgeText || 'TEST'}</span>

          <button type="button" data-act="toggle-expand" data-tidx="${tIdx}" class="btn btn-ghost btn-xs" style="padding:0 2px;">
            ${isExpanded ? '▼' : '&gt;'}
          </button>

          <span style="font-size:11.5px; font-weight:700; color:var(--color-text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0;">
            ${item.title}
          </span>

          <span class="stage3-queue-item-desc" style="font-size:10.5px; color:var(--color-text-dim); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0;">
            &mdash; ${item.description}
          </span>
        </div>

        <div class="stage3-queue-item-actions">
          <span class="badge ${item.status === 'COMPLETED' ? 'badge-accent' : (item.status === 'RUNNING' || item.status === 'IN_PROGRESS' ? 'badge-warning pulse' : 'badge-neutral')} badge-sm">
            ${item.status}
          </span>

          <button type="button" data-act="repeat-test" data-tidx="${tIdx}" class="btn btn-ghost btn-xs" style="color:var(--color-info);" title="Repeat Test Battery">${ICONS.refresh}</button>
          ${!item.isPinned ? `
            <button type="button" data-act="edit-test" data-tidx="${tIdx}" class="btn btn-ghost btn-xs" title="Edit Parameters">${ICONS.edit}</button>
            <button type="button" data-act="duplicate-test" data-tidx="${tIdx}" class="btn btn-ghost btn-xs" title="Duplicate Test">${ICONS.copy}</button>
          ` : ''}
          <button type="button" data-act="delete-test" data-tidx="${tIdx}" class="btn btn-ghost btn-xs" style="color:var(--color-danger);" title="Delete Test">${ICONS.trash}</button>
        </div>
      </div>

      <div class="stage3-points-matrix-container" style="display:${isExpanded ? 'flex' : 'none'};">
        <div class="stage3-points-matrix-toolbar">
          <div style="display:flex; align-items:center; gap:8px;">
            <span style="font-weight:700; color:var(--color-text-main);">${t('audiolab.stage4Acquisition.classic.takesProgress', 'Takes Progress:')}</span>
            <span style="font-family:var(--font-mono, monospace); font-weight:700; color:var(--color-accent);">${completedPts} / ${item.totalPoints}</span>
            <span style="color:var(--color-text-dim); font-size:10.5px;">(${pct}%)</span>
          </div>

          <div style="display:flex; align-items:center; gap:6px;">
            <button type="button" data-act="select-all-pts" data-tidx="${tIdx}" class="btn btn-ghost btn-xs" title="${t('audiolab.stage4Acquisition.classic.btnSelectAllTooltip', 'Select all points in this battery')}">${t('audiolab.stage4Acquisition.classic.btnSelectAll', 'Select All')}</button>
            <button type="button" data-act="deselect-all-pts" data-tidx="${tIdx}" class="btn btn-ghost btn-xs" title="${t('audiolab.stage4Acquisition.classic.btnClearSelectionTooltip', 'Deselect all points')}">${t('audiolab.stage4Acquisition.classic.btnClearSelection', 'Clear')}</button>
            <button type="button" data-act="remix-selected-pts" data-tidx="${tIdx}" class="btn btn-outline btn-xs" ${item.points && item.points.some(p => p.isSelected) ? '' : 'disabled'} title="${t('audiolab.stage4Acquisition.classic.btnReMeasureSelectedTooltip', 'Re-measure selected points')}">
              ${t('audiolab.stage4Acquisition.classic.btnReMeasureSelected', '↻ Re-Measure Selected')}
            </button>
            <button type="button" data-act="reset-all-pts" data-tidx="${tIdx}" class="btn btn-ghost btn-xs" style="color:var(--color-danger);" title="${t('audiolab.stage4Acquisition.classic.btnResetAllPtsTooltip', 'Reset all points to queued status')}">
              ${t('audiolab.stage4Acquisition.classic.btnResetAllPts', 'Reset All')}
            </button>
          </div>
        </div>

        <div class="stage3-points-matrix-grid">
          ${item.points ? item.points.map((pt, pIdx) => {
            const isPtActive = pt.status === 'IN_PROGRESS' || pt.status === 'RUNNING';
            const isPtDone = pt.status === 'COMPLETED';
            const isPtInvalid = pt.status === 'INVALID';
            const isSelected = !!pt.isSelected;
            const isInspected = selectedPoint && selectedPoint.testIndex === tIdx && selectedPoint.pointIndex === pIdx;

            let statusClass = 'is-queued';
            let badgeText = `${pt.posPct}%`;
            let iconSymbol = '';
            if (isPtDone) {
              statusClass = 'is-completed';
              badgeText = t('audiolab.stage4Acquisition.classic.pointBadgeOk', 'OK');
              iconSymbol = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
            } else if (isPtActive) {
              statusClass = 'is-running pulse';
              badgeText = t('audiolab.stage4Acquisition.classic.pointBadgeRun', 'RUN');
              iconSymbol = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="6"></circle></svg>`;
            } else if (isPtInvalid) {
              statusClass = 'is-invalid';
              badgeText = t('audiolab.stage4Acquisition.classic.pointBadgeRetake', 'RETAKE');
              iconSymbol = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`;
            }

            const pointTooltip = t('audiolab.stage4Acquisition.classic.pointTitleTooltip', 'Point #{index} ({pos}% Pos) • Status: {status} • Click to inspect • Shift+Click to toggle select')
              .replace('{index}', pt.index).replace('{pos}', pt.posPct).replace('{status}', pt.status);

            return `
              <div class="stage3-point-pill ${statusClass} ${isSelected ? 'is-selected' : ''} ${isInspected ? 'is-active-point' : ''}" data-act="view-pt" data-tidx="${tIdx}" data-pidx="${pIdx}" title="${pointTooltip}">
                <div class="pt-num">${iconSymbol}${pt.index}</div>
                <div class="pt-badge" style="display:flex; align-items:center; justify-content:center; gap:2px;">
                  <span>${badgeText}</span>
                  ${isPtDone ? `<button type="button" data-act="play-pt-audio" data-tidx="${tIdx}" data-pidx="${pIdx}" class="btn btn-ghost btn-xs" style="padding:0 2px; font-size:9px; line-height:1; color:var(--color-accent);" title="${t('audiolab.stage4Acquisition.classic.listenWavTakeTooltip', 'Listen to recorded WAV take')}">${ICONS.play}</button>` : ''}
                </div>
              </div>
            `;
          }).join('') : ''}
        </div>
      </div>
    </div>
  `;
}

export function buildControlStepsForPoint(test, pt) {
  if (!test || !pt) return [];
  if (!test.controls || test.controls.length === 0) {
    return [{
      paramName: 'PARAMETER 1',
      controlType: 'Knob',
      normalizedValue: (pt.posPct || 50) / 100.0,
      minNormalized: 0.0,
      maxNormalized: 1.0,
      steps: pt.total || 1,
      totalSteps: pt.total || 1,
      stepIndex: Math.max(0, (pt.index || 1) - 1),
      protocol: 'MANUAL'
    }];
  }

  const pointIdx = Math.max(0, (pt.index || 1) - 1);
  let divisor = 1;
  return test.controls.map((c, i) => {
    const sCount = Math.max(1, parseInt(c.steps || c.defaultSteps, 10) || 1);
    const stepIdx = Math.floor(pointIdx / divisor) % sCount;
    divisor *= sCount;

    const normFraction = sCount > 1 ? (stepIdx / (sCount - 1)) : 0.5;
    const minN = typeof c.minPct === 'number' ? c.minPct / 100.0 : 0.0;
    const maxN = typeof c.maxPct === 'number' ? c.maxPct / 100.0 : 1.0;
    const normVal = minN + normFraction * (maxN - minN);
    const proto = c.controlMethod || c.protocol || (typeof c.paramIndex !== 'undefined' ? 'VST_PARAM' : (typeof c.cc !== 'undefined' ? 'MIDI_CC' : 'MANUAL'));

    return {
      paramName: c.name || `Control ${i + 1}`,
      controlType: c.type || 'Knob',
      normalizedValue: Math.max(0, Math.min(1, normVal)),
      minNormalized: minN,
      maxNormalized: maxN,
      steps: sCount,
      totalSteps: sCount,
      stepIndex: stepIdx,
      protocol: proto,
      paramIndex: typeof c.paramIndex !== 'undefined' ? c.paramIndex : i,
      cc: typeof c.cc !== 'undefined' ? c.cc : (74 + i),
      nrpn: c.nrpn,
      sysex: c.sysex,
      unit: c.unit || '%'
    };
  });
}
