/**
 * Stage 2: Audio Interface Calibration (Noise Baseline 2A & Loopback 2B)
 */
import {
  getThemeAudioInterfaceImage,
  getThemeNoDeviceImage,
  getAudioInterfaceImage,
  getNoiseFloorImage,
  getLoopbackImage,
  getMetrologyImage,
  getInterfaceThemeClass
} from './stage2/stage2Theme.js';
import { renderStage2CardsHtml } from './stage2/stage2CardsHtml.js';
import { renderStage2Modal2AHtml } from './stage2/stage2Modal2AHtml.js';
import { renderStage2Modal2BHtml } from './stage2/stage2Modal2BHtml.js';
import { renderStage2StimulusModalHtml } from './stage2/stage2StimulusHtml.js';
import { bindStage2StimulusModal } from './stage2/stage2StimulusActions.js';
import { createStage2StateSync } from './stage2/stage2StateSync.js';
import { bindStage2Listeners } from './stage2/stage2Listeners.js';

export {
  getThemeAudioInterfaceImage,
  getThemeNoDeviceImage,
  getAudioInterfaceImage,
  getNoiseFloorImage,
  getLoopbackImage,
  getMetrologyImage
};

export function renderStage2(container, state) {
  const metrics = state.calibrationMetrics || null;
  const isAudioCompleted = Boolean(
    (state.snapshot && state.snapshot.calibration && state.snapshot.calibration.audioCompleted) || metrics
  );
  const sampleRate = (state.audioDevice && state.audioDevice.sampleRate) ? Math.round(state.audioDevice.sampleRate / 1000) : 48;
  const audioDevName = (state.audioDevice && state.audioDevice.deviceName) ? state.audioDevice.deviceName : 'Speakers (Realtek(R) Audio)';
  const bufferSize = (state.audioDevice && state.audioDevice.bufferSize) ? state.audioDevice.bufferSize : 256;

  const target = state.selectedTarget || (state.activePlugin ? {
    name: state.activePlugin.name || 'VST3 Plugin',
    category: 'Virtual Audio Plugin',
    deviceType: 'VIRTUAL_PLUGIN',
    isPlugin: true
  } : null);

  const isVirtual = Boolean(target && (target.isPlugin || target.deviceType === 'VIRTUAL_PLUGIN' || (target.category && target.category.toLowerCase().includes('plugin'))));
  const isSynth = Boolean(target && !isVirtual && (target.midi || (target.category && (target.category.toLowerCase().includes('synth') || target.category.toLowerCase().includes('sintetizador')))));

  const ctx = {
    metrics,
    isAudioCompleted,
    sampleRate,
    audioDevName,
    bufferSize,
    target,
    isVirtual,
    isSynth,
    step2APassed: isAudioCompleted,
    step2BPassed: isAudioCompleted,
    currentNoiseFloor: metrics ? metrics.noiseFloorDbfs : -51.8,
    devThemeClass: getInterfaceThemeClass(audioDevName)
  };

  container.innerHTML = [
    renderStage2CardsHtml(ctx),
    renderStage2Modal2AHtml(ctx),
    renderStage2Modal2BHtml(ctx),
    renderStage2StimulusModalHtml()
  ].join('');

  bindStage2StimulusModal(container, state);
  const sync = createStage2StateSync(container, ctx);
  bindStage2Listeners(container, state, ctx, sync);
}
