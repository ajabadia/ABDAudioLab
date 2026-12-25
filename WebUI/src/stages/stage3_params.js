/**
 * Stage 3A: Test Parameterization & Matrix Design
 */

import { calculatePlanEstimate } from './stage3_data.js';
import { createModalContext, renderModalShellHtml } from './stage3Params/paramsModalShell.js';
import { renderStep1Html, renderStep2Html } from './stage3Params/paramsSteps.js';
import { renderStep4Html } from './stage3Params/paramsStep4.js';
import { renderStep3Html } from './stage3Params/paramsMatrixRow.js';
import { bindWizardNavEvents, bindStep1And2Events } from './stage3Params/paramsEvents.js';
import { bindStep3Events } from './stage3Params/paramsMatrixEvents.js';

export function openTestConfigModal({
  initialConfig = {},
  targetInfo = null,
  isNewTest = false,
  onSave = () => {},
  onCancel = () => {}
}) {
  const ctx = createModalContext({ initialConfig, targetInfo, isNewTest, onSave, onCancel });
  const { overlay } = ctx;

  const onPluginParamsReceived = (data) => {
    if (data && Array.isArray(data.parameters) && data.parameters.length > 0) {
      if (targetInfo) targetInfo.parameters = data.parameters;
      ctx.render();
    }
  };
  if (typeof window !== 'undefined' && window.__JUCE__?.backend) {
    window.__JUCE__.backend.addEventListener('pluginParameters', onPluginParamsReceived);
    if (targetInfo?.isPlugin && (!targetInfo.parameters || targetInfo.parameters.length === 0)) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'getPluginParameters' });
    }
  }

  const onKeyDown = (e) => { if (e.key === 'Escape') { ctx.dismiss(); onCancel(); } };

  ctx.dismiss = () => {
    window.removeEventListener('keydown', onKeyDown);
    if (typeof window !== 'undefined' && window.__JUCE__?.backend) {
      window.__JUCE__.backend.removeEventListener('pluginParameters', onPluginParamsReceived);
    }
    overlay.classList.remove('active');
    setTimeout(() => { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); }, 220);
  };

  ctx.render = () => {
    const estimate = calculatePlanEstimate(ctx.config.controls, ctx.config.burstDurationSec, ctx.config.isManual);
    const stepBody = ctx.currentStep === 1 ? renderStep1Html(ctx)
      : ctx.currentStep === 2 ? renderStep2Html(ctx)
      : ctx.currentStep === 3 ? renderStep3Html(ctx, estimate)
      : renderStep4Html(ctx, estimate);
    overlay.innerHTML = renderModalShellHtml(ctx, estimate, stepBody);
    bindWizardNavEvents(ctx);
    bindStep1And2Events(ctx);
    bindStep3Events(ctx);
  };

  overlay.addEventListener('click', (e) => { if (e.target === overlay) { ctx.dismiss(); onCancel(); } });
  window.addEventListener('keydown', onKeyDown);
  const existing = document.querySelector('.test-config-modal-overlay');
  if (existing?.parentNode) existing.parentNode.removeChild(existing);
  document.body.appendChild(overlay);
  ctx.render();
  overlay.classList.add('active');
  requestAnimationFrame(() => overlay.classList.add('active'));
}

export function renderStage3Params(container, testConfig, onConfigChanged, onContinueToRun, targetInfo = null) {
  openTestConfigModal({
    initialConfig: testConfig, targetInfo, isNewTest: false,
    onSave: (saved) => { onConfigChanged?.(saved, true); onContinueToRun?.(saved); },
    onCancel: () => { onContinueToRun?.(testConfig); }
  });
}
