import { renderOperatorCardsContainer } from '../../components/hardwareControls.js';
import { t } from '../../locales/i18nHelper.js';
import { buildControlStepsForPoint } from './classicQueue.js';

export function renderInspector(ctx) {
  const { selectedPoint, suiteQueue, selectedParamIndex } = ctx;
  if (!selectedPoint) return '';
  const test = suiteQueue[selectedPoint.testIndex];
  if (!test || !test.points) return '';
  const pt = test.points[selectedPoint.pointIndex];
  if (!pt) return '';

  const steps = buildControlStepsForPoint(test, pt);
  const testDisplayName = test.recipeName || test.title || 'Parameter Profile';
  const promptMsg = t('audiolab.stage4Acquisition.classic.inspectorTitle', 'INSPECTOR: {name}').replace('{name}', testDisplayName) + ` • Point #${pt.index}/${pt.total} (${pt.posPct.toFixed(1)}%)`;

  return `
    <div style="padding:10px 16px; display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--color-panel-border); background:var(--color-panel-surface-elevated);">
      <div style="font-size:12px; font-weight:800; color:var(--color-text-main); text-transform:uppercase; letter-spacing:0.5px;">
        ${t('audiolab.stage4Acquisition.classic.inspectorTitle', 'INSPECTOR: {name}').replace('{name}', testDisplayName)}
      </div>
      <div style="font-size:11px; font-weight:800; color:var(--color-accent); text-transform:uppercase; letter-spacing:0.5px;">
        ${t('audiolab.stage4Acquisition.classic.inspectorPoint', 'POINT {index} / {total}').replace('{index}', pt.index).replace('{total}', pt.total)}
      </div>
    </div>

    <div id="inspectorCardsMount" style="background:var(--color-panel-surface);">
      ${renderOperatorCardsContainer(steps, promptMsg, selectedParamIndex, 'inspectorCardsContainer')}
    </div>

    <div style="padding:8px 16px; display:flex; justify-content:space-between; align-items:center; border-top:1px solid var(--color-panel-border); background:var(--color-panel-surface-elevated); gap:12px; flex-wrap:wrap;">
      <div style="font-size:11px; color:var(--color-text-dim); display:flex; align-items:center; gap:8px;">
        ${pt.status === 'IN_PROGRESS' ? '<span class="pulse" style="display:inline-block; width:7px; height:7px; border-radius:50%; background:var(--color-accent);"></span>' : ''}
        <span>Punto #${pt.index}/${pt.total} (${pt.posPct.toFixed(1)}%) &mdash; ${testDisplayName}</span>
      </div>
      <div style="display:flex; align-items:center; gap:8px;">
        ${pt.status === 'IN_PROGRESS' ? `
          <button id="btnOperatorStepBack" type="button" class="btn btn-outline btn-sm" ${pt.index <= 1 ? 'disabled' : ''} title="Step back to previous measurement point">
            ${t('audiolab.stage4Acquisition.classic.inspectorStepBack', '< Step Back')}
          </button>
          <button id="btnOperatorRepeat" type="button" class="btn btn-outline btn-sm" title="Re-measure current parameter state">
            ${t('audiolab.stage4Acquisition.classic.inspectorRepeat', '↻ Repeat Step')}
          </button>
          <button id="btnOperatorAccept" type="button" class="btn btn-primary btn-sm pulse" style="background:var(--color-accent); font-weight:700;" title="Accept control positions and acquire Farina sweep [Spacebar]">
            ${t('audiolab.stage4Acquisition.classic.inspectorAccept', 'Accept Step [Space] →')}
          </button>
        ` : ''}
        ${pt.status === 'COMPLETED' ? `
          <button id="btnPlayTakeAudio" type="button" class="btn btn-primary btn-sm" style="background:var(--color-accent); font-weight:700;" title="Listen to real audio recorded for Point #${pt.index}">
            ${t('audiolab.stage4Acquisition.classic.inspectorListenTake', 'Listen Take Audio (#{index})').replace('{index}', pt.index)}
          </button>
        ` : ''}
        <button id="btnCloseInspector" type="button" class="btn btn-outline btn-sm">
          ${t('audiolab.stage4Acquisition.classic.inspectorClose', 'Close Inspector')}
        </button>
      </div>
    </div>
  `;
}
