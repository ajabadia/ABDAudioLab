/**
 * ABDAudioLab WebUI — Aplicación Principal y Orquestador
 */
import { getAudioInterfaceImage } from './stages/stage2_calibration.js';
import { loadLabAiConfig } from './ai/labAiConfig.js';
import { CopilotOrchestrator, LocalLlmClient, CloudByokClient as SharedCloudByokClient } from '@abdsynths/shared/ai';
import { LabGuideAdapter } from './ai/labGuideAdapter.js';
import '@abdsynths/shared/components/copilot/CopilotShell.css';
import './styles/ai-settings-modal.css';

import { sessionStateMethods } from './app/sessionState.js';
import { mockFixturesMethods } from './app/mockFixtures.js';
import { pluginAndToolsMethods } from './app/pluginAndTools.js';
import { nativeActionsMethods } from './app/nativeActions.js';
import { initAndThemeMethods } from './app/initAndTheme.js';
import { navBarMenusMethods } from './app/navBarMenus.js';
import { navBarMountMethods } from './app/navBarMount.js';
import { startupAndMetersMethods } from './app/startupAndMeters.js';
import { nativeBridgeMethods } from './app/nativeBridge.js';
import { stepperAndSidebarMethods } from './app/stepperAndSidebar.js';
import { sessionSummaryMethods } from './app/sessionSummary.js';
import { shellRenderMethods } from './app/shellRender.js';
import { globalEventsMethods } from './app/globalEvents.js';
import { copilotSetupMethods } from './app/copilotSetup.js';
import { aiHudMethods } from './app/aiHud.js';
import { navigationMethods } from './app/navigation.js';
import { metricsViewMethods } from './app/metricsView.js';

class AudioLabApp {
  constructor() {
    this.currentStage = 1;
    this.currentSnapshot = null;
    this.currentData = null;
    this.currentAudioDevice = {
      deviceName: 'Realtek High Definition Audio',
      typeName: 'Windows Audio',
      sampleRate: 48000,
      bufferSize: 256,
      activeInputs: 2,
      activeOutputs: 2,
      audioInOk: true,
      audioOutOk: true,
      audioInName: 'Realtek High Definition Audio (2 in)',
      audioOutName: 'Realtek High Definition Audio (2 out)',
      availableMidiInputs: ['USB MIDI Interface'],
      availableMidiOutputs: ['Microsoft GS Wavetable Synth'],
      midiInOk: false,
      midiInName: 'None / Disconnected',
      midiOutOk: true,
      midiOutName: 'Microsoft GS Wavetable Synth'
    };
    this.activePlugin = null;
    this.isPluginWindowOpen = false;
    this.navBar = null;
    this.vuMeter = null;
    this.aboutDialog = null;
    this.virtualKeyboard = null;
    this.selectedTarget = null;
    this.activeTargetImage = '';
    this.activeAudioDeviceImage = getAudioInterfaceImage(this.currentAudioDevice?.deviceName);
    this.availablePlugins = [];
    this.labDataPaths = null;
    this.sharedModelsStatus = null;
    this.isNativeHost = typeof window !== 'undefined' && !!(window.__JUCE__ && window.__JUCE__.backend);

    let savedTheme = 'audiolab';
    try { savedTheme = localStorage.getItem('abdaudiolab_theme') || 'audiolab'; } catch (_) {}
    this.currentTheme = savedTheme;

    let isSidebarCollapsed = false;
    try { isSidebarCollapsed = localStorage.getItem('abdaudiolab_sidebar_collapsed') === 'true'; } catch (_) {}
    this.isSidebarCollapsed = isSidebarCollapsed;

    this.guideAdapter = new LabGuideAdapter();
    if (typeof window !== 'undefined') {
      window.app = this;
      window.labGuideAdapter = this.guideAdapter;
    }
    this.localLlmClient = new LocalLlmClient();
    this.cloudByokClient = new SharedCloudByokClient();
    this.copilotOrchestrator = new CopilotOrchestrator(this.localLlmClient, this.cloudByokClient);
    const initAiCfg = loadLabAiConfig();
    this.copilotOrchestrator.saveToStorage({
      engineMode: initAiCfg.enabled ? (initAiCfg.tasks?.guideAndLogs || 'deterministic') : 'deterministic'
    });
  }
}

Object.assign(
  AudioLabApp.prototype,
  sessionStateMethods,
  mockFixturesMethods,
  pluginAndToolsMethods,
  nativeActionsMethods,
  initAndThemeMethods,
  navBarMenusMethods,
  navBarMountMethods,
  startupAndMetersMethods,
  nativeBridgeMethods,
  stepperAndSidebarMethods,
  sessionSummaryMethods,
  shellRenderMethods,
  globalEventsMethods,
  copilotSetupMethods,
  aiHudMethods,
  navigationMethods,
  metricsViewMethods
);

const startApp = () => {
  const app = new AudioLabApp();
  app.init();
};

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', startApp);
} else {
  startApp();
}
