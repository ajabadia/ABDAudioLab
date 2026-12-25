/**
 * Sampler bank note mapping inspection and pitch-stretch warning UI.
 */

import { t } from '../../locales/i18nHelper.js';
import { inspectSamplerNoteMapping, formatSamplerMidiNoteName } from '@abdsynths/shared/formats/sampler';
import { midiToFreqHz, formatLocaleTemplate } from './abHelpers.js';
import { rerenderActiveSamplerDecksAndCompare } from './abSamplerRenderer.js';

export function getActiveSamplerDecks(ctx) {
  const { state } = ctx;
  const decks = [];
  if (state.sourceA === 'sampler_bank' && state.samplerA.instrument) {
    const inspection = state.samplerA.lastInspection || inspectSamplerNoteMapping(state.samplerA.instrument, {
      midiNote: state.stimulus.note,
      velocity: state.stimulus.velocity
    });
    state.samplerA.lastInspection = inspection;
    decks.push({ key: 'a', label: t('audiolab.comparator.deckA', 'DECK A'), sampler: state.samplerA, inspection });
  }
  if (state.sourceB === 'sampler_bank' && state.samplerB.instrument) {
    const inspection = state.samplerB.lastInspection || inspectSamplerNoteMapping(state.samplerB.instrument, {
      midiNote: state.stimulus.note,
      velocity: state.stimulus.velocity
    });
    state.samplerB.lastInspection = inspection;
    decks.push({ key: 'b', label: t('audiolab.comparator.deckB', 'DECK B'), sampler: state.samplerB, inspection });
  }
  return decks;
}

export function collectUnionRootKeys(decks) {
  const set = new Set();
  for (const d of decks) {
    for (const rk of (d.inspection?.rootKeys || [])) set.add(rk);
  }
  return Array.from(set).sort((a, b) => a - b);
}

export function populateStimulusNoteSelect(ctx) {
  const { overlay, state } = ctx;
  const stimulusNoteSelect = overlay.querySelector('#abStimulusNoteSelect');
  if (!stimulusNoteSelect) return;
  const decks = getActiveSamplerDecks(ctx);
  const rootSet = new Set(collectUnionRootKeys(decks));
  const rootTag = t('audiolab.comparator.rootTag', '[Root]');
  stimulusNoteSelect.innerHTML = '';
  for (let m = 12; m <= 108; m++) {
    const opt = document.createElement('option');
    const noteName = formatSamplerMidiNoteName(m);
    const hz = midiToFreqHz(m);
    opt.value = String(m);
    opt.textContent = rootSet.has(m)
      ? `* ${noteName} (MIDI ${m} · ${hz.toFixed(1)} Hz) ${rootTag}`
      : `${noteName} (MIDI ${m} · ${hz.toFixed(1)} Hz)`;
    if (m === state.stimulus.note) opt.selected = true;
    stimulusNoteSelect.appendChild(opt);
  }
  stimulusNoteSelect.value = String(state.stimulus.note);
}

export function updateSamplerStretchUi(ctx) {
  const { overlay, state } = ctx;
  const stimulusNoteSelect = overlay.querySelector('#abStimulusNoteSelect');
  const samplerRootBar = overlay.querySelector('#abSamplerRootBar');
  const samplerStretchNotice = overlay.querySelector('#abSamplerStretchNotice');
  if (!samplerRootBar || !samplerStretchNotice) return;

  const activeDecks = getActiveSamplerDecks(ctx);
  if (activeDecks.length === 0) {
    samplerRootBar.style.display = 'none';
    samplerRootBar.innerHTML = '';
    samplerStretchNotice.style.display = 'none';
    samplerStretchNotice.textContent = '';
    return;
  }

  const allRoots = collectUnionRootKeys(activeDecks);
  const wavSyncDeck = (state.sourceA === 'wav_file' && state.fileA.detectedMidiNote !== null)
    ? state.fileA
    : ((state.sourceB === 'wav_file' && state.fileB.detectedMidiNote !== null) ? state.fileB : null);

  if (allRoots.length > 0 || wavSyncDeck) {
    samplerRootBar.innerHTML = '';
    samplerRootBar.style.display = 'flex';
    if (allRoots.length > 0) {
      const lbl = document.createElement('span');
      lbl.style.fontWeight = '600';
      lbl.style.color = 'var(--color-text-dim)';
      lbl.textContent = t('audiolab.comparator.bankRootsLabel', 'Bank root keys:');
      samplerRootBar.appendChild(lbl);
      const displayRoots = allRoots.length <= 16
        ? allRoots
        : [...allRoots].sort((a, b) => Math.abs(a - state.stimulus.note) - Math.abs(b - state.stimulus.note)).slice(0, 16).sort((a, b) => a - b);

      for (const rk of displayRoots) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `btn btn-xs ${rk === state.stimulus.note ? 'btn-primary' : 'btn-outline'}`;
        btn.style.fontWeight = '600';
        btn.textContent = formatSamplerMidiNoteName(rk);
        btn.title = `MIDI ${rk} (${midiToFreqHz(rk).toFixed(1)} Hz)`;
        btn.addEventListener('click', () => {
          state.stimulus.note = rk;
          state.stimulus.autoSyncFromWav = false;
          if (stimulusNoteSelect) stimulusNoteSelect.value = String(rk);
          rerenderActiveSamplerDecksAndCompare(ctx);
        });
        samplerRootBar.appendChild(btn);
      }
    }

    if (wavSyncDeck) {
      const syncBtn = document.createElement('button');
      syncBtn.type = 'button';
      syncBtn.className = 'btn btn-xs btn-outline';
      syncBtn.style.marginLeft = 'auto';
      syncBtn.style.fontWeight = '600';
      syncBtn.textContent = formatLocaleTemplate(t('audiolab.comparator.syncWavPitchBtn', 'Sync to WAV ({note} · {hz} Hz)'), {
        note: formatSamplerMidiNoteName(wavSyncDeck.detectedMidiNote),
        hz: wavSyncDeck.detectedF0Hz.toFixed(1)
      });
      syncBtn.addEventListener('click', () => {
        state.stimulus.note = wavSyncDeck.detectedMidiNote;
        state.stimulus.autoSyncFromWav = true;
        if (stimulusNoteSelect) stimulusNoteSelect.value = String(state.stimulus.note);
        rerenderActiveSamplerDecksAndCompare(ctx);
      });
      samplerRootBar.appendChild(syncBtn);
    }
  } else {
    samplerRootBar.style.display = 'none';
    samplerRootBar.innerHTML = '';
  }

  const noteName = formatSamplerMidiNoteName(state.stimulus.note);
  const formatNearbyRoots = (roots) => (!roots || roots.length === 0) ? 'N/A'
    : [...roots].sort((a, b) => Math.abs(a - state.stimulus.note) - Math.abs(b - state.stimulus.note) || (a - b)).slice(0, 8).sort((a, b) => a - b).map(formatSamplerMidiNoteName).join(', ');
  const noZoneDeck = activeDecks.find((d) => !d.inspection.hasActiveZone);
  const stretchedDeck = activeDecks.find((d) => d.inspection.hasActiveZone && !d.inspection.isExactRootMatch);

  samplerStretchNotice.style.display = 'block';
  samplerStretchNotice.style.color = 'var(--color-text-main)';
  if (noZoneDeck) {
    samplerStretchNotice.style.background = 'rgba(239,68,68,0.12)';
    samplerStretchNotice.style.borderLeft = '3px solid #ef4444';
    samplerStretchNotice.textContent = formatLocaleTemplate(t('audiolab.comparator.stretchNoZoneBanner', 'No active region ({deck}) for {note} (MIDI {midi}, Vel {vel}): the bank will render silence at this note. Pick a note within the mapped range ({roots}).'), {
      deck: noZoneDeck.label, note: noteName, midi: state.stimulus.note, vel: state.stimulus.velocity, roots: formatNearbyRoots(noZoneDeck.inspection.rootKeys)
    });
  } else if (stretchedDeck) {
    const z = stretchedDeck.inspection.activeZones[0];
    samplerStretchNotice.style.background = 'rgba(245,158,11,0.12)';
    samplerStretchNotice.style.borderLeft = '3px solid #f59e0b';
    samplerStretchNotice.textContent = formatLocaleTemplate(t('audiolab.comparator.stretchWarnBanner', 'Pitch-stretched zone ({deck}): {note} (MIDI {midi}) is rendered by transposing root sample {root} ({shift} st, {ratio}x speed). Baked formants, static filters, and envelope times will shift relative to a real {note} recording. Select a root key ({roots}) to isolate pure format fidelity.'), {
      deck: stretchedDeck.label, note: noteName, midi: state.stimulus.note, root: formatSamplerMidiNoteName(z.rootKey),
      shift: `${z.semitoneShift >= 0 ? '+' : ''}${z.semitoneShift}`, ratio: z.playbackRateRatio.toFixed(2), roots: formatNearbyRoots(stretchedDeck.inspection.rootKeys)
    });
  } else {
    samplerStretchNotice.style.background = 'rgba(34,197,94,0.10)';
    samplerStretchNotice.style.borderLeft = '3px solid var(--color-accent, #22c55e)';
    samplerStretchNotice.textContent = formatLocaleTemplate(t('audiolab.comparator.stretchExactBadge', 'Exact root key ({note} / MIDI {midi}): 1.00x playback with zero sample transposition. Optimal for auditing capture or format fidelity.'), {
      note: noteName, midi: state.stimulus.note
    });
  }
}
