import { t } from '../../locales/i18nHelper.js';

export function renderVst3Browser(s1, state) {
  const plugins = state.availablePlugins || [];

  if (s1.candidateTarget && s1.candidateTarget.isPlugin) {
    const cover = s1.resolvePluginCover(s1.candidateTarget);
    return `
      <div class="target-type-header-row" style="margin-top:8px;">
        <div class="target-type-header-left">
          <img src="${cover}" alt="${s1.candidateTarget.name}" class="target-type-header-icon model-thumb-icon" />
          <div class="target-type-header-info">
            <div class="target-type-header-badge">VST3 PLUGIN</div>
            <div class="target-type-header-title">${s1.candidateTarget.name}</div>
          </div>
        </div>
        <button id="btnChangeVst" type="button" class="btn btn-sm btn-outline target-change-btn" title="${t('audiolab.stage1.changeVstTooltip', 'Cambiar plugin VST3')}">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
          <span>${t('audiolab.stage1.changeBtn', 'Cambiar')}</span>
        </button>
      </div>
    `;
  }

  return `
    <div style="display:flex; flex-direction:column; gap:8px; margin-top:12px; flex:1; min-height:0;">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-shrink:0;">
        <div style="font-size:10px; font-weight:700; color:var(--color-text-dim); text-transform:uppercase; letter-spacing:0.6px;">
          ${t('audiolab.stage1.step2SelectVst', '2. Selecciona Plugin VST3')}
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <button id="btnRescanPlugins" type="button" class="btn btn-sm btn-outline" style="border-color:var(--color-accent); color:var(--color-accent); font-size:10.5px; padding:3px 10px; font-weight:700; display:flex; align-items:center; gap:5px;" title="${t('audiolab.stage1.scanFoldersTooltip', 'Escanear carpetas del sistema en busca de plugins VST3')}">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2"/></svg>
            <span>${t('audiolab.stage1.scanFoldersBtn', 'Escanear Carpetas...')}</span>
          </button>
          <div class="view-mode-toggle-group">
            <button id="btnViewPluginGrid" type="button" class="view-mode-btn ${s1.pluginViewMode === 'grid' ? 'active' : ''}" title="Vista Rejilla (Grid View)">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect>
                <rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect>
              </svg>
            </button>
            <button id="btnViewPluginList" type="button" class="view-mode-btn ${s1.pluginViewMode === 'list' ? 'active' : ''}" title="Vista Lista (List View)">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line>
                <line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line>
                <line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line>
              </svg>
            </button>
          </div>
        </div>
      </div>

      ${plugins.length > 0 ? `
        <div class="models-scroll-container">
          ${s1.pluginViewMode === 'grid' ? `
            <div class="model-cards-grid">
              ${plugins.map((p, idx) => `
                <div data-plugin-idx="${idx}" class="model-item-card vst-plugin-card" style="cursor:pointer;" title="Click para cargar ${p.name}">
                  <div class="model-thumb-box" style="height:76px; display:flex; align-items:center; justify-content:center; overflow:hidden; border-radius:6px; background:rgba(0,0,0,0.12);">
                    <img src="${s1.resolvePluginCover(p)}" alt="${p.name}" class="model-thumb-img" style="max-width:100%; max-height:100%; object-fit:contain;" />
                  </div>
                  <div style="font-size:11.5px; font-weight:700; color:var(--color-text-main); line-height:1.25; margin-top:4px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${p.name}</div>
                  <div style="font-size:9.5px; color:var(--color-text-dim); display:flex; justify-content:space-between; align-items:center; width:100%; margin-top:2px;">
                    <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${p.manufacturerName || 'VST3'}</span>
                    <span class="badge ${p.isInstrument ? 'badge-info' : 'badge-neutral'} badge-xs">${p.isInstrument ? 'SYNTH' : 'EFFECT'}</span>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : `
            <div class="model-list-view">
              ${plugins.map((p, idx) => `
                <div data-plugin-idx="${idx}" class="model-list-item vst-plugin-card" style="cursor:pointer;" title="Click para cargar ${p.name}">
                  <div class="model-list-thumb" style="width:58px; height:42px; display:flex; align-items:center; justify-content:center; overflow:hidden; border-radius:4px; background:rgba(0,0,0,0.12); flex-shrink:0;">
                    <img src="${s1.resolvePluginCover(p)}" alt="${p.name}" class="model-list-img" style="max-width:100%; max-height:100%; object-fit:contain;" />
                  </div>
                  <div class="model-list-info" style="min-width:0; flex:1;">
                    <div class="model-list-name" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${p.name}</div>
                    <div class="model-list-meta" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                      <span>${p.manufacturerName || 'VST3 Developer'}</span> • <span>${p.pluginFormatName || 'VST3'}</span>
                    </div>
                  </div>
                  <div class="model-list-action" style="flex-shrink:0;">
                    <span class="model-list-badge">${p.isInstrument ? 'SYNTH / MIDI' : 'EFFECT'}</span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="model-list-arrow"><polyline points="9 18 15 12 9 6"></polyline></svg>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      ` : `
        <div style="padding:16px; background:var(--color-panel-surface-elevated); border:1px dashed var(--color-panel-border); border-radius:var(--radius-md); text-align:center; display:flex; flex-direction:column; align-items:center; gap:8px;">
          <div style="font-size:11.5px; font-weight:600; color:var(--color-text-muted);">No plugins found in the local catalog.</div>
          <div style="font-size:10.5px; color:var(--color-text-dim); max-width:340px; line-height:1.4;">Click below to scan standard directories (e.g. C:\\Program Files\\Common Files\\VST3) and index your installed VST3 plugins.</div>
          <button id="btnScanFirstPlugins" type="button" class="btn btn-outline btn-sm" style="font-size:11px; font-weight:700; margin-top:4px;">Scan Installed VST3 Plugins...</button>
        </div>
      `}

      <div style="margin-top:4px; padding:10px 12px; background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); border-radius:var(--radius-md); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div>
          <div style="font-size:11px; font-weight:700; color:var(--color-text-main);">Load Loose Plugin from Disk</div>
          <div style="font-size:10px; color:var(--color-text-dim);">Load an unlisted or portable .vst3 file or bundle from any folder</div>
        </div>
        <button id="btnBrowseVst3" type="button" class="btn btn-primary btn-sm" style="padding:6px 14px; font-weight:700; font-size:11px; border-radius:5px;">Browse .vst3 File...</button>
      </div>
    </div>
  `;
}
