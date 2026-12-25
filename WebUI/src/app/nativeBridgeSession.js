import { t } from '../locales/i18nHelper.js';
import { showModalAlert } from '../components/SoundIdModal.js';

function buildExportSuccessHtml(data) {
  const fp = data.filePath;
  const rows = [
    ['1. Código C++20 SIMD Look-Up Table (.h):', 'var(--color-accent)', fp || 'exports/ModelPackage.h'],
    ['2. Telemetría y Curvas Metrológicas (.json):', 'var(--color-info)', fp ? fp.replace(/\.h$/, '_telemetry.json') : 'exports/telemetry.json'],
    ['3. Manifiesto Criptográfico RFC 8785 (.json):', 'var(--color-warning)', fp ? fp.replace(/\.h$/, '_manifest.json') : 'exports/manifest.json'],
    ['4. Informe de Certificación Interactivo (HTML):', 'var(--color-text-main)', data.htmlReportPath || (fp ? fp.replace(/\.h$/, '_report.html') : 'exports/certification_report.html')],
    ['5. Contenedor Inmutable de Experimento:', 'var(--color-text-dim)', data.experimentFolderPath || 'experiments/...']
  ];
  return `
    <div style="font-size:15px; font-weight:600; color:var(--color-text-main); margin-bottom:10px;">¡Exportación Exitosa!</div>
    <div style="font-size:13px; color:var(--color-text-dim); margin-bottom:18px;">El paquete de producción C++20 y el informe metrológico han sido generados y sellados con éxito:</div>
    <div style="display:flex; flex-direction:column; gap:12px; margin-bottom:16px;">
      ${rows.map(([label, color, val]) => `
        <div>
          <div style="font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.05em; color:var(--color-text-dim); margin-bottom:4px;">${label}</div>
          <div style="background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); border-radius:6px; padding:8px 12px; font-family:Consolas, 'Fira Code', monospace; font-size:11.5px; color:${color}; word-break:break-all; user-select:all;">${val}</div>
        </div>
      `).join('')}
    </div>
  `;
}

export function registerSessionNativeEvents(app) {
  const backend = window.__JUCE__.backend;

  backend.addEventListener('sessionSaved', (data) => {
    if (data && data.succeeded) {
      app.showToast(`Sesión guardada con éxito: ${data.fileName}`);
    } else {
      showModalAlert({
        title: 'Session Save Failed',
        message: `Error al guardar sesión: ${data && data.error ? data.error : 'Fallo de escritura en disco o permisos insuficientes.'}`,
        type: 'error',
        confirmText: 'Got it'
      });
    }
  });

  backend.addEventListener('sessionLoaded', (data) => {
    if (data && data.succeeded) {
      app.showToast(`Sesión / Evaluación cargada: ${data.fileName}`);
      app.updateSessionSummary();
      if (app.currentData && app.currentData.hasEvaluation) app.navigateToStage(5);
      else app.renderCurrentStage();
    } else {
      showModalAlert({
        title: 'Session Load Failed',
        message: `Error al cargar sesión: ${data && data.error ? data.error : 'Fallo al parsear archivo o formato no compatible.'}`,
        type: 'error',
        confirmText: 'Got it'
      });
    }
  });

  backend.addEventListener('newSessionCreated', () => {
    app.showToast('Nueva sesión de profiling inicializada');
    app.resetSessionState();
    app.navigateToStage(1);
  });

  backend.addEventListener('productionPackageExported', (data) => {
    if (data && data.succeeded) {
      app.showToast('Paquete C++20 exportado con éxito');
      showModalAlert({
        title: 'Production Package Exported',
        size: 'large',
        type: 'success',
        confirmText: 'Got it',
        html: buildExportSuccessHtml(data)
      });
    } else {
      showModalAlert({
        title: 'Export Blocked',
        message: (data && data.error) ? data.error : 'La evaluación no cumple los criterios de aceptación metrológicos.',
        type: 'error',
        confirmText: 'Got it'
      });
    }
  });

  backend.addEventListener('scopeWindowStateChanged', (data) => {
    app.isScopeWindowOpen = !!(data && data.isOpen);
    app.showToast(app.isScopeWindowOpen ? 'Osciloscopio ABDScope abierto' : 'Osciloscopio ABDScope cerrado');
  });

  backend.addEventListener('workingDirectoryChanged', (data) => {
    if (data && data.success) {
      const msgTemplate = data.reset
        ? t('audiolab.aiSettings.workdirResetToast', 'Directorio de trabajo restablecido al valor por defecto: {path}')
        : t('audiolab.aiSettings.workdirChangedToast', 'Directorio de trabajo actualizado: {path}');
      app.showToast(msgTemplate.replaceAll('{path}', String(data.path || '')));
    } else {
      const errDetail = (data && data.error) ? data.error : t('audiolab.aiSettings.workdirDefaultErr', 'Ruta no válida o inaccesible.');
      const errTemplate = t('audiolab.aiSettings.workdirErrorMsg', 'Error al cambiar directorio: {error}');
      showModalAlert({
        title: t('audiolab.aiSettings.workdirErrorTitle', 'Error al cambiar directorio'),
        message: errTemplate.replaceAll('{error}', String(errDetail)),
        type: 'error',
        confirmText: t('audiolab.dialogs.understoodBtn', 'Entendido')
      });
    }
  });

  backend.addEventListener('labDataPathsUpdated', (data) => {
    app.labDataPaths = data || null;
    window.dispatchEvent(new CustomEvent('labDataPathsUpdated', { detail: data }));
  });

  backend.addEventListener('sharedModelsStatusResult', (data) => {
    if (data && data.workdir) app.sharedModelsStatus = data;
    window.dispatchEvent(new CustomEvent('sharedModelsStatusResult', { detail: data }));
  });

  backend.addEventListener('systemAlert', (data) => {
    if (!data) return;
    const title = data.title || 'System Alert';
    let message = '';
    if (data.cause) message += data.cause;
    if (data.impact) message += (message ? '\n\n' : '') + data.impact;
    if (data.recommendedAction) message += (message ? '\n\n' : '') + data.recommendedAction;
    const sev = ['error', 'warning', 'info', 'success'].includes(data.severity) ? data.severity : 'warning';
    showModalAlert({
      title,
      message: message || 'Notice from hardware/audio engine.',
      type: sev,
      confirmText: 'Got it',
      secondaryText: 'Audio Settings',
      onSecondary: () => app.openAudioSettings()
    });
  });
}
