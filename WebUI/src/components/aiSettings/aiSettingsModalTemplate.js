/**
 * Modal shell HTML builder for AiSettingsModal.
 */

import { escapeHtml } from './aiSettingsHelpers.js';

export function buildAiSettingsModalHtml(ctx, tabContentHtml) {
  const tr = (k, fb, vars) => ctx.tr(k, fb, vars);
  return `
    <div class="ai-settings-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="ai-settings-modal-title-text">
      <div class="ai-settings-modal-header">
        <h2 class="ai-settings-modal-title" id="ai-settings-modal-title-text">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M4.93 19.07l14.14-14.14"/>
          </svg>
          ${escapeHtml(tr('audiolab.aiSettings.modalTitle', 'Ajustes del Laboratorio y Motor IA'))}
        </h2>
        <button type="button" class="btn btn-outline btn-sm" id="btn-close-ai-settings" aria-label="${escapeHtml(tr('audiolab.common.close', 'CERRAR'))}" style="padding:4px 8px; font-weight:700;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      </div>
      <div class="ai-settings-tabs-bar" role="tablist">
        <button type="button" role="tab" aria-selected="${ctx.activeTab === 'general' ? 'true' : 'false'}" class="ai-settings-tab-btn ${ctx.activeTab === 'general' ? 'active' : ''}" data-tab="general">${escapeHtml(tr('audiolab.aiSettings.tabGeneral', 'General'))}</button>
        <button type="button" role="tab" aria-selected="${ctx.activeTab === 'ai' ? 'true' : 'false'}" class="ai-settings-tab-btn ${ctx.activeTab === 'ai' ? 'active' : ''}" data-tab="ai">${escapeHtml(tr('audiolab.aiSettings.tabUnifiedAi', 'Motor IA y Modelos Compartidos'))}</button>
      </div>
      <div class="ai-settings-modal-body" id="ai-settings-body">${tabContentHtml}</div>
      <div class="ai-settings-modal-footer">
        <button type="button" class="btn btn-outline btn-sm" id="btn-cancel-ai-settings">${escapeHtml(tr('audiolab.common.close', 'CERRAR'))}</button>
        <button type="button" class="btn btn-accent btn-sm" id="btn-save-ai-settings">${escapeHtml(tr('audiolab.common.save', 'GUARDAR'))}</button>
      </div>
    </div>
  `;
}
