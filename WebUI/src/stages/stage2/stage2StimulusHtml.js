import { t } from '../../locales/i18nHelper.js';
import { getMetrologyImage } from './stage2Theme.js';

export function renderStage2StimulusModalHtml() {
  return `
    <div id="modalOverlayStimulus" style="display:none; position:fixed; top:0; left:0; right:0; bottom:0; background:rgba(0, 0, 0, 0.75); backdrop-filter:blur(6px); z-index:99999; align-items:center; justify-content:center; padding:20px;">
      <div class="modal-dialog-watermarked" style="background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); border-radius:var(--radius-lg, 12px); width:100%; max-width:680px; box-shadow:0 24px 60px rgba(0,0,0,0.7); display:flex; flex-direction:column; overflow:hidden; position:relative;">
        <div class="modal-watermark-art">
          <img src="${getMetrologyImage()}" class="modal-watermark-img theme-img-calibration-metrology" alt="Watermark" />
          <div class="modal-watermark-fade"></div>
        </div>
        <div style="position:relative; z-index:2; display:flex; justify-content:space-between; align-items:center; padding:16px 20px; border-bottom:1px solid var(--color-panel-border); background:rgba(0,0,0,0.2);">
          <div>
            <div style="font-size:14px; font-weight:700; color:var(--color-text-main);">${t('audiolab.stage2.stimulusModalTitle', 'Generador de Señales de Calibración WAV')}</div>
            <div style="font-size:10.5px; color:var(--color-text-muted);">${t('audiolab.stage2.stimulusModalSubtitle', 'Síntesis matemática offline para samplers hardware, pendrives o pruebas externas')}</div>
          </div>
          <button id="btnModalCloseStimulus" type="button" class="btn btn-outline btn-circle btn-sm" title="Cerrar" style="display:inline-flex; align-items:center; justify-content:center;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
        <div style="position:relative; z-index:2; padding:20px; display:flex; flex-direction:column; gap:14px;">
          <div style="display:grid; grid-template-columns:1.2fr 0.8fr; gap:12px;">
            <div>
              <label style="font-size:11px; font-weight:700; color:var(--color-text-dim); display:block; margin-bottom:4px;">Tipo de Señal / Estímulo:</label>
              <select id="selStimulusType" style="width:100%; padding:6px 8px; background:var(--color-panel-surface); color:var(--color-text-main); border:1px solid var(--color-panel-border); border-radius:4px; font-size:11px;">
                <option value="farina_sweep" selected>Barrido Farina Log (20 Hz - 20 kHz)</option>
                <option value="pink_noise">Ruido Rosa (Equal Energy / Octave)</option>
                <option value="white_noise">Ruido Blanco (Flat Spectrum)</option>
                <option value="sine">Seno Puro (1.000 Hz Calibración)</option>
                <option value="smpte_imd">IMD SMPTE (60 Hz + 7 kHz, 4:1)</option>
                <option value="ccif_imd">IMD CCIF (19 kHz + 20 kHz, 1:1)</option>
                <option value="amp_ramp">Rampa Lineal de Amplitud (0.0 a 1.0)</option>
                <option value="dirac">Impulso Unitario Dirac</option>
                <option value="sync_pulses">Pulsos de Sincronización Temporal</option>
                <option value="nam_calibration">Tren de Calibración Redes Neuronales NAM</option>
              </select>
            </div>
            <div>
              <label style="font-size:11px; font-weight:700; color:var(--color-text-dim); display:block; margin-bottom:4px;">Frecuencia de Muestreo (Hz):</label>
              <select id="selStimulusSr" style="width:100%; padding:6px 8px; background:var(--color-panel-surface); color:var(--color-text-main); border:1px solid var(--color-panel-border); border-radius:4px; font-size:11px;">
                <option value="44100">44.100 Hz (CD Audio)</option>
                <option value="48000" selected>48.000 Hz (Estándar Estudio)</option>
                <option value="96000">96.000 Hz (Alta Definición)</option>
                <option value="192000">192.000 Hz (Audiófilo / Metrología Extrema)</option>
              </select>
            </div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
            <div>
              <label style="font-size:11px; font-weight:700; color:var(--color-text-dim); display:block; margin-bottom:4px;">Duración (segundos):</label>
              <input id="inputStimulusDur" type="number" min="0.5" max="30.0" step="0.5" value="4.0" style="width:100%; padding:6px 8px; background:var(--color-panel-surface); color:var(--color-text-main); border:1px solid var(--color-panel-border); border-radius:4px; font-size:11px;" />
            </div>
            <div>
              <label style="font-size:11px; font-weight:700; color:var(--color-text-dim); display:block; margin-bottom:4px;">Profundidad de Bits:</label>
              <select id="selStimulusBits" style="width:100%; padding:6px 8px; background:var(--color-panel-surface); color:var(--color-text-main); border:1px solid var(--color-panel-border); border-radius:4px; font-size:11px;">
                <option value="24">PCM 24-bit (Compatibilidad Máxima)</option>
                <option value="32f" selected>IEEE 32-bit Float (Rango Dinámico Infinito)</option>
              </select>
            </div>
          </div>
          <div>
            <label style="font-size:11px; font-weight:700; color:var(--color-text-dim); display:block; margin-bottom:4px;">Nombre / Ruta del Archivo WAV de Salida:</label>
            <input id="inputStimulusOut" type="text" value="exports/stimulus_farina_sweep_48k.wav" style="width:100%; padding:6px 8px; background:var(--color-panel-surface); color:var(--color-text-main); border:1px solid var(--color-panel-border); border-radius:4px; font-family:var(--font-mono, monospace); font-size:11px;" />
          </div>
          <div id="stimulusResultBox" style="display:none; padding:10px 12px; background:rgba(0,0,0,0.3); border:1px solid var(--color-panel-border-dim); border-radius:6px; font-size:11px;"></div>
        </div>
        <div style="position:relative; z-index:2; display:flex; justify-content:flex-end; gap:10px; align-items:center; padding:14px 20px; border-top:1px solid var(--color-panel-border); background:rgba(0,0,0,0.2);">
          <button id="btnModalCancelStimulus" type="button" class="btn btn-sm btn-outline">${t('audiolab.common.cancel', 'Cancelar')}</button>
          <button id="btnGenerateStimulusAction" type="button" class="btn btn-primary btn-lg">${t('audiolab.stage2.btnGenerateWav', 'Generar Archivo WAV')}</button>
        </div>
      </div>
    </div>
  `;
}
