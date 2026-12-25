/**
 * Core AiSettingsModal class orchestrating modal lifecycle and tab views.
 */

import { loadLabAiConfig, saveLabAiConfig } from '../../ai/labAiConfig.js';
import { translateKey } from './aiSettingsHelpers.js';
import { buildAiSettingsModalHtml } from './aiSettingsModalTemplate.js';
import { renderGovernedPathsHtml, renderGeneralTab } from './generalTabView.js';
import { setupGeneralListeners, setupGovernedPathListeners } from './generalTabListeners.js';
import { handlePythonEnvResult } from './pythonEnvCard.js';
import { mountUnifiedAiPanelIfActive } from './aiPanelMount.js';

export class AiSettingsModal {
  constructor(appContext = {}) {
    this.appContext = appContext;
    this.config = loadLabAiConfig();
    this.activeTab = 'ai';
    this.activeAiSubTab = 'tasks';
    this.modalEl = null;
    this.unifiedPanelInstance = null;
    this.modelStoreBridgeInstance = null;
    this.lastPythonEnvResult = null;
    this.labDataPaths = typeof appContext.getLabDataPaths === 'function' ? (appContext.getLabDataPaths() || null) : null;
    this.sharedModelsStatus = typeof appContext.getSharedModelsStatus === 'function' ? (appContext.getSharedModelsStatus() || null) : null;

    this.boundPythonEnvHandler = (e) => {
      this.lastPythonEnvResult = e?.detail || null;
      handlePythonEnvResult(this.modalEl, (k, fb, vars) => this.tr(k, fb, vars), this.lastPythonEnvResult);
    };
    this.boundLabPathsHandler = (e) => {
      if (e?.detail) { this.labDataPaths = e.detail; this.refreshGovernedPathsView(); }
    };
    this.boundSharedModelsHandler = (e) => {
      if (e?.detail?.workdir) { this.sharedModelsStatus = e.detail; this.refreshGovernedPathsView(); }
    };
    this.boundKeyDownHandler = (e) => { if (e.key === 'Escape' && this.isOpen()) this.close(); };

    if (typeof window !== 'undefined') {
      window.addEventListener('pythonMlEnvironmentResult', this.boundPythonEnvHandler);
      window.addEventListener('labDataPathsUpdated', this.boundLabPathsHandler);
      window.addEventListener('sharedModelsStatusResult', this.boundSharedModelsHandler);
    }
  }

  tr(key, fallback = '', vars = null) {
    return translateKey(this.appContext?.i18n, key, fallback, vars);
  }

  isOpen() {
    return Boolean(this.modalEl && this.modalEl.parentNode);
  }

  refreshLocale(nextLocale = null) {
    if (!this.isOpen()) return;
    const focused = typeof document !== 'undefined' ? document.activeElement : null;
    const focusName = focused?.getAttribute?.('name');
    const focusVal = focused?.getAttribute?.('value');
    const focusId = focused?.id || '';
    this.render(nextLocale);
    if (this.modalEl) {
      const toFocus = (focusName && focusVal)
        ? this.modalEl.querySelector(`input[name="${focusName}"][value="${focusVal}"]`)
        : (focusId ? this.modalEl.querySelector(`#${focusId}`) : null);
      toFocus?.focus?.();
    }
  }

  requestLatestPaths() {
    if (typeof this.appContext?.getLabDataPaths === 'function') {
      const cached = this.appContext.getLabDataPaths();
      if (cached) this.labDataPaths = cached;
    }
    if (typeof this.appContext?.getSharedModelsStatus === 'function') {
      const cachedModels = this.appContext.getSharedModelsStatus();
      if (cachedModels) this.sharedModelsStatus = cachedModels;
    }
    const backend = typeof window !== 'undefined' ? window.__JUCE__?.backend : null;
    if (backend) {
      backend.emitEvent('nativeEvent', { action: 'getLabDataPaths' });
      if (!this.sharedModelsStatus?.workdir?.models_root) {
        backend.emitEvent('nativeEvent', { action: 'getSharedModelsStatus', appId: 'abdaudiolab' });
      }
    }
  }

  open(initialTab = 'ai-matrix') {
    if (initialTab === 'general') {
      this.activeTab = 'general';
    } else {
      this.activeTab = 'ai';
      const subTabs = { 'ai-providers': 'local-llm', 'local-llm': 'local-llm', 'cloud-byok': 'cloud-byok', 'local-models': 'local-models' };
      this.activeAiSubTab = subTabs[initialTab] || 'tasks';
    }
    this.config = loadLabAiConfig();
    this.requestLatestPaths();
    this.render();
  }

  close() {
    if (typeof document !== 'undefined') document.removeEventListener('keydown', this.boundKeyDownHandler);
    if (this.unifiedPanelInstance) {
      this.unifiedPanelInstance.destroy();
      this.unifiedPanelInstance = null;
    }
    if (this.modelStoreBridgeInstance?.destroy) {
      this.modelStoreBridgeInstance.destroy();
      this.modelStoreBridgeInstance = null;
    }
    if (this.modalEl && this.modalEl.parentNode) {
      this.modalEl.parentNode.removeChild(this.modalEl);
      this.modalEl = null;
    }
  }

  render(explicitLocale = null) {
    this.close();
    const backdrop = document.createElement('div');
    backdrop.className = 'ai-settings-modal-backdrop';
    this.modalEl = backdrop;
    backdrop.innerHTML = buildAiSettingsModalHtml(this, this.renderTabContent());
    document.body.appendChild(backdrop);
    if (typeof document !== 'undefined') document.addEventListener('keydown', this.boundKeyDownHandler);
    this.setupListeners();
    mountUnifiedAiPanelIfActive(this, explicitLocale);
  }

  renderTabContent() {
    if (this.activeTab === 'general') return renderGeneralTab(this);
    if (this.activeTab === 'ai') return '<div id="shared-unified-ai-mount"></div>';
    return '';
  }

  refreshGovernedPathsView() {
    if (!this.modalEl || this.activeTab !== 'general') return;
    const container = this.modalEl.querySelector('#lab-governed-paths-container');
    if (!container) return;
    container.innerHTML = renderGovernedPathsHtml(this);
    setupGovernedPathListeners(this);
  }

  switchToTab(tab, aiSubTab = null) {
    if (!this.modalEl) return;
    if (aiSubTab) this.activeAiSubTab = aiSubTab;
    if (tab === this.activeTab && !(tab === 'ai' && aiSubTab)) return;
    if (this.unifiedPanelInstance) { this.unifiedPanelInstance.destroy(); this.unifiedPanelInstance = null; }
    if (this.modelStoreBridgeInstance?.destroy) { this.modelStoreBridgeInstance.destroy(); this.modelStoreBridgeInstance = null; }
    this.activeTab = tab;
    if (tab === 'general') this.requestLatestPaths();
    const body = this.modalEl.querySelector('#ai-settings-body');
    const tabBtns = this.modalEl.querySelectorAll('.ai-settings-tab-btn');
    if (body) {
      body.innerHTML = this.renderTabContent();
      tabBtns.forEach((b) => {
        const isSel = b.getAttribute('data-tab') === tab;
        b.classList.toggle('active', isSel);
        b.setAttribute('aria-selected', isSel ? 'true' : 'false');
      });
      mountUnifiedAiPanelIfActive(this);
      setupGeneralListeners(this);
    }
  }

  setupListeners() {
    if (!this.modalEl) return;
    this.modalEl.querySelector('#btn-close-ai-settings')?.addEventListener('click', () => this.close());
    this.modalEl.querySelector('#btn-cancel-ai-settings')?.addEventListener('click', () => this.close());
    this.modalEl.querySelector('#btn-save-ai-settings')?.addEventListener('click', () => {
      this.config = saveLabAiConfig(this.config);
      this.close();
    });
    this.modalEl.querySelectorAll('.ai-settings-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-tab');
        if (tab && tab !== this.activeTab) this.switchToTab(tab);
      });
    });
    setupGeneralListeners(this);
  }
}
