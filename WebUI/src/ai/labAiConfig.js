/**
 * ABDAudioLab - Configuración Centralizada de Asistencia IA y Modos Metrológicos
 * 
 * Cumplimiento arquitectónico estricto:
 * - 100% Determinista por defecto (enabled: false).
 * - Cero fallbacks silenciosos.
 * - Frontera metrológica infranqueable: los pasos 1 a 4 de audio C++ no son alterados por IA.
 * - Persistencia local bajo la clave 'abdaudiolab.ai.config.v1'.
 */

import {
  computeCanonicalAiHudStatus as computeSharedAiHudStatus,
  CloudByokClient,
  ALL_CLOUD_PROVIDERS
} from '@abdsynths/shared/ai';

export const LAB_AI_STORAGE_KEY = 'abdaudiolab.ai.config.v1';

export const LAB_AI_PRESETS = {
  DETERMINISTIC: '100% Determinista (Sin IA)',
  LOCAL_ONLY: 'Solo Local y Privado (Ollama + Python Local)',
  HYBRID_CLOUD: 'Híbrido Científico + Cloud BYOK',
  CUSTOM: 'Personalizado'
};

export const DEFAULT_LAB_AI_CONFIG = {
  version: 1,
  enabled: false,
  preset: LAB_AI_PRESETS.DETERMINISTIC,
  tasks: {
    guideAndLogs: 'deterministic',           // 'deterministic' | 'local-llm' | 'cloud-byok'
    nonlinearModeling: 'deterministic-first', // PRÓXIMAMENTE: 'python-local-rtneural'
    greyBoxFitting: 'deterministic-scipy',    // PRÓXIMAMENTE: 'cloud-advisor'
    contractIngestion: 'deterministic-schema', // PRÓXIMAMENTE: 'multimodal-ocr'
    abForensicReport: 'deterministic-rules'   // 'deterministic-rules' | 'local-llm' | 'cloud-byok'
  },
  privacy: {
    maskFilePathsInCloud: true,
    anonymizeHardwareIdentifiers: true
  }
};

export function sanitizeLabAiConfig(rawConfig) {
  const parsed = rawConfig && typeof rawConfig === 'object' ? rawConfig : {};
  const rawTasks = parsed.tasks && typeof parsed.tasks === 'object' ? parsed.tasks : {};
  const guideAndLogs = ['deterministic', 'local-llm', 'cloud-byok'].includes(rawTasks.guideAndLogs)
    ? rawTasks.guideAndLogs
    : DEFAULT_LAB_AI_CONFIG.tasks.guideAndLogs;
  const abForensicReport = ['deterministic-rules', 'local-llm', 'cloud-byok'].includes(rawTasks.abForensicReport)
    ? rawTasks.abForensicReport
    : DEFAULT_LAB_AI_CONFIG.tasks.abForensicReport;

  return {
    ...DEFAULT_LAB_AI_CONFIG,
    ...parsed,
    tasks: {
      guideAndLogs,
      nonlinearModeling: DEFAULT_LAB_AI_CONFIG.tasks.nonlinearModeling,
      greyBoxFitting: DEFAULT_LAB_AI_CONFIG.tasks.greyBoxFitting,
      contractIngestion: DEFAULT_LAB_AI_CONFIG.tasks.contractIngestion,
      abForensicReport
    },
    privacy: {
      ...DEFAULT_LAB_AI_CONFIG.privacy,
      ...(parsed.privacy && typeof parsed.privacy === 'object' ? parsed.privacy : {})
    }
  };
}

/**
 * Carga la configuración persistida o retorna el valor seguro por defecto (Determinista).
 */
export function loadLabAiConfig() {
  let sanitized = sanitizeLabAiConfig(DEFAULT_LAB_AI_CONFIG);
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(LAB_AI_STORAGE_KEY) : null;
    if (raw) {
      sanitized = sanitizeLabAiConfig(JSON.parse(raw));
    }
  } catch (_) {
    sanitized = sanitizeLabAiConfig(DEFAULT_LAB_AI_CONFIG);
  }
  if (typeof window !== 'undefined') {
    window.__ABDAudioLab_aiConfig = sanitized;
  }
  return sanitized;
}

/**
 * Guarda la configuración en localStorage.
 */
export function saveLabAiConfig(config) {
  const sanitized = sanitizeLabAiConfig(config);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LAB_AI_STORAGE_KEY, JSON.stringify(sanitized));
    }
    if (typeof window !== 'undefined') {
      window.__ABDAudioLab_aiConfig = sanitized;
      window.dispatchEvent(new CustomEvent('abdaudiolab:ai-config-changed', { detail: sanitized }));
    }
  } catch (_) {}
  return sanitized;
}

/**
 * Aplica un preset rápido.
 */
export function applyLabAiPreset(presetKey, currentConfig) {
  const updated = {
    ...(currentConfig && typeof currentConfig === 'object' ? currentConfig : DEFAULT_LAB_AI_CONFIG),
    preset: presetKey
  };

  switch (presetKey) {
    case LAB_AI_PRESETS.DETERMINISTIC:
      updated.enabled = false;
      updated.tasks = { ...DEFAULT_LAB_AI_CONFIG.tasks };
      break;

    case LAB_AI_PRESETS.LOCAL_ONLY:
      updated.enabled = true;
      updated.tasks = {
        ...DEFAULT_LAB_AI_CONFIG.tasks,
        guideAndLogs: 'local-llm',
        abForensicReport: 'local-llm'
      };
      break;

    case LAB_AI_PRESETS.HYBRID_CLOUD:
      updated.enabled = true;
      updated.tasks = {
        ...DEFAULT_LAB_AI_CONFIG.tasks,
        guideAndLogs: 'cloud-byok',
        abForensicReport: 'cloud-byok'
      };
      break;

    case LAB_AI_PRESETS.CUSTOM:
    default:
      updated.enabled = true;
      break;
  }

  return saveLabAiConfig(updated);
}

/**
 * Calcula el texto y estado canónico para la pastilla superior en SynthNavBar.
 */
export function computeCanonicalAiHudStatus(config, runtimeMeta = {}, locale = 'es') {
  const sanitized = sanitizeLabAiConfig(config);
  const taskValues = Object.values(sanitized.tasks || {});
  const localCount = taskValues.filter((t) => t === 'local-llm').length;
  const cloudCount = taskValues.filter((t) => t === 'cloud-byok').length;

  const hasAnyByokKey = runtimeMeta.cloudConfigured ?? (() => {
    try {
      const c = new CloudByokClient();
      return ALL_CLOUD_PROVIDERS.some((p) => p !== 'replicate' && p !== 'huggingface' && c.hasValidKey(p));
    } catch (_) {
      return false;
    }
  })();

  const res = computeSharedAiHudStatus({
    enabled: Boolean(sanitized.enabled),
    activeTasksCount: localCount + cloudCount,
    totalTasksCount: 5,
    localConnected: localCount > 0 ? (runtimeMeta.localConnected ?? true) : false,
    localEngineLabel: runtimeMeta.localEngineLabel,
    cloudConfigured: cloudCount > 0 ? Boolean(hasAnyByokKey) : false,
    cloudProviderLabel: runtimeMeta.cloudProviderLabel
  }, locale);

  const badgeClass = (res.mode === 'cloud' || res.mode === 'hybrid')
    ? 'ai-badge-cloud'
    : res.mode === 'local'
      ? 'ai-badge-local'
      : 'ai-badge-deterministic';

  return {
    text: res.badgeText,
    badgeClass,
    tooltip: res.tooltip
  };
}
