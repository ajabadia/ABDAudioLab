import { t } from '../../locales/i18nHelper.js';
import { resolveThemeImage, resolveBrandLogo } from './themeImages.js';
import { FACTORY_BRANDS } from './hardwareCatalog.js';
import { getTargetVersionBadge } from './stage1State.js';
import { renderRootChoiceHeader, renderBrandsGridOrList } from './selectionFlowBrands.js';
import { renderUnlistedConfigurator } from './unlistedConfiguratorView.js';
import { renderFactoryModelsGrid } from './factoryModelsView.js';
import { renderVst3Browser } from './vst3BrowserView.js';

export function renderSelectionFlowView(s1, state) {
  const brand = FACTORY_BRANDS.find(br => br.id === s1.selectedBrandId);
  const candidate = s1.candidateTarget;
  const badge = candidate ? getTargetVersionBadge(candidate) : null;

  return `
    ${renderRootChoiceHeader(s1)}

    ${s1.selectedRootType === 'PHYSICAL' ? `
      ${!s1.selectedBrandId ? renderBrandsGridOrList(s1) : `
        <div class="target-type-header-row" style="margin-top:8px;">
          <div class="target-type-header-left">
            ${brand && brand.logo
              ? `<img src="${resolveBrandLogo(brand.logo)}" alt="${brand.name}" class="target-type-header-icon brand-logo-icon" />`
              : `<span style="font-size:16px; font-weight:800; color:var(--color-info); width:28px; text-align:center;">+</span>`}
            <div class="target-type-header-info">
              <div class="target-type-header-badge">MANUFACTURER</div>
              <div class="target-type-header-title">${brand ? brand.name : 'Unlisted / Custom Hardware'}</div>
            </div>
          </div>
          <button id="btnChangeBrand" type="button" class="btn btn-sm btn-outline target-change-btn" title="Change Manufacturer / Brand">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg>
            <span>Change Brand</span>
          </button>
        </div>

        ${!s1.selectedModelId ? `
          <div style="margin-top:10px; flex:1; min-height:0; display:flex; flex-direction:column;">
            ${s1.selectedBrandId === 'unlisted' ? renderUnlistedConfigurator(s1, state) : renderFactoryModelsGrid(s1)}
          </div>
        ` : `
          <div class="target-type-header-row" style="margin-top:8px;">
            <div class="target-type-header-left">
              <img src="${resolveThemeImage(candidate && candidate.image)}" alt="${candidate ? candidate.name : 'Model'}" class="target-type-header-icon model-thumb-icon" />
              <div class="target-type-header-info">
                <div class="target-type-header-badge">HARDWARE MODEL</div>
                <div class="target-type-header-title">${candidate ? candidate.name : 'Selected Model'}</div>
              </div>
            </div>
            <button id="btnChangeModel" type="button" class="btn btn-sm btn-outline target-change-btn" title="Change Hardware Model">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
              <span>Change Model</span>
            </button>
          </div>
        `}
      `}
    ` : ''}

    ${s1.selectedRootType === 'VST3' ? renderVst3Browser(s1, state) : ''}

    ${(s1.selectedRootType === 'VST3' || (s1.selectedRootType === 'PHYSICAL' && s1.selectedModelId)) && candidate ? `
      <div class="stage1-confirm-card" style="display:flex; flex-direction:column; gap:10px; margin-top:auto; padding:14px; background:var(--color-panel-surface); border:1px solid var(--color-panel-border); border-radius:var(--radius-md); box-sizing:border-box;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div style="font-size:10px; font-weight:700; color:var(--color-text-dim); text-transform:uppercase; letter-spacing:0.5px;">
            ${t('audiolab.stage1.readyToConfirm', 'Listo para Confirmar Dispositivo')}
          </div>
          <span style="font-size:9.5px; font-weight:700; color:var(--color-accent); background:rgba(0,230,118,0.1); padding:2px 8px; border-radius:4px;">
            ${candidate.deviceType || (candidate.isPlugin ? 'VIRTUAL_PLUGIN' : 'CUSTOM')}
          </span>
        </div>

        <div class="fossil-specs-card" style="padding:10px;">
          <div class="fossil-thumb-card" style="width:68px; height:52px;">
            <img src="${candidate.isPlugin ? s1.resolvePluginCover(candidate) : resolveThemeImage(candidate.image)}" alt="${candidate.name}" style="max-width:100%; max-height:100%; object-fit:contain;" />
          </div>
          <div style="flex:1;">
            <div style="font-size:13.5px; font-weight:800; color:var(--color-text-main);">${candidate.name}</div>
            <div style="font-size:10.5px; color:var(--color-text-dim); margin-top:2px;">${candidate.category || 'Target Device'} • ${candidate.midi ? t('audiolab.stage1.midiEnabled', 'MIDI Habilitado') : t('audiolab.stage1.manualAudioOnly', 'Solo Audio Manual')}</div>
          </div>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 10px; background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); border-radius:var(--radius-sm); gap:8px; flex-wrap:wrap;">
          <div>
            <div style="font-size:10px; font-weight:700; color:var(--color-text-main); display:flex; align-items:center; gap:6px;">
              <span>${t('audiolab.stage1.equipmentProfileContract', 'Contrato de Perfil de Equipo (.json)')}</span>
              <span class="badge ${badge.badgeClass} badge-xs" style="font-size:8.5px; font-weight:800;">${badge.text}</span>
            </div>
            <div style="font-size:9px; color:var(--color-text-dim);">${t('audiolab.stage1.equipmentContractDesc', 'Especificación declarativa de parámetros y conexionado E/S')}</div>
          </div>
          <button id="btnInspectContractCandidate" type="button" class="btn btn-outline btn-sm" style="display:flex; align-items:center; gap:5px; font-size:9.5px; font-weight:700; padding:3px 8px; color:var(--color-accent); border-color:var(--color-accent);" title="${t('audiolab.stage1.manageContractTooltip', 'Gestionar contrato de hardware, versiones y perfil JSON')}">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            <span>${t('audiolab.stage1.manageContractBtn', 'Gestionar Contrato...')}</span>
          </button>
        </div>

        <button id="btnConfirmAndLock" type="button" class="btn btn-confirm-lock-glow" style="width:100%; padding:13px; font-weight:800; font-size:12.5px; text-transform:uppercase; letter-spacing:0.8px;">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:middle; margin-right:4px;"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
          ${t('audiolab.stage1.confirmLockBtn', 'Confirmar y Bloquear Dispositivo (Sella la Sesión) &rarr;')}
        </button>
      </div>
    ` : ''}
  `;
}
