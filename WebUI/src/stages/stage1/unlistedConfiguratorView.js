import { t } from '../../locales/i18nHelper.js';
import { getThemeEurorackImage, resolveThemeImage } from './themeImages.js';
import { UNLISTED_TYPOLOGIES } from './unlistedTypologies.js';
import { getTargetVersionBadge } from './stage1State.js';

export function renderUnlistedConfigurator(s1, state) {
  const typo = UNLISTED_TYPOLOGIES.find(item => item.id === s1.unlistedTypologyId) || UNLISTED_TYPOLOGIES[0];
  const isModular = typo.id === 'modular';
  const typoImgSrc = isModular ? getThemeEurorackImage() : resolveThemeImage(typo.image);
  const badge = getTargetVersionBadge(s1.candidateTarget || state.selectedTarget);

  return `
    <div style="display:flex; flex-direction:column; gap:12px; padding:14px; background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); border-radius:var(--radius-md); margin-top:4px;">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div>
          <span style="font-size:10px; font-weight:700; color:var(--color-info); text-transform:uppercase; letter-spacing:0.5px;">
            ${t('audiolab.stage1.customHardwareSetup', 'Configuración de Hardware Personalizado')}
          </span>
          <div style="font-size:9.5px; color:var(--color-text-dim);">${t('audiolab.stage1.customHardwareSub', 'Define parámetros manuales o importa un perfil de contrato')}</div>
        </div>
      </div>

      ${!s1.unlistedTypologyId ? `
        <div>
          <label style="font-size:10px; font-weight:700; color:var(--color-text-muted); display:block; margin-bottom:8px; text-transform:uppercase;">
            ${t('audiolab.stage1.hardwareTypologyLabel', 'Tipología de Hardware')}
          </label>
          <div class="hardware-typology-grid">
            ${UNLISTED_TYPOLOGIES.map(item => {
              const mod = item.id === 'modular';
              const imgSrc = mod ? getThemeEurorackImage() : resolveThemeImage(item.image);
              return `
                <div data-typology="${item.id}" class="model-item-card" style="padding:10px; cursor:pointer;">
                  <div class="model-thumb-box" style="height:60px;">
                    <img src="${imgSrc}" alt="${item.name}" class="model-thumb-img ${mod ? 'theme-img-eurorack' : ''}" />
                  </div>
                  <div style="font-size:10.5px; font-weight:700; color:var(--color-text-main); margin-top:4px; line-height:1.2;">${item.name}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
        <div style="padding-top:4px; border-top:1px solid rgba(255,255,255,0.06);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <label style="font-size:10px; font-weight:700; color:var(--color-text-muted); text-transform:uppercase;">${t('audiolab.stage1.equipmentProfileContract', 'Contrato de Perfil de Equipo (.json)')}</label>
            <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
              <input type="file" id="fileUnlistedContract" accept=".json" style="display:none;" />
              <button id="btnImportContract" type="button" class="btn btn-outline btn-sm" style="display:flex; align-items:center; gap:5px; font-size:10px; font-weight:700; padding:4px 10px;" title="${t('audiolab.stage1.importContractTooltip', 'Importar perfil de hardware en formato JSON')}">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                <span>${t('audiolab.stage1.importContractBtn', 'Importar Contrato (.json)')}</span>
              </button>
              <button id="btnExportUnlistedContract" type="button" class="btn btn-outline btn-sm" style="display:flex; align-items:center; gap:5px; font-size:10px; font-weight:700; padding:4px 10px;" title="${t('audiolab.stage1.generateSampleTooltip', 'Generar y descargar plantilla JSON de ejemplo')}">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                <span>${t('audiolab.stage1.generateSampleBtn', 'Generar Ejemplo (.json)')}</span>
              </button>
              <button id="btnDownloadContractSpec" type="button" class="btn btn-outline btn-sm" style="display:flex; align-items:center; gap:5px; font-size:10px; font-weight:700; padding:4px 10px;" title="${t('audiolab.stage1.downloadSpecTooltip', 'Descargar especificaciones técnicas y plantillas Markdown (.md)')}">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
                <span>${t('audiolab.stage1.getSpecBtn', 'Especificación y Plantillas (.md)')}</span>
              </button>
            </div>
          </div>
        </div>
      ` : `
        <div class="target-type-header-row" style="margin-top:2px;">
          <div class="target-type-header-left">
            <div style="width:38px; height:28px; display:flex; align-items:center; justify-content:center; flex-shrink:0;">
              <img src="${typoImgSrc}" alt="${typo.name}" style="max-width:100%; max-height:100%; object-fit:contain;" class="${isModular ? 'theme-img-eurorack' : ''}" />
            </div>
            <div class="target-type-header-info">
              <div class="target-type-header-badge">${t('audiolab.stage1.hardwareTypologyBadge', 'TIPOLOGÍA HARDWARE')}</div>
              <div class="target-type-header-title">${typo.name}</div>
            </div>
          </div>
          <button id="btnChangeTypology" type="button" class="btn btn-sm btn-outline target-change-btn" title="${t('audiolab.stage1.changeTypologyTooltip', 'Cambiar tipología hardware')}">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg>
            <span>${t('audiolab.stage1.changeBtn', 'Cambiar')}</span>
          </button>
        </div>

        <div>
          <label style="font-size:10px; font-weight:700; color:var(--color-text-muted); display:block; margin-bottom:4px; text-transform:uppercase;">${t('audiolab.stage1.customNamePrompt', 'Nombre del equipo personalizado:')}</label>
          <input id="txtUnlistedName" type="text" class="btn btn-sm" style="width:100%; text-align:left; background:var(--color-panel-surface-elevated); color:var(--color-text-main); font-size:11.5px; padding:8px 10px;" value="${s1.unlistedCustomName}" placeholder="${t('audiolab.stage1.customNamePlaceholder', 'ej. Mi Pedal Overdrive DIY')}" />
        </div>

        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <div style="display:flex; align-items:center; gap:6px;">
              <label style="font-size:10px; font-weight:700; color:var(--color-text-muted); text-transform:uppercase;">${t('audiolab.stage1.equipmentProfileContract', 'Contrato de Perfil de Equipo (.json)')}</label>
              <span class="badge ${badge.badgeClass} badge-xs" style="font-size:8.5px; font-weight:800;">${badge.text}</span>
            </div>
            <button id="btnInspectContractUnlisted" type="button" class="btn btn-outline btn-sm" style="display:flex; align-items:center; gap:5px; font-size:10px; font-weight:700; padding:4px 10px; color:var(--color-accent); border-color:var(--color-accent);" title="${t('audiolab.stage1.manageContractTooltip', 'Gestionar contrato de hardware, versiones y perfil JSON')}">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              <span>${t('audiolab.stage1.manageContractBtn', 'Gestionar Contrato...')}</span>
            </button>
          </div>
        </div>

        <div style="display:flex; align-items:center; justify-content:space-between; padding:8px 10px; background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); border-radius:var(--radius-sm); gap:10px;">
          <div style="display:flex; align-items:center; gap:10px; min-width:0;">
            <div style="width:48px; height:40px; background:var(--color-bg-base); border-radius:4px; border:1px solid var(--color-panel-border); display:flex; align-items:center; justify-content:center; overflow:hidden; flex-shrink:0;">
              <img src="${s1.candidateTarget?.image || s1.unlistedCustomImage || resolveThemeImage(typo.image)}" alt="Device Photo" style="max-width:100%; max-height:100%; object-fit:contain;" />
            </div>
            <div style="min-width:0; overflow:hidden;">
              <div style="font-size:10px; font-weight:700; color:var(--color-text-main); text-overflow:ellipsis; overflow:hidden; white-space:nowrap;">
                ${s1.candidateTarget?.name || s1.unlistedCustomName || typo.name}
              </div>
              <div style="font-size:9.5px; color:var(--color-text-dim);">
                ${s1.candidateTarget?.midi ? t('audiolab.stage1.midiEnabled', 'MIDI Habilitado') : t('audiolab.stage1.manualAudioOnly', 'Solo Audio Manual')} • ${t('audiolab.stage1.artworkGallery', 'Galería Visual')}
              </div>
            </div>
          </div>
          <button id="btnOpenContractQuickSummary" type="button" class="btn btn-outline btn-xs" style="font-size:9px; font-weight:700; flex-shrink:0;" title="${t('audiolab.stage1.configureArtworkTooltip', 'Configurar fotos, automatización MIDI y perfil en el modal de Contrato')}">
            ${t('audiolab.stage1.configureBtn', 'Configurar &rarr;')}
          </button>
        </div>

        <button id="btnConfirmUnlistedModel" type="button" class="btn btn-primary" style="padding:10px 18px; font-weight:700; font-size:11.5px; border-radius:6px; width:100%; margin-top:6px;">
          ${t('audiolab.stage1.selectThisHardwareBtn', 'Seleccionar Este Equipo &rarr;')}
        </button>
      `}
    </div>
  `;
}
