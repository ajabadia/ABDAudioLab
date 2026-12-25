/**
 * Parameter step calculation and SVG curve projection for OperatorStepModal.
 */
import { freqToNormX } from '../../stages/stage3_dsp_curves.js';

export function computeSvgCurvePath(curveData, width = 480, height = 100) {
  if (curveData && Array.isArray(curveData.points) && curveData.points.length > 0) {
    let minDb = -60;
    let maxDb = 12;
    const mags = curveData.points.map(p => (typeof p.mag === 'number' ? p.mag : 0));
    const measuredMin = Math.min(...mags);
    const measuredMax = Math.max(...mags);
    if (measuredMin < minDb) minDb = Math.floor(measuredMin / 10) * 10;
    if (measuredMax > maxDb) maxDb = Math.ceil(measuredMax / 6) * 6;
    if (maxDb - minDb < 12) maxDb = minDb + 12;

    return curveData.points.map((p, i) => {
      const x = (freqToNormX(p.freq) * width).toFixed(1);
      const clampedMag = Math.max(minDb, Math.min(maxDb, p.mag));
      const normY = (maxDb - clampedMag) / (maxDb - minDb);
      const y = (normY * (height - 16) + 8).toFixed(1);
      return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
    }).join(' ');
  }
  return '';
}

export function calculateParamSteps(controls, currentStep, totalSteps, posPct) {
  if (!controls || controls.length === 0) {
    return [{
      paramName: 'PARAMETER 1',
      controlType: 'Knob',
      normalizedValue: Math.max(0, Math.min(1, posPct / 100.0)),
      minNormalized: 0.0,
      maxNormalized: 1.0,
      steps: totalSteps || 1,
      totalSteps: totalSteps || 1,
      stepIndex: Math.max(0, (currentStep || 1) - 1),
      protocol: 'MANUAL'
    }];
  }

  const pointIdx = Math.max(0, (currentStep || 1) - 1);
  let divisor = 1;

  return controls.map((c, i) => {
    const sCount = Math.max(1, parseInt(c.steps || c.defaultSteps, 10) || 1);
    const stepIdx = Math.floor(pointIdx / divisor) % sCount;
    divisor *= sCount;

    const normFraction = sCount > 1 ? (stepIdx / (sCount - 1)) : 0.5;
    const minN = typeof c.minPct === 'number' ? c.minPct / 100.0 : 0.0;
    const maxN = typeof c.maxPct === 'number' ? c.maxPct / 100.0 : 1.0;
    const normVal = minN + normFraction * (maxN - minN);

    const proto = c.controlMethod || c.protocol || (typeof c.paramIndex !== 'undefined' ? 'VST_PARAM' : (typeof c.cc !== 'undefined' ? 'MIDI_CC' : 'MANUAL'));

    return {
      paramName: c.name || `Control ${i + 1}`,
      controlType: c.type || 'Knob',
      normalizedValue: Math.max(0, Math.min(1, normVal)),
      minNormalized: minN,
      maxNormalized: maxN,
      steps: sCount,
      totalSteps: sCount,
      stepIndex: stepIdx,
      protocol: proto,
      paramIndex: typeof c.paramIndex !== 'undefined' ? c.paramIndex : i,
      cc: typeof c.cc !== 'undefined' ? c.cc : (74 + i),
      nrpn: c.nrpn,
      sysex: c.sysex,
      unit: c.unit || '%'
    };
  });
}
