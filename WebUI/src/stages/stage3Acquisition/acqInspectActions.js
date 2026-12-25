import { OperatorStepModal } from '../../components/OperatorStepModal.js';
import { buildOperatorStepData } from './acqModalLauncher.js';
import { checkIsManualTarget, simulateBrowserFreeTake, startSweepExecution } from './acqWorkflows.js';
import { runAutomatedSweepWorkflow } from './acqAutoWorkflow.js';
import { handlePromoteAndModeActions } from './acqPromoteAction.js';

export function handleInspectAndMeasureActions(ctx, action, payload) {
  const { suiteQueue, isNativeHost } = ctx;

  if (action === 'inspectPoint') {
    const targetIdx = (payload && typeof payload.testIndex === 'number') ? payload.testIndex : ctx.activeTestIndex;
    const pIdx = (payload && typeof payload.pointIndex === 'number') ? payload.pointIndex : 0;
    const test = suiteQueue[targetIdx];
    if (!test || !test.points || !test.points[pIdx]) return;
    const modalData = buildOperatorStepData(ctx, test, pIdx, true);
    if (ctx.activeOperatorModal) {
      ctx.activeOperatorModal.close();
      ctx.activeOperatorModal = null;
    }
    ctx.activeOperatorModal = new OperatorStepModal({
      ...modalData, isManual: false, isInspectOnly: true,
      onCancel: () => { ctx.activeOperatorModal = null; },
      onClose: () => { ctx.activeOperatorModal = null; },
      onStepBack: () => { if (pIdx > 0) ctx.handleClassicAction('inspectPoint', { testIndex: targetIdx, pointIndex: pIdx - 1 }); },
      onStepForward: () => { if (pIdx < test.points.length - 1) ctx.handleClassicAction('inspectPoint', { testIndex: targetIdx, pointIndex: pIdx + 1 }); },
      onNavigatePoint: (navPtIdx) => { if (navPtIdx >= 0 && navPtIdx < test.points.length) ctx.handleClassicAction('inspectPoint', { testIndex: targetIdx, pointIndex: navPtIdx }); },
      onReMeasure: (ptIdx) => {
        if (ctx.activeOperatorModal) { ctx.activeOperatorModal.close(); ctx.activeOperatorModal = null; }
        ctx.handleClassicAction('reMeasurePoint', { testIndex: targetIdx, pointIndex: ptIdx });
      },
      onResetPoint: (ptIdx) => {
        if (test.points[ptIdx]) {
          test.points[ptIdx].status = 'QUEUED';
          test.points[ptIdx].isSelected = false;
          ctx.renderFrame();
          if (ctx.activeOperatorModal && document.body.contains(ctx.activeOperatorModal.overlay)) {
            ctx.activeOperatorModal.updateStep(buildOperatorStepData(ctx, test, ptIdx, true));
          }
        }
      },
      onInvalidatePoint: (ptIdx) => {
        if (test.points[ptIdx]) {
          test.points[ptIdx].status = 'INVALID';
          test.points[ptIdx].isSelected = true;
          ctx.renderFrame();
          if (ctx.activeOperatorModal && document.body.contains(ctx.activeOperatorModal.overlay)) {
            ctx.activeOperatorModal.updateStep(buildOperatorStepData(ctx, test, ptIdx, true));
          }
        }
      }
    });
    return;
  }

  if (action === 'checkSignalPath' || action === 'captureFreeTake') {
    if (isNativeHost) window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'checkSignalPath', testIndex: ctx.activeTestIndex });
    simulateBrowserFreeTake(ctx);
    return;
  }

  if (action === 'reMeasureSelected') {
    const targetIdx = (payload && typeof payload.testIndex === 'number') ? payload.testIndex : ctx.activeTestIndex;
    const activeTest = suiteQueue[targetIdx];
    if (!activeTest || !activeTest.points) return;
    const selectedPts = activeTest.points.filter(pt => pt.isSelected);
    if (selectedPts.length === 0) return;

    selectedPts.forEach(pt => { pt.status = 'QUEUED'; pt.telemetry = null; });
    ctx.activeTestIndex = targetIdx;
    window.__ABDAudioLab_activeTestIndex__ = ctx.activeTestIndex;
    ctx.isSessionRunning = true;
    window.__ABDAudioLab_isSessionRunning__ = true;
    ctx.isPaused = false;
    activeTest.status = 'RUNNING';
    activeTest.isExpanded = true;

    const firstSelected = selectedPts[0];
    firstSelected.status = 'IN_PROGRESS';
    activeTest.currentRunningPoint = firstSelected.index;

    if (checkIsManualTarget(ctx, activeTest)) {
      ctx.renderFrame();
      const modalData = buildOperatorStepData(ctx, activeTest, firstSelected.index - 1, false);
      if (modalData) {
        if (ctx.activeOperatorModal) { ctx.activeOperatorModal.close(); ctx.activeOperatorModal = null; }
        ctx.activeOperatorModal = new OperatorStepModal({
          ...modalData, isManual: true, isInspectOnly: false, isPaused: ctx.isPaused,
          onAccept: () => ctx.handleClassicAction('confirmOperatorStep', { testIndex: targetIdx }),
          onRepeat: () => ctx.handleClassicAction('repeatOperatorStep', { testIndex: targetIdx }),
          onNavigatePoint: (navPtIdx) => ctx.handleClassicAction('inspectPoint', { testIndex: targetIdx, pointIndex: navPtIdx }),
          onPause: () => ctx.handleClassicAction('pauseAcquisition'),
          onResume: () => ctx.handleClassicAction('resumeAcquisition'),
          onCancel: () => ctx.handleClassicAction('abortAcquisition'),
          onClose: () => { ctx.activeOperatorModal = null; ctx.isSessionRunning = false; window.__ABDAudioLab_isSessionRunning__ = false; ctx.renderFrame(); }
        });
      }
    } else {
      ctx.renderFrame();
      runAutomatedSweepWorkflow(ctx, targetIdx);
    }
    return;
  }

  if (action === 'reMeasurePoint') {
    const targetIdx = (payload && typeof payload.testIndex === 'number') ? payload.testIndex : ctx.activeTestIndex;
    const pIdx = (payload && typeof payload.pointIndex === 'number') ? payload.pointIndex : 0;
    const test = suiteQueue[targetIdx];
    if (!test || !test.points || !test.points[pIdx]) return;

    ctx.activeTestIndex = targetIdx;
    window.__ABDAudioLab_activeTestIndex__ = ctx.activeTestIndex;
    ctx.isSessionRunning = true;
    window.__ABDAudioLab_isSessionRunning__ = true;
    ctx.isPaused = false;
    test.status = 'RUNNING';
    test.isExpanded = true;
    test.points[pIdx].status = 'IN_PROGRESS';
    test.points[pIdx].isSelected = false;
    test.currentRunningPoint = pIdx + 1;

    if (checkIsManualTarget(ctx, test)) {
      ctx.renderFrame();
      const modalData = buildOperatorStepData(ctx, test, pIdx, false);
      if (!modalData) return;
      if (ctx.activeOperatorModal && document.body.contains(ctx.activeOperatorModal.overlay) && !ctx.activeOperatorModal.isInspectOnly) {
        ctx.activeOperatorModal.updateStep(modalData);
      } else {
        if (ctx.activeOperatorModal) { ctx.activeOperatorModal.close(); ctx.activeOperatorModal = null; }
        ctx.activeOperatorModal = new OperatorStepModal({
          ...modalData, isManual: true, isInspectOnly: false, isPaused: ctx.isPaused,
          onAccept: () => ctx.handleClassicAction('confirmOperatorStep', { testIndex: targetIdx, pointIndex: pIdx }),
          onRepeat: () => ctx.handleClassicAction('repeatOperatorStep', { testIndex: targetIdx, pointIndex: pIdx }),
          onStepBack: () => ctx.handleClassicAction('stepBackOperator', { testIndex: targetIdx, pointIndex: pIdx }),
          onNavigatePoint: (navPtIdx) => ctx.handleClassicAction('inspectPoint', { testIndex: targetIdx, pointIndex: navPtIdx }),
          onPause: () => ctx.handleClassicAction('pauseAcquisition'),
          onResume: () => ctx.handleClassicAction('resumeAcquisition'),
          onCancel: () => ctx.handleClassicAction('abortAcquisition'),
          onClose: () => { ctx.activeOperatorModal = null; ctx.isSessionRunning = false; window.__ABDAudioLab_isSessionRunning__ = false; ctx.renderFrame(); }
        });
      }
    } else {
      ctx.renderFrame();
      if (isNativeHost) window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'stepPoint', testIndex: targetIdx, pointIndex: pIdx });
      window.dispatchEvent(new CustomEvent('telemetryFrame', { detail: { meters: { inDbfs: -18.2 + (Math.random() * 2), outDbfs: -18.2 } } }));
      setTimeout(() => {
        test.points[pIdx].status = 'COMPLETED';
        test.points[pIdx].telemetry = { peakDbfs: -18.2 + (Math.random() * 3.5), rmsDbfs: -23.5 + (Math.random() * 2.5), snrDb: 98.5 + (Math.random() * 5.0) };
        if (test.points.every(p => p.status === 'COMPLETED')) { test.status = 'COMPLETED'; ctx.isSessionRunning = false; window.__ABDAudioLab_isSessionRunning__ = false; }
        ctx.renderFrame();
      }, 350);
    }
    return;
  }

  if (action === 'repeatTest') {
    const targetIdx = (payload && typeof payload.testIndex === 'number') ? payload.testIndex : ctx.activeTestIndex;
    const test = suiteQueue[targetIdx];
    if (test && test.points) {
      ctx.activeTestIndex = targetIdx;
      window.__ABDAudioLab_activeTestIndex__ = ctx.activeTestIndex;
      ctx.isSessionRunning = true;
      window.__ABDAudioLab_isSessionRunning__ = true;
      ctx.isPaused = false;
      test.status = 'RUNNING';
      test.isExpanded = true;
      test.points.forEach(p => { p.status = 'QUEUED'; p.isSelected = false; });
      test.points[0].status = 'IN_PROGRESS';
      test.currentRunningPoint = 1;
      ctx.renderFrame();
      startSweepExecution(ctx, targetIdx);
    }
    return;
  }

  handlePromoteAndModeActions(ctx, action, payload);
}
