import { t } from '../../locales/i18nHelper.js';
import { escapeHtml } from './paramsHelpers.js';
import { hasStandardRecipe, getRecipeForTarget, getCompatiblePresetsForTarget, getCompatibleCategoriesForTarget } from '../stage3_data.js';

export function createModalContext({ initialConfig, targetInfo, isNewTest, onSave, onCancel }) {
  const config = JSON.parse(JSON.stringify(initialConfig || {}));
  if (!config.testName) config.testName = isNewTest ? 'Custom Profile' : 'Test Profile';
  if (!config.stimulusType) config.stimulusType = 'LogFarinaSweep';
  if (typeof config.burstDurationSec !== 'number') config.burstDurationSec = 1.0;
  if (!config.captureMode) config.captureMode = 'FIXED_TIME';
  if (!Array.isArray(config.controls)) config.controls = [];

  const compatiblePresets = getCompatiblePresetsForTarget(targetInfo);
  const compatibleCategories = getCompatibleCategoriesForTarget(targetInfo);
  const isStandard = !!(config.isStandard && (hasStandardRecipe(targetInfo) || compatiblePresets.some(p => !p.isUserRecipe)));
  const activeRecipe = getRecipeForTarget(targetInfo);
  const hardwareImage = config.hardwareImage || (targetInfo ? targetInfo.image : null) || (activeRecipe ? activeRecipe.hardwareImage : null);

  const overlay = document.createElement('div');
  overlay.className = 'soundid-modal-overlay test-config-modal-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');

  return {
    config, targetInfo, isNewTest, isStandard, hardwareImage,
    compatiblePresets, compatibleCategories, overlay, onSave, onCancel,
    showAllPresets: false, currentStep: !isStandard ? 3 : 1,
    render: null, dismiss: null
  };
}

export function renderModalShellHtml(ctx, estimate, stepBodyHtml) {
  const { config, isNewTest, isStandard, hardwareImage, currentStep } = ctx;

  return `
    <div class="test-config-modal-card">
      ${isStandard && hardwareImage ? `<div class="test-config-hardware-watermark" style="background-image: url('${hardwareImage}');"></div>` : ''}
      <div class="test-config-modal-header">
        <div style="display:flex; align-items:center; gap:12px;">
          <span style="font-size:13px; font-weight:800; letter-spacing:0.5px; text-transform:uppercase; color:var(--color-text-main);">
            ${isNewTest ? (isStandard ? t('audiolab.stage4Acquisition.wizard.titleAddStandard', '+ Add Standard Test Profile') : t('audiolab.stage4Acquisition.wizard.titleAddCustom', '+ Add Custom Test Profile')) : t('audiolab.stage4Acquisition.wizard.titleEditConfig', 'Edit Test Configuration')}
          </span>
          <span class="badge badge-accent badge-lg" style="font-family:var(--font-mono, monospace);">${escapeHtml(config.testName)}</span>
        </div>
        <button id="btnModalCloseConfig" type="button" class="btn btn-outline btn-circle btn-sm" title="${t('audiolab.stage4Acquisition.wizard.btnCancel', 'Cancel')}" style="display:inline-flex; align-items:center; justify-content:center;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      </div>

      <div style="padding:12px 22px 0 22px; position:relative; z-index:1;">
        <div class="stage3-wizard-stepper">
          <div class="wizard-step ${currentStep === 1 ? 'active' : (currentStep > 1 ? 'completed' : '')}" data-step="1"><span class="wizard-step-dot"></span><span class="wizard-step-label">${t('audiolab.stage4Acquisition.wizard.step1Label', 'Preset Configurations')}</span></div>
          <div class="wizard-step-line ${currentStep > 1 ? 'completed' : ''}"></div>
          <div class="wizard-step ${currentStep === 2 ? 'active' : (currentStep > 2 ? 'completed' : '')}" data-step="2"><span class="wizard-step-dot"></span><span class="wizard-step-label">${t('audiolab.stage4Acquisition.wizard.step2Label', 'Signal Burst &amp; Capture')}</span></div>
          <div class="wizard-step-line ${currentStep > 2 ? 'completed' : ''}"></div>
          <div class="wizard-step ${currentStep === 3 ? 'active' : (currentStep > 3 ? 'completed' : '')}" data-step="3"><span class="wizard-step-dot"></span><span class="wizard-step-label">${t('audiolab.stage4Acquisition.wizard.step3Label', 'Matrix Resolution')}</span></div>
          <div class="wizard-step-line ${currentStep > 3 ? 'completed' : ''}"></div>
          <div class="wizard-step ${currentStep === 4 ? 'active' : ''}" data-step="4"><span class="wizard-step-dot"></span><span class="wizard-step-label">${t('audiolab.stage4Acquisition.wizard.step4Label', 'Plan Estimate')}</span></div>
        </div>
      </div>

      <div class="test-config-modal-body">${stepBodyHtml}</div>

      <div class="test-config-modal-footer">
        <div><button id="btnModalCancel" type="button" class="btn btn-outline stage3-nav-btn">${t('audiolab.stage4Acquisition.wizard.btnCancel', 'Cancel')}</button></div>
        <div class="stage3-wizard-footer-right">
          <button id="btnWizardBack" type="button" class="btn btn-outline stage3-nav-btn" ${currentStep === 1 ? 'disabled' : ''} style="min-width:100px;">${t('audiolab.stage4Acquisition.wizard.btnBack', 'Back')}</button>
          ${currentStep < 4 ? `<button id="btnWizardNext" type="button" class="btn btn-primary stage3-nav-btn" ${(currentStep === 3 && estimate.exceedsLimit) ? 'disabled style="min-width:120px; opacity:0.45; cursor:not-allowed;" title="Total combinations exceed limit of 64"' : 'style="min-width:120px;"'}>${t('audiolab.stage4Acquisition.wizard.btnNext', 'Next →')}</button>`
          : `<button id="btnWizardApply" type="button" class="btn btn-primary stage3-nav-btn" ${estimate.exceedsLimit ? 'disabled style="min-width:210px; opacity:0.45; cursor:not-allowed;" title="Total combinations exceed limit of 64"' : 'style="min-width:210px;"'}>${t('audiolab.stage4Acquisition.wizard.btnApply', 'Add to Session Plan →')}</button>`}
        </div>
      </div>
    </div>
  `;
}
