import { showModalAlert } from '../components/SoundIdModal.js';

function resolveLoadedPluginCover(app, data, pName) {
  let cover = data.snapshotUrl || null;
  if (!cover && app.selectedTarget?.isPlugin && app.selectedTarget.image && !app.selectedTarget.image.includes('generic-vst3') && !app.selectedTarget.image.includes('vst3_')) {
    cover = app.selectedTarget.image;
  }
  if (!cover && Array.isArray(app.availablePlugins)) {
    const found = app.availablePlugins.find(p =>
      (p.name && pName && p.name.toLowerCase() === pName.toLowerCase()) ||
      (p.fileOrIdentifier && data.filePath && p.fileOrIdentifier.toLowerCase() === data.filePath.toLowerCase()) ||
      (p.uniqueId && data.pluginId && String(p.uniqueId) === String(data.pluginId))
    );
    if (found && found.snapshotUrl) cover = found.snapshotUrl;
  }
  if (!cover) {
    try {
      const coversStr = localStorage.getItem('abdaudiolab_vst_covers');
      if (coversStr) {
        const covers = JSON.parse(coversStr);
        const key = pName || data.pluginId;
        if (covers[key]) cover = covers[key];
        if (!cover && pName && covers[pName]) cover = covers[pName];
      }
    } catch (_) {}
  }
  if (!cover) return 'models/generic-vst3.svg';
  try {
    const stored = localStorage.getItem('abdaudiolab_vst_covers');
    const covers = stored ? JSON.parse(stored) : {};
    if (pName) covers[pName] = cover;
    if (data.pluginId) covers[data.pluginId] = cover;
    localStorage.setItem('abdaudiolab_vst_covers', JSON.stringify(covers));
  } catch (_) {}
  return cover;
}

export function registerPluginNativeEvents(app) {
  const backend = window.__JUCE__.backend;

  backend.addEventListener('pluginLoaded', (data) => {
    console.log('[WebUI] pluginLoaded:', data);
    app.isLoadingPlugin = false;
    app.activePlugin = data;
    const pName = data.name || data.fileName || '';
    const cover = resolveLoadedPluginCover(app, data, pName);

    app.selectedTarget = {
      id: data.pluginId || 'vst3_plugin',
      name: pName,
      shortName: pName,
      category: 'Virtual Audio Plugin',
      deviceType: 'VIRTUAL_PLUGIN',
      protocol: data.acceptsMidi ? 'VST3 Parameter & MIDI Automation' : 'VST3 Parameter Automation',
      routingNotes: 'DAW / Test Host Internal Bus (Zero Latency Direct I/O)',
      image: cover,
      customImage: cover,
      midi: !!data.acceptsMidi,
      isPlugin: true,
      pluginData: data,
      parameters: Array.isArray(data.parameters) ? data.parameters : []
    };
    app.activeTargetImage = cover;
    app.showToast(`Plugin VST3 cargado: ${pName}`);
    app.updateSessionSummary();
    if (app.currentStage === 1) app.renderCurrentStage();
  });

  backend.addEventListener('pluginParameters', (data) => {
    if (app.selectedTarget && app.selectedTarget.isPlugin && Array.isArray(data.parameters)) {
      app.selectedTarget.parameters = data.parameters;
    }
  });

  backend.addEventListener('pluginLoadFailed', (data) => {
    console.warn('[WebUI] pluginLoadFailed:', data);
    app.isLoadingPlugin = false;
    showModalAlert({
      title: 'Plugin Load Error',
      message: `Error al cargar plugin VST3:\n${data?.userMessage || data?.errorCode || 'Error desconocido durante la inicialización.'}`,
      type: 'error',
      confirmText: 'Got it'
    });
  });

  backend.addEventListener('pluginWindowStateChanged', (data) => {
    app.isPluginWindowOpen = !!(data && data.isOpen);
    const btn = document.getElementById('btnTogglePluginGui');
    if (btn) btn.innerHTML = `${app.isPluginWindowOpen ? 'Close Plugin GUI' : 'Open Plugin GUI'}`;
  });

  backend.addEventListener('pluginUnloaded', () => {
    app.isLoadingPlugin = false;
    app.activePlugin = null;
    app.isPluginWindowOpen = false;
    app.showToast('Plugin VST3 descargado');
    app.updateSessionSummary();
    if (app.currentStage === 1) app.renderCurrentStage();
  });

  backend.addEventListener('pluginSnapshotCaptured', (data) => {
    console.log('[WebUI] pluginSnapshotCaptured:', data);
    if (!data) return;
    const img = data.dataUrl || data.filePath;
    if (app.selectedTarget) {
      app.selectedTarget.image = img;
      app.selectedTarget.customImage = img;
    }
    app.activeTargetImage = img;
    try {
      const covers = JSON.parse(localStorage.getItem('abdaudiolab_vst_covers') || '{}');
      const nameKey = (app.activePlugin && (app.activePlugin.name || app.activePlugin.fileName)) ||
                      (app.selectedTarget && app.selectedTarget.name) || 'Dexed';
      covers[nameKey] = img;
      localStorage.setItem('abdaudiolab_vst_covers', JSON.stringify(covers));
    } catch (_) {}

    if (Array.isArray(app.availablePlugins)) {
      const activeName = (app.activePlugin && app.activePlugin.name) || (app.selectedTarget && app.selectedTarget.name);
      app.availablePlugins.forEach(p => { if (p.name === activeName) p.snapshotUrl = img; });
    }
    app.showToast('Carátula del plugin capturada con éxito');
    app.updateSessionSummary();
    if (app.currentStage === 1) app.renderCurrentStage();
  });

  backend.addEventListener('availablePlugins', (data) => {
    console.log('[WebUI] availablePlugins recibido:', data);
    if (!data || !Array.isArray(data.plugins)) return;
    app.availablePlugins = data.plugins;
    window.__availablePlugins__ = data.plugins;
    try {
      const stored = localStorage.getItem('abdaudiolab_vst_covers');
      const covers = stored ? JSON.parse(stored) : {};
      let updated = false;
      data.plugins.forEach(p => {
        if (p.snapshotUrl) {
          if (p.name && covers[p.name] !== p.snapshotUrl) { covers[p.name] = p.snapshotUrl; updated = true; }
          if (p.fileOrIdentifier && covers[p.fileOrIdentifier] !== p.snapshotUrl) { covers[p.fileOrIdentifier] = p.snapshotUrl; updated = true; }
        }
      });
      if (updated) localStorage.setItem('abdaudiolab_vst_covers', JSON.stringify(covers));
    } catch (_) {}

    if (app.selectedTarget && app.selectedTarget.isPlugin) {
      const matched = data.plugins.find(p => p.name && app.selectedTarget.name && p.name.toLowerCase() === app.selectedTarget.name.toLowerCase());
      if (matched && matched.snapshotUrl && app.selectedTarget.image !== matched.snapshotUrl) {
        app.selectedTarget.image = matched.snapshotUrl;
        app.selectedTarget.customImage = matched.snapshotUrl;
        app.activeTargetImage = matched.snapshotUrl;
        app.updateSessionSummary();
      }
    }
    if (app.currentStage === 1) app.renderCurrentStage();
  });

  backend.addEventListener('pluginsScanned', (data) => {
    const count = data && typeof data.count === 'number' ? data.count : 0;
    app.showToast(`Escaneo finalizado: ${count} plugins disponibles`);
    if (data && Array.isArray(data.plugins)) {
      app.availablePlugins = data.plugins;
      window.__availablePlugins__ = data.plugins;
    }
    if (app.currentStage === 1) app.renderCurrentStage();
  });
}
