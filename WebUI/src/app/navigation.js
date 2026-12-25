import { t } from '../locales/i18nHelper.js';
import { renderStage1 } from '../stages/stage1_target.js';
import { renderStage2 } from '../stages/stage2_calibration.js';
import { renderStage3Preflight } from '../stages/stage3_preflight.js';
import { renderStage3 } from '../stages/stage3_acquisition.js';
import { renderStage4 } from '../stages/stage4_export.js';
import { createDefaultSuite } from '../stages/stage3_data.js';

export const navigationMethods = {
  setLanguage(locale) {
    if (!this.i18n || typeof this.i18n.setLocale !== 'function') return;
    this.i18n.setLocale(locale);
    if (typeof document !== 'undefined') document.documentElement.lang = locale;

    if (this.guideAdapter) {
      this.guideAdapter.updateState(this.currentStage, this);
      if (this.copilotShell) {
        this.copilotShell.kbArticles = this.guideAdapter.getArticles();
        if (typeof this.copilotShell.applyI18n === 'function') this.copilotShell.applyI18n();
        else if (typeof this.copilotShell.refreshDeterministicHud === 'function') this.copilotShell.refreshDeterministicHud();
        if (this.copilotShell.activeTab === 'manual') this.copilotShell.searchManual('');
      }
    }
    if (this.navBar) {
      if (typeof this.navBar.setLocale === 'function') this.navBar.setLocale(locale);
      if (typeof this.navBar.setMenus === 'function') this.navBar.setMenus(this.getNavBarMenus());
      if (typeof this.navBar.setActiveValues === 'function') {
        this.navBar.setActiveValues({ setLangEs: locale === 'es' ? 'es' : null, setLangEn: locale === 'en' ? 'en' : null });
      }
    }
    this.renderCurrentStage();
    this.updateStepperUi();
    this.updateSessionSummary();
    this.updateAiHudPill();
    if (this.aiSettingsModal && typeof this.aiSettingsModal.isOpen === 'function' && this.aiSettingsModal.isOpen()) {
      this.aiSettingsModal.refreshLocale(locale);
    }
  },

  navigateToStage(stageNum) {
    if (!this.isStepAccessible(stageNum)) {
      this.notifyStepLockedReason(stageNum);
      return;
    }
    this.currentStage = stageNum;
    this.updateStepperUi();
    this.updateSessionSummary();
    this.renderCurrentStage();

    if (this.isNativeHost) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'navigateToStage', stage: stageNum });
    }
  },

  updateStepperUi() {
    document.querySelectorAll('.stepper-item').forEach(item => {
      const stage = parseInt(item.getAttribute('data-stage'), 10);
      const icon = item.querySelector('.step-icon');
      const titleEl = item.querySelector('.step-title');
      const subEl = item.querySelector('.step-sub');

      item.className = this.getStepClasses(stage);
      item.title = this.getStepTooltip(stage);
      if (icon) icon.innerHTML = this.getStepIconHtml(stage);
      if (titleEl) titleEl.textContent = t(`audiolab.steps.step${stage}`, `Paso ${stage}`);
      if (subEl) {
        subEl.textContent = (stage === 2 && this.selectedTarget && this.selectedTarget.isPlugin)
          ? t('audiolab.stage2.bypassNotice', 'Bypassed for digital VST')
          : t(`audiolab.steps.step${stage}Sub`, '');
      }
    });

    const sidebarTitle = document.querySelector('.sidebar-title');
    if (sidebarTitle) sidebarTitle.textContent = t('audiolab.stepper.workflow', 'WORKFLOW');
  },

  renderCurrentStage() {
    const container = document.getElementById('mainStageContent');
    if (!container) return;

    const state = {
      snapshot: this.currentSnapshot,
      currentData: this.currentData,
      audioDevice: this.currentAudioDevice,
      activeTargetImage: this.activeTargetImage,
      activeAudioDeviceImage: this.activeAudioDeviceImage,
      calibrationMetrics: this.currentCalibrationMetrics,
      selectedTarget: this.selectedTarget,
      activePlugin: this.activePlugin,
      availablePlugins: this.availablePlugins || [],
      isPluginWindowOpen: this.isPluginWindowOpen,
      openAudioSettings: () => this.openAudioSettings(),
      autoDetectHardware: () => this.autoDetectHardware(),
      openPluginScan: () => this.openPluginScan(),
      loadPlugin: (plugin) => this.loadPlugin(plugin),
      loadPluginFromFile: () => this.loadPluginFromFile(),
      openPluginGui: () => this.openPluginGui(),
      closePluginGui: () => this.closePluginGui(),
      unloadPlugin: () => this.unloadPlugin(),
      captureVstImage: () => this.captureVstImage(),
      saveSession: () => this.saveSession(),
      saveSessionAs: () => this.saveSessionAs(),
      exportProductionPackage: () => this.exportProductionPackage(),
      openCertificationReport: () => this.openCertificationReport(),
      playAudio: (type, boostDb) => this.playAuditionAudio(type, boostDb),
      stopAudio: () => this.stopAuditionAudio(),
      openMeasurementViewer: () => this.openMeasurementViewer(),
      toggleVirtualKeyboard: (forceState) => this.toggleVirtualKeyboard(forceState)
    };

    const onUpdate = (action, val) => {
      if (action === 'navigateStage') {
        this.navigateToStage(val);
      } else if (action === 'targetSelected' || action === 'targetCandidateChanged') {
        this.selectedTarget = val;
        this.updateSessionSummary();
        this.updateStepperUi();
        if (action === 'targetSelected') {
          if (val) {
            window.__ABDAudioLab_suiteQueue__ = createDefaultSuite(val);
            window.__ABDAudioLab_activeTestIndex__ = window.__ABDAudioLab_suiteQueue__.length > 1 ? 1 : 0;
            window.__ABDAudioLab_selectedObjective__ = null;
          }
          if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend && val) {
            window.__JUCE__.backend.emitEvent('nativeEvent', {
              action: 'selectTarget',
              targetId: val.id || 'custom_target',
              targetName: val.name || 'Custom Target',
              manufacturer: val.category || 'Generic',
              hasMidi: !!val.midi,
              isPlugin: !!(val.isPlugin || (val.category && val.category.toLowerCase().includes('plugin')))
            });
          }
        }
      }
    };

    try {
      switch (this.currentStage) {
        case 1: renderStage1(container, state, onUpdate); break;
        case 2: renderStage2(container, state, onUpdate); break;
        case 3: renderStage3Preflight(container, state, onUpdate); break;
        case 4: renderStage3(container, state, onUpdate); break;
        case 5:
        default: renderStage4(container, state, onUpdate); break;
      }
    } catch (err) {
      console.error(`[AudioLabApp] Error rendering stage ${this.currentStage}:`, err);
      container.innerHTML = `
        <div style="padding:24px; color:var(--color-danger);">
          <h3>Error loading Stage ${this.currentStage}</h3>
          <pre style="background:rgba(0,0,0,0.3); padding:12px; border-radius:6px; font-size:11px; overflow:auto;">${err.stack || err.message}</pre>
        </div>
      `;
    }
  }
};
