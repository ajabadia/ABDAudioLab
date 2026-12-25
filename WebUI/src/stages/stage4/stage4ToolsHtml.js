import { t } from '../../locales/i18nHelper.js';
import { getSpectrumArtImage, getSpectrumArtFallback } from './stage4ModelHtml.js';

export function renderStage4SpectrumAndToolsHtml(data, isNativeHost) {
  return `
    <div class="stage4-hero-card chart-container" style="min-height: 240px;">
      <div class="stage4-card-art-wrap">
        <img src="${getSpectrumArtImage()}" class="stage4-card-art-img" alt="Spectrum & Residual Artwork" onerror="this.src='${getSpectrumArtFallback()}'" />
        <div class="stage4-card-art-fade"></div>
      </div>
      <div class="stage4-card-main-content">
        <div class="chart-header" style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span class="chart-title">${t('audiolab.stage5Export.chartTitle', 'RESPUESTA EN FRECUENCIA Y FUNCIÓN DE TRANSFERENCIA METROLÓGICA (dB)')}</span>
            <span id="overlayMetricsBadge" class="badge badge-accent badge-xs" style="display:none; font-family:var(--font-mono, monospace);"></span>
          </div>
          <div style="display: flex; align-items: center; gap: 14px;">
            <div class="chart-legend">
              <div class="legend-item"><span class="legend-color" style="background: var(--color-accent);"></span>${t('audiolab.stage5Export.legendMeasured', 'Respuesta Medida Hardware')}</div>
              <div class="legend-item"><span class="legend-color" style="background: var(--color-info);"></span>${t('audiolab.stage5Export.legendModel', 'Ajuste del Modelo')}</div>
              <div class="legend-item" id="legendOverlayItem" style="display:none;"><span class="legend-color" style="background: var(--color-info);"></span>${t('audiolab.stage5Export.legendSpice', 'SPICE / Referencia')}</div>
              <div class="legend-item" id="legendResidualItem" style="display:none;"><span class="legend-color" style="background: var(--color-warning);"></span>${t('audiolab.stage5Export.legendResidual', 'Error (ΔdB)')}</div>
            </div>
            <div style="display: flex; align-items: center; gap: 6px;">
              <input type="file" id="spiceFileInput" accept=".csv,.txt,.json,.dat" style="display:none;" />
              <button id="overlaySpiceBtn" class="btn btn-xs btn-outline" style="font-weight:600;" title="${t('audiolab.stage5Export.overlaySpiceTooltip', 'Cargar curva de referencia CSV o análisis AC de SPICE para comparar con el hardware medido')}">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:middle; margin-right:4px;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>${t('audiolab.stage5Export.overlaySpiceBtn', '+ Superponer SPICE / Ref...')}
              </button>
              <button id="clearOverlayBtn" class="btn btn-xs btn-outline" style="display:none;" title="${t('audiolab.stage5Export.clearOverlayTooltip', 'Eliminar curva de referencia superpuesta')}">${t('audiolab.stage5Export.clearOverlayBtn', 'Limpiar')}</button>
            </div>
          </div>
        </div>
        <div style="display: flex; align-items: stretch; flex: 1; min-height: 210px;">
          <svg id="spectrumSvg" class="svg-canvas" viewBox="0 0 860 210" style="width: 100%; height: 210px; min-height: 210px; background: var(--color-bg-base); border-radius: var(--radius-md); border: 1px solid var(--color-panel-border);"></svg>
        </div>
      </div>
    </div>

    <div class="stage4-audition-bar" style="display: flex; justify-content: space-between; align-items: center; padding: 14px 20px; background: var(--color-panel-surface); border: 1px solid var(--color-panel-border); border-radius: var(--radius-md); margin-top: 4px;">
      <div style="display: flex; flex-direction: column; gap: 4px;">
        <div style="display: flex; align-items: center; gap: 8px;">
          <span class="chart-title" style="font-size: 13px; font-weight: 700;">${t('audiolab.stage5Export.fairTitle', 'Verificación de Audio Grabado y Artefactos FAIR')}</span>
          <span class="badge badge-accent badge-xs">WAV Float32</span>
        </div>
        <span style="font-size: 11px; color: var(--color-text-dim);">${t('audiolab.stage5Export.fairSubtitle', 'Inspecciona y escucha los audios grabados verificados del hardware (captura cruda, estímulo de prueba y respuesta al impulso deconvolucionada h[n]).')}</span>
      </div>
      <div style="display: flex; gap: 10px; align-items: center;">
        <button id="openPlayerBtn" class="btn btn-primary btn-md" style="font-weight: 600; padding: 8px 18px;" title="${t('audiolab.stage5Export.openWaveformTooltip', 'Abrir reproductor de audio de medición FAIR para escuchar e inspeccionar ondas grabadas')}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:middle; margin-right:6px;"><path d="M3 10v4M7 6v12M11 3v18M15 8v8M19 11v2M21 12v0"></path></svg>${t('audiolab.stage5Export.openWaveformBtn', 'Abrir Reproductor FAIR')}
        </button>
      </div>
    </div>

    <div class="stage4-audition-bar" style="display: flex; flex-direction: column; gap: 10px; padding: 14px 20px; background: var(--color-panel-surface); border: 1px solid var(--color-panel-border); border-radius: var(--radius-md); margin-top: 4px;">
      <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px;">
        <div style="display: flex; flex-direction: column; gap: 3px;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span class="chart-title" style="font-size: 13px; font-weight: 700;">${t('audiolab.stage5Export.neuralTraining.title', 'Entrenamiento Neuronal Local (NAM / RTNeural)')}</span>
            <span id="neuralTrainStatusBadge" class="badge badge-outline badge-xs">LOCAL (NUMPY / PYTORCH)</span>
          </div>
          <span style="font-size: 11px; color: var(--color-text-dim);">
            ${t('audiolab.stage5Export.neuralTraining.desc', 'Entrena un modelo residual RTNeural 16x16 (cabecera C++20 alignas(16) .h + .json con validacion Holdout 80/20) sobre el par (input.wav, target.wav) exportado.')}
          </span>
        </div>
        <div style="display: flex; gap: 8px; align-items: center;">
          <button id="startNeuralTrainBtn" class="btn btn-outline btn-sm" style="font-weight: 600; ${isNativeHost ? '' : 'opacity: 0.55; cursor: not-allowed;'}" ${isNativeHost ? '' : 'disabled title="Requiere ABDAudioLab Desktop"'}>
            ${t('audiolab.stage5Export.neuralTraining.startBtn', 'Entrenar Modelo RTNeural')}
          </button>
          <button id="cancelNeuralTrainBtn" class="btn btn-outline btn-sm" style="display:none; color:var(--color-warning);">
            ${t('audiolab.stage5Export.neuralTraining.cancelBtn', 'Cancelar')}
          </button>
        </div>
      </div>
      <div id="neuralTrainProgressContainer" style="display: none; flex-direction: column; gap: 6px;">
        <div style="display: flex; justify-content: space-between; font-size: 11px; color: var(--color-text-dim);">
          <span id="neuralTrainProgressText">${t('audiolab.stage5Export.neuralTraining.initWorker', 'Inicializando worker local Python/NumPy...')}</span>
          <span id="neuralTrainMetricsText" style="font-family: monospace;">Epoch 0/80</span>
        </div>
        <div style="width: 100%; height: 6px; background: rgba(0,0,0,0.3); border-radius: 3px; overflow: hidden;">
          <div id="neuralTrainProgressBar" style="width: 0%; height: 100%; background: var(--color-accent); transition: width 0.2s;"></div>
        </div>
      </div>
    </div>

    <div class="stage4-audition-bar" style="display: flex; flex-direction: column; gap: 8px; padding: 14px 20px; background: var(--color-panel-surface); border: 1px solid var(--color-panel-border); border-radius: var(--radius-md); margin-top: 4px;">
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <div style="display: flex; align-items: center; gap: 8px;">
          <span class="chart-title" style="font-size: 13px; font-weight: 700;">${t('audiolab.stage5Export.greybox.title', 'Ajuste de Ecuaciones Físicas C++ (Grey-Box)')}</span>
          <span id="greyboxFitBadge" class="badge badge-outline badge-xs">${t('audiolab.stage5Export.greybox.badgeDeterministic', 'CIENTÍFICO DETERMINISTA')}</span>
        </div>
        <button id="btnFitGreybox" class="btn btn-outline btn-sm" style="font-weight: 600;">
          ${t('audiolab.stage5Export.greybox.fitBtn', 'Ajustar Ley Física C++')}
        </button>
      </div>
      <div id="greyboxSnippetContainer" style="display: none; background: rgba(0,0,0,0.35); padding: 10px 14px; border-radius: 4px; font-family: monospace; font-size: 11px; color: var(--color-accent); border-left: 3px solid var(--color-accent); white-space: pre-wrap;"></div>
    </div>

    <div class="actions-footer">
      <button id="exportPackageBtn" class="btn btn-primary btn-xl" style="flex: 1;" ${data.canExport ? '' : 'disabled'}>
        ${data.canExport ? t('audiolab.stage5Export.exportPackageBtn', 'Exportar Paquete de Producción (C++20, NAM, HTML)') : t('audiolab.stage5Export.exportBlockedBtn', 'Exportación Bloqueada (Verificación Rechazada)')}
      </button>
      <div class="secondary-actions">
        <button id="exportDatasetBtn" class="btn btn-accent btn-xl" style="font-weight:700;" title="${t('audiolab.stage5Export.exportDatasetTooltip', 'Exportar respuesta empírica, fase, armónicos y metrología a dataset abierto CSV o JSON')}">${t('audiolab.stage5Export.exportDatasetBtn', 'Exportar Dataset (CSV / JSON)')}</button>
        <button id="exportWavsBtn" class="btn btn-outline btn-xl" title="${t('audiolab.stage5Export.exportWavsTooltip', 'Abrir directorio con todas las tomas de audio WAV crudo de 24-bit')}">${t('audiolab.stage5Export.exportWavsBtn', 'Exportar Tomas (WAV)')}</button>
        <button id="openHtmlBtn" class="btn btn-info btn-xl">${t('audiolab.stage5Export.openHtmlBtn', 'Abrir Informe HTML')}</button>
        <button id="newSessionBtn" class="btn btn-outline btn-xl">${t('audiolab.stage5Export.newSessionBtn', 'Nueva Sesión')}</button>
      </div>
    </div>
  `;
}
