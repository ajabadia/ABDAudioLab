import { showModalAlert } from '../../components/SoundIdModal.js';
import { t } from '../../locales/i18nHelper.js';
import { parseSpiceOrCsv } from './spiceParser.js';
import { drawDecimatedCurves } from './spectrumPlot.js';

export function bindStage4Overlay(container, data) {
  const spectrumSvg = container.querySelector('#spectrumSvg');
  let activeOverlayPoints = null;

  const updateChartWithOverlay = () => {
    if (!spectrumSvg) return;
    const metrics = drawDecimatedCurves(spectrumSvg, data.curves, activeOverlayPoints);
    const badge = container.querySelector('#overlayMetricsBadge');
    const legendOverlay = container.querySelector('#legendOverlayItem');
    const legendResidual = container.querySelector('#legendResidualItem');
    const clearBtn = container.querySelector('#clearOverlayBtn');

    if (metrics && activeOverlayPoints) {
      if (badge) {
        badge.style.display = 'inline-block';
        badge.textContent = `RMSE: ${metrics.rmse.toFixed(2)} dB | Max Δ: ${metrics.maxAbsDelta.toFixed(2)} dB`;
      }
      if (legendOverlay) legendOverlay.style.display = 'flex';
      if (legendResidual) legendResidual.style.display = 'flex';
      if (clearBtn) clearBtn.style.display = 'inline-block';
    } else {
      if (badge) badge.style.display = 'none';
      if (legendOverlay) legendOverlay.style.display = 'none';
      if (legendResidual) legendResidual.style.display = 'none';
      if (clearBtn) clearBtn.style.display = 'none';
    }
  };

  updateChartWithOverlay();

  const overlaySpiceBtn = container.querySelector('#overlaySpiceBtn');
  const spiceFileInput = container.querySelector('#spiceFileInput');
  const clearOverlayBtn = container.querySelector('#clearOverlayBtn');

  if (overlaySpiceBtn && spiceFileInput) {
    overlaySpiceBtn.addEventListener('click', () => spiceFileInput.click());
    spiceFileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (evt) => {
        const pts = parseSpiceOrCsv(evt.target.result);
        if (pts.length === 0) {
          showModalAlert({
            title: t('audiolab.stage5Export.fileParseErrorTitle', 'Error al Leer Archivo'),
            message: t('audiolab.stage5Export.fileParseErrorMsg', 'No se pudieron extraer puntos de frecuencia/dB del archivo seleccionado. Formatos soportados: exportaciones de texto LTSpice AC, CSV estándar (freq, mag) o curvas JSON.'),
            type: 'warning',
            confirmText: t('audiolab.dialogs.understoodBtn', 'Entendido')
          });
          return;
        }
        activeOverlayPoints = pts;
        updateChartWithOverlay();
      };
      reader.readAsText(file);
    });
  }

  if (clearOverlayBtn && spiceFileInput) {
    clearOverlayBtn.addEventListener('click', () => {
      activeOverlayPoints = null;
      spiceFileInput.value = '';
      updateChartWithOverlay();
    });
  }
}
