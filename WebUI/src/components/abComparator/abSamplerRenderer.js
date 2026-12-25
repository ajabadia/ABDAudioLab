/**
 * Offline sampler deck renderer and re-comparison trigger.
 */

import { classifyAcousticTakeForLab } from '@abdsynths/shared/dsp/acoustic-intelligence';
import { renderUniversalSamplerNoteOffline, formatSamplerMidiNoteName } from '@abdsynths/shared/formats/sampler';
import { getStimulusRenderParams } from './abHelpers.js';
import { populateStimulusNoteSelect, updateSamplerStretchUi } from './abSamplerStretch.js';

export function renderSamplerDeckOffline(ctx, deckKey) {
  const { overlay, state } = ctx;
  const isA = deckKey === 'a';
  const samplerState = isA ? state.samplerA : state.samplerB;
  const fileState = isA ? state.fileA : state.fileB;
  const inst = samplerState.instrument;
  if (!inst) return false;

  const stim = getStimulusRenderParams(state.stimulus.pattern, state.stimulus.note, state.stimulus.velocity);
  const rendered = renderUniversalSamplerNoteOffline(inst, { ...stim, sampleRate: 48000 });
  samplerState.lastInspection = rendered.mappingInspection;
  fileState.pcm = { left: rendered.left, right: rendered.right, sampleRate: rendered.sampleRate };
  fileState.name = `${inst.expandedName || inst.name} (${formatSamplerMidiNoteName(stim.midiNote)} / MIDI ${stim.midiNote}, Vel ${stim.velocity})`;
  fileState.loaded = true;

  const cls = classifyAcousticTakeForLab(rendered.left, rendered.sampleRate, rendered.right);
  fileState.classification = cls;

  const trackEl = overlay.querySelector(isA ? '#deckATrackName' : '#deckBTrackName');
  const fmtEl = overlay.querySelector(isA ? '#deckAFormat' : '#deckBFormat');
  const lvlEl = overlay.querySelector(isA ? '#deckALevels' : '#deckBLevels');
  if (trackEl) trackEl.textContent = fileState.name;
  if (fmtEl) fmtEl.textContent = `${(rendered.sampleRate / 1000).toFixed(1)} kHz | Stereo | ${rendered.durationSec.toFixed(2)} s (${rendered.activeRegionIds.length} reg)`;
  if (lvlEl) {
    const pitchStr = cls.f0Hz > 20 ? ` (${cls.f0Hz.toFixed(1)} Hz)` : '';
    lvlEl.textContent = `${cls.descriptors.peakDbfs.toFixed(1)} dBFS Pk | ${cls.descriptors.rmsDbfs.toFixed(1)} dBFS RMS | ${cls.kind}${pitchStr}`;
  }
  populateStimulusNoteSelect(ctx);
  updateSamplerStretchUi(ctx);
  return true;
}

export function rerenderActiveSamplerDecksAndCompare(ctx) {
  const { state } = ctx;
  let rerendered = false;
  if (state.samplerA.instrument && state.sourceA === 'sampler_bank') rerendered = renderSamplerDeckOffline(ctx, 'a') || rerendered;
  if (state.samplerB.instrument && state.sourceB === 'sampler_bank') rerendered = renderSamplerDeckOffline(ctx, 'b') || rerendered;
  if (rerendered) ctx.runClientComparisonIfReady();
}
