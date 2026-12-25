/**
 * Helper utilities for AiSettingsModal.
 */

import { LAB_AI_PRESETS } from '../../ai/labAiConfig.js';
import { t } from '../../locales/i18nHelper.js';

export function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function inferPresetFromTasks(enabled, tasks) {
  if (!enabled) return LAB_AI_PRESETS.DETERMINISTIC;
  const g = tasks?.guideAndLogs;
  const f = tasks?.abForensicReport;
  if (g === 'local-llm' && f === 'local-llm') return LAB_AI_PRESETS.LOCAL_ONLY;
  if (g === 'cloud-byok' && f === 'cloud-byok') return LAB_AI_PRESETS.HYBRID_CLOUD;
  return LAB_AI_PRESETS.CUSTOM;
}

export function translateKey(i18nInstance, key, fallback = '', vars = null) {
  let out = '';
  if (i18nInstance && typeof i18nInstance.t === 'function') {
    const val = i18nInstance.t(key);
    if (val && val !== key) out = val;
  }
  if (!out) {
    out = t(key, fallback);
  }
  if (vars && typeof out === 'string') {
    for (const [k, v] of Object.entries(vars)) {
      out = out.replaceAll(`{${k}}`, String(v ?? ''));
    }
  }
  return out;
}

export function originLabel(tr, originKey) {
  switch (originKey) {
    case 'workspace_marker':
      return tr('audiolab.aiSettings.originWorkspace', 'Marcador Workspace');
    case 'user_preference':
      return tr('audiolab.aiSettings.originUserPref', 'Preferencia de Usuario');
    case 'env':
      return tr('audiolab.aiSettings.originEnv', 'Variable de Entorno');
    case 'documents_fallback':
      return tr('audiolab.aiSettings.originDocs', 'Documentos (Por Defecto)');
    case 'explicit':
      return tr('audiolab.aiSettings.originExplicit', 'Override en Memoria');
    default:
      return tr('audiolab.aiSettings.originWebPreview', 'Modo Navegador Web');
  }
}
