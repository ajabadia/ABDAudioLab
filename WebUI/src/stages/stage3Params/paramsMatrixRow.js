import { t } from '../../locales/i18nHelper.js';
import { getWizardArtImg } from './paramsHelpers.js';
import { renderControlRow } from './paramsControlRow.js';

export function renderStep3Html(ctx, estimate) {
  const { config } = ctx;
  return `
    <div class="stage3-wizard-body">
      <div class="stage3-param-card">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div style="display:flex; align-items:center; gap:10px;">
            <span class="badge badge-accent badge-square">3</span>
            <div>
              <span class="stage3-section-title">${t('audiolab.stage4Acquisition.wizard.section3Title', 'MEASUREMENT MATRIX RESOLUTION (SET STEPS PER CONTROL)')}</span>
              <span class="stage3-section-sub">${t('audiolab.stage4Acquisition.wizard.section3Sub', 'Step resolution per control widget &amp; hardware/plugin protocol binding')}</span>
            </div>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <button id="btnClearMatrixControls" type="button" class="btn btn-outline btn-sm" style="color:var(--color-text-dim);" title="Clear all parameters to start completely blank">
              ${t('audiolab.stage4Acquisition.wizard.btnClearBlank', 'Clear All (Blank)')}
            </button>
            <button id="btnAddParamRow" type="button" class="btn btn-accent btn-sm">
              ${t('audiolab.stage4Acquisition.wizard.btnAddParam', '+ Add Parameter')}
            </button>
          </div>
        </div>

        <div style="border:1px solid var(--color-panel-border); border-radius:var(--radius-md); overflow:hidden; background:var(--color-bg-base);">
          <div style="display:grid; grid-template-columns: 28px 1fr auto minmax(150px, 215px) 32px; background:var(--color-panel-surface-elevated); padding:8px 12px; font-size:10px; font-weight:700; color:var(--color-text-dim); text-transform:uppercase; letter-spacing:0.5px; border-bottom:1px solid var(--color-panel-border); gap:8px; align-items:center;">
            <span>${t('audiolab.stage4Acquisition.wizard.colIcon', 'Icon')}</span>
            <span>${t('audiolab.stage4Acquisition.wizard.colParam', 'Parameter')}</span>
            <span>${t('audiolab.stage4Acquisition.wizard.colBinding', 'Binding')}</span>
            <span>${t('audiolab.stage4Acquisition.wizard.colSteps', 'Step Resolution')}</span>
            <span style="text-align:right;">${t('audiolab.stage4Acquisition.wizard.colAdv', 'Adv.')}</span>
          </div>

          <div id="matrixTableRows">
            ${config.controls.length === 0 ? `
              <div style="padding:32px 16px; text-align:center; color:var(--color-text-dim); font-size:12px;">
                ${t('audiolab.stage4Acquisition.wizard.matrixBlankDesc', 'Parameter matrix is blank (0 states).<br />Click <strong>+ Add Parameter</strong> to bind a manual control, MIDI CC or VST3.')}
              </div>
            ` : config.controls.map((ctrl, idx) => renderControlRow(ctrl, idx, ctx)).join('')}
          </div>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 14px; background:${estimate.exceedsLimit ? 'rgba(var(--color-danger-rgb), 0.12)' : 'var(--color-panel-surface-elevated)'}; border:1px solid ${estimate.exceedsLimit ? 'var(--color-danger)' : 'var(--color-panel-border)'}; border-radius:var(--radius-md); margin-top:8px;">
          <div>
            <div style="display:flex; align-items:center; gap:8px; margin-bottom:3px;">
              <span class="badge ${estimate.exceedsLimit ? 'badge-danger' : 'badge-accent'} badge-sm">${estimate.exceedsLimit ? t('audiolab.stage4Acquisition.wizard.limitExceededBadge', 'LÍMITE EXCEDIDO') : t('audiolab.stage4Acquisition.wizard.planEstimateBadge', 'PLAN ESTIMATE')}</span>
              <span style="font-size:11.5px; font-weight:700; color:${estimate.exceedsLimit ? 'var(--color-danger)' : 'var(--color-text-main)'}; font-family:var(--font-mono, monospace);">
                ${t('audiolab.stage4Acquisition.wizard.planEstimateDesc', '{states} measurement states ({formula})').replace('{states}', estimate.states).replace('{formula}', estimate.formula)}
              </span>
            </div>
            <div style="font-size:10.5px; font-weight:600; color:${estimate.exceedsLimit ? 'var(--color-danger)' : (estimate.isManual ? 'var(--color-warning)' : 'var(--color-accent)')};">
              ${estimate.exceedsLimit
                ? t('audiolab.stage4Acquisition.wizard.planLimitWarning', '[!] El límite máximo soportado es de {max} combinaciones por perfil ({states} calculadas).').replace('{max}', estimate.maxLimit).replace('{states}', estimate.states)
                : (estimate.isManual ? t('audiolab.stage4Acquisition.wizard.planManualDesc', '✓ Manual profiling • {adjustments} control adjustments').replace('{adjustments}', estimate.states + config.controls.length) : t('audiolab.stage4Acquisition.wizard.planAutoDesc', '✓ Fully automated profiling. No manual adjustments required.'))}
            </div>
          </div>
          <div style="text-align:right;">
            <span style="font-size:10px; font-weight:700; color:var(--color-text-dim); text-transform:uppercase; display:block;">${t('audiolab.stage4Acquisition.wizard.estimatedTimeLabel', 'Estimated Time:')}</span>
            <span style="font-size:12.5px; font-weight:800; color:${estimate.exceedsLimit ? 'var(--color-danger)' : 'var(--color-accent)'}; font-family:var(--font-mono, monospace);">~${estimate.durationStr}</span>
          </div>
        </div>
      </div>

      <div class="stage3-wizard-art-card">
        <img src="${getWizardArtImg(3)}" alt="Multidimensional Parameter Grid" class="wizard-art-img-full" onerror="this.src='wizard/art3_white.webp'" />
        <div class="wizard-art-gradient-overlay"></div>
        <div class="wizard-art-content-bottom">
          <div class="wizard-art-title">${t('audiolab.stage4Acquisition.wizard.art3Title', 'Multidimensional Parameter Grid')}</div>
          <div class="wizard-art-sub">${t('audiolab.stage4Acquisition.wizard.art3Sub', '{states} discrete physical measurement points across {controls} controls ({formula}).').replace('{states}', estimate.states).replace('{controls}', config.controls.length).replace('{formula}', estimate.formula)}</div>
        </div>
      </div>
    </div>
  `;
}
