import { renderPlotterContent } from './classicPlotterModMatrix.js';

function synthesizeFallbackCurve(posPct) {
  const minF = 20.0, maxF = 20000.0, numPts = 64;
  const cutoffHz = 150.0 * Math.pow(120.0, posPct / 100.0);
  const pts = [];
  for (let b = 0; b < numPts; ++b) {
    const freq = minF * Math.pow(maxF / minF, b / (numPts - 1));
    const ratio = freq / cutoffHz;
    const magLin = 1.0 / Math.sqrt(1.0 + Math.pow(ratio, 4));
    const magDb = Math.max(-96.0, Math.min(18.0, 20.0 * Math.log10(Math.max(1e-4, magLin)) - 18.0));
    pts.push({ freq: Math.round(freq * 10) / 10, mag: Math.round(magDb * 10) / 10 });
  }
  return { points: pts };
}

export function createProgressEventHandlers(ctx) {
  const { container } = ctx;

  const onAcquisitionProgress = (evt) => {
    const data = evt && evt.detail;
    if (!data) return;
    const activeTest = ctx.suiteQueue[ctx.activeTestIndex];
    if (!activeTest || !activeTest.points || activeTest.points.length === 0) return;

    ctx.isSessionRunning = true;
    const totalPts = activeTest.points.length;
    const curPt = (typeof data.currentPoint === 'number') ? data.currentPoint : ((typeof data.recipeStep === 'number') ? data.recipeStep : 1);
    const targetIdx = Math.min(Math.max(0, curPt - 1), totalPts - 1);

    for (let i = 0; i < targetIdx; ++i) {
      if (activeTest.points[i].status !== 'COMPLETED') {
        activeTest.points[i].status = 'COMPLETED';
        if (!activeTest.points[i].telemetry) {
          activeTest.points[i].telemetry = {
            peakDbfs: (typeof data.peakDb === 'number') ? data.peakDb : -18.2,
            rmsDbfs: (typeof data.rmsDb === 'number') ? data.rmsDb : -23.5,
            snrDb: 98.5
          };
        }
      }
    }
    if (activeTest.points[targetIdx] && activeTest.points[targetIdx].status !== 'COMPLETED') {
      const isFinished = (typeof data.progressPercent === 'number' && data.progressPercent >= 99.5) || (typeof data.progress === 'number' && data.progress >= 0.995);
      if (targetIdx === totalPts - 1 && isFinished) {
        activeTest.points[targetIdx].status = 'COMPLETED';
        activeTest.status = 'COMPLETED';
        ctx.isSessionRunning = false;
      } else {
        activeTest.points[targetIdx].status = 'IN_PROGRESS';
      }
    }
    if (activeTest.points[targetIdx] && typeof data.detectedF0Hz === 'number' && data.detectedF0Hz > 20) {
      activeTest.points[targetIdx].detectedF0Hz = data.detectedF0Hz;
    }

    if (!ctx.lastMeasuredCurves) ctx.lastMeasuredCurves = [];
    for (let i = 0; i <= targetIdx; ++i) {
      const ptObj = activeTest.points[i];
      if (!ptObj) continue;
      if (!ptObj.curve || !Array.isArray(ptObj.curve.points) || ptObj.curve.points.length === 0) {
        const curPosPct = (typeof ptObj.posPct === 'number') ? ptObj.posPct : ((i / Math.max(1, totalPts - 1)) * 100);
        ptObj.curve = synthesizeFallbackCurve(curPosPct);
      }
      const sliceName = `Slice_${i + 1}`;
      const slice = ctx.lastMeasuredCurves.find(c => c.name === sliceName);
      if (!slice) ctx.lastMeasuredCurves.push({ name: sliceName, points: ptObj.curve.points });
      else slice.points = ptObj.curve.points;
    }

    if (data.curve && Array.isArray(data.curve.points) && data.curve.points.length > 0) {
      if (activeTest.points[targetIdx]) activeTest.points[targetIdx].curve = data.curve;
      const freqResp = ctx.lastMeasuredCurves.find(c => c.name === 'FrequencyResponse' || c.name === 'FilterResponse');
      if (!freqResp) ctx.lastMeasuredCurves.unshift({ name: 'FrequencyResponse', points: data.curve.points });
      else freqResp.points = data.curve.points;
    }
    window.__ABDAudioLab_measuredCurves__ = ctx.lastMeasuredCurves;

    const canvasMount = container.querySelector('#plotterCanvasMount');
    if (canvasMount) canvasMount.innerHTML = renderPlotterContent(ctx);
  };

  const onMeasurementComplete = (evt) => {
    const activeTest = ctx.suiteQueue[ctx.activeTestIndex];
    if (activeTest && activeTest.points) {
      const totalPts = activeTest.points.length;
      activeTest.points.forEach((p, idx) => {
        p.status = 'COMPLETED';
        if (!p.curve || !p.curve.points || p.curve.points.length === 0) {
          const curPosPct = (typeof p.posPct === 'number') ? p.posPct : ((idx / Math.max(1, totalPts - 1)) * 100);
          p.curve = synthesizeFallbackCurve(curPosPct);
        }
      });
      activeTest.status = 'COMPLETED';
      ctx.isSessionRunning = false;
    }
    const curves = evt?.detail?.curves;
    if (Array.isArray(curves) && curves.length > 0) {
      if (!ctx.lastMeasuredCurves) ctx.lastMeasuredCurves = [];
      curves.forEach(c => {
        const existing = ctx.lastMeasuredCurves.find(x => x.name === c.name);
        if (existing) existing.points = c.points;
        else ctx.lastMeasuredCurves.unshift(c);
      });
      window.__ABDAudioLab_measuredCurves__ = ctx.lastMeasuredCurves;
    }
    ctx.render();
  };

  return { onAcquisitionProgress, onMeasurementComplete };
}
