export function getWizardArtImg(stepNumber) {
  const isLight = document.body.classList.contains('theme-light') ||
                  document.documentElement.getAttribute('data-theme') === 'audiolab-light' ||
                  document.body.getAttribute('data-theme') === 'audiolab-light';
  const suffix = isLight ? 'white' : 'black';
  return `wizard/art${stepNumber}_${suffix}.webp`;
}

export function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[m]);
}

export function renderControlIconSvg(type) {
  if (type === 'Slider') {
    return `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" title="Slider Control"><line x1="12" y1="2" x2="12" y2="22"></line><rect x="6" y="9" width="12" height="6" rx="2" fill="currentColor"></rect></svg>`;
  }
  if (type === 'Switch' || type === 'Toggle') {
    return `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" title="Toggle Switch"><rect x="3" y="6" width="18" height="12" rx="6"></rect><circle cx="9" cy="12" r="3" fill="currentColor"></circle></svg>`;
  }
  return `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" title="Rotary Potentiometer / Knob"><circle cx="12" cy="12" r="9"></circle><line x1="12" y1="12" x2="16" y2="8" stroke-width="2.5"></line></svg>`;
}

export function resolveBoundParameter(ctrl, targetInfo) {
  if (!targetInfo || !targetInfo.parameters || targetInfo.parameters.length === 0) {
    return null;
  }
  if (typeof ctrl.paramIndex === 'number') {
    const existing = targetInfo.parameters.find(p => p.index === ctrl.paramIndex);
    if (existing) return existing;
  }

  const ctrlNameLower = (ctrl.name || '').toLowerCase().trim();
  if (!ctrlNameLower) return targetInfo.parameters[0];

  const tokens = ctrlNameLower.split(/[\s\-_/]+/).filter(Boolean);
  let bestParam = null;
  let bestScore = -1;

  for (const p of targetInfo.parameters) {
    const pNameLower = ((p.name || '') + ' ' + (p.label || '')).toLowerCase();
    let score = 0;

    if (pNameLower === ctrlNameLower) score += 100;
    for (const tok of tokens) {
      if (pNameLower.includes(tok)) score += 20;
    }

    if (ctrlNameLower.includes('cutoff') && (pNameLower.includes('cutoff') || pNameLower.includes('cut') || pNameLower.includes('freq'))) score += 40;
    if (ctrlNameLower.includes('resonance') && (pNameLower.includes('reso') || pNameLower.includes('res') || pNameLower.includes('q') || pNameLower.includes('width'))) score += 40;
    if (ctrlNameLower.includes('eg int') || ctrlNameLower.includes('env') || ctrlNameLower.includes('filter eg')) {
      if (pNameLower.includes('eg') || pNameLower.includes('env') || pNameLower.includes('amount') || pNameLower.includes('int')) score += 35;
    }
    if (ctrlNameLower.includes('attack') && (pNameLower.includes('attack') || pNameLower.includes('att'))) score += 35;
    if (ctrlNameLower.includes('decay') && (pNameLower.includes('decay') || pNameLower.includes('dec'))) score += 35;
    if (ctrlNameLower.includes('sustain') && (pNameLower.includes('sustain') || pNameLower.includes('sus'))) score += 35;
    if (ctrlNameLower.includes('release') && (pNameLower.includes('release') || pNameLower.includes('rel'))) score += 35;

    if (score > bestScore) {
      bestScore = score;
      bestParam = p;
    }
  }

  return bestScore > 0 ? bestParam : null;
}

export function getBindingBadge(ctrl, resolvedParam, targetInfo) {
  const method = ctrl.controlMethod || (targetInfo?.isPlugin ? 'VST_PARAM' : (typeof ctrl.cc !== 'undefined' ? 'MIDI_CC' : (typeof ctrl.nrpn !== 'undefined' ? 'MIDI_NRPN' : 'MANUAL')));
  if (method === 'VST_PARAM') {
    const effectiveIndex = (resolvedParam && typeof resolvedParam.index === 'number')
      ? resolvedParam.index
      : (typeof ctrl.paramIndex !== 'undefined' ? ctrl.paramIndex : 0);
    return `<span class="badge badge-accent badge-xs" style="font-family:var(--font-mono, monospace);" title="VST3 Parameter Automation">VST #${effectiveIndex}</span>`;
  }
  if (method === 'MIDI_CC') {
    const ccNum = typeof ctrl.cc !== 'undefined' ? ctrl.cc : 74;
    return `<span class="badge badge-outline badge-xs" style="color:#64b5f6; border-color:#64b5f6; font-family:var(--font-mono, monospace);" title="MIDI Continuous Controller">CC #${ccNum}</span>`;
  }
  if (method === 'MIDI_NRPN') {
    const nrpnNum = typeof ctrl.nrpn !== 'undefined' ? ctrl.nrpn : 0;
    return `<span class="badge badge-outline badge-xs" style="color:#ba68c8; border-color:#ba68c8; font-family:var(--font-mono, monospace);" title="14-bit High-Resolution NRPN">NRPN #${nrpnNum}</span>`;
  }
  if (method === 'SYSEX') {
    return `<span class="badge badge-outline badge-xs" style="color:#ffb74d; border-color:#ffb74d; font-family:var(--font-mono, monospace);" title="MIDI System Exclusive Message">SysEx</span>`;
  }
  return `<span class="badge badge-outline badge-xs" style="color:var(--color-text-dim);" title="Manual Physical Potentiometer Adjustment">Manual</span>`;
}
