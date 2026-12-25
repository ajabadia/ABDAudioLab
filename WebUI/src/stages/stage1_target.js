import { StudioTopology } from '@components/studioTopology.js';
import { t } from '../locales/i18nHelper.js';
import { buildTopologyData } from './stage1/topologyBuilder.js';
import { createStage1State } from './stage1/stage1State.js';
import { renderLockedFossilView } from './stage1/lockedFossilView.js';
import { renderSelectionFlowView } from './stage1/selectionFlowView.js';
import { bindSelectionEvents } from './stage1/eventsSelection.js';
import { bindContractAndLockEvents } from './stage1/eventsContractAndLock.js';
import { bindVst3Events } from './stage1/eventsVst3.js';

export {
  getThemeHardwareImage,
  getThemeVstImage,
  getThemeEurorackImage,
  getThemeDigitalSynthImage,
  getThemePedalImage,
  getThemeAnalogSynthImage,
  getThemeDrumMachineImage,
  getThemeDesktopModuleImage,
  getThemePreampImage,
  getThemeRackImage,
  getThemeCabinetImage,
  getThemeAudioInterfaceImage,
  getThemeNoDeviceImage,
  resolveThemeImage,
  resolveBrandLogo,
  getBlackBrandLogo
} from './stage1/themeImages.js';

export { syncHardwareCatalogFromContracts } from './stage1/hardwareCatalog.js';
export { getTargetImageByIdOrName } from './stage1/unlistedTypologies.js';

export function renderStage1(container, state, onUpdate) {
  const s1 = createStage1State(state, onUpdate);

  function render() {
    container.innerHTML = `
      <div class="stage-header" style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:12px; flex-shrink:0;">
        <div>
          <h2>${t('audiolab.stage1.title', 'Paso 1: Dispositivo y Conexiones Físicas')}</h2>
          <p>${t('audiolab.stage1.subtitle', 'Indica qué equipo o plugin vas a perfilar para generar su contrato acústico y mapa de cableado.')}</p>
        </div>
        ${s1.isTargetLocked ? `
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="status-badge status-active" style="padding:4px 10px; font-size:10px; font-weight:800; letter-spacing:0.5px; text-transform:uppercase;">
              ${t('audiolab.stepper.lockedBadge', 'Dispositivo Bloqueado')}
            </span>
            <button id="btnUnlockTarget" type="button" class="btn btn-outline btn-sm" style="font-size:10.5px; font-weight:700; color:var(--color-warning); border-color:rgba(255,177,66,0.4);">
              ${t('audiolab.stepper.changeTarget', 'Cambiar Dispositivo...')}
            </button>
          </div>
        ` : ''}
      </div>
      <div class="panel-row stage1-grid">
        <div class="module stage1-left-module" style="display:flex; flex-direction:column; gap:14px; min-width:0;">
          ${s1.isTargetLocked ? renderLockedFossilView(s1, state) : renderSelectionFlowView(s1, state)}
        </div>
        <div class="module stage1-right-module" style="display:flex; flex-direction:column; min-width:0; height:100%; flex:1;">
          <div class="module-header" style="display:flex; justify-content:space-between; align-items:center;">
            <span>${t('audiolab.stage1.topologyHeader', 'Topología de Cableado de Estudio')}</span>
            <span style="font-size:10px; font-weight:600; color:var(--color-text-dim);">${t('audiolab.stage1.topologySub', 'Ruta física de audio y MIDI')}</span>
          </div>
          <div id="studioTopologyContainer" style="flex:1; display:flex; flex-direction:column; min-height:480px; height:100%; width:100%; position:relative;"></div>
        </div>
      </div>
    `;

    bindSelectionEvents(container, s1, state, render);
    bindContractAndLockEvents(container, s1, state, onUpdate, render);
    bindVst3Events(container, s1, state, render);

    try {
      const topoMount = container.querySelector('#studioTopologyContainer');
      if (topoMount) {
        const topoData = buildTopologyData(s1.isTargetLocked ? state.selectedTarget : s1.candidateTarget, state.audioDevice);
        if (s1.currentTopologyInstance) {
          s1.currentTopologyInstance.destroy();
          s1.currentTopologyInstance = null;
        }
        s1.currentTopologyInstance = new StudioTopology(topoMount, topoData);
      }
    } catch (err) {
      console.warn('[Stage1] StudioTopology render warning:', err);
    }
  }

  if (s1.selectedRootType === 'PHYSICAL' && s1.selectedBrandId === 'unlisted' && !s1.candidateTarget && s1.unlistedTypologyId) {
    s1.syncCandidateFromUnlisted();
  } else if (s1.candidateTarget) {
    s1.notifyCandidateChanged(s1.candidateTarget);
  }
  render();
}
