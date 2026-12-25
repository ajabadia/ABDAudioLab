/**
 * Stage 3: Measurement & Metrology Workspace
 */

import { createDefaultSuite } from './stage3_data.js';
import { renderAcqFrame } from './stage3Acquisition/acqView.js';
import { handleClassicAction } from './stage3Acquisition/acqActions.js';
import { bindAcqHostEvents } from './stage3Acquisition/acqHostEvents.js';

export function renderStage3(container, state, onUpdate) {
  const isNativeHost = typeof window !== 'undefined' && !!(window.__JUCE__ && window.__JUCE__.backend);
  const snap = state.snapshot;
  const target = state.selectedTarget || state.target;
  const targetId = target ? (target.id || '') : '';

  if (!window.__ABDAudioLab_suiteQueue__ || window.__ABDAudioLab_suiteTargetId__ !== targetId) {
    window.__ABDAudioLab_suiteQueue__ = createDefaultSuite(target);
    window.__ABDAudioLab_suiteTargetId__ = targetId;
  }
  const suiteQueue = window.__ABDAudioLab_suiteQueue__;

  if (typeof window.__ABDAudioLab_activeTestIndex__ !== 'number' ||
      window.__ABDAudioLab_activeTestIndex__ >= suiteQueue.length) {
    window.__ABDAudioLab_activeTestIndex__ = 0;
  }

  const isSessionRunning = (snap && (snap.sessionStatus === 'Profiling' || snap.sessionStatus === 'Auditing')) || !!window.__ABDAudioLab_isSessionRunning__;
  const isPaused = snap ? snap.sessionStatus === 'Paused' : false;

  if (!isSessionRunning && suiteQueue) {
    suiteQueue.forEach(test => {
      if (test.status === 'RUNNING' || test.status === 'IN_PROGRESS') test.status = 'QUEUED';
      if (test.points) {
        test.points.forEach(p => { if (p.status === 'IN_PROGRESS') p.status = 'QUEUED'; });
      }
    });
  }

  const ctx = {
    container, state, onUpdate, isNativeHost, target, suiteQueue,
    activeTestIndex: window.__ABDAudioLab_activeTestIndex__,
    activeOperatorModal: null,
    activeCleanup: null,
    simTimer: null,
    isSessionRunning,
    isPaused,
    renderFrame: null,
    handleClassicAction: null
  };

  ctx.renderFrame = (forceFullRebuild = false) => renderAcqFrame(ctx, forceFullRebuild);
  ctx.handleClassicAction = (action, payload) => handleClassicAction(ctx, action, payload);

  bindAcqHostEvents(ctx);
  ctx.renderFrame();
}
