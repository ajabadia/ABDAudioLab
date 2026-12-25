import { showModalAlert, showSoundIdModal } from '../../components/SoundIdModal.js';
import { t } from '../../locales/i18nHelper.js';
import { downloadDatasetFile, generateScientificDataset } from './stage4DatasetExport.js';

export function bindStage4ExportActions(container, state, data, targetIdentity, isNativeHost, onUpdate) {
  const copyBtn = container.querySelector('#copyHashBtn');
  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(data.sha256).then(() => {
        copyBtn.textContent = t('audiolab.stage5Export.copiedHashBtn', 'Copiado');
        setTimeout(() => { copyBtn.textContent = t('audiolab.stage5Export.copyHashBtn', 'Copiar'); }, 1500);
      });
    });
  }

  const exportBtn = container.querySelector('#exportPackageBtn');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      if (state.exportProductionPackage) {
        state.exportProductionPackage();
      } else if (isNativeHost) {
        window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'exportProductionPackage' });
      } else {
        showModalAlert({
          title: t('audiolab.stage5Export.exportNoticeTitle', 'Aviso de Exportación'),
          message: t('audiolab.stage5Export.exportNoticeMsg', 'Modo Demo: Paquete de producción C++20 sellado generado exitosamente.'),
          type: 'success',
          confirmText: t('audiolab.dialogs.understoodBtn', 'Entendido')
        });
      }
    });
  }

  const exportDatasetBtn = container.querySelector('#exportDatasetBtn');
  if (exportDatasetBtn) {
    exportDatasetBtn.addEventListener('click', () => {
      showSoundIdModal({
        title: t('audiolab.stage5Export.datasetModal.title', 'Exportar Dataset de Telemetría Científica'),
        type: 'info',
        html: `
          <div style="font-size: 12px; line-height: 1.5; color: var(--color-text-main); display: flex; flex-direction: column; gap: 12px;">
            <p>${t('audiolab.stage5Export.datasetModal.desc', 'Exporta mediciones físicas empíricas para análisis matemático externo en Python (scipy/pandas), MATLAB, Julia, R o Excel sin requerir compilación C++.')}</p>
            <div style="display: flex; flex-direction: column; gap: 8px; background: var(--color-bg-base); padding: 12px; border-radius: var(--radius-sm); border: 1px solid var(--color-panel-border);">
              <label style="display: flex; align-items: center; gap: 8px; cursor: pointer;">
                <input type="radio" name="datasetFormat" value="csv" checked />
                <span>${t('audiolab.stage5Export.datasetModal.optCsv', '<strong>CSV Tabular</strong> (Normalizado 20Hz-20kHz, magnitud dB, fase, THD, SNR)')}</span>
              </label>
              <label style="display: flex; align-items: center; gap: 8px; cursor: pointer;">
                <input type="radio" name="datasetFormat" value="json" />
                <span>${t('audiolab.stage5Export.datasetModal.optJson', '<strong>JSON Estructurado</strong> (Procedencia completa RFC 8785, cotas metrológicas y puntos)')}</span>
              </label>
            </div>
            <span style="font-size: 11px; color: var(--color-text-dim);">${t('audiolab.stage5Export.datasetModal.footerNote', 'Los archivos de audio (pares Float32 WAV) pueden extraerse independientemente con <em>Exportar Tomas (WAV)</em>.')}</span>
          </div>
        `,
        confirmText: t('audiolab.stage5Export.datasetModal.confirmBtn', 'Descargar Dataset'),
        cancelText: t('audiolab.dialogs.cancelBtn', 'Cancelar')
      }).then(confirmed => {
        if (!confirmed) return;
        const selectedRadio = document.querySelector('input[name="datasetFormat"]:checked');
        const format = selectedRadio ? selectedRadio.value : 'csv';
        const fileObj = generateScientificDataset(data, targetIdentity, format);
        downloadDatasetFile(fileObj.filename, fileObj.content, fileObj.mime);
        if (isNativeHost) {
          window.__JUCE__.backend.emitEvent('nativeEvent', {
            action: 'exportScientificDataset',
            format,
            filename: fileObj.filename,
            content: fileObj.content
          });
        }
      });
    });
  }

  const exportWavsBtn = container.querySelector('#exportWavsBtn');
  if (exportWavsBtn) {
    exportWavsBtn.addEventListener('click', () => {
      if (isNativeHost) {
        window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'exportWavTakes' });
      } else {
        showModalAlert({
          title: t('audiolab.stage5Export.wavTakesExportTitle', 'Exportar Tomas WAV'),
          message: t('audiolab.stage5Export.wavTakesExportMsg', 'Modo Demo: Las tomas de audio WAV crudas se guardan en experiments/raw_audio/'),
          type: 'info',
          confirmText: t('audiolab.dialogs.understoodBtn', 'Entendido')
        });
      }
    });
  }

  const openPlayerBtn = container.querySelector('#openPlayerBtn');
  if (openPlayerBtn) {
    openPlayerBtn.addEventListener('click', () => {
      if (typeof state.openMeasurementViewer === 'function') state.openMeasurementViewer();
      else if (isNativeHost) window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'openMeasurementViewer' });
    });
  }

  const openHtmlBtn = container.querySelector('#openHtmlBtn');
  if (openHtmlBtn) {
    openHtmlBtn.addEventListener('click', () => {
      if (state.openCertificationReport) state.openCertificationReport();
      else if (isNativeHost) window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'openCertificationReport' });
      else window.open('./report_preview.html', '_blank');
    });
  }

  const newSessionBtn = container.querySelector('#newSessionBtn');
  if (newSessionBtn) {
    newSessionBtn.addEventListener('click', () => {
      if (onUpdate) onUpdate('navigateStage', 0);
    });
  }
}
