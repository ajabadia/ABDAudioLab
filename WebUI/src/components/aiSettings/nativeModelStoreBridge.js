/**
 * Native JUCE IPC bridge for the shared AI model store.
 */

import { translateKey } from './aiSettingsHelpers.js';

export function createNativeModelStoreBridge(i18nInstance = null) {
  const backend = typeof window !== 'undefined' ? window.__JUCE__?.backend : null;
  if (!backend) return null;

  let seq = 0;
  const downloadProgressMap = new Map();

  const onDownloadProgress = (e) => {
    const d = e?.detail || {};
    const mid = d.model_id || d.modelId;
    if (!mid) return;
    if (d.event === 'progress') {
      downloadProgressMap.set(mid, {
        status: 'downloading',
        progress: typeof d.progress === 'number' ? d.progress : 0,
        downloaded_bytes: d.downloaded_bytes,
        total_bytes: d.total_bytes,
        speed_mbps: d.speed_mbps,
        error: null
      });
    } else if (d.event === 'complete') {
      downloadProgressMap.set(mid, {
        status: 'ready',
        progress: 100,
        error: null
      });
    } else if (d.event === 'error' || d.ok === false) {
      downloadProgressMap.set(mid, {
        status: 'error',
        progress: 0,
        error: d.error || translateKey(i18nInstance, 'audiolab.aiSettings.downloadErrorMsg', 'Error al descargar el modelo.')
      });
    }
  };

  window.addEventListener('sharedModelDownloadProgress', onDownloadProgress);

  const awaitNativeResponse = (action, payload, eventName, timeoutMs = 20000) =>
    new Promise((resolve, reject) => {
      const reqId = `ms_${Date.now()}_${++seq}`;
      let settled = false;
      let timer = null;
      const handler = (ev) => {
        const detail = ev?.detail;
        if (!detail || (detail.reqId && detail.reqId !== reqId)) return;
        settled = true;
        clearTimeout(timer);
        window.removeEventListener(eventName, handler);
        resolve(detail);
      };
      window.addEventListener(eventName, handler);
      timer = setTimeout(() => {
        if (settled) return;
        window.removeEventListener(eventName, handler);
        reject(new Error(translateKey(
          i18nInstance,
          'audiolab.aiSettings.nativeTimeoutMsg',
          'Tiempo de espera agotado esperando respuesta nativa ({action}).',
          { action }
        )));
      }, timeoutMs);
      backend.emitEvent('nativeEvent', { action, reqId, ...payload });
    });

  return {
    getStatus: () =>
      awaitNativeResponse('getSharedModelsStatus', { appId: 'abdaudiolab' }, 'sharedModelsStatusResult'),
    setWorkdir: (path) =>
      awaitNativeResponse('setSharedModelsDirectory', { appId: 'abdaudiolab', path }, 'sharedModelsStatusResult', 60000),
    resetWorkdir: () =>
      awaitNativeResponse('resetSharedModelsDirectory', { appId: 'abdaudiolab' }, 'sharedModelsStatusResult'),
    browseWorkdir: async () => {
      const res = await awaitNativeResponse(
        'browseSharedModelsDirectory',
        {},
        'sharedModelsBrowseResult',
        120000
      );
      return res?.path || '';
    },
    openWorkdir: async () => {
      backend.emitEvent('nativeEvent', { action: 'openSharedModelsDirectory' });
      return { ok: true };
    },
    updateModelUrl: (modelId, url) =>
      awaitNativeResponse('setSharedModelUrl', { appId: 'abdaudiolab', modelId, url }, 'sharedModelsStatusResult'),
    downloadModel: async (modelId) => {
      downloadProgressMap.set(modelId, { status: 'downloading', progress: 1, error: null });
      backend.emitEvent('nativeEvent', { action: 'downloadSharedModel', appId: 'abdaudiolab', modelId });
      return { ok: true, model_id: modelId };
    },
    getDownloadProgress: async (modelId) =>
      downloadProgressMap.get(modelId) || { status: 'missing', progress: 0 },
    deleteModel: (modelId) =>
      awaitNativeResponse('deleteSharedModel', { appId: 'abdaudiolab', modelId }, 'sharedModelsStatusResult'),
    destroy: () => {
      window.removeEventListener('sharedModelDownloadProgress', onDownloadProgress);
    }
  };
}
