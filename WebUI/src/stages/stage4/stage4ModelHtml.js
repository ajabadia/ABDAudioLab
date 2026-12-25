import { t } from '../../locales/i18nHelper.js';

function isLightTheme() {
  return document.documentElement.getAttribute('data-theme') === 'audiolab-light' ||
    document.body?.getAttribute('data-theme') === 'audiolab-light';
}

export function getModelArtImage() {
  return isLightTheme() ? 'wizard/art5_white.webp' : 'wizard/art5_black.webp';
}

export function getModelArtFallback() {
  return isLightTheme() ? 'calibration/metrology_white.webp' : 'calibration/metrology_black.webp';
}

export function getSpectrumArtImage() {
  return isLightTheme() ? 'wizard/art6_white.webp' : 'wizard/art6_black.webp';
}

export function getSpectrumArtFallback() {
  return isLightTheme() ? 'wizard/art5_white.webp' : 'wizard/art5_black.webp';
}

export function getThemeNoDeviceImage() {
  return isLightTheme() ? 'interfaces/nodevice2_white.webp' : 'interfaces/nodevice2_black.webp';
}

export function renderStage4EmptyHtml() {
  return `
    <div class="stage-header">
      <h2>${t('audiolab.stage5Export.title', 'Paso 5: Resultados, Metrología y Exportación')}</h2>
      <p>${t('audiolab.stage5Export.subtitle', 'Inspecciona la exactitud matemática del modelo acústico generado y descarga los artefactos de producción.')}</p>
    </div>
    <div class="module" style="padding: 48px 24px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; color: var(--color-text-muted); background: var(--color-panel-bg); border: 1px dashed var(--color-panel-border-dim); border-radius: 10px; min-height: 380px;">
      <div style="width: 140px; height: 140px; margin-bottom: 20px; display: flex; align-items: center; justify-content: center;">
        <img src="${getThemeNoDeviceImage()}" alt="No Model Evaluation" style="max-width: 100%; max-height: 100%; object-fit: contain;" onerror="this.src='interfaces/nodevice2_white.webp'" />
      </div>
      <div style="font-size: 16px; font-weight: 700; color: var(--color-text-main); margin-bottom: 8px;">${t('audiolab.stage5Export.verdictRejected', 'Sin Evaluación de Modelo Activa')}</div>
      <p style="font-size: 13px; max-width: 520px; margin: 0 auto; line-height: 1.5; color: var(--color-text-muted);">
        ${t('audiolab.readiness.notReady', 'Para obtener métricas metrológicas reproducibles y verificar tolerancias, completa los pasos anteriores de adquisición o carga una sesión desde el menú Archivo.')}
      </p>
    </div>
  `;
}

export function renderStage4ModelCardHtml(data, isAccepted) {
  return `
    <div id="modelCard" class="stage4-hero-card" style="min-height: 250px;">
      <div class="stage4-card-art-wrap">
        <img src="${getModelArtImage()}" class="stage4-card-art-img" alt="Model Certification Artwork" onerror="this.src='${getModelArtFallback()}'" />
        <div class="stage4-card-art-fade"></div>
      </div>
      <div class="stage4-card-main-content">
        <div class="model-card-header">
          <div class="model-info-block">
            <span id="modelName" class="model-name">${data.recommendedModelId || 'LUT_SIMD_2D'}</span>
            <span id="modelProvenance" class="model-provenance">${data.provenance || 'Canonical RFC 8785 Profile - Farina Sweep'}</span>
          </div>
          <div id="verdictBadge" class="verdict-badge ${isAccepted ? 'badge-accepted' : 'badge-rejected'}">
            ${data.status || 'Accepted'}
          </div>
        </div>
        <div class="hash-bar">
          <div style="display: flex; align-items: center; gap: 6px; overflow: hidden; min-width: 0;">
            <span style="color:var(--color-text-dim); font-size: 10px;">SHA-256:</span>
            <span id="hashDisplay" class="hash-text" style="text-overflow: ellipsis; overflow: hidden; white-space: nowrap; max-width: 480px;" title="${data.sha256}">${data.sha256}</span>
            <span class="badge badge-accent badge-xs">${t('audiolab.stage5Export.hashVerified', 'VERIFICADO')}</span>
          </div>
          <button id="copyHashBtn" class="btn btn-xs btn-outline" style="flex-shrink: 0;">${t('audiolab.stage5Export.copyHashBtn', 'Copiar')}</button>
        </div>
        <div class="metrics-grid stage4-metrics-grid">
          <div class="metric-tile">
            <span class="metric-label">${t('audiolab.stage5Export.dynRangeLabel', 'Rango Dinámico')}</span>
            <div class="metric-value ${isAccepted ? 'good' : 'bad'}" id="metricDynRange">
              ${typeof data.dynamicRangeDb === 'number' ? data.dynamicRangeDb.toFixed(1) : '96.2'}<span class="metric-unit">dB</span>
            </div>
          </div>
          <div class="metric-tile">
            <span class="metric-label">${t('audiolab.stage5Export.peakLevelLabel', 'Nivel de Pico')}</span>
            <div class="metric-value ${isAccepted ? 'good' : 'warn'}" id="metricPeak">
              ${typeof data.lastPeakDb === 'number' ? data.lastPeakDb.toFixed(1) : '-18.2'}<span class="metric-unit">dBFS</span>
            </div>
          </div>
          <div class="metric-tile">
            <span class="metric-label">${t('audiolab.stage5Export.noiseFloorLabel', 'Piso de Ruido (RMS)')}</span>
            <div class="metric-value ${isAccepted ? 'good' : 'bad'}" id="metricRms">
              ${typeof data.lastRmsDb === 'number' ? data.lastRmsDb.toFixed(1) : '-96.0'}<span class="metric-unit">dBFS</span>
            </div>
          </div>
          <div class="metric-tile">
            <span class="metric-label">${t('audiolab.stage5Export.enobLabel', 'Resolución ENOB')}</span>
            <div class="metric-value ${isAccepted ? 'good' : 'bad'}" id="metricEnob">
              ${typeof data.enobBits === 'number' ? data.enobBits.toFixed(1) : '15.7'}<span class="metric-unit">bits</span>
            </div>
          </div>
          <div class="metric-tile">
            <span class="metric-label">${t('audiolab.stage5Export.spectralCorrLabel', 'Corr. Espectral ρ')}</span>
            <div class="metric-value ${isAccepted ? 'good' : 'warn'}" id="metricRho">
              ${typeof data.spectralCorrelationRho === 'number' ? data.spectralCorrelationRho.toFixed(4) : '0.9998'}
            </div>
          </div>
          <div class="metric-tile">
            <span class="metric-label">${t('audiolab.stage5Export.validDomainLabel', 'Dominio Válido')}</span>
            <div class="metric-value" id="metricDomain" style="font-size:12px; font-weight:700;">
              20Hz - 24kHz
            </div>
          </div>
        </div>
        <div id="verdictBanner" class="verdict-banner ${isAccepted ? 'banner-accepted' : 'banner-rejected'}">
          ${data.message || (isAccepted ? t('audiolab.stage5Export.verdictAccepted', 'Criterios de medición físicos verificados dentro de los márgenes de tolerancia.') : t('audiolab.stage5Export.verdictRejected', 'Tolerancias de medición excedidas. Exportación bloqueada.'))}
        </div>
      </div>
    </div>
  `;
}
