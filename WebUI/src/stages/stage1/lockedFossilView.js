import { t } from '../../locales/i18nHelper.js';
import { resolveThemeImage } from './themeImages.js';
import { getTargetVersionBadge } from './stage1State.js';

export function renderLockedFossilView(s1, state) {
  const target = state.selectedTarget || s1.candidateTarget;
  const badge = getTargetVersionBadge(target);

  return `
    <div class="locked-target-container" style="flex:1; display:flex; flex-direction:column; justify-content:space-between; height:100%; box-sizing:border-box;">
      <div style="display:flex; justify-content:space-between; align-items:flex-start;">
        <div>
          <div style="font-size:9.5px; font-weight:700; color:var(--color-accent); text-transform:uppercase; letter-spacing:0.8px;">
            ${t('audiolab.stage1.activeTargetSealed', 'DISPOSITIVO ACTIVO (SELLADO)')}
          </div>
          <div style="font-size:18px; font-weight:800; color:var(--color-text-main); margin-top:2px;">
            ${target.name || 'Hardware Target'}
          </div>
          <div style="font-size:11px; color:var(--color-text-dim); margin-top:2px;">
            ${target.category || 'Audio Device'} • ${target.shortName || target.name}
          </div>
        </div>
        <span class="status-badge status-active" style="padding:4px 10px; font-size:10px; font-weight:800; border-radius:4px;">
          ${t('audiolab.stage1.certifiedBadge', 'CERTIFICADO')}
        </span>
      </div>

      <div class="fossil-specs-card">
        <div class="fossil-thumb-card">
          <img src="${target.isPlugin ? s1.resolvePluginCover(target) : resolveThemeImage(target.image)}" alt="${target.name}" style="max-width:100%; max-height:100%; object-fit:contain;" />
        </div>
        <div style="display:flex; flex-direction:column; gap:4px; font-size:11px; flex:1;">
          <div><strong style="color:var(--color-text-dim);">${t('audiolab.stage1.deviceTypeLabel', 'Tipo de Dispositivo:')}</strong> <span style="color:var(--color-accent); font-weight:700;">${target.deviceType || (target.isPlugin ? 'VIRTUAL_PLUGIN' : 'ANALOGUE_HARDWARE')}</span></div>
          <div><strong style="color:var(--color-text-dim);">${t('audiolab.stage1.controlProtocolLabel', 'Protocolo de Control:')}</strong> <span style="color:var(--color-text-main);">${target.protocol || (target.isPlugin ? (target.midi ? 'VST3 Parameter & MIDI Automation' : 'VST3 Parameter Automation') : (target.midi ? 'MIDI CC / SysEx Automation' : 'Manual Potentiometer Adjustment'))}</span></div>
          <div><strong style="color:var(--color-text-dim);">${t('audiolab.stage1.audioRoutingLabel', 'Enrutamiento de Audio:')}</strong> <span style="color:var(--color-text-main);">${target.routingNotes || (target.isPlugin ? 'DAW / Test Host Internal Bus (Zero Latency Direct I/O)' : 'Probe Out 1 -> Audio In 1')}</span></div>
          <div><strong style="color:var(--color-text-dim);">${t('audiolab.stage1.sessionStateLabel', 'Estado de la Sesión:')}</strong> <span style="color:var(--color-text-dim);">${t('audiolab.stage1.sessionStateImmutable', 'Inmutable • Lista para Guardar (.abdsess)')}</span></div>
        </div>
      </div>

      <div style="padding:10px 12px; background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); border-radius:var(--radius-md); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div>
          <div style="font-size:10.5px; font-weight:700; color:var(--color-text-main); display:flex; align-items:center; gap:6px;">
            <span>${t('audiolab.stage1.contractHeader', 'Contrato de Perfil de Equipo (.json)')}</span>
            <span class="badge ${badge.badgeClass} badge-xs" style="font-size:9px; font-weight:800;">${badge.text}</span>
          </div>
          <div style="font-size:9.5px; color:var(--color-text-dim);">${t('audiolab.stage1.contractDesc', 'Especificación declarativa de parámetros y configuración de E/S')}</div>
        </div>
        <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
          <button id="btnInspectContractLocked" type="button" class="btn btn-outline btn-sm" style="display:flex; align-items:center; gap:5px; font-size:10.5px; font-weight:700; padding:4px 10px; color:var(--color-accent); border-color:var(--color-accent);" title="${t('audiolab.stage1.manageContractTooltip', 'Gestionar contrato de hardware, versiones y perfil JSON')}">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            <span>${t('audiolab.stage1.manageContractBtn', 'Gestionar Contrato...')}</span>
          </button>
        </div>
      </div>

      ${target.isPlugin ? renderLockedVstHostPanel(state) : ''}

      <div style="display:flex; gap:10px; align-items:center;">
        <button id="btnSaveSession" type="button" class="btn btn-outline" style="display:flex; align-items:center; justify-content:center; gap:8px; padding:9px 16px; font-weight:700; font-size:11.5px; border-radius:6px; flex:1;">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
            <polyline points="17 21 17 13 7 13 7 21"></polyline>
            <polyline points="7 3 7 8 15 8"></polyline>
          </svg>
          <span>${t('audiolab.stage1.saveSessionBtn', 'Guardar Sesión (.abdsess)')}</span>
        </button>
        <button id="btnSaveSessionAs" type="button" class="btn btn-outline" style="padding:9px 14px; font-weight:700; font-size:11.5px; border-radius:6px;">
          ${t('audiolab.stage1.saveSessionAsBtn', 'Guardar Como...')}
        </button>
      </div>

      <div style="padding:10px 12px; background:rgba(0, 230, 118, 0.08); border:1px solid rgba(0, 230, 118, 0.2); border-radius:6px; font-size:11px; line-height:1.4; color:var(--color-text-main);">
        ${t('audiolab.stage1.lockedSessionNotice', 'El dispositivo objetivo está sellado en el contexto de la sesión. Para medir un dispositivo físico o VST3 diferente, inicia una nueva sesión desde el menú Archivo.')}
      </div>
    </div>
  `;
}

function renderLockedVstHostPanel(state) {
  return `
    <div style="padding:12px 14px; background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); border-radius:var(--radius-md); display:flex; flex-direction:column; gap:8px;">
      <div style="font-size:10px; font-weight:700; color:var(--color-accent); text-transform:uppercase; letter-spacing:0.6px; display:flex; justify-content:space-between; align-items:center;">
        <span>${t('audiolab.stage1.vstHostActions', 'ACCIONES DE HOST DE PLUGIN VST3')}</span>
        <span class="badge badge-success badge-xs">${state.isPluginWindowOpen ? t('audiolab.stage1.vstGuiOpen', 'VENTANA GUI ABIERTA') : t('audiolab.stage1.vstActive', 'PLUGIN ACTIVO')}</span>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button id="btnTogglePluginGuiLocked" type="button" class="btn btn-primary btn-sm" style="flex:1; min-width:130px; font-size:11px; font-weight:700; display:flex; align-items:center; justify-content:center; gap:6px;">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>
          <span>${state.isPluginWindowOpen ? t('audiolab.stage1.closeVstGui', 'Cerrar GUI VST') : t('audiolab.stage1.openVstGui', 'Abrir GUI VST')}</span>
        </button>
        <input type="file" id="fileVstCoverLocked" accept="image/png,image/jpeg,image/webp" style="display:none;" />
        <button id="btnImportVstCoverLocked" type="button" class="btn btn-outline btn-sm" style="font-size:11px; font-weight:700; display:flex; align-items:center; gap:5px;" title="${t('audiolab.stage1.importCoverTooltip', 'Importar captura o imagen de portada para este plugin')}">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
          <span>${t('audiolab.stage1.importCoverBtn', 'Importar Portada...')}</span>
        </button>
        <button id="btnCaptureVstImageLocked" type="button" class="btn btn-outline btn-sm" style="font-size:11px; font-weight:700; display:flex; align-items:center; gap:5px;" title="${t('audiolab.stage1.captureSnapshotTooltip', 'Capturar instantánea desde la ventana VST')}">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>
          <span>${t('audiolab.stage1.captureSnapshotBtn', 'Capturar Instantánea')}</span>
        </button>
        <button id="btnAuditVst3Locked" type="button" class="btn btn-outline btn-sm" style="font-size:11px; font-weight:700; display:flex; align-items:center; gap:5px; border-color:var(--color-accent); color:var(--color-accent);" title="${t('audiolab.stage1.auditVstTooltip', 'Auditar determinismo, reinicio limpio y persistencia de estado del plugin')}">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <span>${t('audiolab.stage1.auditVstBtn', 'Auditar VST3...')}</span>
        </button>
      </div>
      <div id="vst3AuditResultsBox" style="display:none; margin-top:4px; padding:10px 12px; background:rgba(0,0,0,0.35); border:1px solid var(--color-panel-border-dim); border-radius:6px; font-size:11px;"></div>
      <div style="display:flex; justify-content:space-between; align-items:center; padding-top:6px; border-top:1px solid var(--color-panel-border);">
        <span style="font-size:10.5px; color:var(--color-text-dim);">${t('audiolab.stage1.auditionMidiLabel', 'Audicionar sonido mediante teclado MIDI:')}</span>
        <button id="btnOpenVirtualKeyboardLocked" type="button" class="btn btn-outline btn-sm" style="font-size:10.5px; font-weight:700; color:var(--color-accent); border-color:var(--color-accent); display:inline-flex; align-items:center; gap:6px;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><rect width="20" height="14" x="2" y="5" rx="2"/><path d="M6 5v7"/><path d="M10 5v7"/><path d="M14 5v7"/><path d="M18 5v7"/><path d="M2 12h20"/></svg>
          ${t('audiolab.stage1.openVirtualKeyboardBtn', 'Abrir Teclado MIDI (Ctrl+K)')}
        </button>
      </div>
    </div>
  `;
}
