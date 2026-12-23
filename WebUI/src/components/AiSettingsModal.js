/**
 * ABDAudioLab - Modal Unificado de Ajustes del Laboratorio y Motor IA
 *
 * Delega la configuración de IA al componente transversal UnifiedAiSettingsPanel
 * de @abdsynths/shared/components/copilot (4 subpestañas idénticas en toda la suite)
 * conectado al almacén compartido abd_model_store.py vía IPC JUCE C++.
 */

import { UnifiedAiSettingsPanel } from '@abdsynths/shared/components/copilot';
import { LocalLlmClient, CloudByokClient } from '@abdsynths/shared/ai';
import {
  DEFAULT_LAB_AI_CONFIG,
  loadLabAiConfig,
  saveLabAiConfig,
  applyLabAiPreset,
  LAB_AI_PRESETS
} from '../ai/labAiConfig.js';
import { t } from '../locales/i18nHelper.js';

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function inferPresetFromTasks(enabled, tasks) {
  if (!enabled) return LAB_AI_PRESETS.DETERMINISTIC;
  const g = tasks?.guideAndLogs;
  const f = tasks?.abForensicReport;
  if (g === 'local-llm' && f === 'local-llm') return LAB_AI_PRESETS.LOCAL_ONLY;
  if (g === 'cloud-byok' && f === 'cloud-byok') return LAB_AI_PRESETS.HYBRID_CLOUD;
  return LAB_AI_PRESETS.CUSTOM;
}

function translateKey(i18nInstance, key, fallback = '', vars = null) {
  let out = '';
  if (i18nInstance && typeof i18nInstance.t === 'function') {
    const val = i18nInstance.t(key);
    if (val && val !== key) out = val;
  }
  if (!out) {
    out = t(key, fallback);
  }
  if (vars && typeof out === 'string') {
    for (const [k, v] of Object.entries(vars)) {
      out = out.replaceAll(`{${k}}`, String(v ?? ''));
    }
  }
  return out;
}

function createNativeModelStoreBridge(i18nInstance = null) {
  const backend = typeof window !== 'undefined' ? window.__JUCE__?.backend : null;
  if (!backend) return null;

  let seq = 0;
  const downloadProgressMap = new Map();

  const onDownloadProgress = (e) => {
    const d = e?.detail || {};
    const mid = d.model_id || d.modelId;
    if (!mid) return;
    if (d.event === 'progress') {
      downloadProgressMap.set(mid, {
        status: 'downloading',
        progress: typeof d.progress === 'number' ? d.progress : 0,
        downloaded_bytes: d.downloaded_bytes,
        total_bytes: d.total_bytes,
        speed_mbps: d.speed_mbps,
        error: null
      });
    } else if (d.event === 'complete') {
      downloadProgressMap.set(mid, {
        status: 'ready',
        progress: 100,
        error: null
      });
    } else if (d.event === 'error' || d.ok === false) {
      downloadProgressMap.set(mid, {
        status: 'error',
        progress: 0,
        error: d.error || translateKey(i18nInstance, 'audiolab.aiSettings.downloadErrorMsg', 'Error al descargar el modelo.')
      });
    }
  };

  window.addEventListener('sharedModelDownloadProgress', onDownloadProgress);

  const awaitNativeResponse = (action, payload, eventName, timeoutMs = 20000) =>
    new Promise((resolve, reject) => {
      const reqId = `ms_${Date.now()}_${++seq}`;
      let settled = false;
      let timer = null;
      const handler = (ev) => {
        const detail = ev?.detail;
        if (!detail || (detail.reqId && detail.reqId !== reqId)) return;
        settled = true;
        clearTimeout(timer);
        window.removeEventListener(eventName, handler);
        resolve(detail);
      };
      window.addEventListener(eventName, handler);
      timer = setTimeout(() => {
        if (settled) return;
        window.removeEventListener(eventName, handler);
        reject(new Error(translateKey(
          i18nInstance,
          'audiolab.aiSettings.nativeTimeoutMsg',
          'Tiempo de espera agotado esperando respuesta nativa ({action}).',
          { action }
        )));
      }, timeoutMs);
      backend.emitEvent('nativeEvent', { action, reqId, ...payload });
    });

  return {
    getStatus: () =>
      awaitNativeResponse('getSharedModelsStatus', { appId: 'abdaudiolab' }, 'sharedModelsStatusResult'),
    setWorkdir: (path) =>
      awaitNativeResponse('setSharedModelsDirectory', { appId: 'abdaudiolab', path }, 'sharedModelsStatusResult', 60000),
    resetWorkdir: () =>
      awaitNativeResponse('resetSharedModelsDirectory', { appId: 'abdaudiolab' }, 'sharedModelsStatusResult'),
    browseWorkdir: async () => {
      const res = await awaitNativeResponse(
        'browseSharedModelsDirectory',
        {},
        'sharedModelsBrowseResult',
        120000
      );
      return res?.path || '';
    },
    openWorkdir: async () => {
      backend.emitEvent('nativeEvent', { action: 'openSharedModelsDirectory' });
      return { ok: true };
    },
    updateModelUrl: (modelId, url) =>
      awaitNativeResponse('setSharedModelUrl', { appId: 'abdaudiolab', modelId, url }, 'sharedModelsStatusResult'),
    downloadModel: async (modelId) => {
      downloadProgressMap.set(modelId, { status: 'downloading', progress: 1, error: null });
      backend.emitEvent('nativeEvent', { action: 'downloadSharedModel', appId: 'abdaudiolab', modelId });
      return { ok: true, model_id: modelId };
    },
    getDownloadProgress: async (modelId) =>
      downloadProgressMap.get(modelId) || { status: 'missing', progress: 0 },
    deleteModel: (modelId) =>
      awaitNativeResponse('deleteSharedModel', { appId: 'abdaudiolab', modelId }, 'sharedModelsStatusResult'),
    destroy: () => {
      window.removeEventListener('sharedModelDownloadProgress', onDownloadProgress);
    }
  };
}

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

    this.boundPythonEnvHandler = (e) => this.handlePythonEnvResult(e?.detail);
    this.boundLabPathsHandler = (e) => {
      if (e?.detail) {
        this.labDataPaths = e.detail;
        this.refreshGovernedPathsView();
      }
    };
    this.boundSharedModelsHandler = (e) => {
      if (e?.detail?.workdir) {
        this.sharedModelsStatus = e.detail;
        this.refreshGovernedPathsView();
      }
    };
    this.boundKeyDownHandler = (e) => {
      if (e.key === 'Escape' && this.isOpen()) {
        this.close();
      }
    };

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
      let toFocus = null;
      if (focusName && focusVal) {
        toFocus = this.modalEl.querySelector(`input[name="${focusName}"][value="${focusVal}"]`);
      } else if (focusId) {
        toFocus = this.modalEl.querySelector(`#${focusId}`);
      }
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
      if (initialTab === 'ai-providers' || initialTab === 'local-llm') {
        this.activeAiSubTab = 'local-llm';
      } else if (initialTab === 'cloud-byok') {
        this.activeAiSubTab = 'cloud-byok';
      } else if (initialTab === 'local-models') {
        this.activeAiSubTab = 'local-models';
      } else {
        this.activeAiSubTab = 'tasks';
      }
    }
    this.config = loadLabAiConfig();
    this.requestLatestPaths();
    this.render();
  }

  close() {
    if (typeof document !== 'undefined') {
      document.removeEventListener('keydown', this.boundKeyDownHandler);
    }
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

  handlePythonEnvResult(res) {
    this.lastPythonEnvResult = res || null;
    if (!this.modalEl || !res) return;
    const detailsEl = this.modalEl.querySelector('#python-env-details');
    const badgeEl = this.modalEl.querySelector('#python-env-status-badge');
    if (!detailsEl || !badgeEl) return;

    if (res.available) {
      badgeEl.textContent = this.tr('audiolab.aiSettings.statusReady', 'LISTO');
      badgeEl.className = 'badge badge-accent badge-sm';
      const pyVer = res.pythonVersion ? `Python ${res.pythonVersion}` : 'Python 3.x';
      const torchStr = res.torchAvailable
        ? `${this.tr('audiolab.aiSettings.torchActive', 'PyTorch activo')}${res.torchVersion ? ` (${res.torchVersion})` : ''}`
        : this.tr('audiolab.aiSettings.torchMissing', 'PyTorch no instalado');
      const scipyStr = res.scipyAvailable
        ? `${this.tr('audiolab.aiSettings.scipyActive', 'SciPy activo')}${res.scipyVersion ? ` (${res.scipyVersion})` : ''}`
        : this.tr('audiolab.aiSettings.scipyMissing', 'SciPy no instalado');
      const cudaStr = res.cudaAvailable
        ? this.tr('audiolab.aiSettings.cudaActive', 'Aceleración CUDA activa')
        : this.tr('audiolab.aiSettings.cudaCpuOnly', 'Solo CPU');
      detailsEl.textContent = `${pyVer} • ${torchStr} • ${scipyStr} • ${cudaStr}\n${this.tr('audiolab.aiSettings.workerReadyMsg', 'Entorno Python local verificado y listo para cálculos científicos.')}`;
    } else {
      badgeEl.textContent = this.tr('audiolab.aiSettings.statusNotFound', 'NO ENCONTRADO');
      badgeEl.className = 'badge badge-warning badge-sm';
      detailsEl.textContent = this.tr('audiolab.aiSettings.pythonMissingMsg', 'Python no disponible en el sistema o script de entrenamiento no localizado.');
    }
  }

  render(explicitLocale = null) {
    this.close();

    const backdrop = document.createElement('div');
    backdrop.className = 'ai-settings-modal-backdrop';
    this.modalEl = backdrop;

    backdrop.innerHTML = `
      <div class="ai-settings-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="ai-settings-modal-title-text">
        <div class="ai-settings-modal-header">
          <h2 class="ai-settings-modal-title" id="ai-settings-modal-title-text">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-accent, #00e676)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M4.93 19.07l14.14-14.14"/>
            </svg>
            ${escapeHtml(this.tr('audiolab.aiSettings.modalTitle', 'Ajustes del Laboratorio y Motor IA'))}
          </h2>
          <button type="button" class="btn btn-outline btn-sm" id="btn-close-ai-settings" aria-label="${escapeHtml(this.tr('audiolab.common.close', 'CERRAR'))}" style="padding:4px 8px; font-weight:700;">✕</button>
        </div>

        <div class="ai-settings-tabs-bar" role="tablist">
          <button type="button" role="tab" aria-selected="${this.activeTab === 'general' ? 'true' : 'false'}" class="ai-settings-tab-btn ${this.activeTab === 'general' ? 'active' : ''}" data-tab="general">${escapeHtml(this.tr('audiolab.aiSettings.tabGeneral', 'General'))}</button>
          <button type="button" role="tab" aria-selected="${this.activeTab === 'ai' ? 'true' : 'false'}" class="ai-settings-tab-btn ${this.activeTab === 'ai' ? 'active' : ''}" data-tab="ai">${escapeHtml(this.tr('audiolab.aiSettings.tabUnifiedAi', 'Motor IA y Modelos Compartidos'))}</button>
        </div>

        <div class="ai-settings-modal-body" id="ai-settings-body">
          ${this.renderTabContent()}
        </div>

        <div class="ai-settings-modal-footer">
          <button type="button" class="btn btn-outline btn-sm" id="btn-cancel-ai-settings">${escapeHtml(this.tr('audiolab.common.close', 'CERRAR'))}</button>
          <button type="button" class="btn btn-accent btn-sm" id="btn-save-ai-settings">${escapeHtml(this.tr('audiolab.common.save', 'GUARDAR'))}</button>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);
    if (typeof document !== 'undefined') {
      document.addEventListener('keydown', this.boundKeyDownHandler);
    }
    this.setupListeners();
    this.mountUnifiedAiPanelIfActive(explicitLocale);
  }

  renderTabContent() {
    if (this.activeTab === 'general') {
      return this.renderGeneralTab();
    }
    if (this.activeTab === 'ai') {
      return '<div id="shared-unified-ai-mount"></div>';
    }
    return '';
  }

  _originLabel(originKey) {
    switch (originKey) {
      case 'workspace_marker':
        return this.tr('audiolab.aiSettings.originWorkspace', 'Marcador Workspace');
      case 'user_preference':
        return this.tr('audiolab.aiSettings.originUserPref', 'Preferencia de Usuario');
      case 'env':
        return this.tr('audiolab.aiSettings.originEnv', 'Variable de Entorno');
      case 'documents_fallback':
        return this.tr('audiolab.aiSettings.originDocs', 'Documentos (Por Defecto)');
      case 'explicit':
        return this.tr('audiolab.aiSettings.originExplicit', 'Override en Memoria');
      default:
        return this.tr('audiolab.aiSettings.originWebPreview', 'Modo Navegador Web');
    }
  }

  renderGovernedPathsHtml() {
    const isNative = typeof window !== 'undefined' && Boolean(window.__JUCE__?.backend);
    const p = this.labDataPaths;
    const sharedRoot = this.sharedModelsStatus?.workdir?.models_root || '';
    const webNotice = this.tr('audiolab.aiSettings.pathNotAvailableWeb', 'Disponible en la app nativa de escritorio (JUCE C++).');
    const dataRootDisplay = p?.dataRoot || (isNative ? this.tr('audiolab.aiSettings.pathResolving', 'Resolviendo ruta...') : webNotice);
    const originText = this._originLabel(p?.origin);
    const writableText = p
      ? (p.isWritable ? this.tr('audiolab.aiSettings.writableBadge', 'Escribible') : this.tr('audiolab.aiSettings.readOnlyBadge', 'Solo Lectura'))
      : '';
    const canReset = Boolean(p?.canReset);

    const subdirs = [
      { folder: 'experiments', label: 'experiments/', path: p?.experiments, desc: this.tr('audiolab.aiSettings.subExperimentsDesc', 'Sesiones .audiolab, barridos WAV brutos y curvas medidas') },
      { folder: 'exports', label: 'exports/', path: p?.exports, desc: this.tr('audiolab.aiSettings.subExportsDesc', 'Paquetes de producción C++20 LUT, RTNeural y manifiestos') },
      { folder: 'reports', label: 'reports/', path: p?.reports, desc: this.tr('audiolab.aiSettings.subReportsDesc', 'Informes metrológicos HTML y Markdown generados') },
      { folder: 'loopback', label: 'loopback_profiles/', path: p?.loopbackProfiles, desc: this.tr('audiolab.aiSettings.subLoopbackDesc', 'Perfiles de latencia y calibración de tarjeta de audio') },
      { folder: 'presets', label: 'presets/', path: p?.presets, desc: this.tr('audiolab.aiSettings.subPresetsDesc', 'Recetas y presets de medición del usuario') }
    ];

    const subdirsHtml = subdirs
      .map((item) => {
        const sep = p?.dataRoot && p.dataRoot.includes('/') && !p.dataRoot.includes('\\') ? '/' : '\\';
        const pathText = item.path || (p?.dataRoot ? `${p.dataRoot}${sep}${item.label.replace('/', '')}` : webNotice);
        return `
          <div class="lab-path-row-card">
            <div class="lab-path-row-head">
              <span class="lab-path-row-name">${escapeHtml(item.label)}</span>
              <button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px; font-size:10.5px;" data-open-folder="${escapeHtml(item.folder)}" ${!isNative ? 'disabled' : ''}>
                ${escapeHtml(this.tr('audiolab.aiSettings.btnOpenShort', 'Abrir'))}
              </button>
            </div>
            <div class="lab-path-row-desc">${escapeHtml(item.desc)}</div>
            <div class="lab-path-row-code">${escapeHtml(pathText)}</div>
          </div>
        `;
      })
      .join('');

    const contractsText = p?.contractsHardwareDir
      ? (p.sharedContractsDir ? `${p.contractsHardwareDir}\n${p.sharedContractsDir}` : p.contractsHardwareDir)
      : (isNative ? this.tr('audiolab.aiSettings.pathResolving', 'Resolviendo ruta...') : webNotice);

    const vst3Dirs = Array.isArray(p?.vst3ScanDirs) ? p.vst3ScanDirs : [];
    const vst3Text = p
      ? (vst3Dirs.length > 0 ? vst3Dirs.join('\n') : this.tr('audiolab.aiSettings.vst3NoneConfigured', 'Sin carpetas VST3 configuradas'))
      : webNotice;

    const sharedModelsText = sharedRoot || (isNative ? this.tr('audiolab.aiSettings.pathResolving', 'Resolviendo ruta...') : webNotice);

    return `
      <div class="lab-paths-section">
        <div class="lab-paths-block">
          <div class="lab-paths-label-row">
            <span class="lab-paths-label">${escapeHtml(this.tr('audiolab.aiSettings.workdirLabel', 'Raíz de Datos del Laboratorio (dataRoot)'))}</span>
            <div class="lab-paths-badges">
              <span class="lab-path-pill">${escapeHtml(originText)}</span>
              ${writableText ? `<span class="lab-path-pill ${p.isWritable ? 'is-ok' : 'is-warn'}">${escapeHtml(writableText)}</span>` : ''}
            </div>
          </div>
          <div class="lab-path-box" id="lab-data-root-value">${escapeHtml(dataRootDisplay)}</div>
          ${p?.settingsFile
            ? `<div class="lab-path-meta-note">${escapeHtml(this.tr('audiolab.aiSettings.workdirConfigNote', 'Preferencia por aplicación persistida en:'))} <code>${escapeHtml(p.settingsFile)}</code></div>`
            : ''}
          <div class="lab-paths-actions">
            <button type="button" class="btn btn-outline btn-sm" id="btn-change-workdir" ${!isNative ? 'disabled' : ''}>${escapeHtml(this.tr('audiolab.aiSettings.btnChangeWorkdir', 'Cambiar Carpeta de Trabajo...'))}</button>
            <button type="button" class="btn btn-outline btn-sm" id="btn-open-workdir" ${!isNative ? 'disabled' : ''}>${escapeHtml(this.tr('audiolab.aiSettings.btnOpenWorkdir', 'Abrir Carpeta'))}</button>
            <button type="button" class="btn btn-outline btn-sm" id="btn-reset-workdir" ${!isNative || !canReset ? 'disabled' : ''}>${escapeHtml(this.tr('audiolab.aiSettings.btnResetWorkdir', 'Restablecer por Defecto'))}</button>
          </div>
        </div>

        <h5 class="lab-paths-subheading">${escapeHtml(this.tr('audiolab.aiSettings.managedSubdirsTitle', 'Subcarpetas gobernadas dentro de dataRoot'))}</h5>
        <div class="lab-paths-subdir-grid">
          ${subdirsHtml}
        </div>

        <h5 class="lab-paths-subheading">${escapeHtml(this.tr('audiolab.aiSettings.otherGovernedTitle', 'Coherencia con otras rutas de la aplicación'))}</h5>
        <div class="lab-paths-companion-list">
          <div class="lab-path-row-card">
            <div class="lab-path-row-head">
              <span class="lab-path-row-name">${escapeHtml(this.tr('audiolab.aiSettings.sharedModelsLabel', 'Modelos IA Compartidos (Suite ABDSynths: workspace_settings.json)'))}</span>
              <div class="lab-path-companion-actions">
                <button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px; font-size:10.5px;" id="btn-open-shared-models" ${!isNative ? 'disabled' : ''}>
                  ${escapeHtml(this.tr('audiolab.aiSettings.btnOpenShort', 'Abrir'))}
                </button>
                <button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px; font-size:10.5px;" id="btn-goto-ai-models">
                  ${escapeHtml(this.tr('audiolab.aiSettings.btnGoAiModels', 'Configurar en Motor IA'))}
                </button>
              </div>
            </div>
            <div class="lab-path-row-desc">${escapeHtml(this.tr('audiolab.aiSettings.sharedModelsHint', 'Compartido con ABDNeuModMakr para evitar descargas duplicadas de pesos neuronales.'))}</div>
            <div class="lab-path-row-code" id="lab-shared-models-root-value">${escapeHtml(sharedModelsText)}</div>
          </div>

          <div class="lab-path-row-card">
            <div class="lab-path-row-head">
              <span class="lab-path-row-name">${escapeHtml(this.tr('audiolab.aiSettings.contractsLabel', 'Contratos de Hardware (LabResourcePaths, solo lectura)'))}</span>
              <button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px; font-size:10.5px;" data-open-folder="contracts" ${!isNative || !p?.contractsHardwareDir ? 'disabled' : ''}>
                ${escapeHtml(this.tr('audiolab.aiSettings.btnOpenShort', 'Abrir'))}
              </button>
            </div>
            <div class="lab-path-row-desc">${escapeHtml(this.tr('audiolab.aiSettings.contractsHint', 'Catálogo versionado del repositorio o app, independiente del dataRoot de trabajo.'))}</div>
            <div class="lab-path-row-code" style="white-space:pre-wrap;">${escapeHtml(contractsText)}</div>
          </div>

          <div class="lab-path-row-card">
            <div class="lab-path-row-head">
              <span class="lab-path-row-name">${escapeHtml(this.tr('audiolab.aiSettings.vst3Label', 'Carpetas de Escaneo VST3 (PluginScanDirs.xml)'))}</span>
              <button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px; font-size:10.5px;" id="btn-open-vst3-scan" ${!isNative ? 'disabled' : ''}>
                ${escapeHtml(this.tr('audiolab.aiSettings.btnManageVst3', 'Escanear Carpetas VST...'))}
              </button>
            </div>
            <div class="lab-path-row-desc">${escapeHtml(this.tr('audiolab.aiSettings.vst3Hint', 'Ubicaciones del sistema escaneadas por PluginHostManager.'))}</div>
            <div class="lab-path-row-code" style="white-space:pre-wrap;">${escapeHtml(vst3Text)}</div>
          </div>
        </div>
      </div>
    `;
  }

  refreshGovernedPathsView() {
    if (!this.modalEl || this.activeTab !== 'general') return;
    const container = this.modalEl.querySelector('#lab-governed-paths-container');
    if (!container) return;
    container.innerHTML = this.renderGovernedPathsHtml();
    this.setupGovernedPathListeners();
  }

  renderGeneralTab() {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'audiolab';
    const currentLang = (this.appContext?.i18n?.getLocale?.() || document.documentElement.lang || 'es').toLowerCase();
    return `
      <div style="display:flex; flex-direction:column; gap:16px;">
        <div class="module" style="padding:16px;">
          <h4 style="margin:0 0 10px 0; font-size:13px; font-weight:700;">${escapeHtml(this.tr('audiolab.aiSettings.appLanguage', 'Idioma de la Aplicación'))}</h4>
          <div style="display:flex; gap:12px;">
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">
              <input type="radio" name="lab-lang" value="es" ${!currentLang.startsWith('en') ? 'checked' : ''} />
              <span>${escapeHtml(this.tr('audiolab.aiSettings.langEs', 'Español (ES)'))}</span>
            </label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">
              <input type="radio" name="lab-lang" value="en" ${currentLang.startsWith('en') ? 'checked' : ''} />
              <span>${escapeHtml(this.tr('audiolab.aiSettings.langEn', 'English (EN)'))}</span>
            </label>
          </div>
        </div>

        <div class="module" style="padding:16px;">
          <h4 style="margin:0 0 10px 0; font-size:13px; font-weight:700;">${escapeHtml(this.tr('audiolab.aiSettings.visualTheme', 'Tema Visual'))}</h4>
          <div style="display:flex; gap:12px;">
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">
              <input type="radio" name="lab-theme" value="audiolab" ${currentTheme === 'audiolab' ? 'checked' : ''} />
              <span>${escapeHtml(this.tr('audiolab.aiSettings.themeDark', 'Oscuro (Laboratorio Nocturno)'))}</span>
            </label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">
              <input type="radio" name="lab-theme" value="audiolab-light" ${currentTheme === 'audiolab-light' ? 'checked' : ''} />
              <span>${escapeHtml(this.tr('audiolab.aiSettings.themeLight', 'Claro (Estudio Calibrado)'))}</span>
            </label>
          </div>
        </div>

        <div class="module" style="padding:16px;">
          <h4 style="margin:0 0 8px 0; font-size:13px; font-weight:700;">${escapeHtml(this.tr('audiolab.aiSettings.dataPaths', 'Rutas Gobernadas del Laboratorio'))}</h4>
          <p style="font-size:11.5px; color:var(--color-text-muted); margin:0 0 12px 0; line-height:1.45;">
            ${escapeHtml(this.tr('audiolab.aiSettings.dataPathsDesc', 'Los barridos, tomas WAV, sesiones, exportaciones, informes HTML, perfiles de loopback y presets se almacenan bajo el directorio de trabajo del laboratorio (lab_settings.json). Los modelos IA compartidos, contratos de hardware y carpetas VST3 usan raíces independientes mostradas abajo.'))}
          </p>
          <div id="lab-governed-paths-container">
            ${this.renderGovernedPathsHtml()}
          </div>
        </div>
      </div>
    `;
  }

  buildPythonEnvCardHtml() {
    return `
      <div class="module" style="padding:14px; border:1px solid var(--color-panel-border); border-radius:8px; background:var(--color-panel-surface, rgba(255,255,255,0.02));">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <h4 style="margin:0; font-size:13px; font-weight:700;">${escapeHtml(this.tr('audiolab.aiSettings.pythonEnvTitle', 'Entorno Científico Python Local (PyTorch / SciPy)'))}</h4>
          <span id="python-env-status-badge" class="badge badge-outline badge-sm">${escapeHtml(this.tr('audiolab.aiSettings.statusUnknown', 'DESCONOCIDO'))}</span>
        </div>
        <p style="font-size:11.5px; color:var(--color-text-muted); margin:0 0 10px 0;">
          ${escapeHtml(this.tr('audiolab.aiSettings.pythonEnvDesc', 'Inspecciona el entorno local de Python para optimización numérica SciPy y futuras redes locales PyTorch / RTNeural.'))}
        </p>
        <div id="python-env-details" class="lab-python-env-details">${escapeHtml(this.tr('audiolab.aiSettings.pythonEnvDetailsPrompt', 'Pulsa "Comprobar Entorno Python" para inspeccionar Python, PyTorch y soporte GPU (CUDA).'))}</div>
        <button type="button" class="btn btn-outline btn-sm" id="btn-check-python-env">${escapeHtml(this.tr('audiolab.aiSettings.btnCheckPythonEnv', 'Comprobar Entorno Python'))}</button>
      </div>
    `;
  }

  mountUnifiedAiPanelIfActive(explicitLocale = null) {
    if (this.activeTab !== 'ai' || !this.modalEl) return;
    const mount = this.modalEl.querySelector('#shared-unified-ai-mount');
    if (!mount) return;

    if (this.unifiedPanelInstance) {
      this.unifiedPanelInstance.destroy();
      this.unifiedPanelInstance = null;
    }
    if (this.modelStoreBridgeInstance?.destroy) {
      this.modelStoreBridgeInstance.destroy();
      this.modelStoreBridgeInstance = null;
    }

    this.modelStoreBridgeInstance = createNativeModelStoreBridge(this.appContext?.i18n);

    const taskDescriptors = [
      {
        id: 'guideAndLogs',
        title: this.tr('audiolab.aiSettings.task1Title', '1. Guía Contextual y Lectura de Logs (F1 / Copilot)'),
        description: this.tr('audiolab.aiSettings.task1Desc', 'Explica estados de la interfaz y los eventos reales emitidos por C++.'),
        defaultValue: 'deterministic',
        options: [
          {
            value: 'deterministic',
            label: this.tr('audiolab.aiSettings.task1OptDet', 'Reglas Deterministas'),
            hint: this.tr('audiolab.aiSettings.task1OptDetHint', 'Base de conocimiento local y reglas estáticas sin modelos generativos.')
          },
          {
            value: 'local-llm',
            label: this.tr('audiolab.aiSettings.task1OptLocal', 'LLM Local (Ollama / LM Studio)'),
            hint: this.tr('audiolab.aiSettings.task1OptLocalHint', '100% privado en tu máquina mediante endpoint loopback local.')
          },
          {
            value: 'cloud-byok',
            label: this.tr('audiolab.aiSettings.task1OptCloud', 'Cloud BYOK (API personal)'),
            hint: this.tr('audiolab.aiSettings.task1OptCloudHint', 'Usa tu clave personal configurada en la pestaña Cloud BYOK.')
          }
        ]
      },
      {
        id: 'nonlinearModeling',
        title: this.tr('audiolab.aiSettings.task2Title', '2. Modelado No Lineal y Redes Neuronales (Paso 5)'),
        description: this.tr('audiolab.aiSettings.task2Desc', 'Modelado de saturación analógica y respuesta dinámica.'),
        defaultValue: 'deterministic-first',
        options: [
          {
            value: 'deterministic-first',
            label: this.tr('audiolab.aiSettings.task2OptDet', 'Tablas LUT SIMD 2D (Sin IA)'),
            hint: this.tr('audiolab.aiSettings.task2OptDetHint', 'Síntesis DSP determinista C++20 con trazabilidad matemática.')
          },
          {
            value: 'python-local-rtneural',
            label: this.tr('audiolab.aiSettings.task2OptLocal', 'Red Neuronal Local (PyTorch / RTNeural)'),
            hint: this.tr('audiolab.aiSettings.task2OptSoonHint', 'Entrenamiento integrado conectado al almacén compartido de pesos.'),
            comingSoon: true
          }
        ]
      },
      {
        id: 'greyBoxFitting',
        title: this.tr('audiolab.aiSettings.task3Title', '3. Ajuste de Leyes Grey-Box Analíticas'),
        description: this.tr('audiolab.aiSettings.task3Desc', 'Cálculo de componentes físicos equivalentes (R, C, transconductancia).'),
        defaultValue: 'deterministic-scipy',
        options: [
          {
            value: 'deterministic-scipy',
            label: this.tr('audiolab.aiSettings.task3OptDet', 'Ajuste Numérico SciPy'),
            hint: this.tr('audiolab.aiSettings.task3OptDetHint', 'Regresión científica determinista sobre la respuesta medida.')
          },
          {
            value: 'cloud-advisor',
            label: this.tr('audiolab.aiSettings.task3OptCloud', 'Asesor Simbólico Cloud'),
            hint: this.tr('audiolab.aiSettings.task3OptSoonHint', 'Sugerencia simbólica asistida sobre topologías de circuito.'),
            comingSoon: true
          }
        ]
      },
      {
        id: 'contractIngestion',
        title: this.tr('audiolab.aiSettings.task4Title', '4. Ingestión de Contratos y Manuales de Hardware'),
        description: this.tr('audiolab.aiSettings.task4Desc', 'Validación de esquemas JSON y extracción de tablas de implementación MIDI.'),
        defaultValue: 'deterministic-schema',
        options: [
          {
            value: 'deterministic-schema',
            label: this.tr('audiolab.aiSettings.task4OptDet', 'Validador RFC 8785'),
            hint: this.tr('audiolab.aiSettings.task4OptDetHint', 'Validación canónica determinista de contratos hardware.')
          },
          {
            value: 'multimodal-ocr',
            label: this.tr('audiolab.aiSettings.task4OptCloud', 'Asistente de Extracción Multimodal'),
            hint: this.tr('audiolab.aiSettings.task4OptSoonHint', 'Lectura automática de manuales PDF de hardware.'),
            comingSoon: true
          }
        ]
      },
      {
        id: 'abForensicReport',
        title: this.tr('audiolab.aiSettings.task5Title', '5. Informe Forense del Comparador A/B'),
        description: this.tr('audiolab.aiSettings.task5Desc', 'Diagnóstico de discrepancias entre hardware analógico y modelo simulado.'),
        defaultValue: 'deterministic-rules',
        options: [
          {
            value: 'deterministic-rules',
            label: this.tr('audiolab.aiSettings.task5OptDet', 'Diagnóstico Métrico Físico'),
            hint: this.tr('audiolab.aiSettings.task5OptDetHint', 'Umbrales deterministas ESR, correlación espectral y envolvente.')
          },
          {
            value: 'local-llm',
            label: this.tr('audiolab.aiSettings.task5OptLocal', 'Explicación LLM Local'),
            hint: this.tr('audiolab.aiSettings.task5OptLocalHint', 'Resumen técnico redactado por Ollama / LM Studio sin salir del equipo.')
          },
          {
            value: 'cloud-byok',
            label: this.tr('audiolab.aiSettings.task5OptCloud', 'Explicación Cloud BYOK'),
            hint: this.tr('audiolab.aiSettings.task5OptCloudHint', 'Síntesis técnica de discrepancias usando tu proveedor BYOK.')
          }
        ]
      }
    ];

    const presets = [
      {
        id: 'deterministic',
        label: this.tr('audiolab.aiSettings.presetDeterministic', '100% Determinista (Sin IA)'),
        apply: () => {
          this.config = applyLabAiPreset(LAB_AI_PRESETS.DETERMINISTIC, this.config);
          return { enabled: this.config.enabled, tasks: { ...this.config.tasks } };
        }
      },
      {
        id: 'local-only',
        label: this.tr('audiolab.aiSettings.presetLocalOnly', 'Solo Local y Privado (0 bytes a internet)'),
        apply: () => {
          this.config = applyLabAiPreset(LAB_AI_PRESETS.LOCAL_ONLY, this.config);
          return { enabled: this.config.enabled, tasks: { ...this.config.tasks } };
        }
      },
      {
        id: 'hybrid-cloud',
        label: this.tr('audiolab.aiSettings.presetHybrid', 'Híbrido Científico + Cloud BYOK'),
        apply: () => {
          this.config = applyLabAiPreset(LAB_AI_PRESETS.HYBRID_CLOUD, this.config);
          return { enabled: this.config.enabled, tasks: { ...this.config.tasks } };
        }
      }
    ];

    const locale = explicitLocale || this.appContext?.i18n?.getLocale?.() || document.documentElement.lang || 'es';
    const safetyNote = `${this.tr('audiolab.aiSettings.lockBannerTitle', 'Ruta de Audio y Medición (Pasos 1 a 4): Bloqueada en 100% C++20 Determinista.')} ${this.tr('audiolab.aiSettings.lockBannerDesc', 'Ningún modelo IA toca ni regenera el audio capturado ni altera los filtros DSP de medición.')}`;

    try {
      this.unifiedPanelInstance = new UnifiedAiSettingsPanel({
        container: mount,
        appId: 'abdaudiolab',
        i18n: this.appContext?.i18n,
        locale,
        activeTab: this.activeAiSubTab,
        localClient: this.appContext?.localLlmClient || new LocalLlmClient(),
        byokClient: this.appContext?.cloudByokClient || new CloudByokClient(),
        orchestrator: this.appContext?.copilotOrchestrator || null,
        supportedByokCapabilities: ['text'],
        safetyNote,
        tasksConfig: {
          enabled: Boolean(this.config.enabled),
          tasks: { ...(this.config.tasks || DEFAULT_LAB_AI_CONFIG.tasks) }
        },
        taskDescriptors,
        presets,
        tasksFooterHtml: this.buildPythonEnvCardHtml(),
        onBindTasksFooter: (slotEl) => this.bindPythonEnvCard(slotEl),
        modelStoreBridge: this.modelStoreBridgeInstance,
        onTabChange: (subTab) => {
          this.activeAiSubTab = subTab;
        },
        onTasksChange: (next) => {
          const nextEnabled = Boolean(next?.enabled);
          const nextTasks = {
            ...DEFAULT_LAB_AI_CONFIG.tasks,
            ...(this.config.tasks || {}),
            ...(next?.tasks || {})
          };
          this.config = saveLabAiConfig({
            ...this.config,
            enabled: nextEnabled,
            preset: inferPresetFromTasks(nextEnabled, nextTasks),
            tasks: nextTasks
          });
        },
        onLocalLlmChange: () => {
          this.config = saveLabAiConfig(this.config);
        },
        onByokChange: () => {
          this.config = saveLabAiConfig(this.config);
        }
      });
    } catch (e) {
      const errMsg = this.tr(
        'audiolab.aiSettings.panelLoadErrorMsg',
        'No se pudo cargar UnifiedAiSettingsPanel: {error}',
        { error: e?.message || String(e) }
      );
      mount.innerHTML = `<div style="padding:12px; color:var(--color-warning);">${escapeHtml(errMsg)}</div>`;
    }
  }

  bindPythonEnvCard(slotEl) {
    if (!slotEl) return;
    if (this.lastPythonEnvResult) {
      this.handlePythonEnvResult(this.lastPythonEnvResult);
    }
    const btnCheckPython = slotEl.querySelector('#btn-check-python-env');
    if (btnCheckPython) {
      btnCheckPython.addEventListener('click', () => {
        const detailsEl = slotEl.querySelector('#python-env-details');
        const badgeEl = slotEl.querySelector('#python-env-status-badge');
        if (typeof window !== 'undefined' && window.__JUCE__?.backend) {
          if (detailsEl) detailsEl.textContent = this.tr('audiolab.aiSettings.queryingEnv', 'Consultando entorno científico local...');
          window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'checkPythonMlEnvironment' });
        } else {
          if (badgeEl) {
            badgeEl.textContent = this.tr('audiolab.aiSettings.statusNativeOnly', 'SOLO NATIVO');
            badgeEl.className = 'badge badge-outline badge-sm';
          }
          if (detailsEl) {
            detailsEl.textContent = this.tr(
              'audiolab.aiSettings.pythonNativeOnlyMsg',
              'Disponible en la aplicación nativa de escritorio (JUCE C++).'
            );
          }
        }
      });
    }
  }

  switchToTab(tab, aiSubTab = null) {
    if (!this.modalEl) return;
    if (aiSubTab) {
      this.activeAiSubTab = aiSubTab;
    }
    if (tab === this.activeTab && !(tab === 'ai' && aiSubTab)) return;

    if (this.unifiedPanelInstance) {
      this.unifiedPanelInstance.destroy();
      this.unifiedPanelInstance = null;
    }
    if (this.modelStoreBridgeInstance?.destroy) {
      this.modelStoreBridgeInstance.destroy();
      this.modelStoreBridgeInstance = null;
    }
    this.activeTab = tab;
    if (tab === 'general') {
      this.requestLatestPaths();
    }

    const body = this.modalEl.querySelector('#ai-settings-body');
    const tabBtns = this.modalEl.querySelectorAll('.ai-settings-tab-btn');
    if (body) {
      body.innerHTML = this.renderTabContent();
      tabBtns.forEach((b) => {
        const isSel = b.getAttribute('data-tab') === tab;
        b.classList.toggle('active', isSel);
        b.setAttribute('aria-selected', isSel ? 'true' : 'false');
      });
      this.mountUnifiedAiPanelIfActive();
      this.setupGeneralListeners();
    }
  }

  setupListeners() {
    if (!this.modalEl) return;

    const btnClose = this.modalEl.querySelector('#btn-close-ai-settings');
    const btnCancel = this.modalEl.querySelector('#btn-cancel-ai-settings');
    if (btnClose) btnClose.addEventListener('click', () => this.close());
    if (btnCancel) btnCancel.addEventListener('click', () => this.close());

    const btnSave = this.modalEl.querySelector('#btn-save-ai-settings');
    if (btnSave) {
      btnSave.addEventListener('click', () => {
        this.config = saveLabAiConfig(this.config);
        this.close();
      });
    }

    const tabBtns = this.modalEl.querySelectorAll('.ai-settings-tab-btn');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-tab');
        if (tab && tab !== this.activeTab) {
          this.switchToTab(tab);
        }
      });
    });

    this.setupGeneralListeners();
  }

  setupGovernedPathListeners() {
    if (!this.modalEl || this.activeTab !== 'general') return;
    const backend = typeof window !== 'undefined' ? window.__JUCE__?.backend : null;

    this.modalEl.querySelector('#btn-change-workdir')?.addEventListener('click', () => {
      backend?.emitEvent('nativeEvent', { action: 'promptSetWorkingDirectory' });
    });

    this.modalEl.querySelector('#btn-open-workdir')?.addEventListener('click', () => {
      backend?.emitEvent('nativeEvent', { action: 'openWorkingDirectory' });
    });

    this.modalEl.querySelector('#btn-reset-workdir')?.addEventListener('click', () => {
      backend?.emitEvent('nativeEvent', { action: 'resetWorkingDirectory' });
    });

    this.modalEl.querySelectorAll('[data-open-folder]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const folder = btn.getAttribute('data-open-folder');
        if (folder) {
          backend?.emitEvent('nativeEvent', { action: 'openDataFolder', folder });
        }
      });
    });

    this.modalEl.querySelector('#btn-open-shared-models')?.addEventListener('click', () => {
      backend?.emitEvent('nativeEvent', { action: 'openSharedModelsDirectory' });
    });

    this.modalEl.querySelector('#btn-goto-ai-models')?.addEventListener('click', () => {
      this.switchToTab('ai', 'local-models');
    });

    this.modalEl.querySelector('#btn-open-vst3-scan')?.addEventListener('click', () => {
      backend?.emitEvent('nativeEvent', { action: 'openPluginScan' });
    });
  }

  setupGeneralListeners() {
    if (!this.modalEl || this.activeTab !== 'general') return;

    const langRadios = this.modalEl.querySelectorAll('input[name="lab-lang"]');
    langRadios.forEach((lr) => {
      lr.addEventListener('change', () => {
        if (lr.checked && this.appContext && typeof this.appContext.setLanguage === 'function') {
          this.appContext.setLanguage(lr.value);
        }
      });
    });

    const themeRadios = this.modalEl.querySelectorAll('input[name="lab-theme"]');
    themeRadios.forEach((tr) => {
      tr.addEventListener('change', () => {
        if (tr.checked && this.appContext && typeof this.appContext.setTheme === 'function') {
          this.appContext.setTheme(tr.value);
        }
      });
    });

    this.setupGovernedPathListeners();
  }
}
