/**
 * Deck A & Deck B source selector, VST3 plugin, and hardware channel routing controller.
 */

import { t } from '../../locales/i18nHelper.js';
import { updateAdvisorBar } from './abAdvisorBar.js';
import { populateStimulusNoteSelect, updateSamplerStretchUi } from './abSamplerStretch.js';
import { populatePluginSelect, populateHardwareChannels } from './abDeckSelectPopulators.js';

export function applyDeckSourceUi(ctx, deckKey, src) {
  const { overlay, state } = ctx;
  const isA = deckKey === 'a';
  const U = isA ? 'A' : 'B';
  if (isA) state.sourceA = src;
  else state.sourceB = src;
  updateAdvisorBar(ctx);

  const dropzone = overlay.querySelector(`#dropzone${U}`);
  const vstCfg = overlay.querySelector(`#deck${U}VstConfig`);
  const hwCfg = overlay.querySelector(`#deck${U}HardwareConfig`);
  const smpCfg = overlay.querySelector(`#deck${U}SamplerConfig`);
  const dropLabel = overlay.querySelector(`#dropzone${U}Label`);
  const samplerState = isA ? state.samplerA : state.samplerB;
  const fileState = isA ? state.fileA : state.fileB;

  if (src === 'wav_file' || src === 'sampler_bank') {
    if (dropzone) dropzone.style.display = 'flex';
    if (vstCfg) vstCfg.style.display = 'none';
    if (hwCfg) hwCfg.style.display = 'none';
    if (smpCfg) smpCfg.style.display = src === 'sampler_bank' || samplerState.instrument ? 'flex' : 'none';
    if (dropLabel) {
      dropLabel.textContent = src === 'sampler_bank'
        ? t(isA ? 'audiolab.comparator.dropSamplerA' : 'audiolab.comparator.dropSamplerB', isA ? 'Drop Reference Sampler Bank or Capsule (.sf2, .sfz, .neuronikmodel, .abdsmpl.zip)' : 'Drop Candidate Sampler Bank or Capsule (.sf2, .sfz, .abdsmpl.zip...)')
        : t(isA ? 'audiolab.comparator.dropWavA' : 'audiolab.comparator.dropWavB', isA ? 'Drop Reference WAV File Here' : 'Drop Candidate WAV File Here');
    }
    if (fileState.name) overlay.querySelector(`#deck${U}TrackName`).textContent = fileState.name;
  } else if (src === 'vst_plugin') {
    if (dropzone) dropzone.style.display = 'none';
    if (vstCfg) vstCfg.style.display = 'flex';
    if (hwCfg) hwCfg.style.display = 'none';
    if (smpCfg) smpCfg.style.display = 'none';
    updateDeckVstDisplay(ctx, deckKey);
  } else {
    if (dropzone) dropzone.style.display = 'none';
    if (vstCfg) vstCfg.style.display = 'none';
    if (hwCfg) hwCfg.style.display = 'flex';
    if (smpCfg) smpCfg.style.display = 'none';
    const hwSel = overlay.querySelector(`#hardwareChannelSelect${U}`);
    const text = hwSel?.options[hwSel.selectedIndex]?.text || (isA ? 'Inputs 1 & 2' : 'Inputs 3 & 4');
    overlay.querySelector(`#deck${U}TrackName`).textContent = `Live Audio (${text})`;
    overlay.querySelector(`#deck${U}Format`).textContent = '48 kHz | 24-bit Stereo';
    overlay.querySelector(`#deck${U}Levels`).textContent = 'Live Direct Input Stream';
  }
  populateStimulusNoteSelect(ctx);
  updateSamplerStretchUi(ctx);
}

function updateDeckVstDisplay(ctx, deckKey) {
  const { overlay, state } = ctx;
  const isA = deckKey === 'a';
  const U = isA ? 'A' : 'B';
  const vstCfg = isA ? state.vstConfigA : state.vstConfigB;
  const vstSel = overlay.querySelector(`#vstPluginSelect${U}`);
  const modeSel = overlay.querySelector(`#vstModeSelect${U}`);

  if (vstSel && vstSel.options.length > 0) {
    const opt = vstSel.options[vstSel.selectedIndex];
    vstCfg.pluginId = opt?.value || vstSel.value;
    vstCfg.pluginName = opt?.dataset?.pluginName || opt?.text || vstSel.value;
  }
  if (modeSel) vstCfg.mode = modeSel.value;
  const modeLabels = { turbo: '(Turbo RAM)', realtime: '(Live Stream)', safe_slow: '(Safe Mode)' };
  overlay.querySelector(`#deck${U}TrackName`).textContent = `${vstCfg.pluginName} ${modeLabels[vstCfg.mode] || '(Turbo RAM)'}`;
  overlay.querySelector(`#deck${U}Format`).textContent = '48 kHz | Float32 Stereo';
  overlay.querySelector(`#deck${U}Levels`).textContent = isA ? '-12.0 dBFS Peak' : '-12.1 dBFS | -18.4 dBFS RMS';
}

export function setupDeckSourceControls(ctx) {
  const { overlay, state, appContext, isNativeHost } = ctx;
  const pluginsList = (appContext?.availablePlugins?.length > 0) ? appContext.availablePlugins : (window.__availablePlugins__ || []);
  const audioDevice = appContext?.audioDevice || window.__audioDeviceState__ || null;
  const globalAcqMode = window.__ABDAudioLab_acquisitionMode__ || 'turbo';

  ['a', 'b'].forEach((deckKey) => {
    const isA = deckKey === 'a';
    const U = isA ? 'A' : 'B';
    const vstCfg = isA ? state.vstConfigA : state.vstConfigB;
    const vstSel = overlay.querySelector(`#vstPluginSelect${U}`);
    const modeSel = overlay.querySelector(`#vstModeSelect${U}`);
    const hwSel = overlay.querySelector(`#hardwareChannelSelect${U}`);
    const srcSel = overlay.querySelector(`#deck${U}SourceSelect`);
    const openVstBtn = overlay.querySelector(`#abOpenVst${U}`);

    populatePluginSelect(vstSel, pluginsList, vstCfg.pluginId);
    populateHardwareChannels(hwSel, audioDevice, isA ? state.inputChannelA : state.inputChannelB);
    vstCfg.mode = globalAcqMode;
    if (modeSel) modeSel.value = globalAcqMode;
    updateDeckVstDisplay(ctx, deckKey);

    srcSel?.addEventListener('change', (e) => applyDeckSourceUi(ctx, deckKey, e.target.value));
    vstSel?.addEventListener('change', () => updateDeckVstDisplay(ctx, deckKey));
    modeSel?.addEventListener('change', (e) => {
      window.__ABDAudioLab_acquisitionMode__ = e.target.value;
      updateDeckVstDisplay(ctx, deckKey);
    });
    hwSel?.addEventListener('change', (e) => {
      if (isA) state.inputChannelA = e.target.value;
      else state.inputChannelB = e.target.value;
      const text = hwSel.options[hwSel.selectedIndex]?.text || e.target.value;
      overlay.querySelector(`#deck${U}TrackName`).textContent = `Live Audio (${text})`;
    });
    openVstBtn?.addEventListener('click', () => {
      const opt = vstSel?.options[vstSel.selectedIndex];
      const pName = opt?.dataset?.pluginName || opt?.text || '';
      const pId = opt?.dataset?.fileOrIdentifier || opt?.value || '';
      if (typeof appContext.openPluginGui === 'function') appContext.openPluginGui({ name: pName, fileOrIdentifier: pId });
      else if (isNativeHost) window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'openPluginGui', name: pName, fileOrIdentifier: pId, deck: deckKey });
    });
  });
}
