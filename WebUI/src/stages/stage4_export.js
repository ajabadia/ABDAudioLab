/**
 * Stage 4: Results & Model Export (Metrology, Spectrum & Production Export)
 */
import { t } from '../locales/i18nHelper.js';
import { parseSpiceOrCsv } from './stage4/spiceParser.js';
import { renderStage4EmptyHtml, renderStage4ModelCardHtml } from './stage4/stage4ModelHtml.js';
import { renderStage4SpectrumAndToolsHtml } from './stage4/stage4ToolsHtml.js';
import { bindStage4Overlay } from './stage4/stage4Overlay.js';
import { bindStage4NeuralAndGreybox } from './stage4/stage4Training.js';
import { bindStage4ExportActions } from './stage4/stage4Dataset.js';

export { parseSpiceOrCsv };

export function renderStage4(container, state, onUpdate) {
  const isNativeHost = typeof window !== 'undefined' && !!(window.__JUCE__ && window.__JUCE__.backend);
  const data = state.currentData;
  const hasEvaluation = data && (data.hasEvaluation !== false) && (data.status || data.recommendedModelId);

  if (!hasEvaluation) {
    container.innerHTML = renderStage4EmptyHtml();
    return;
  }

  const isAccepted = data.status === 'Accepted';
  const isVst = !!(state.activePlugin || state.selectedTarget?.isPlugin || state.selectedTarget?.type === 'vst3' || state.target?.type === 'vst3');
  const targetIdentity = state.activePlugin?.name || state.selectedTarget?.name || (isVst ? 'Plugin VST3' : 'Real Hardware');

  container.innerHTML = `
    <div class="stage4-container">
      <div class="stage-header">
        <h2>${t('audiolab.stage5Export.title', 'Paso 5: Resultados, Metrología y Exportación')}</h2>
        <p>${t('audiolab.stage5Export.subtitle', 'Inspecciona la exactitud matemática del modelo acústico generado y descarga los artefactos de producción.')}</p>
      </div>
      ${renderStage4ModelCardHtml(data, isAccepted)}
      ${renderStage4SpectrumAndToolsHtml(data, isNativeHost)}
    </div>
  `;

  bindStage4Overlay(container, data);
  bindStage4NeuralAndGreybox(container, isNativeHost);
  bindStage4ExportActions(container, state, data, targetIdentity, isNativeHost, onUpdate);
}
