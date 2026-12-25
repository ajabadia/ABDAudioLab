/**
 * Sampler capsule export and synchronous MIDI stimulus trigger events.
 */

import { t } from '../../locales/i18nHelper.js';
import { exportUniversalSamplerCapsule } from '@abdsynths/shared/formats/sampler';
import { triggerBinaryDownload } from './abHelpers.js';
import { renderVisualizer } from './abVisualizer.js';
import {
  populateStimulusNoteSelect,
  updateSamplerStretchUi
} from './abSamplerStretch.js';
import {
  renderSamplerDeckOffline,
  rerenderActiveSamplerDecksAndCompare
} from './abSamplerRenderer.js';
import { isClientFileDeck } from './abWebAudioEngine.js';

export function setupSamplerAndStimulusEvents(ctx) {
  const { overlay, state, isNativeHost } = ctx;

  overlay.querySelector('#abSaveCapsuleA')?.addEventListener('click', () => {
    if (!state.samplerA.instrument) return;
    const bytes = exportUniversalSamplerCapsule(state.samplerA.instrument);
    const base = (state.samplerA.instrument.expandedName || state.samplerA.instrument.name || 'instrument').replace(/[^a-zA-Z0-9_-]/g, '_');
    triggerBinaryDownload(bytes, `${base}.abdsmpl.zip`);
  });

  overlay.querySelector('#abSaveCapsuleB')?.addEventListener('click', () => {
    if (!state.samplerB.instrument) return;
    const bytes = exportUniversalSamplerCapsule(state.samplerB.instrument);
    const base = (state.samplerB.instrument.expandedName || state.samplerB.instrument.name || 'instrument').replace(/[^a-zA-Z0-9_-]/g, '_');
    triggerBinaryDownload(bytes, `${base}.abdsmpl.zip`);
  });

  const stimulusPatternSelect = overlay.querySelector('#abStimulusPatternSelect');
  const stimulusNoteSelect = overlay.querySelector('#abStimulusNoteSelect');
  const stimulusVelInput = overlay.querySelector('#abStimulusVelInput');
  const fireStimulusBtn = overlay.querySelector('#abFireStimulusBtn');

  stimulusPatternSelect?.addEventListener('change', (e) => {
    state.stimulus.pattern = e.target.value;
    rerenderActiveSamplerDecksAndCompare(ctx);
  });

  stimulusNoteSelect?.addEventListener('change', (e) => {
    const parsed = parseInt(e.target.value, 10);
    state.stimulus.note = Number.isNaN(parsed) ? 60 : Math.max(0, Math.min(127, parsed));
    state.stimulus.autoSyncFromWav = false;
    rerenderActiveSamplerDecksAndCompare(ctx);
  });

  function commitStimulusVelocity() {
    if (!stimulusVelInput) return;
    const raw = stimulusVelInput.value.trim();
    const parsed = parseInt(raw, 10);
    if (!/^\d+$/.test(raw) || Number.isNaN(parsed)) {
      stimulusVelInput.value = String(state.stimulus.velocity);
      stimulusVelInput.removeAttribute('aria-invalid');
      stimulusVelInput.setCustomValidity('');
      return;
    }
    const clamped = Math.max(1, Math.min(127, parsed));
    stimulusVelInput.value = String(clamped);
    stimulusVelInput.removeAttribute('aria-invalid');
    stimulusVelInput.setCustomValidity('');
    if (clamped !== state.stimulus.velocity) {
      state.stimulus.velocity = clamped;
      rerenderActiveSamplerDecksAndCompare(ctx);
    } else {
      updateSamplerStretchUi(ctx);
    }
  }

  if (stimulusVelInput) {
    stimulusVelInput.value = String(state.stimulus.velocity);
    stimulusVelInput.addEventListener('input', () => {
      stimulusVelInput.removeAttribute('aria-invalid');
      stimulusVelInput.setCustomValidity('');
    });
    stimulusVelInput.addEventListener('blur', commitStimulusVelocity);
    stimulusVelInput.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        commitStimulusVelocity();
      }
    });
  }

  populateStimulusNoteSelect(ctx);
  updateSamplerStretchUi(ctx);

  fireStimulusBtn?.addEventListener('click', () => {
    if (isClientFileDeck(state.sourceA) && isClientFileDeck(state.sourceB)) {
      if (state.samplerA.instrument) renderSamplerDeckOffline(ctx, 'a');
      if (state.samplerB.instrument) renderSamplerDeckOffline(ctx, 'b');
      if (ctx.runClientComparisonIfReady()) return;
    }

    fireStimulusBtn.disabled = true;
    fireStimulusBtn.innerHTML = `
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="vertical-align:middle; margin-right:4px;"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>
      <span>${t('audiolab.comparator.firingStimulus', 'Firing Dual MIDI Stimulus...')}</span>
    `;

    if (isNativeHost) {
      window.__JUCE__.backend.emitEvent('nativeEvent', {
        action: 'triggerSynchronousStimulus',
        pattern: state.stimulus.pattern,
        note: state.stimulus.note ?? 60,
        velocity: state.stimulus.velocity ?? 100,
        durationMs: state.stimulus.pattern === 'staccato_c3' ? 120 : (state.stimulus.pattern === 'arpeggio' ? 2000 : 1500),
        sourceA: state.sourceA,
        sourceB: state.sourceB,
        vstConfigA: state.vstConfigA,
        vstConfigB: state.vstConfigB,
        inputChannelA: state.inputChannelA,
        inputChannelB: state.inputChannelB,
        autoMatchLoudness: state.isLoudnessMatched
      });
    }

    setTimeout(() => {
      fireStimulusBtn.disabled = false;
      fireStimulusBtn.innerHTML = `
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle; margin-right:4px;">
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
        </svg>
        <span>${t('audiolab.comparator.fireDualStimulus', 'Fire Dual Stimulus')}</span>
      `;
      renderVisualizer(ctx);
    }, 1600);
  });
}
