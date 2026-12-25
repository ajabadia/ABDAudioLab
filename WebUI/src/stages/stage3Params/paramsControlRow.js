import { RESOLUTION_PRESETS } from '../stage3_data.js';
import { escapeHtml, renderControlIconSvg, resolveBoundParameter, getBindingBadge } from './paramsHelpers.js';

export function renderControlRow(ctrl, idx, ctx) {
  const { targetInfo, isStandard, config } = ctx;
  const isExpanded = !!ctrl.isExpanded;
  const isCustomSteps = ctrl.isCustomSteps || !RESOLUTION_PRESETS.some(r => r.steps !== 'custom' && r.steps === ctrl.steps);

  let resolvedParam = null;
  if (targetInfo?.isPlugin && targetInfo?.parameters && targetInfo.parameters.length > 0) {
    resolvedParam = resolveBoundParameter(ctrl, targetInfo);
    if (typeof ctrl.paramIndex !== 'number' && resolvedParam) {
      ctrl.paramIndex = resolvedParam.index;
    } else if (typeof ctrl.paramIndex === 'number') {
      resolvedParam = targetInfo.parameters.find(p => p.index === ctrl.paramIndex) || resolvedParam;
    }
  }

  let resolvedLabel = '';
  const method = ctrl.controlMethod || (targetInfo?.isPlugin ? 'VST_PARAM' : (typeof ctrl.cc !== 'undefined' ? 'MIDI_CC' : (typeof ctrl.nrpn !== 'undefined' ? 'MIDI_NRPN' : 'MANUAL')));
  if (method === 'VST_PARAM') {
    resolvedLabel = resolvedParam
      ? `#${resolvedParam.index}: ${resolvedParam.name}${resolvedParam.label ? ' (' + resolvedParam.label + ')' : ''}`
      : `VST #${ctrl.paramIndex ?? 0}`;
  } else if (method === 'MIDI_CC') {
    resolvedLabel = `MIDI CC #${typeof ctrl.cc !== 'undefined' ? ctrl.cc : 74}`;
  } else if (method === 'MIDI_NRPN') {
    resolvedLabel = `MIDI NRPN #${typeof ctrl.nrpn !== 'undefined' ? ctrl.nrpn : 0}`;
  } else if (method === 'SYSEX') {
    resolvedLabel = 'SysEx Hex Message';
  } else {
    resolvedLabel = 'Manual Potentiometer';
  }

  return `
    <div style="border-bottom:1px solid var(--color-panel-border-dim);">
      <div style="display:grid; grid-template-columns: 28px 1fr auto minmax(150px, 215px) 32px; align-items:center; padding:8px 12px; gap:8px;">
        <span style="display:flex; align-items:center; justify-content:center; color:var(--color-text-dim);">${renderControlIconSvg(ctrl.type)}</span>

        <div style="display:flex; flex-direction:column; gap:2px; min-width:0;">
          <input type="text" data-ctrl-field="name" data-idx="${idx}" value="${escapeHtml(ctrl.name)}" ${isStandard ? 'readonly title="Standard preset parameter name (read-only)"' : ''} style="background:transparent; border:none; color:var(--color-text-main); font-size:11.5px; font-weight:600; outline:none; text-overflow:ellipsis; ${isStandard ? 'cursor:default;' : ''}" placeholder="Parameter Name" />
          <div style="font-size:10px; color:var(--color-text-dim); display:flex; align-items:center; gap:4px; font-family:var(--font-mono, monospace); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="Real bound parameter: ${escapeHtml(resolvedLabel)}">
            <span style="color:var(--color-accent); font-weight:700;">↳ Real:</span>
            <span style="color:var(--color-text-main);">${escapeHtml(resolvedLabel)}</span>
          </div>
        </div>

        <div style="display:flex; align-items:center;">${getBindingBadge(ctrl, resolvedParam, targetInfo)}</div>

        <div style="display:flex; align-items:center; gap:6px; justify-content:flex-end;">
          <select data-ctrl-field="steps" data-idx="${idx}" style="${isCustomSteps ? 'width:105px;' : 'width:150px;'} padding:5px 6px; background:var(--color-panel-surface); border:1px solid var(--color-panel-border); border-radius:4px; font-size:11px; color:var(--color-text-main); font-weight:600;">
            ${RESOLUTION_PRESETS.map(r => {
              const isSelected = r.steps === 'custom' ? isCustomSteps : (!isCustomSteps && r.steps === ctrl.steps);
              return `<option value="${r.steps}" ${isSelected ? 'selected' : ''}>${r.label}</option>`;
            }).join('')}
          </select>
          ${isCustomSteps ? `
            <div style="display:flex; align-items:center; gap:3px;">
              <input type="number" min="1" max="64" data-ctrl-field="customSteps" data-idx="${idx}" value="${ctrl.steps || 4}" style="width:44px; padding:3.5px 4px; text-align:center; font-size:11px; font-weight:700; background:var(--color-bg-base); border:1px solid var(--color-accent); border-radius:4px; color:var(--color-accent); font-family:var(--font-mono, monospace);" title="Specify custom steps/points (1 - 64)" />
              <span style="font-size:10px; font-weight:700; color:var(--color-text-dim);">pts</span>
            </div>
          ` : ''}
        </div>

        <button type="button" data-action="toggle-adv" data-idx="${idx}" class="btn btn-ghost btn-xs" title="Toggle protocol binding &amp; advanced settings">
          ${isExpanded ? '▲' : '▼'}
        </button>
      </div>

      <div style="display:${isExpanded ? 'flex' : 'none'}; flex-direction:column; gap:10px; padding:10px 14px 12px 44px; background:var(--color-panel-surface-elevated); border-top:1px dashed var(--color-panel-border-dim);">
        ${isStandard ? `
          <div style="display:flex; flex-direction:column; gap:8px;">
            <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; padding:6px 10px; background:rgba(0,0,0,0.18); border-radius:4px; border:1px solid var(--color-panel-border-dim);">
              <div style="display:flex; align-items:center; gap:8px;">
                <span style="font-size:10px; font-weight:700; color:var(--color-text-dim); text-transform:uppercase;">Protocol Binding:</span>
                <span class="badge badge-accent badge-sm" style="font-family:var(--font-mono, monospace);">${escapeHtml(resolvedLabel)}</span>
                <span style="font-size:10.5px; color:var(--color-text-dim);">(Pre-calibrated for Standard Profile)</span>
              </div>
              <div style="font-size:10.5px; color:var(--color-text-dim); font-family:var(--font-mono, monospace);">Range: <strong>${ctrl.minPct || 0}% &mdash; ${ctrl.maxPct || 100}%</strong></div>
            </div>
          </div>
        ` : renderCustomProtocolSubpanel(ctrl, idx, targetInfo, config)}
      </div>
    </div>
  `;
}

function renderCustomProtocolSubpanel(ctrl, idx, targetInfo, config) {
  return `
    <div style="display:flex; flex-wrap:wrap; align-items:center; gap:14px;">
      <div style="display:flex; align-items:center; gap:6px;">
        <span style="font-size:10px; font-weight:700; color:var(--color-text-dim); text-transform:uppercase;">Protocol:</span>
        <select data-ctrl-field="controlMethod" data-idx="${idx}" style="padding:4px 8px; font-size:11px; background:var(--color-bg-base); border:1px solid var(--color-panel-border); border-radius:4px; color:var(--color-text-main); font-weight:600;">
          ${targetInfo?.isPlugin ? `
            <option value="VST_PARAM" ${(ctrl.controlMethod === 'VST_PARAM' || !ctrl.controlMethod) ? 'selected' : ''}>VST3 Parameter Automation</option>
            <option value="MIDI_CC" ${ctrl.controlMethod === 'MIDI_CC' ? 'selected' : ''}>MIDI CC</option>
            <option value="MANUAL" ${ctrl.controlMethod === 'MANUAL' ? 'selected' : ''}>Manual Knob</option>
          ` : `
            <option value="MIDI_CC" ${(ctrl.controlMethod === 'MIDI_CC' || !ctrl.controlMethod) ? 'selected' : ''}>MIDI CC (Continuous Controller)</option>
            <option value="MIDI_NRPN" ${ctrl.controlMethod === 'MIDI_NRPN' ? 'selected' : ''}>MIDI NRPN (14-bit High-Res)</option>
            <option value="SYSEX" ${ctrl.controlMethod === 'SYSEX' ? 'selected' : ''}>SysEx (System Exclusive)</option>
            <option value="MANUAL" ${ctrl.controlMethod === 'MANUAL' ? 'selected' : ''}>Manual Potentiometer</option>
          `}
        </select>
      </div>

      ${(ctrl.controlMethod === 'VST_PARAM' || (!ctrl.controlMethod && targetInfo?.isPlugin)) ? `
        <div style="display:flex; align-items:center; gap:6px;">
          <span style="font-size:10px; font-weight:700; color:var(--color-text-dim); text-transform:uppercase;">VST Param:</span>
          ${(targetInfo?.parameters && targetInfo.parameters.length > 0) ? `
            <div style="display:flex; align-items:center; gap:4px;">
              <input type="text" data-action="filter-vst-params" data-idx="${idx}" placeholder="Search param..." value="${ctrl.paramFilterQuery || ''}" style="width:115px; padding:3.5px 7px; font-size:10.5px; background:var(--color-bg-base); border:1px solid var(--color-panel-border); border-radius:4px; color:var(--color-text-main);" title="Type to filter VST parameters by name or index" />
              <select data-ctrl-field="paramIndex" data-idx="${idx}" style="max-width:240px; padding:4px 8px; font-size:11px; background:var(--color-bg-base); border:1px solid var(--color-panel-border); border-radius:4px; color:var(--color-text-main);">
                ${(ctrl.paramFilterQuery
                    ? targetInfo.parameters.filter(p => (`#${p.index} ${p.name || ''} ${p.label || ''}`).toLowerCase().includes(ctrl.paramFilterQuery.toLowerCase()))
                    : targetInfo.parameters
                  ).map(p => `<option value="${p.index}" ${ctrl.paramIndex === p.index ? 'selected' : ''}>#${p.index}: ${escapeHtml(p.name)} ${p.label ? '(' + escapeHtml(p.label) + ')' : ''}</option>`).join('')}
              </select>
            </div>
          ` : `<input type="number" min="0" data-ctrl-field="paramIndex" data-idx="${idx}" value="${ctrl.paramIndex ?? 0}" style="width:60px; padding:4px 6px; font-size:11px; text-align:center; background:var(--color-bg-base); border:1px solid var(--color-panel-border); border-radius:4px; color:var(--color-text-main);" placeholder="Index (0)" />`}
        </div>
      ` : ''}

      ${ctrl.controlMethod === 'MIDI_CC' ? `<div style="display:flex; align-items:center; gap:6px;"><span style="font-size:10px; font-weight:700; color:var(--color-text-dim); text-transform:uppercase;">CC #:</span><input type="number" min="0" max="127" data-ctrl-field="cc" data-idx="${idx}" value="${ctrl.cc ?? 74}" style="width:55px; padding:4px 6px; font-size:11px; text-align:center; background:var(--color-bg-base); border:1px solid var(--color-panel-border); border-radius:4px; color:var(--color-text-main);" placeholder="74" /></div>` : ''}
      ${ctrl.controlMethod === 'MIDI_NRPN' ? `<div style="display:flex; align-items:center; gap:6px;"><span style="font-size:10px; font-weight:700; color:var(--color-text-dim); text-transform:uppercase;">NRPN #:</span><input type="number" min="0" max="16383" data-ctrl-field="nrpn" data-idx="${idx}" value="${ctrl.nrpn ?? 0}" style="width:70px; padding:4px 6px; font-size:11px; text-align:center; background:var(--color-bg-base); border:1px solid var(--color-panel-border); border-radius:4px; color:var(--color-text-main);" placeholder="288" /></div>` : ''}
      ${ctrl.controlMethod === 'SYSEX' ? `<div style="display:flex; align-items:center; gap:6px; flex:1;"><span style="font-size:10px; font-weight:700; color:var(--color-text-dim); text-transform:uppercase;">SysEx Hex:</span><input type="text" data-ctrl-field="sysex" data-idx="${idx}" value="${escapeHtml(ctrl.sysex || '')}" style="flex:1; min-width:140px; padding:4px 8px; font-size:11px; background:var(--color-bg-base); border:1px solid var(--color-panel-border); border-radius:4px; color:var(--color-text-main);" placeholder="F0 41 10 ... F7" /></div>` : ''}
    </div>

    <div style="display:flex; justify-content:space-between; align-items:center; padding-top:4px;">
      <div style="display:flex; align-items:center; gap:16px;">
        <div style="display:flex; align-items:center; gap:6px;">
          <span style="font-size:10px; font-weight:700; color:var(--color-text-dim); text-transform:uppercase;">Range:</span>
          <input type="number" min="0" max="100" data-ctrl-field="minPct" data-idx="${idx}" value="${ctrl.minPct || 0}" style="width:48px; padding:4px 6px; text-align:center; font-size:10.5px; background:var(--color-bg-base); border:1px solid var(--color-panel-border); color:var(--color-text-main);" />
          <span style="font-size:10px; color:var(--color-text-dim);">&mdash;</span>
          <input type="number" min="0" max="100" data-ctrl-field="maxPct" data-idx="${idx}" value="${ctrl.maxPct || 100}" style="width:48px; padding:4px 6px; text-align:center; font-size:10.5px; background:var(--color-bg-base); border:1px solid var(--color-panel-border); color:var(--color-text-main);" />
          <span style="font-size:10px; color:var(--color-text-dim);">%</span>
        </div>
        <div style="display:flex; align-items:center; gap:4px;">
          <span style="font-size:10px; font-weight:700; color:var(--color-text-dim); text-transform:uppercase;">Order:</span>
          <button type="button" data-action="move-up" data-idx="${idx}" class="btn btn-outline btn-xs" ${idx === 0 ? 'disabled' : ''}>▲ Earlier</button>
          <button type="button" data-action="move-down" data-idx="${idx}" class="btn btn-outline btn-xs" ${idx === config.controls.length - 1 ? 'disabled' : ''}>▼ Later</button>
        </div>
      </div>
      <button type="button" data-action="remove-row" data-idx="${idx}" class="btn btn-ghost btn-xs" style="color:var(--color-danger); display:inline-flex; align-items:center; gap:4px;">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        Remove Control
      </button>
    </div>
  `;
}
