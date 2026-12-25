/**
 * Audition monitor, keyboard shortcuts, auto-loudness, realign, and WAV export events.
 */

import { showModalAlert } from '../SoundIdModal.js';
import { t } from '../../locales/i18nHelper.js';
import { encodeWavPcm24 } from '@abdsynths/shared/formats/neuron';
import { triggerBinaryDownload } from './abHelpers.js';
import { renderVisualizer } from './abVisualizer.js';
import { isClientFileDeck, stopClientAudioPlayback, startClientAudioPlayback } from './abWebAudioEngine.js';

export function setupAuditionAndTransportEvents(ctx) {
  const { overlay, state, isNativeHost } = ctx;
  const btnA = overlay.querySelector('#auditionBtnA');
  const btnB = overlay.querySelector('#auditionBtnB');
  const btnDelta = overlay.querySelector('#auditionBtnDelta');
  const playPauseBtn = overlay.querySelector('#abPlayPauseBtn');
  const playLabel = overlay.querySelector('#abPlayLabel');

  function setAuditionChannel(ch) {
    state.audition.channel = ch;
    btnA?.classList.toggle('active', ch === 'a');
    btnB?.classList.toggle('active', ch === 'b');
    btnDelta?.classList.toggle('active', ch === 'delta');

    if (isClientFileDeck(state.sourceA) && isClientFileDeck(state.sourceB) && (state.fileA.pcm || state.fileB.pcm)) {
      if (state.audition.isPlaying) startClientAudioPlayback(ctx);
    } else if (isNativeHost) {
      window.__JUCE__.backend.emitEvent('nativeEvent', {
        action: 'setAbAuditionMode',
        channel: ch,
        boostDb: state.audition.deltaBoostDb
      });
    }
  }

  btnA?.addEventListener('click', () => setAuditionChannel('a'));
  btnB?.addEventListener('click', () => setAuditionChannel('b'));
  btnDelta?.addEventListener('click', () => setAuditionChannel('delta'));

  const boostBtns = overlay.querySelectorAll('.ab-boost-btn');
  boostBtns.forEach(b => {
    b.addEventListener('click', () => {
      boostBtns.forEach(btn => btn.classList.remove('active'));
      b.classList.add('active');
      state.audition.deltaBoostDb = parseInt(b.getAttribute('data-boost'), 10) || 0;
      if (state.audition.channel === 'delta') {
        if (isClientFileDeck(state.sourceA) && isClientFileDeck(state.sourceB) && state.alignedClientAudio) {
          if (state.audition.isPlaying) startClientAudioPlayback(ctx);
        } else if (isNativeHost) {
          window.__JUCE__.backend.emitEvent('nativeEvent', {
            action: 'setAbAuditionMode',
            channel: 'delta',
            boostDb: state.audition.deltaBoostDb
          });
        }
      }
    });
  });

  function togglePlay() {
    state.audition.isPlaying = !state.audition.isPlaying;
    if (playLabel) playLabel.textContent = state.audition.isPlaying ? t('audiolab.comparator.pause', 'Pause') : t('audiolab.comparator.play', 'Play');
    if (isClientFileDeck(state.sourceA) && isClientFileDeck(state.sourceB) && (state.fileA.pcm || state.fileB.pcm)) {
      if (state.audition.isPlaying) startClientAudioPlayback(ctx);
      else stopClientAudioPlayback(ctx);
    } else if (isNativeHost) {
      window.__JUCE__.backend.emitEvent('nativeEvent', {
        action: 'toggleAbAuditionPlayback',
        play: state.audition.isPlaying,
        channel: state.audition.channel
      });
    }
  }
  playPauseBtn?.addEventListener('click', togglePlay);

  function handleKeyDown(e) {
    const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
    const inField = tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || Boolean(e.target?.isContentEditable);
    if (inField) { if (e.key === 'Escape') e.target.blur(); return; }
    if (e.key === 'Escape') ctx.closeModal();
    else if (e.key === '1') setAuditionChannel('a');
    else if (e.key === '2') setAuditionChannel('b');
    else if (e.key === '3') setAuditionChannel('delta');
    else if (e.key === ' ') { e.preventDefault(); togglePlay(); }
  }
  window.addEventListener('keydown', handleKeyDown);

  const autoLoudnessBtn = overlay.querySelector('#abAutoLoudnessBtn');
  const autoLoudnessLabel = overlay.querySelector('#abAutoLoudnessLabel');
  autoLoudnessBtn?.addEventListener('click', () => {
    state.isLoudnessMatched = !state.isLoudnessMatched;
    autoLoudnessBtn.classList.toggle('btn-primary', state.isLoudnessMatched);
    autoLoudnessBtn.classList.toggle('btn-outline', !state.isLoudnessMatched);
    if (autoLoudnessLabel) {
      autoLoudnessLabel.textContent = state.isLoudnessMatched
        ? t('audiolab.comparator.loudnessMatched', 'Loudness Matched (RMS 0 dB)')
        : t('audiolab.comparator.autoMatchLoudness', 'Auto-Match Loudness');
    }
    if (isClientFileDeck(state.sourceA) && isClientFileDeck(state.sourceB) && ctx.runClientComparisonIfReady()) return;
    if (isNativeHost) {
      window.__JUCE__.backend.emitEvent('nativeEvent', {
        action: 'runAbComparison',
        sourceA: state.sourceA, sourceB: state.sourceB,
        vstConfigA: state.vstConfigA, vstConfigB: state.vstConfigB,
        inputChannelA: state.inputChannelA, inputChannelB: state.inputChannelB,
        autoMatchLoudness: state.isLoudnessMatched
      });
    }
  });

  const realignBtn = overlay.querySelector('#abRealignBtn');
  realignBtn?.addEventListener('click', () => {
    if (isClientFileDeck(state.sourceA) && isClientFileDeck(state.sourceB) && ctx.runClientComparisonIfReady()) return;
    realignBtn.textContent = t('audiolab.comparator.realigning', 'Computing Sinc & ESR...');
    realignBtn.disabled = true;
    if (isNativeHost) {
      window.__JUCE__.backend.emitEvent('nativeEvent', {
        action: 'runAbComparison',
        sourceA: state.sourceA, sourceB: state.sourceB,
        vstConfigA: state.vstConfigA, vstConfigB: state.vstConfigB,
        inputChannelA: state.inputChannelA, inputChannelB: state.inputChannelB,
        autoMatchLoudness: state.isLoudnessMatched
      });
    }
    setTimeout(() => {
      realignBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle; margin-right:6px;"><polyline points="1 4 1 10 7 10"></polyline><polyline points="23 20 23 14 17 14"></polyline><path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15"></path></svg>${t('audiolab.comparator.realignBtn', 'Re-Align & Compute Diffs')}`;
      realignBtn.disabled = false;
      renderVisualizer(ctx);
    }, 700);
  });

  overlay.querySelector('#abExportDiffWavBtn')?.addEventListener('click', () => {
    if (state.alignedClientAudio && isClientFileDeck(state.sourceA) && isClientFileDeck(state.sourceB)) {
      const al = state.alignedClientAudio;
      const wavBuf = encodeWavPcm24([al.resL, al.resR], al.sampleRate, undefined, false);
      triggerBinaryDownload(new Uint8Array(wavBuf), 'diff_residual_ab.wav', 'audio/wav');
      return;
    }
    if (isNativeHost) window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'exportAbDiffWav' });
    else {
      showModalAlert({
        title: t('audiolab.comparator.exportSuccessTitle', 'Export Residual WAV'),
        message: t('audiolab.comparator.exportSuccessMsg', 'Residual difference waveform (A - B) successfully exported to experiments/exports/diff_residual_take.wav'),
        type: 'success'
      });
    }
  });

  return handleKeyDown;
}
