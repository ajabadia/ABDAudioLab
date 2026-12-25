import { startSweepExecution } from './acqWorkflows.js';

export function runAutomatedSweepWorkflow(ctx, testIdx) {
  const { suiteQueue, isNativeHost } = ctx;
  const test = suiteQueue[testIdx];
  if (!test || !test.points || test.points.length === 0) return;

  if (test.points.every(p => p.status === 'COMPLETED')) {
    test.points.forEach(p => { p.status = 'QUEUED'; p.isSelected = false; });
  }

  test.status = 'RUNNING';
  test.isExpanded = true;
  ctx.isSessionRunning = true;
  window.__ABDAudioLab_isSessionRunning__ = true;

  if (isNativeHost) {
    const pIdx = test.points.findIndex(p => p.status !== 'COMPLETED');
    if (pIdx >= 0) {
      test.points[pIdx].status = 'IN_PROGRESS';
      test.currentRunningPoint = pIdx + 1;
    }
    ctx.renderFrame();
    return;
  }

  function advanceNextAutomatedPoint() {
    if (!ctx.isSessionRunning || ctx.isPaused) return;
    let pIdx = test.points.findIndex(p => p.status === 'IN_PROGRESS');
    if (pIdx < 0) pIdx = test.points.findIndex(p => p.status !== 'COMPLETED');

    if (pIdx < 0) {
      test.status = 'COMPLETED';
      test.currentRunningPoint = test.points.length;
      ctx.renderFrame();

      const nextTestIdx = suiteQueue.findIndex((item, idx) => idx > testIdx && item.status !== 'COMPLETED' && !item.isSkipped);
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
      return;
    }

    test.points.forEach((p, idx) => {
      if (idx !== pIdx && p.status === 'IN_PROGRESS') p.status = 'QUEUED';
    });
    test.points[pIdx].status = 'IN_PROGRESS';
    test.currentRunningPoint = pIdx + 1;
    ctx.renderFrame();

    window.dispatchEvent(new CustomEvent('telemetryFrame', {
      detail: { meters: { inDbfs: -18.2 + (Math.random() * 2), outDbfs: -18.2 } }
    }));

    ctx.simTimer = setTimeout(() => {
      if (!ctx.isSessionRunning || ctx.isPaused) return;
      if (test.points[pIdx]) {
        test.points[pIdx].status = 'COMPLETED';
        test.points[pIdx].telemetry = {
          peakDbfs: -18.2 + (Math.random() * 3.5),
          rmsDbfs: -23.5 + (Math.random() * 2.5),
          snrDb: 98.5 + (Math.random() * 5.0)
        };
      }
      ctx.renderFrame();
      ctx.simTimer = setTimeout(advanceNextAutomatedPoint, 160);
    }, 180);
  }

  advanceNextAutomatedPoint();
}
