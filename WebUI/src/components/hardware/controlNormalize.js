/**
 * Normalization, value badges, and protocol badges for HardwareControlRenderer.
 */

export function normalizeParamStep(raw, fallbackIndex = 0) {
  const paramName = (raw.paramName || raw.name || `Parameter ${fallbackIndex + 1}`).trim();
  const rawType = (raw.controlType || raw.type || 'Knob').trim();

  let controlType = 'Knob';
  const lower = rawType.toLowerCase();
  if (lower.includes('jack') || lower.includes('port')) {
    controlType = 'JackPort';
  } else if (lower.includes('button') || lower.includes('push') || lower.includes('toggle')) {
    controlType = 'Button';
  } else if (lower.includes('switch') || lower.includes('selector')) {
    controlType = 'Switch';
  } else if (lower.includes('slider') || lower.includes('fader')) {
    controlType = 'Slider';
  }

  let normalizedValue = typeof raw.normalizedValue === 'number' ? raw.normalizedValue : 0.5;
  if (typeof raw.posPct === 'number') {
    normalizedValue = raw.posPct / 100.0;
  }
  normalizedValue = Math.max(0.0, Math.min(1.0, normalizedValue));

  const minNormalized = typeof raw.minNormalized === 'number'
    ? raw.minNormalized
    : (typeof raw.minPct === 'number' ? raw.minPct / 100.0 : 0.0);

  const maxNormalized = typeof raw.maxNormalized === 'number'
    ? raw.maxNormalized
    : (typeof raw.maxPct === 'number' ? raw.maxPct / 100.0 : 1.0);

  return {
    paramName,
    controlType,
    normalizedValue,
    minNormalized: Math.max(0.0, Math.min(1.0, minNormalized)),
    maxNormalized: Math.max(minNormalized, Math.min(1.0, maxNormalized)),
    unit: raw.unit || '',
    steps: raw.steps || 0,
    totalSteps: raw.totalSteps || raw.steps || 1,
    stepIndex: typeof raw.stepIndex === 'number' ? raw.stepIndex : 0,
    protocol: raw.protocol || 'MANUAL',
    paramIndex: raw.paramIndex,
    cc: raw.cc,
    nrpn: raw.nrpn,
    sysex: raw.sysex
  };
}

export function getTargetValueBadge(ps) {
  const norm = ps.normalizedValue;
  const pct = Math.round(norm * 100);

  switch (ps.controlType) {
    case 'JackPort':
      return {
        text: norm > 0.5 ? 'PATCHED' : 'UNPATCHED',
        color: norm > 0.5 ? 'var(--color-accent)' : 'var(--color-warning)'
      };
    case 'Button':
      return {
        text: norm > 0.5 ? 'ON' : 'OFF',
        color: norm > 0.5 ? 'var(--color-accent)' : 'var(--color-text-dim)'
      };
    case 'Switch': {
      const numPositions = Math.max(2, Math.min(6, ps.steps || 4));
      const posIdx = Math.round(norm * (numPositions - 1)) + 1;
      return { text: `POS ${posIdx}`, color: 'var(--color-accent)' };
    }
    case 'Slider':
    case 'Knob':
    default: {
      let text = `${pct}%`;
      if (ps.minNormalized > 0.01 || ps.maxNormalized < 0.99) {
        const minP = Math.round(ps.minNormalized * 100);
        const maxP = Math.round(ps.maxNormalized * 100);
        text += ` [${minP}%-${maxP}%]`;
      }
      return { text, color: 'var(--color-accent)' };
    }
  }
}

export function getProtocolBadgeHtml(pStep) {
  let text = 'MANUAL';
  let color = 'var(--color-text-dim)';
  let bg = 'rgba(255,255,255,0.06)';
  let border = 'var(--color-panel-border)';

  const proto = (pStep.protocol || '').toUpperCase();
  if (proto.includes('VST')) {
    text = typeof pStep.paramIndex !== 'undefined' ? `VST #${pStep.paramIndex}` : 'VST PARAM';
    color = 'var(--color-accent)';
    bg = 'rgba(0, 230, 118, 0.12)';
    border = 'rgba(0, 230, 118, 0.35)';
  } else if (proto.includes('CC')) {
    text = typeof pStep.cc !== 'undefined' ? `CC #${pStep.cc}` : 'MIDI CC';
    color = '#64b5f6';
    bg = 'rgba(100, 181, 246, 0.12)';
    border = 'rgba(100, 181, 246, 0.35)';
  } else if (proto.includes('NRPN')) {
    text = typeof pStep.nrpn !== 'undefined' ? `NRPN #${pStep.nrpn}` : 'NRPN';
    color = '#ba68c8';
    bg = 'rgba(186, 104, 200, 0.12)';
    border = 'rgba(186, 104, 200, 0.35)';
  } else if (proto.includes('SYS')) {
    text = 'SysEx';
    color = '#ffb74d';
    bg = 'rgba(255, 183, 77, 0.12)';
    border = 'rgba(255, 183, 77, 0.35)';
  }
  return `<span style="padding:2px 7px; border-radius:4px; font-size:9.5px; font-weight:800; font-family:var(--font-mono, monospace); background:${bg}; color:${color}; border:1px solid ${border}; text-transform:uppercase; letter-spacing:0.4px;">${text}</span>`;
}
