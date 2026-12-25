import { buildOperatorStepData } from './acqModalLauncher.js';
import { startSweepExecution, runManualOperatorWorkflow } from './acqWorkflows.js';

export function handleOperatorStepActions(ctx, action, payload) {
  const { suiteQueue, isNativeHost } = ctx;

  if (action === 'confirmOperatorStep') {
    const targetIdx = (payload && typeof payload.testIndex === 'number') ? payload.testIndex : ctx.activeTestIndex;
    const test = suiteQueue[targetIdx];
    if (!test || !test.points) return;
    let pIdx = test.points.findIndex(p => p.status === 'IN_PROGRESS');
    if (pIdx < 0 && payload && typeof payload.pointIndex === 'number') pIdx = payload.pointIndex;
    if (pIdx < 0) pIdx = 0;

    ctx.isSessionRunning = true;
    window.__ABDAudioLab_isSessionRunning__ = true;

    if (isNativeHost) {
      window.__JUCE__.backend.emitEvent('nativeEvent', {
        action: 'confirmOperatorStep',
        testIndex: targetIdx,
        pointIndex: pIdx
      });
    }

    const curPt = test.points[pIdx];
    if (!curPt) return;

    window.dispatchEvent(new CustomEvent('telemetryFrame', {
      detail: { meters: { inDbfs: -18.2 + (Math.random() * 2), outDbfs: -18.2 } }
    }));

    setTimeout(() => {
      curPt.status = 'COMPLETED';
      curPt.telemetry = {
        peakDbfs: -18.2 + (Math.random() * 3.5),
        rmsDbfs: -22.5 + (Math.random() * 2.5),
        snrDb: 96.5 + (Math.random() * 5.0)
      };

      const nextQueued = test.points.findIndex((p, idx) => idx > pIdx && p.status !== 'COMPLETED');
      if (nextQueued >= 0) {
        test.points.forEach((p, idx) => {
          if (idx !== nextQueued && p.status === 'IN_PROGRESS') p.status = 'QUEUED';
        });
        test.points[nextQueued].status = 'IN_PROGRESS';
        test.currentRunningPoint = nextQueued + 1;
        ctx.renderFrame();

        if (ctx.activeOperatorModal && document.body.contains(ctx.activeOperatorModal.overlay) && !ctx.activeOperatorModal.isInspectOnly) {
          const nextData = buildOperatorStepData(ctx, test, nextQueued, false);
          if (nextData) ctx.activeOperatorModal.updateStep(nextData);
        }
      } else {
        test.status = 'COMPLETED';
        test.currentRunningPoint = test.points.length;
        if (ctx.activeOperatorModal) {
          ctx.activeOperatorModal.close();
          ctx.activeOperatorModal = null;
        }

        const nextTestIdx = suiteQueue.findIndex((item, idx) => idx > targetIdx && item.status !== 'COMPLETED' && !item.isSkipped);
        if (nextTestIdx >= 0) {
          ctx.activeTestIndex = nextTestIdx;
          window.__ABDAudioLab_activeTestIndex__ = ctx.activeTestIndex;
          suiteQueue[nextTestIdx].status = 'RUNNING';
          suiteQueue[nextTestIdx].isExpanded = true;
          ctx.renderFrame();
          startSweepExecution(ctx, nextTestIdx);
        } else {
          ctx.isSessionRunning = false;
          window.__ABDAudioLab_isSessionRunning__ = false;
          ctx.isPaused = false;
          ctx.renderFrame();
          window.dispatchEvent(new CustomEvent('measurementComplete', {
            detail: {
              status: 'Accepted',
              metrics: { recommendedModelId: 'LUT_SIMD_2D', validationEsrDb: -42.1, spectralCorrelationRho: 0.9998, canExport: true }
            }
          }));
        }
      }
    }, 280);
    return;
  }

  if (action === 'repeatOperatorStep') {
    const targetIdx = (payload && typeof payload.testIndex === 'number') ? payload.testIndex : ctx.activeTestIndex;
    const test = suiteQueue[targetIdx];
    if (test && test.points) {
      const pIdx = (payload && typeof payload.pointIndex === 'number') ? payload.pointIndex : test.points.findIndex(p => p.status === 'IN_PROGRESS');
      if (pIdx >= 0 && test.points[pIdx]) {
        test.points[pIdx].status = 'IN_PROGRESS';
        ctx.renderFrame();
        if (ctx.activeOperatorModal && document.body.contains(ctx.activeOperatorModal.overlay)) {
          const data = buildOperatorStepData(ctx, test, pIdx, false);
          if (data) ctx.activeOperatorModal.updateStep(data);
        } else {
          runManualOperatorWorkflow(ctx, targetIdx);
        }
      }
    }
    return;
  }

  if (action === 'stepBackOperator') {
    const targetIdx = (payload && typeof payload.testIndex === 'number') ? payload.testIndex : ctx.activeTestIndex;
    const test = suiteQueue[targetIdx];
    if (test && test.points) {
      const pIdx = (payload && typeof payload.pointIndex === 'number') ? payload.pointIndex : test.points.findIndex(p => p.status === 'IN_PROGRESS');
      if (pIdx > 0) {
        test.points[pIdx].status = 'QUEUED';
        test.points[pIdx - 1].status = 'IN_PROGRESS';
        test.currentRunningPoint = pIdx;
        ctx.renderFrame();
        if (ctx.activeOperatorModal && document.body.contains(ctx.activeOperatorModal.overlay)) {
          const data = buildOperatorStepData(ctx, test, pIdx - 1, false);
          if (data) ctx.activeOperatorModal.updateStep(data);
        } else {
          runManualOperatorWorkflow(ctx, targetIdx);
        }
      }
    }
  }
}
