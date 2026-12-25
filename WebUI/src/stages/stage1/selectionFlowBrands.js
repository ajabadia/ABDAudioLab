import { t } from '../../locales/i18nHelper.js';
import { getThemeHardwareImage, getThemeVstImage, resolveBrandLogo } from './themeImages.js';
import { FACTORY_BRANDS } from './hardwareCatalog.js';

export function renderRootChoiceHeader(s1) {
  if (!s1.selectedRootType) {
    return `
      <div style="flex:1; display:flex; flex-direction:column; min-height:0;">
        <div style="font-size:10px; font-weight:700; color:var(--color-text-dim); text-transform:uppercase; letter-spacing:0.6px; margin-bottom:8px; flex-shrink:0;">
          ${t('audiolab.stage1.step1Title', '1. Elige lo que deseas medir')}
        </div>
        <div class="target-root-grid">
          <div id="choicePhysical" class="target-type-choice">
            <div class="target-type-thumb">
              <img src="${getThemeHardwareImage()}" alt="Physical Hardware" class="target-choice-img theme-img-hard" />
            </div>
            <div>
              <div style="font-weight:800; font-size:13px; color:var(--color-text-main);">${t('audiolab.stage1.physicalHardware', 'HARDWARE FÍSICO')}</div>
              <div style="font-size:10.5px; color:var(--color-text-dim); margin-top:4px; line-height:1.35;">
                ${t('audiolab.stage1.physicalHardwareDesc', 'Pedales analógicos, sintetizadores, módulos Eurorack, equipo outboard y dispositivos a medida.')}
              </div>
            </div>
          </div>
          <div id="choiceVst3" class="target-type-choice">
            <div class="target-type-thumb">
              <img src="${getThemeVstImage()}" alt="VST3 Plugin" class="target-choice-img theme-img-vst" />
            </div>
            <div>
              <div style="font-weight:800; font-size:13px; color:var(--color-text-main);">${t('audiolab.stage1.vst3Plugin', 'PLUGIN VST3')}</div>
              <div style="font-size:10.5px; color:var(--color-text-dim); margin-top:4px; line-height:1.35;">
                ${t('audiolab.stage1.vst3PluginDesc', 'Instrumentos virtuales y plugins de efectos de audio instalados en este ordenador.')}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  const isPhys = s1.selectedRootType === 'PHYSICAL';
  return `
    <div class="target-type-header-row">
      <div class="target-type-header-left">
        <img src="${isPhys ? getThemeHardwareImage() : getThemeVstImage()}" alt="${s1.selectedRootType}" class="target-type-header-icon ${isPhys ? 'theme-img-hard' : 'theme-img-vst'}" />
        <div class="target-type-header-info">
          <div class="target-type-header-badge">${t('audiolab.stage1.targetTypeBadge', 'TIPO DE TARGET')}</div>
          <div class="target-type-header-title">
            ${isPhys ? t('audiolab.stage1.physicalHardware', 'HARDWARE FÍSICO') : t('audiolab.stage1.vst3Plugin', 'PLUGIN VST3')}
          </div>
        </div>
      </div>
      <button id="btnChangeTargetType" type="button" class="btn btn-sm btn-outline target-change-btn" title="${t('audiolab.stage1.changeTargetTooltip', 'Cambiar tipo de objetivo (Físico vs VST3)')}">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">
          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
        </svg>
        <span>${t('audiolab.stage1.changeBtn', 'Cambiar')}</span>
      </button>
    </div>
  `;
}

export function renderBrandsGridOrList(s1) {
  return `
    <div style="display:flex; flex-direction:column; gap:8px; margin-top:12px; flex:1; min-height:0;">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-shrink:0;">
        <div style="font-size:10px; font-weight:700; color:var(--color-text-dim); text-transform:uppercase; letter-spacing:0.6px;">
          ${t('audiolab.stage1.step2SelectBrand', '2. Selecciona Fabricante / Marca')}
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <button id="btnStage1AutoDetectMidi" type="button" class="btn btn-sm btn-outline" style="border-color:var(--color-accent); color:var(--color-accent); font-size:10.5px; padding:3px 10px; font-weight:700; display:flex; align-items:center; gap:4px;" title="${t('audiolab.stage1.autoDetectMidiTooltip', 'Consultar puertos MIDI/USB para auto-detectar dispositivo')}">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
            ${t('audiolab.stage1.autoDetectMidiBtn', 'Auto-Detectar Dispositivo MIDI')}
          </button>
          <div class="view-mode-toggle-group">
            <button id="btnViewBrandGrid" type="button" class="view-mode-btn ${s1.brandViewMode === 'grid' ? 'active' : ''}" title="Vista Rejilla (Grid View)">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect>
                <rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect>
              </svg>
            </button>
            <button id="btnViewBrandList" type="button" class="view-mode-btn ${s1.brandViewMode === 'list' ? 'active' : ''}" title="Vista Lista (List View)">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line>
                <line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line>
                <line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line>
              </svg>
            </button>
          </div>
        </div>
      </div>

      <div class="brands-scroll-container">
        ${s1.brandViewMode === 'grid' ? `
          <div class="brand-cards-grid">
            <div data-brand="unlisted" class="brand-card-item brand-unlisted-card" title="${t('audiolab.stage1.unlistedTitle', 'Dispositivo no catalogado / Personalizado')}">
              <div style="font-size:24px; font-weight:800; color:var(--color-info); line-height:1;">+</div>
              <div style="font-size:11px; font-weight:700; color:var(--color-text-main); margin-top:4px;">${t('audiolab.stage1.unlistedDevice', 'Dispositivo No Catalogado')}</div>
              <span class="brand-tooltip">${t('audiolab.stage1.unlistedTooltip', 'Hardware Personalizado / DIY')}</span>
            </div>
            ${FACTORY_BRANDS.filter(b => !b.isUnlisted).map(b => `
              <div data-brand="${b.id}" class="brand-card-item" title="${b.name}">
                <img src="${resolveBrandLogo(b.logo)}" alt="${b.name}" class="brand-logo-img" />
                <span class="brand-tooltip">${b.name}</span>
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="brand-list-view">
            <div data-brand="unlisted" class="brand-list-item brand-unlisted-list-item" title="${t('audiolab.stage1.unlistedTitle', 'Dispositivo no catalogado / Personalizado')}">
              <div class="brand-list-logo-box brand-unlisted-logo-box">
                <span style="font-size:20px; font-weight:800; color:var(--color-info); line-height:1;">+</span>
              </div>
              <div class="brand-list-info">
                <div class="brand-list-name">${t('audiolab.stage1.unlistedDevice', 'Dispositivo No Catalogado')}</div>
                <div class="brand-list-meta">${t('audiolab.stage1.unlistedMeta', 'Define parámetros personalizados o importa un contrato JSON')}</div>
              </div>
              <div class="brand-list-action">
                <span class="brand-list-count">Custom</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="brand-list-arrow"><polyline points="9 18 15 12 9 6"></polyline></svg>
              </div>
            </div>
            ${FACTORY_BRANDS.filter(b => !b.isUnlisted).map(b => `
              <div data-brand="${b.id}" class="brand-list-item" title="${b.name}">
                <div class="brand-list-logo-box">
                  <img src="${resolveBrandLogo(b.logo)}" alt="${b.name}" class="brand-list-logo-img" />
                </div>
                <div class="brand-list-info">
                  <div class="brand-list-name">${b.name}</div>
                  <div class="brand-list-meta">${(b.models && b.models.length) ? `${b.models.length} model${b.models.length > 1 ? 's' : ''} available` : 'Hardware catalog'}</div>
                </div>
                <div class="brand-list-action">
                  <span class="brand-list-count">${b.models ? `${b.models.length} models` : ''}</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="brand-list-arrow"><polyline points="9 18 15 12 9 6"></polyline></svg>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    </div>
  `;
}
