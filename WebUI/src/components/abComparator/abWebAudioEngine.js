/**
 * Client-side WebAudio audition playback and comparison runner.
 */

import { t } from '../../locales/i18nHelper.js';
import { computeClientSideAbMetrics } from './abClientMetrics.js';
import { updateMetricsDisplay } from './abMetricsDisplay.js';
import { renderVisualizer } from './abVisualizer.js';

export function isClientFileDeck(src) {
  return src === 'wav_file' || src === 'sampler_bank';
}

export function stopClientAudioPlayback(ctx) {
  const { state } = ctx;
  if (state.clientSourceNode) {
    try { state.clientSourceNode.stop(); } catch (_) {}
    try { state.clientSourceNode.disconnect(); } catch (_) {}
    state.clientSourceNode = null;
  }
  if (state.clientAudioCtx && typeof state.clientAudioCtx.close === 'function') {
    state.clientAudioCtx.close().catch(() => {});
    state.clientAudioCtx = null;
  }
}

export function startClientAudioPlayback(ctx) {
  const { overlay, state } = ctx;
  stopClientAudioPlayback(ctx);
  const AudioCtx = (typeof window !== 'undefined') ? (window.AudioContext || window.webkitAudioContext) : null;
  if (!AudioCtx) return;

  const aligned = state.alignedClientAudio;
  let srcL = null, srcR = null, sr = 48000;
  if (aligned) {
    sr = aligned.sampleRate || 48000;
    if (state.audition.channel === 'a') {
      srcL = aligned.leftA;
      srcR = aligned.rightA;
    } else if (state.audition.channel === 'b') {
      srcL = aligned.leftB;
      srcR = aligned.rightB;
    } else {
      const boostLin = Math.pow(10, (state.audition.deltaBoostDb || 0) / 20);
      srcL = new Float32Array(aligned.resL.length);
      srcR = new Float32Array(aligned.resR.length);
      for (let i = 0; i < srcL.length; i++) {
        srcL[i] = Math.max(-1, Math.min(1, aligned.resL[i] * boostLin));
        srcR[i] = Math.max(-1, Math.min(1, aligned.resR[i] * boostLin));
      }
    }
  } else if (state.audition.channel === 'a' && state.fileA.pcm) {
    srcL = state.fileA.pcm.left;
    srcR = state.fileA.pcm.right || state.fileA.pcm.left;
    sr = state.fileA.pcm.sampleRate || 48000;
  } else if (state.audition.channel === 'b' && state.fileB.pcm) {
    srcL = state.fileB.pcm.left;
    srcR = state.fileB.pcm.right || state.fileB.pcm.left;
    sr = state.fileB.pcm.sampleRate || 48000;
  }
  if (!srcL || srcL.length === 0) return;

  state.clientAudioCtx = new AudioCtx({ sampleRate: sr });
  const buf = state.clientAudioCtx.createBuffer(2, srcL.length, sr);
  buf.getChannelData(0).set(srcL);
  buf.getChannelData(1).set(srcR);
  const node = state.clientAudioCtx.createBufferSource();
  node.buffer = buf;
  node.loop = Boolean(overlay.querySelector('#abLoopToggle')?.checked);
  node.connect(state.clientAudioCtx.destination);
  const playLabel = overlay.querySelector('#abPlayLabel');
  node.onended = () => {
    if (!node.loop) {
      state.audition.isPlaying = false;
      if (playLabel) playLabel.textContent = t('audiolab.comparator.play', 'Play');
    }
  };
  node.start(0);
  state.clientSourceNode = node;
}

export function runClientComparisonIfReady(ctx) {
  const { state } = ctx;
  if (!state.fileA.pcm || !state.fileB.pcm) return false;
  const computed = computeClientSideAbMetrics(state.fileA.pcm, state.fileB.pcm, state.isLoudnessMatched);
  Object.assign(state.metrics, computed.metrics);
  state.alignedClientAudio = computed.aligned;
  updateMetricsDisplay(ctx);
  renderVisualizer(ctx);
  if (state.audition.isPlaying) {
    startClientAudioPlayback(ctx);
  }
  return true;
}
