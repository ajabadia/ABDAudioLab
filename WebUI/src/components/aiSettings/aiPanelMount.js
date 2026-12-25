/**
 * Mounts UnifiedAiSettingsPanel inside AiSettingsModal when the AI tab is active.
 */

import { UnifiedAiSettingsPanel } from '@abdsynths/shared/components/copilot';
import { LocalLlmClient, CloudByokClient } from '@abdsynths/shared/ai';
import { DEFAULT_LAB_AI_CONFIG, saveLabAiConfig } from '../../ai/labAiConfig.js';
import { escapeHtml, inferPresetFromTasks } from './aiSettingsHelpers.js';
import { createNativeModelStoreBridge } from './nativeModelStoreBridge.js';
import { buildTaskDescriptors, buildAiPresets } from './aiTaskDescriptors.js';
import { buildPythonEnvCardHtml, bindPythonEnvCard } from './pythonEnvCard.js';

export function mountUnifiedAiPanelIfActive(ctx, explicitLocale = null) {
  if (ctx.activeTab !== 'ai' || !ctx.modalEl) return;
  const mount = ctx.modalEl.querySelector('#shared-unified-ai-mount');
  if (!mount) return;

  if (ctx.unifiedPanelInstance) {
    ctx.unifiedPanelInstance.destroy();
    ctx.unifiedPanelInstance = null;
  }
  if (ctx.modelStoreBridgeInstance?.destroy) {
    ctx.modelStoreBridgeInstance.destroy();
    ctx.modelStoreBridgeInstance = null;
  }

  ctx.modelStoreBridgeInstance = createNativeModelStoreBridge(ctx.appContext?.i18n);
  const tr = (k, fb, vars) => ctx.tr(k, fb, vars);
  const taskDescriptors = buildTaskDescriptors(tr);
  const presets = buildAiPresets(tr, () => ctx.config, (next) => { ctx.config = next; });
  const locale = explicitLocale || ctx.appContext?.i18n?.getLocale?.() || document.documentElement.lang || 'es';
  const safetyNote = `${tr('audiolab.aiSettings.lockBannerTitle', 'Ruta de Audio y Medición (Pasos 1 a 4): Bloqueada en 100% C++20 Determinista.')} ${tr('audiolab.aiSettings.lockBannerDesc', 'Ningún modelo IA toca ni regenera el audio capturado ni altera los filtros DSP de medición.')}`;

  try {
    ctx.unifiedPanelInstance = new UnifiedAiSettingsPanel({
      container: mount,
      appId: 'abdaudiolab',
      i18n: ctx.appContext?.i18n,
      locale,
      activeTab: ctx.activeAiSubTab,
      localClient: ctx.appContext?.localLlmClient || new LocalLlmClient(),
      byokClient: ctx.appContext?.cloudByokClient || new CloudByokClient(),
      orchestrator: ctx.appContext?.copilotOrchestrator || null,
      supportedByokCapabilities: ['text'],
      safetyNote,
      tasksConfig: {
        enabled: Boolean(ctx.config.enabled),
        tasks: { ...(ctx.config.tasks || DEFAULT_LAB_AI_CONFIG.tasks) }
      },
      taskDescriptors,
      presets,
      tasksFooterHtml: buildPythonEnvCardHtml(tr),
      onBindTasksFooter: (slotEl) => bindPythonEnvCard(slotEl, ctx),
      modelStoreBridge: ctx.modelStoreBridgeInstance,
      onTabChange: (subTab) => {
        ctx.activeAiSubTab = subTab;
      },
      onTasksChange: (next) => {
        const nextEnabled = Boolean(next?.enabled);
        const nextTasks = {
          ...DEFAULT_LAB_AI_CONFIG.tasks,
          ...(ctx.config.tasks || {}),
          ...(next?.tasks || {})
        };
        ctx.config = saveLabAiConfig({
          ...ctx.config,
          enabled: nextEnabled,
          preset: inferPresetFromTasks(nextEnabled, nextTasks),
          tasks: nextTasks
        });
      },
      onLocalLlmChange: () => {
        ctx.config = saveLabAiConfig(ctx.config);
      },
      onByokChange: () => {
        ctx.config = saveLabAiConfig(ctx.config);
      }
    });
  } catch (e) {
    const errMsg = tr(
      'audiolab.aiSettings.panelLoadErrorMsg',
      'No se pudo cargar UnifiedAiSettingsPanel: {error}',
      { error: e?.message || String(e) }
    );
    mount.innerHTML = `<div style="padding:12px; color:var(--color-warning);">${escapeHtml(errMsg)}</div>`;
  }
}
