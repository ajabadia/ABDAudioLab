/**
 * Diff computation engine and HTML escaping helpers for ContractInspectorModal.
 */

export function escapeHtml(str) {
  if (typeof str !== 'string') return String(str || '');
  return str.replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function computeContractDiffs(currentContract, baselineContract) {
  const diffs = {
    isModified: false,
    fields: {},
    summary: []
  };

  if (!baselineContract || !baselineContract.id) return diffs;

  const primitiveKeys = [
    { key: 'displayName', label: 'Commercial Name', fallback: 'name' },
    { key: 'deviceType', label: 'Device Typology' },
    { key: 'brand', label: 'Brand / Manufacturer', fallback: 'category' },
    { key: 'description', label: 'Description', fallback: 'details' },
    { key: 'routingNotes', label: 'Signal Routing' },
    { key: 'protocol', label: 'Control Protocol' },
    { key: 'midi', label: 'MIDI Enabled' }
  ];

  primitiveKeys.forEach(p => {
    const curVal = currentContract[p.key] !== undefined ? currentContract[p.key] : (p.fallback ? currentContract[p.fallback] : '');
    const baseVal = baselineContract[p.key] !== undefined ? baselineContract[p.key] : (p.fallback ? baselineContract[p.fallback] : '');
    if (String(curVal).trim() !== String(baseVal).trim()) {
      diffs.fields[p.key] = { current: curVal, original: baseVal, label: p.label };
      diffs.isModified = true;
      diffs.summary.push(`${p.label}: "${baseVal}" -> "${curVal}"`);
    }
  });

  const curSteps = currentContract.cablingSteps || (currentContract.routingGuide && currentContract.routingGuide.steps) || [];
  const baseSteps = baselineContract.cablingSteps || (baselineContract.routingGuide && baselineContract.routingGuide.steps) || [];
  if (JSON.stringify(curSteps) !== JSON.stringify(baseSteps)) {
    diffs.fields.cablingSteps = { current: curSteps, original: baseSteps, label: 'Cabling Steps' };
    diffs.isModified = true;
    diffs.summary.push(`Physical Cabling: ${curSteps.length} steps (original: ${baseSteps.length})`);
  }

  const curSetup = currentContract.lifecycle?.preSessionSetup || [];
  const baseSetup = baselineContract.lifecycle?.preSessionSetup || [];
  if (JSON.stringify(curSetup) !== JSON.stringify(baseSetup)) {
    diffs.fields.lifecycle = { current: curSetup, original: baseSetup, label: 'Initialization Actions' };
    diffs.isModified = true;
    diffs.summary.push(`Ground State / Setup: ${curSetup.length} actions (original: ${baseSetup.length})`);
  }

  const curCtrls = currentContract.controls || [];
  const baseCtrls = baselineContract.controls || [];
  if (JSON.stringify(curCtrls) !== JSON.stringify(baseCtrls)) {
    diffs.fields.controls = { current: curCtrls, original: baseCtrls, label: 'Baseline Controls' };
    diffs.isModified = true;
    diffs.summary.push(`Baseline Controls: ${curCtrls.length} controls (original: ${baseCtrls.length})`);
  }

  return diffs;
}

export function renderDiffMarker(showDiffs, diffs, fieldKey) {
  if (!showDiffs || !diffs.fields[fieldKey]) return '';
  const orig = diffs.fields[fieldKey].original;
  const origDisplay = typeof orig === 'string' ? orig : JSON.stringify(orig);
  return `
    <span style="display:inline-flex; align-items:center; gap:4px; margin-left:6px;">
      <span class="badge badge-accent badge-xs" style="font-size:8.5px; font-weight:800; padding:1px 5px;" title="Baseline: ${escapeHtml(origDisplay)}">* Modified</span>
      <button type="button" class="btn btn-outline btn-xs btn-revert-field" data-revert-field="${fieldKey}" style="font-size:9.5px; padding:1px 5px; color:var(--color-text-dim);" title="Revert to baseline original">Revert</button>
    </span>
  `;
}
