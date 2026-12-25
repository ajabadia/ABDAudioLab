/**
 * Core orchestrator for UniversalABComparatorModal.
 */

import { createInitialAbState } from './abState.js';
import { buildAbModalHtml } from './abModalTemplate.js';
import { updateAdvisorBar } from './abAdvisorBar.js';
import { renderVisualizer } from './abVisualizer.js';
import { setupVisualizerTabsAndIpc } from './abMetricsDisplay.js';
import { setupMcpProbes } from './abMcpProbes.js';
import { setupParityGate } from './abParityGate.js';
import { setupDeckSourceControls } from './abDeckSourceController.js';
import { setupSamplerAndStimulusEvents } from './abStimulusEvents.js';
import { stopClientAudioPlayback, runClientComparisonIfReady } from './abWebAudioEngine.js';
import { setupAuditionAndTransportEvents } from './abAuditionEvents.js';
import { attachFileDropLoaders } from './abFileDropLoader.js';
import { setupForensicReportEvents } from './abForensicReport.js';

export function openUniversalABComparatorModal(appContext = {}) {
  const existing = document.getElementById('abComparatorModalOverlay');
  if (existing) {
    existing.classList.add('active');
    return;
  }

  const isNativeHost = typeof window !== 'undefined' && window.__JUCE__ && window.__JUCE__.backend;
  const currentSnapshot = (appContext && appContext.snapshot) || window.__ABDAudioLab_sessionSnapshot__ || {};
  const calibrationState = currentSnapshot.calibration || {};

  const overlay = document.createElement('div');
  overlay.id = 'abComparatorModalOverlay';
  overlay.className = 'ab-comparator-overlay';
  overlay.innerHTML = buildAbModalHtml();

  let handleKeyDown = null;

  const ctx = {
    appContext,
    isNativeHost,
    isLoopbackCalibrated: Boolean(calibrationState.audio && (calibrationState.audio.completed || calibrationState.audio.bypassed)),
    isNoiseFloorMeasured: Boolean(calibrationState.audio && calibrationState.audio.completed),
    isPreflightVerified: Boolean(currentSnapshot.preflightVerified || currentSnapshot.targetPreflightStatus === 'Pass'),
    state: createInitialAbState(),
    overlay,
    runClientComparisonIfReady() {
      return runClientComparisonIfReady(ctx);
    },
    closeModal() {
      stopClientAudioPlayback(ctx);
      if (handleKeyDown) window.removeEventListener('keydown', handleKeyDown);
      overlay.classList.remove('active');
      setTimeout(() => {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }, 220);
    }
  };

  updateAdvisorBar(ctx);
  renderVisualizer(ctx);
  setupVisualizerTabsAndIpc(ctx);
  setupMcpProbes(ctx);
  setupParityGate(ctx);
  setupDeckSourceControls(ctx);
  setupSamplerAndStimulusEvents(ctx);
  handleKeyDown = setupAuditionAndTransportEvents(ctx);
  attachFileDropLoaders(ctx);
  setupForensicReportEvents(ctx);

  overlay.querySelector('#abModalCloseBtn')?.addEventListener('click', () => ctx.closeModal());
  overlay.querySelector('#abFooterCloseBtn')?.addEventListener('click', () => ctx.closeModal());
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) ctx.closeModal();
  });

  document.body.appendChild(overlay);
  requestAnimationFrame(() => {
    overlay.classList.add('active');
  });
}
