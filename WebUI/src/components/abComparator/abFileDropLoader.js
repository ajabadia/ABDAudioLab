/**
 * Drag & drop WAV and Sampler Bank file loader for Deck A & Deck B.
 */

import { t } from '../../locales/i18nHelper.js';
import { classifyAcousticTakeForLab } from '@abdsynths/shared/dsp/acoustic-intelligence';
import { parseUniversalSamplerInstrument } from '@abdsynths/shared/formats/sampler';
import { decodeWav } from '@abdsynths/shared/formats/neuron';
import { isSamplerBankFilename } from './abHelpers.js';
import { applyDeckSourceUi } from './abDeckSourceController.js';
import { populateStimulusNoteSelect, updateSamplerStretchUi } from './abSamplerStretch.js';
import { renderSamplerDeckOffline } from './abSamplerRenderer.js';

function setupDropzone(zoneEl, inputEl, onFilesSelected) {
  if (!zoneEl || !inputEl) return;
  zoneEl.addEventListener('click', () => inputEl.click());
  inputEl.addEventListener('change', (e) => {
    if (e.target.files && e.target.files.length > 0) onFilesSelected(Array.from(e.target.files));
  });
  zoneEl.addEventListener('dragover', (e) => { e.preventDefault(); zoneEl.classList.add('dragover'); });
  zoneEl.addEventListener('dragleave', () => zoneEl.classList.remove('dragover'));
  zoneEl.addEventListener('drop', (e) => {
    e.preventDefault();
    zoneEl.classList.remove('dragover');
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) onFilesSelected(Array.from(e.dataTransfer.files));
  });
}

async function inspectWavFileAcoustic(ctx, file, formatSelector, levelsSelector, targetFileState) {
  const { overlay, state } = ctx;
  const fmtEl = overlay.querySelector(formatSelector);
  const lvlEl = overlay.querySelector(levelsSelector);
  if (fmtEl) fmtEl.textContent = `${(file.size / 1024 / 1024).toFixed(2)} MB | Analizando WAV...`;

  let left, right, sampleRate, duration;
  const arrayBuf = await file.arrayBuffer();
  const AudioCtx = (typeof window !== 'undefined') ? (window.AudioContext || window.webkitAudioContext) : null;
  if (AudioCtx) {
    let audioCtx = null;
    try {
      audioCtx = new AudioCtx();
      const decoded = await audioCtx.decodeAudioData(arrayBuf.slice(0));
      left = decoded.getChannelData(0);
      right = decoded.numberOfChannels > 1 ? decoded.getChannelData(1) : undefined;
      sampleRate = decoded.sampleRate;
      duration = decoded.duration;
    } catch (_) {
    } finally {
      if (audioCtx && typeof audioCtx.close === 'function') audioCtx.close().catch(() => {});
    }
  }

  if (!left) {
    try {
      const wav = decodeWav(arrayBuf);
      left = wav.channels[0];
      right = wav.channels.length > 1 ? wav.channels[1] : undefined;
      sampleRate = wav.sampleRate;
      duration = wav.durationSec;
    } catch (_) {
      if (fmtEl) fmtEl.textContent = `${(file.size / 1024 / 1024).toFixed(2)} MB | WAV`;
      if (lvlEl) lvlEl.textContent = 'Pendiente de comparacion C++';
      return;
    }
  }

  targetFileState.pcm = { left, right, sampleRate };
  targetFileState.loaded = true;
  const cls = classifyAcousticTakeForLab(left, sampleRate, right);
  targetFileState.classification = cls;
  const pitchValid = cls.f0Hz > 20 && cls.confidence >= 0.25 && cls.kind !== 'silence-or-noise' && cls.kind !== 'frequency-sweep';
  targetFileState.detectedMidiNote = pitchValid ? cls.midiNote : null;
  targetFileState.detectedF0Hz = pitchValid ? cls.f0Hz : 0;

  if (fmtEl) fmtEl.textContent = `${(sampleRate / 1000).toFixed(1)} kHz | ${right ? 'Stereo' : 'Mono'} | ${duration.toFixed(2)} s`;
  if (lvlEl) {
    const pitchStr = cls.f0Hz > 20 ? ` (${cls.f0Hz.toFixed(1)} Hz)` : '';
    const chStr = cls.isStereoSilentOrMono ? ' [1ch mudo]' : '';
    lvlEl.textContent = `${cls.descriptors.peakDbfs.toFixed(1)} dBFS Pk | ${cls.descriptors.rmsDbfs.toFixed(1)} dBFS RMS | ${cls.kind}${pitchStr}${chStr}`;
  }

  const isFileA = targetFileState === state.fileA;
  const otherSource = isFileA ? state.sourceB : state.sourceA;
  const otherSampler = isFileA ? state.samplerB : state.samplerA;
  const stimulusNoteSelect = overlay.querySelector('#abStimulusNoteSelect');
  if (targetFileState.detectedMidiNote !== null && otherSource === 'sampler_bank' && otherSampler.instrument) {
    state.stimulus.note = targetFileState.detectedMidiNote;
    state.stimulus.autoSyncFromWav = true;
    if (stimulusNoteSelect) stimulusNoteSelect.value = String(state.stimulus.note);
    if (state.samplerA.instrument && state.sourceA === 'sampler_bank') renderSamplerDeckOffline(ctx, 'a');
    if (state.samplerB.instrument && state.sourceB === 'sampler_bank') renderSamplerDeckOffline(ctx, 'b');
  } else {
    updateSamplerStretchUi(ctx);
  }
  ctx.runClientComparisonIfReady();
}

async function handleDeckFilesSelected(ctx, deckKey, files) {
  const { overlay, state } = ctx;
  const isA = deckKey === 'a';
  const U = isA ? 'A' : 'B';
  const fileState = isA ? state.fileA : state.fileB;
  const samplerState = isA ? state.samplerA : state.samplerB;
  const sourceSelect = overlay.querySelector(`#deck${U}SourceSelect`);
  const summaryEl = overlay.querySelector(`#deck${U}SamplerSummary`);
  const saveBtn = overlay.querySelector(`#abSaveCapsule${U}`);
  const trackEl = overlay.querySelector(`#deck${U}TrackName`);
  const fmtEl = overlay.querySelector(`#deck${U}Format`);
  const lvlEl = overlay.querySelector(`#deck${U}Levels`);
  const stimulusNoteSelect = overlay.querySelector('#abStimulusNoteSelect');

  const primarySampler = files.find((f) => isSamplerBankFilename(f.name));
  if (primarySampler) {
    try {
      if (fmtEl) fmtEl.textContent = `Parseando ${primarySampler.name} via UniversalSamplerModel...`;
      const primaryBuf = await primarySampler.arrayBuffer();
      let siblingFiles;
      if (files.length > 1) {
        siblingFiles = new Map();
        for (const f of files) {
          if (f !== primarySampler) siblingFiles.set(f.name, await f.arrayBuffer());
        }
      }
      const inst = await parseUniversalSamplerInstrument(primarySampler.name, primaryBuf, siblingFiles);
      samplerState.instrument = inst;
      samplerState.filename = primarySampler.name;
      samplerState.lastInspection = null;

      if (sourceSelect) sourceSelect.value = 'sampler_bank';
      applyDeckSourceUi(ctx, deckKey, 'sampler_bank');

      const otherFile = isA ? state.fileB : state.fileA;
      const otherSource = isA ? state.sourceB : state.sourceA;
      if (otherSource === 'wav_file' && otherFile.detectedMidiNote !== null && state.stimulus.autoSyncFromWav) {
        state.stimulus.note = otherFile.detectedMidiNote;
        if (stimulusNoteSelect) stimulusNoteSelect.value = String(state.stimulus.note);
      }

      if (summaryEl) {
        const fmtTag = inst.metadata?.sourceFormat || 'universal';
        summaryEl.textContent = `${inst.expandedName || inst.name} (${fmtTag.toUpperCase()} | ${inst.regions.length} regiones, ${inst.audioPool?.size ?? 0} samples)`;
      }
      if (saveBtn) saveBtn.disabled = false;

      renderSamplerDeckOffline(ctx, deckKey);
      ctx.runClientComparisonIfReady();
    } catch (err) {
      if (fmtEl) fmtEl.textContent = `Error en banco sampler: ${err?.message || err}`;
      if (lvlEl) lvlEl.textContent = t('audiolab.comparator.samplerPendingDrop', 'Drop a valid sampler archive.');
    }
    return;
  }

  const audioFile = files[0];
  if (!audioFile) return;
  samplerState.instrument = null;
  samplerState.filename = '';
  samplerState.lastInspection = null;
  if (saveBtn) saveBtn.disabled = true;
  if (sourceSelect && sourceSelect.value !== 'wav_file') sourceSelect.value = 'wav_file';
  applyDeckSourceUi(ctx, deckKey, 'wav_file');
  fileState.name = audioFile.name;
  if (trackEl) trackEl.textContent = audioFile.name;
  await inspectWavFileAcoustic(ctx, audioFile, `#deck${U}Format`, `#deck${U}Levels`, fileState);
  populateStimulusNoteSelect(ctx);
  updateSamplerStretchUi(ctx);
}

export function attachFileDropLoaders(ctx) {
  const { overlay } = ctx;
  setupDropzone(overlay.querySelector('#dropzoneA'), overlay.querySelector('#fileInputA'), (files) => handleDeckFilesSelected(ctx, 'a', files));
  setupDropzone(overlay.querySelector('#dropzoneB'), overlay.querySelector('#fileInputB'), (files) => handleDeckFilesSelected(ctx, 'b', files));
}
