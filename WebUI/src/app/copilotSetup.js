import { CopilotShell } from '@abdsynths/shared/components/copilot';
import { CopilotOrchestrator, LocalLlmClient, CloudByokClient as SharedCloudByokClient } from '@abdsynths/shared/ai';
import { LabGuideAdapter } from '../ai/labGuideAdapter.js';
import { ContextPackBuilder } from '../ai/ContextPackBuilder.js';

function routeCopilotTarget(app, targetId) {
  if (!targetId) return;
  if (targetId.startsWith('#') || targetId.startsWith('.')) {
    const el = document.querySelector(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      if (typeof el.click === 'function') el.click();
      return;
    }
  }
  const routes = {
    navAudioMidiPill: () => app.openAudioSettings(),
    'audio-settings': () => app.openAudioSettings(),
    navAbCompareBtn: () => app.openUniversalABComparator(),
    'ab-comparator': () => app.openUniversalABComparator(),
    navVirtualKeyboardBtn: () => app.toggleVirtualKeyboard(),
    'virtual-keyboard': () => app.toggleVirtualKeyboard(),
    navAiStatusPill: () => app.openAiSettingsModal(),
    'ai-settings': () => app.openAiSettingsModal(),
    'stage-1': () => app.navigateToStage(1),
    'target-step': () => app.navigateToStage(1),
    'stage-2': () => app.navigateToStage(2),
    'calib-step': () => app.navigateToStage(2),
    'stage-3': () => app.navigateToStage(3),
    'preflight-step': () => app.navigateToStage(3),
    'stage-4': () => app.navigateToStage(4),
    'acquisition-step': () => app.navigateToStage(4),
    'stage-5': () => app.navigateToStage(5),
    'export-step': () => app.navigateToStage(5),
    'contract-inspector': () => {
      const btn = document.getElementById('btnInspectContract');
      if (btn) btn.click();
    }
  };
  if (routes[targetId]) {
    routes[targetId]();
    return;
  }
  const matchedEl = document.querySelector(`[data-ai-target="${CSS.escape(targetId)}"]`) || document.getElementById(targetId);
  if (matchedEl) {
    matchedEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    if (typeof matchedEl.click === 'function') matchedEl.click();
  }
}

export const copilotSetupMethods = {
  toggleCopilot() {
    if (!this.copilotShell) this.mountCopilotShell();
    if (!this.copilotShell) return;

    const workspace = document.querySelector('.workspace-container');
    const isDocked = workspace && workspace.getAttribute('data-copilot-docked') === 'true';
    if (isDocked && typeof this.copilotShell.setCollapsed === 'function') {
      if (!this.copilotShell.isOpen && typeof this.copilotShell.toggle === 'function') {
        this.copilotShell.toggle(true);
      } else {
        this.copilotShell.setCollapsed(!this.copilotShell.isCollapsed);
      }
      return;
    }
    if (typeof this.copilotShell.toggle === 'function') {
      this.copilotShell.toggle();
    } else {
      this.copilotShell.isOpen = !this.copilotShell.isOpen;
      if (typeof this.copilotShell.render === 'function') this.copilotShell.render();
    }
  },

  mountCopilotShell() {
    if (this.copilotShell) return;
    if (!this.guideAdapter) this.guideAdapter = new LabGuideAdapter();
    this.guideAdapter.updateState(this.currentStage, this);

    let copilotContainer = document.getElementById('copilot-mount') || document.getElementById('copilot-shell-mount');
    if (!copilotContainer) {
      copilotContainer = document.createElement('div');
      copilotContainer.id = 'copilot-mount';
      const workspace = document.querySelector('.workspace-container');
      (workspace || document.body).appendChild(copilotContainer);
    }

    try {
      const authorizedTools = ContextPackBuilder.getAuthorizedNavigationTools(this);
      const orchestrator = this.copilotOrchestrator || new CopilotOrchestrator(
        this.localLlmClient || new LocalLlmClient(),
        this.cloudByokClient || new SharedCloudByokClient()
      );
      this.copilotOrchestrator = orchestrator;
      for (const toolDef of authorizedTools) {
        const rawProps = toolDef.parameters?.properties || {};
        const reqList = Array.isArray(toolDef.parameters?.required) ? toolDef.parameters.required : [];
        const convertedParams = {};
        for (const [paramKey, propDef] of Object.entries(rawProps)) {
          convertedParams[paramKey] = {
            type: propDef?.type === 'integer' ? 'number' : (propDef?.type || 'string'),
            required: reqList.includes(paramKey),
            description: propDef?.description || paramKey,
            ...(toolDef.name === 'goToStage' && paramKey === 'stage' ? { min: 1, max: 5 } : {}),
            ...(Array.isArray(propDef?.enum) ? { enumValues: propDef.enum } : {})
          };
        }
        orchestrator.registerTool({
          name: toolDef.name,
          description: toolDef.description,
          scopes: ['global'],
          readOnlyNavigation: true,
          params: convertedParams,
          execute: async (args) => {
            const res = await toolDef.execute(args);
            return { ok: res.ok, summary: res.message || res.error || '' };
          }
        });
      }
      this.guideAdapter.registerMcpTools(orchestrator).catch(() => {});

      this.copilotShell = new CopilotShell({
        container: copilotContainer,
        hostShellEl: document.querySelector('.workspace-container') || document.getElementById('app') || document.body,
        dockMinViewportWidth: 1200,
        i18n: this.i18n,
        orchestrator,
        kbArticles: this.guideAdapter.getArticles(),
        getHostContext: () => ContextPackBuilder.buildContextPack(this, this.guideAdapter),
        onNavigateTarget: (targetId) => routeCopilotTarget(this, targetId),
        onExecuteAction: async (action) => {
          const toolName = action?.tool || action?.name;
          const tool = authorizedTools.find(item => item.name === toolName);
          if (tool) return await tool.execute(action.args || {});
          if (toolName && toolName.startsWith('audiolab_')) {
            return await orchestrator.executeApprovedAction(action);
          }
          return { ok: false, error: 'Acción no autorizada en modo metrológico.' };
        }
      });
      if (typeof this.copilotShell.setCollapsed === 'function') {
        this.copilotShell.setCollapsed(true);
      }
    } catch (e) {
      console.warn('[ABDAudioLab] No se pudo montar CopilotShell:', e);
    }
  }
};
