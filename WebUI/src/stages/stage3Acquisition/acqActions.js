import { startSweepExecution } from './acqWorkflows.js';
import { handleOperatorStepActions } from './acqOperatorActions.js';
import { handleInspectAndMeasureActions } from './acqInspectActions.js';

export function handleClassicAction(ctx, action, payload) {
  const { onUpdate, suiteQueue, isNativeHost } = ctx;

  if (action === 'navigateToStage') {
    if (typeof onUpdate === 'function') {
      onUpdate('navigateStage', (payload && payload.stage) || 4);
    }
    return;
  }

  if (action === 'startAcquisition') {
    window.__ABDAudioLab_signalPathVerified__ = true;
    let targetIdx = payload && typeof payload.testIndex === 'number' ? payload.testIndex : ctx.activeTestIndex;
    if (targetIdx === 0 && suiteQueue.length > 1 && suiteQueue[0].status === 'COMPLETED') {
      targetIdx = 1;
    }
    ctx.activeTestIndex = targetIdx;
    window.__ABDAudioLab_activeTestIndex__ = ctx.activeTestIndex;
    ctx.isSessionRunning = true;
    window.__ABDAudioLab_isSessionRunning__ = true;
    ctx.isPaused = false;

    if (suiteQueue[targetIdx]) {
      suiteQueue[targetIdx].isExpanded = true;
      suiteQueue[targetIdx].status = 'RUNNING';
      if (suiteQueue[targetIdx].points) {
        if (suiteQueue[targetIdx].points.every(p => p.status === 'COMPLETED')) {
          suiteQueue[targetIdx].points.forEach(p => { p.status = 'QUEUED'; p.isSelected = false; });
        }
        const firstQueued = suiteQueue[targetIdx].points.find(p => p.status === 'QUEUED');
        if (firstQueued) {
          firstQueued.status = 'IN_PROGRESS';
          suiteQueue[targetIdx].currentRunningPoint = firstQueued.index;
        } else {
          suiteQueue[targetIdx].currentRunningPoint = 1;
        }
      }
    }
    ctx.renderFrame();

    if (isNativeHost) {
      const curCfg = suiteQueue[targetIdx] || {};
      window.__JUCE__.backend.emitEvent('nativeEvent', {
        action: 'startAcquisition',
        testIndex: targetIdx,
        testConfig: curCfg,
        totalPoints: curCfg.points ? curCfg.points.length : (curCfg.totalPoints || 20),
        durationSec: typeof curCfg.burstDurationSec === 'number' ? curCfg.burstDurationSec : 2.0,
        captureMode: curCfg.captureMode || 'FIXED_TIME',
        executionMode: window.__ABDAudioLab_acquisitionMode__ || 'realtime'
      });
    }
    startSweepExecution(ctx, targetIdx);
    return;
  }

  if (action === 'pauseAcquisition') {
    ctx.isPaused = true;
    ctx.renderFrame();
    if (ctx.activeOperatorModal) {
      ctx.activeOperatorModal.isPaused = true;
      ctx.activeOperatorModal.render();
    }
    if (isNativeHost) window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'pauseAcquisition' });
    return;
  }

  if (action === 'resumeAcquisition') {
    ctx.isPaused = false;
    ctx.renderFrame();
    if (ctx.activeOperatorModal) {
      ctx.activeOperatorModal.isPaused = false;
      ctx.activeOperatorModal.render();
    }
    if (isNativeHost) window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'resumeAcquisition' });
    return;
  }

  if (action === 'abortAcquisition') {
    ctx.isSessionRunning = false;
    window.__ABDAudioLab_isSessionRunning__ = false;
    ctx.isPaused = false;
    if (ctx.activeOperatorModal) {
      ctx.activeOperatorModal.close();
      ctx.activeOperatorModal = null;
    }
    if (ctx.simTimer) {
      clearInterval(ctx.simTimer);
      ctx.simTimer = null;
    }
    const curTest = suiteQueue[ctx.activeTestIndex];
    if (curTest && curTest.status === 'RUNNING') {
      curTest.status = 'QUEUED';
      if (curTest.points) {
        curTest.points.forEach(p => { if (p.status === 'IN_PROGRESS') p.status = 'QUEUED'; });
      }
    }
    if (isNativeHost) window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'abortAcquisition' });
    return;
  }

  if (action === 'confirmOperatorStep' || action === 'repeatOperatorStep' || action === 'stepBackOperator') {
    handleOperatorStepActions(ctx, action, payload);
    return;
  }

  handleInspectAndMeasureActions(ctx, action, payload);
}
