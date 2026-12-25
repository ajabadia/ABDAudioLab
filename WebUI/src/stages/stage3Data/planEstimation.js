import { MAX_MATRIX_POINTS } from './constants.js';

export function calculatePlanEstimate(controls, burstDurationSec, isManual) {
  if (!controls || controls.length === 0) {
    return {
      states: 0,
      formula: '0 controls (blank)',
      isManual: !!isManual,
      totalSeconds: 0,
      durationStr: '0s',
      exceedsLimit: false,
      maxLimit: MAX_MATRIX_POINTS
    };
  }

  let states = 1;
  const parts = [];
  for (const c of controls) {
    const s = Math.max(1, parseInt(c.steps, 10) || 1);
    states *= s;
    parts.push(`${s} ${c.name || 'Param'}`);
  }

  const overheadPerPoint = isManual ? 2.5 : 0.05;
  const totalSeconds = states * (burstDurationSec + overheadPerPoint);

  return {
    states,
    formula: parts.join(' × '),
    isManual: !!isManual,
    totalSeconds,
    durationStr: formatDuration(totalSeconds),
    exceedsLimit: states > MAX_MATRIX_POINTS,
    maxLimit: MAX_MATRIX_POINTS
  };
}

function formatDuration(sec) {
  if (isNaN(sec) || !isFinite(sec) || sec <= 0) return '0s';
  const s = Math.round(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const remS = s % 60;
  if (h > 0) return `${h}h ${m}m ${remS}s`;
  if (m > 0) return `${m}m ${remS}s`;
  return `${s}s`;
}

export function generateTestPoints(controls, totalPoints) {
  const points = [];
  const count = Math.min(64, Math.max(1, totalPoints || 1));

  for (let i = 0; i < count; i++) {
    const posPct = count === 1 ? 0.0 : ((i / (count - 1)) * 100);
    points.push({
      index: i + 1,
      total: count,
      posPct: parseFloat(posPct.toFixed(1)),
      status: 'QUEUED',
      isSelected: false,
      telemetry: {
        peakDbfs: -120.0,
        rmsDbfs: -120.0,
        snrDb: 96.0
      }
    });
  }

  return points;
}
