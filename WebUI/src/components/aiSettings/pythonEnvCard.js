/**
 * Python ML scientific environment card helpers for AiSettingsModal.
 */

import { escapeHtml } from './aiSettingsHelpers.js';

export function buildPythonEnvCardHtml(tr) {
  return `
    <div class="module" style="padding:14px; border:1px solid var(--color-panel-border); border-radius:8px; background:var(--color-panel-surface, rgba(255,255,255,0.02));">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <h4 style="margin:0; font-size:13px; font-weight:700;">${escapeHtml(tr('audiolab.aiSettings.pythonEnvTitle', 'Entorno Científico Python Local (PyTorch / SciPy)'))}</h4>
        <span id="python-env-status-badge" class="badge badge-outline badge-sm">${escapeHtml(tr('audiolab.aiSettings.statusUnknown', 'DESCONOCIDO'))}</span>
      </div>
      <p style="font-size:11.5px; color:var(--color-text-muted); margin:0 0 10px 0;">
        ${escapeHtml(tr('audiolab.aiSettings.pythonEnvDesc', 'Inspecciona el entorno local de Python para optimización numérica SciPy y futuras redes locales PyTorch / RTNeural.'))}
      </p>
      <div id="python-env-details" class="lab-python-env-details">${escapeHtml(tr('audiolab.aiSettings.pythonEnvDetailsPrompt', 'Pulsa "Comprobar Entorno Python" para inspeccionar Python, PyTorch y soporte GPU (CUDA).'))}</div>
      <button type="button" class="btn btn-outline btn-sm" id="btn-check-python-env">${escapeHtml(tr('audiolab.aiSettings.btnCheckPythonEnv', 'Comprobar Entorno Python'))}</button>
    </div>
  `;
}

export function handlePythonEnvResult(modalEl, tr, res) {
  if (!modalEl || !res) return;
  const detailsEl = modalEl.querySelector('#python-env-details');
  const badgeEl = modalEl.querySelector('#python-env-status-badge');
  if (!detailsEl || !badgeEl) return;

  if (res.available) {
    badgeEl.textContent = tr('audiolab.aiSettings.statusReady', 'LISTO');
    badgeEl.className = 'badge badge-accent badge-sm';
    const pyVer = res.pythonVersion ? `Python ${res.pythonVersion}` : 'Python 3.x';
    const torchStr = res.torchAvailable
      ? `${tr('audiolab.aiSettings.torchActive', 'PyTorch activo')}${res.torchVersion ? ` (${res.torchVersion})` : ''}`
      : tr('audiolab.aiSettings.torchMissing', 'PyTorch no instalado');
    const scipyStr = res.scipyAvailable
      ? `${tr('audiolab.aiSettings.scipyActive', 'SciPy activo')}${res.scipyVersion ? ` (${res.scipyVersion})` : ''}`
      : tr('audiolab.aiSettings.scipyMissing', 'SciPy no instalado');
    const cudaStr = res.cudaAvailable
      ? tr('audiolab.aiSettings.cudaActive', 'Aceleración CUDA activa')
      : tr('audiolab.aiSettings.cudaCpuOnly', 'Solo CPU');
    detailsEl.textContent = `${pyVer} • ${torchStr} • ${scipyStr} • ${cudaStr}\n${tr('audiolab.aiSettings.workerReadyMsg', 'Entorno Python local verificado y listo para cálculos científicos.')}`;
  } else {
    badgeEl.textContent = tr('audiolab.aiSettings.statusNotFound', 'NO ENCONTRADO');
    badgeEl.className = 'badge badge-warning badge-sm';
    detailsEl.textContent = tr('audiolab.aiSettings.pythonMissingMsg', 'Python no disponible en el sistema o script de entrenamiento no localizado.');
  }
}

export function bindPythonEnvCard(slotEl, ctx) {
  if (!slotEl) return;
  if (ctx.lastPythonEnvResult) {
    handlePythonEnvResult(ctx.modalEl, (k, fb, vars) => ctx.tr(k, fb, vars), ctx.lastPythonEnvResult);
  }
  const btnCheckPython = slotEl.querySelector('#btn-check-python-env');
  if (!btnCheckPython) return;

  btnCheckPython.addEventListener('click', () => {
    const detailsEl = slotEl.querySelector('#python-env-details');
    const badgeEl = slotEl.querySelector('#python-env-status-badge');
    if (typeof window !== 'undefined' && window.__JUCE__?.backend) {
      if (detailsEl) detailsEl.textContent = ctx.tr('audiolab.aiSettings.queryingEnv', 'Consultando entorno científico local...');
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'checkPythonMlEnvironment' });
    } else {
      if (badgeEl) {
        badgeEl.textContent = ctx.tr('audiolab.aiSettings.statusNativeOnly', 'SOLO NATIVO');
        badgeEl.className = 'badge badge-outline badge-sm';
      }
      if (detailsEl) {
        detailsEl.textContent = ctx.tr(
          'audiolab.aiSettings.pythonNativeOnlyMsg',
          'Disponible en la aplicación nativa de escritorio (JUCE C++).'
        );
      }
    }
  });
}
