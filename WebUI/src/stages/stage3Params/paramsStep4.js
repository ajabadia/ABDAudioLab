import { STIMULUS_TYPES } from '../stage3_data.js';
import { t } from '../../locales/i18nHelper.js';
import { getWizardArtImg, escapeHtml } from './paramsHelpers.js';

export function renderStep4Html(ctx, estimate) {
  const { config } = ctx;
  return `
    <div class="stage3-wizard-body">
      <div class="stage3-param-card">
        <div style="display:flex; align-items:center; gap:10px;">
          <span class="badge badge-accent badge-square">4</span>
          <div>
            <span class="stage3-section-title">${t('audiolab.stage4Acquisition.wizard.section4Title', 'PLAN ESTIMATION &amp; EXECUTION REVIEW')}</span>
            <span class="stage3-section-sub">${t('audiolab.stage4Acquisition.wizard.section4Sub', 'Verify states, estimated duration, and acquisition mode')}</span>
          </div>
        </div>

        <div style="display:flex; flex-direction:column; gap:10px; margin-top:8px;">
          <div style="padding:12px 14px; border-radius:var(--radius-md); background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); display:flex; justify-content:space-between; align-items:center;">
            <div>
              <strong style="font-size:12px; color:var(--color-text-main); display:block;">${t('audiolab.stage4Acquisition.wizard.lblTargetTypology', 'Target &amp; Typology')}</strong>
              <span style="font-size:11px; color:var(--color-text-dim);">${escapeHtml(config.testName)} &bull; ${config.typologyId || 'Generic'}</span>
            </div>
            <span class="badge badge-success badge-xs">${t('audiolab.stage4Acquisition.wizard.badgeVerified', 'VERIFIED')}</span>
          </div>

          <div style="padding:12px 14px; border-radius:var(--radius-md); background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); display:flex; justify-content:space-between; align-items:center;">
            <div>
              <strong style="font-size:12px; color:var(--color-text-main); display:block;">${t('audiolab.stage4Acquisition.wizard.lblStimulusDuration', 'Excitation Stimulus &amp; Duration')}</strong>
              <span style="font-size:11px; color:var(--color-text-dim);">${config.burstDurationSec.toFixed(2)} sec / point &bull; ${(STIMULUS_TYPES.find(s => s.id === config.stimulusType) || STIMULUS_TYPES[0]).label}</span>
            </div>
            <span class="badge badge-info badge-xs">${config.captureMode === 'ADAPTIVE_ENVELOPE' ? t('audiolab.stage4Acquisition.wizard.badgeAdaptive', 'ADAPTIVE') : t('audiolab.stage4Acquisition.wizard.badgeFixed', 'FIXED')}</span>
          </div>

          ${estimate.exceedsLimit ? `
            <div style="padding:12px 14px; border-radius:var(--radius-md); background:rgba(var(--color-danger-rgb), 0.12); border:1px solid var(--color-danger); display:flex; align-items:center; gap:10px;">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--color-danger)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
              <div style="font-size:11.5px; color:var(--color-danger); font-weight:600;">
                ${t('audiolab.stage4Acquisition.wizard.planLimitWarning', '[!] El límite máximo soportado es de {max} combinaciones por perfil ({states} calculadas).').replace('{max}', estimate.maxLimit).replace('{states}', estimate.states)}
              </div>
            </div>
          ` : ''}

          <div style="padding:12px 14px; border-radius:var(--radius-md); background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); display:flex; justify-content:space-between; align-items:center;">
            <div>
              <strong style="font-size:12px; color:var(--color-text-main); display:block;">${t('audiolab.stage4Acquisition.wizard.lblPermutations', 'Matrix Permutations')}</strong>
              <span style="font-size:11px; color:var(--color-text-dim);">${estimate.states} states across ${config.controls.length} controls</span>
            </div>
            <span class="badge ${estimate.exceedsLimit ? 'badge-danger' : 'badge-warning'} badge-xs">${estimate.exceedsLimit ? t('audiolab.stage4Acquisition.wizard.badgeExceeded', 'EXCEEDED') : (estimate.isManual ? t('audiolab.stage4Acquisition.wizard.badgeManual', 'MANUAL') : t('audiolab.stage4Acquisition.wizard.badgeAuto', 'AUTOMATED'))}</span>
          </div>
        </div>
      </div>

      <div class="stage3-wizard-art-card">
        <img src="${getWizardArtImg(4)}" alt="Plan Orchestration &amp; Estimation" class="wizard-art-img-full" onerror="this.src='wizard/art4_white.webp'" />
        <div class="wizard-art-gradient-overlay"></div>
        <div class="wizard-art-content-bottom">
          <div style="font-size:9.5px; font-weight:800; text-transform:uppercase; letter-spacing:0.8px; color:var(--color-accent); margin-bottom:2px;">
            ${t('audiolab.stage4Acquisition.wizard.art4TotalTime', 'Total Estimated Time')}
          </div>
          <div style="font-size:24px; font-weight:800; color:var(--color-accent); font-family:var(--font-mono, monospace); margin-bottom:2px;">
            ~${estimate.durationStr}
          </div>
          <div class="wizard-art-title">${t('audiolab.stage4Acquisition.wizard.art4States', '{states} measurement states').replace('{states}', estimate.states)}</div>
          <div class="wizard-art-sub">${estimate.isManual ? t('audiolab.stage4Acquisition.wizard.art4ManualNote', 'Manual operator adjustment required during testing') : t('audiolab.stage4Acquisition.wizard.art4AutoNote', 'Fully automated continuous acquisition')}</div>
        </div>
      </div>
    </div>
  `;
}
