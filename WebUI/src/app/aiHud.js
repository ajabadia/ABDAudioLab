import { AiSettingsModal } from '../components/AiSettingsModal.js';
import { loadLabAiConfig, computeCanonicalAiHudStatus } from '../ai/labAiConfig.js';

export const aiHudMethods = {
  openAiSettingsModal(tab = 'ai-matrix') {
    if (!this.aiSettingsModal) {
      this.aiSettingsModal = new AiSettingsModal({
        setLanguage: (lang) => this.setLanguage(lang),
        setTheme: (th) => {
          this.applyTheme(th);
          if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
            window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'setTheme', theme: th });
          }
        },
        i18n: this.i18n,
        getLabDataPaths: () => this.labDataPaths,
        getSharedModelsStatus: () => this.sharedModelsStatus,
        openUniversalABComparator: () => this.openUniversalABComparator(),
        localLlmClient: this.localLlmClient,
        cloudByokClient: this.cloudByokClient,
        copilotOrchestrator: this.copilotOrchestrator
      });
    }
    this.aiSettingsModal.open(tab);
  },

  updateAiHudPill() {
    const textEl = document.getElementById('navAiStatusText');
    const dotEl = document.getElementById('navAiStatusDot');
    const pillBtn = document.getElementById('navAiStatusPill');
    if (!textEl || !dotEl) return;

    const cfg = loadLabAiConfig();
    const locale = (this.i18n && typeof this.i18n.getLocale === 'function')
      ? this.i18n.getLocale()
      : (document.documentElement.lang || 'es');
    const hud = computeCanonicalAiHudStatus(cfg, {}, locale);

    textEl.textContent = hud.text;
    if (pillBtn) pillBtn.title = `${hud.tooltip} (Ctrl+,)`;

    if (hud.badgeClass === 'ai-badge-cloud') {
      dotEl.style.background = 'var(--color-accent)';
      dotEl.style.boxShadow = '0 0 6px rgba(0, 195, 255, 0.6)';
    } else if (hud.badgeClass === 'ai-badge-local') {
      dotEl.style.background = 'var(--color-accent)';
      dotEl.style.boxShadow = '0 0 6px rgba(0, 230, 118, 0.6)';
    } else {
      dotEl.style.background = 'var(--color-text-muted)';
      dotEl.style.boxShadow = 'none';
    }
  }
};
