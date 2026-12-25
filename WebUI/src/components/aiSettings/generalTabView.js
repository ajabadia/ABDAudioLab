/**
 * General tab HTML rendering for AiSettingsModal.
 */

import { escapeHtml, originLabel } from './aiSettingsHelpers.js';

export function renderGovernedPathsHtml(ctx) {
  const isNative = typeof window !== 'undefined' && Boolean(window.__JUCE__?.backend);
  const p = ctx.labDataPaths;
  const sharedRoot = ctx.sharedModelsStatus?.workdir?.models_root || '';
  const tr = (k, fb, vars) => ctx.tr(k, fb, vars);
  const webNotice = tr('audiolab.aiSettings.pathNotAvailableWeb', 'Disponible en la app nativa de escritorio (JUCE C++).');
  const dataRootDisplay = p?.dataRoot || (isNative ? tr('audiolab.aiSettings.pathResolving', 'Resolviendo ruta...') : webNotice);
  const originText = originLabel(tr, p?.origin);
  const writableText = p
    ? (p.isWritable ? tr('audiolab.aiSettings.writableBadge', 'Escribible') : tr('audiolab.aiSettings.readOnlyBadge', 'Solo Lectura'))
    : '';
  const canReset = Boolean(p?.canReset);

  const subdirs = [
    { folder: 'experiments', label: 'experiments/', path: p?.experiments, desc: tr('audiolab.aiSettings.subExperimentsDesc', 'Sesiones .audiolab, barridos WAV brutos y curvas medidas') },
    { folder: 'exports', label: 'exports/', path: p?.exports, desc: tr('audiolab.aiSettings.subExportsDesc', 'Paquetes de producción C++20 LUT, RTNeural y manifiestos') },
    { folder: 'reports', label: 'reports/', path: p?.reports, desc: tr('audiolab.aiSettings.subReportsDesc', 'Informes metrológicos HTML y Markdown generados') },
    { folder: 'loopback', label: 'loopback_profiles/', path: p?.loopbackProfiles, desc: tr('audiolab.aiSettings.subLoopbackDesc', 'Perfiles de latencia y calibración de tarjeta de audio') },
    { folder: 'presets', label: 'presets/', path: p?.presets, desc: tr('audiolab.aiSettings.subPresetsDesc', 'Recetas y presets de medición del usuario') }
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
              ${escapeHtml(tr('audiolab.aiSettings.btnOpenShort', 'Abrir'))}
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
    : (isNative ? tr('audiolab.aiSettings.pathResolving', 'Resolviendo ruta...') : webNotice);
  const vst3Dirs = Array.isArray(p?.vst3ScanDirs) ? p.vst3ScanDirs : [];
  const vst3Text = p
    ? (vst3Dirs.length > 0 ? vst3Dirs.join('\n') : tr('audiolab.aiSettings.vst3NoneConfigured', 'Sin carpetas VST3 configuradas'))
    : webNotice;
  const sharedModelsText = sharedRoot || (isNative ? tr('audiolab.aiSettings.pathResolving', 'Resolviendo ruta...') : webNotice);

  return `
    <div class="lab-paths-section">
      <div class="lab-paths-block">
        <div class="lab-paths-label-row">
          <span class="lab-paths-label">${escapeHtml(tr('audiolab.aiSettings.workdirLabel', 'Raíz de Datos del Laboratorio (dataRoot)'))}</span>
          <div class="lab-paths-badges">
            <span class="lab-path-pill">${escapeHtml(originText)}</span>
            ${writableText ? `<span class="lab-path-pill ${p.isWritable ? 'is-ok' : 'is-warn'}">${escapeHtml(writableText)}</span>` : ''}
          </div>
        </div>
        <div class="lab-path-box" id="lab-data-root-value">${escapeHtml(dataRootDisplay)}</div>
        ${p?.settingsFile
          ? `<div class="lab-path-meta-note">${escapeHtml(tr('audiolab.aiSettings.workdirConfigNote', 'Preferencia por aplicación persistida en:'))} <code>${escapeHtml(p.settingsFile)}</code></div>`
          : ''}
        <div class="lab-paths-actions">
          <button type="button" class="btn btn-outline btn-sm" id="btn-change-workdir" ${!isNative ? 'disabled' : ''}>${escapeHtml(tr('audiolab.aiSettings.btnChangeWorkdir', 'Cambiar Carpeta de Trabajo...'))}</button>
          <button type="button" class="btn btn-outline btn-sm" id="btn-open-workdir" ${!isNative ? 'disabled' : ''}>${escapeHtml(tr('audiolab.aiSettings.btnOpenWorkdir', 'Abrir Carpeta'))}</button>
          <button type="button" class="btn btn-outline btn-sm" id="btn-reset-workdir" ${!isNative || !canReset ? 'disabled' : ''}>${escapeHtml(tr('audiolab.aiSettings.btnResetWorkdir', 'Restablecer por Defecto'))}</button>
        </div>
      </div>

      <h5 class="lab-paths-subheading">${escapeHtml(tr('audiolab.aiSettings.managedSubdirsTitle', 'Subcarpetas gobernadas dentro de dataRoot'))}</h5>
      <div class="lab-paths-subdir-grid">${subdirsHtml}</div>

      <h5 class="lab-paths-subheading">${escapeHtml(tr('audiolab.aiSettings.otherGovernedTitle', 'Coherencia con otras rutas de la aplicación'))}</h5>
      <div class="lab-paths-companion-list">
        <div class="lab-path-row-card">
          <div class="lab-path-row-head">
            <span class="lab-path-row-name">${escapeHtml(tr('audiolab.aiSettings.sharedModelsLabel', 'Modelos IA Compartidos (Suite ABDSynths: workspace_settings.json)'))}</span>
            <div class="lab-path-companion-actions">
              <button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px; font-size:10.5px;" id="btn-open-shared-models" ${!isNative ? 'disabled' : ''}>
                ${escapeHtml(tr('audiolab.aiSettings.btnOpenShort', 'Abrir'))}
              </button>
              <button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px; font-size:10.5px;" id="btn-goto-ai-models">
                ${escapeHtml(tr('audiolab.aiSettings.btnGoAiModels', 'Configurar en Motor IA'))}
              </button>
            </div>
          </div>
          <div class="lab-path-row-desc">${escapeHtml(tr('audiolab.aiSettings.sharedModelsHint', 'Compartido con ABDNeuModMakr para evitar descargas duplicadas de pesos neuronales.'))}</div>
          <div class="lab-path-row-code" id="lab-shared-models-root-value">${escapeHtml(sharedModelsText)}</div>
        </div>

        <div class="lab-path-row-card">
          <div class="lab-path-row-head">
            <span class="lab-path-row-name">${escapeHtml(tr('audiolab.aiSettings.contractsLabel', 'Contratos de Hardware (LabResourcePaths, solo lectura)'))}</span>
            <button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px; font-size:10.5px;" data-open-folder="contracts" ${!isNative || !p?.contractsHardwareDir ? 'disabled' : ''}>
              ${escapeHtml(tr('audiolab.aiSettings.btnOpenShort', 'Abrir'))}
            </button>
          </div>
          <div class="lab-path-row-desc">${escapeHtml(tr('audiolab.aiSettings.contractsHint', 'Catálogo versionado del repositorio o app, independiente del dataRoot de trabajo.'))}</div>
          <div class="lab-path-row-code" style="white-space:pre-wrap;">${escapeHtml(contractsText)}</div>
        </div>

        <div class="lab-path-row-card">
          <div class="lab-path-row-head">
            <span class="lab-path-row-name">${escapeHtml(tr('audiolab.aiSettings.vst3Label', 'Carpetas de Escaneo VST3 (PluginScanDirs.xml)'))}</span>
            <button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px; font-size:10.5px;" id="btn-open-vst3-scan" ${!isNative ? 'disabled' : ''}>
              ${escapeHtml(tr('audiolab.aiSettings.btnManageVst3', 'Escanear Carpetas VST...'))}
            </button>
          </div>
          <div class="lab-path-row-desc">${escapeHtml(tr('audiolab.aiSettings.vst3Hint', 'Ubicaciones del sistema escaneadas por PluginHostManager.'))}</div>
          <div class="lab-path-row-code" style="white-space:pre-wrap;">${escapeHtml(vst3Text)}</div>
        </div>
      </div>
    </div>
  `;
}

export function renderGeneralTab(ctx) {
  const currentTheme = document.documentElement.getAttribute('data-theme') || 'audiolab';
  const currentLang = (ctx.appContext?.i18n?.getLocale?.() || document.documentElement.lang || 'es').toLowerCase();
  const tr = (k, fb) => ctx.tr(k, fb);

  return `
    <div style="display:flex; flex-direction:column; gap:16px;">
      <div class="module" style="padding:16px;">
        <h4 style="margin:0 0 10px 0; font-size:13px; font-weight:700;">${escapeHtml(tr('audiolab.aiSettings.appLanguage', 'Idioma de la Aplicación'))}</h4>
        <div style="display:flex; gap:12px;">
          <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">
            <input type="radio" name="lab-lang" value="es" ${!currentLang.startsWith('en') ? 'checked' : ''} />
            <span>${escapeHtml(tr('audiolab.aiSettings.langEs', 'Español (ES)'))}</span>
          </label>
          <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">
            <input type="radio" name="lab-lang" value="en" ${currentLang.startsWith('en') ? 'checked' : ''} />
            <span>${escapeHtml(tr('audiolab.aiSettings.langEn', 'English (EN)'))}</span>
          </label>
        </div>
      </div>

      <div class="module" style="padding:16px;">
        <h4 style="margin:0 0 10px 0; font-size:13px; font-weight:700;">${escapeHtml(tr('audiolab.aiSettings.visualTheme', 'Tema Visual'))}</h4>
        <div style="display:flex; gap:12px;">
          <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">
            <input type="radio" name="lab-theme" value="audiolab" ${currentTheme === 'audiolab' ? 'checked' : ''} />
            <span>${escapeHtml(tr('audiolab.aiSettings.themeDark', 'Oscuro (Laboratorio Nocturno)'))}</span>
          </label>
          <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">
            <input type="radio" name="lab-theme" value="audiolab-light" ${currentTheme === 'audiolab-light' ? 'checked' : ''} />
            <span>${escapeHtml(tr('audiolab.aiSettings.themeLight', 'Claro (Estudio Calibrado)'))}</span>
          </label>
        </div>
      </div>

      <div class="module" style="padding:16px;">
        <h4 style="margin:0 0 8px 0; font-size:13px; font-weight:700;">${escapeHtml(tr('audiolab.aiSettings.dataPaths', 'Rutas Gobernadas del Laboratorio'))}</h4>
        <p style="font-size:11.5px; color:var(--color-text-muted); margin:0 0 12px 0; line-height:1.45;">
          ${escapeHtml(tr('audiolab.aiSettings.dataPathsDesc', 'Los barridos, tomas WAV, sesiones, exportaciones, informes HTML, perfiles de loopback y presets se almacenan bajo el directorio de trabajo del laboratorio (lab_settings.json). Los modelos IA compartidos, contratos de hardware y carpetas VST3 usan raíces independientes mostradas abajo.'))}
        </p>
        <div id="lab-governed-paths-container">
          ${renderGovernedPathsHtml(ctx)}
        </div>
      </div>
    </div>
  `;
}
