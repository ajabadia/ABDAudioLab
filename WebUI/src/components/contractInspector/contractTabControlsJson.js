/**
 * Controls & JSON Schema tab renderers for ContractInspectorModal.
 */

import { escapeHtml, renderDiffMarker } from './contractDiffEngine.js';

export function renderControlsTab(ctx, isReadOnly, diffs) {
  const { currentContract, showDiffs, showMidiDrafter, midiDrafterDraftText, midiDrafterStatusMsg } = ctx;
  const disabledAttr = isReadOnly ? 'disabled' : '';
  const ctrls = currentContract.controls || [];

  return `
    <div style="display:flex; flex-direction:column; gap:10px;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div style="font-size:11px; color:var(--color-text-dim); display:flex; align-items:center;">
          <span>Baseline potentiometers and faders evaluated in Stage 3 Card 3B for profiling.</span>
          ${renderDiffMarker(showDiffs, diffs, 'controls')}
        </div>
        ${!isReadOnly ? `
          <div style="display:flex; align-items:center; gap:6px;">
            <button id="btnToggleMidiDrafter" type="button" class="btn btn-outline btn-sm" style="font-size:10.5px; font-weight:700; padding:3px 10px;" title="Extraer controles desde tabla MIDI de un manual y marcarlos como Inferred">
              Draft from MIDI Table...
            </button>
            <button id="btnAddControl" type="button" class="btn btn-outline btn-sm" style="font-size:10.5px; font-weight:700; color:var(--color-accent); border-color:var(--color-accent); padding:3px 10px;">
              + Add Control
            </button>
          </div>
        ` : ''}
      </div>

      ${!isReadOnly && showMidiDrafter ? `
        <div id="midiTableDrafterBox" style="padding:10px 12px; background:var(--color-panel-surface); border:1px solid var(--color-panel-border); border-radius:6px; display:flex; flex-direction:column; gap:8px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <strong style="font-size:11px; color:var(--color-text-main);">Grey-Box Contract Drafter (Ontologia Inferred -&gt; UserConfirmed)</strong>
            <span style="font-size:10px; color:var(--color-text-dim);">Todo control extraido se marca como <code>Inferred</code> hasta confirmarlo en HIL.</span>
          </div>
          <textarea id="txtMidiManualPaste" rows="4" class="soundid-modal-input" placeholder="Pega filas de tabla MIDI del manual (ej: CC 74 | Filter Cutoff | 0-127)..." style="font-family:var(--font-mono, monospace); font-size:10.5px; width:100%; box-sizing:border-box;">${escapeHtml(midiDrafterDraftText)}</textarea>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
            <span id="midiDrafterStatus" style="font-size:10.5px; color:var(--color-text-dim);">${escapeHtml(midiDrafterStatusMsg)}</span>
            <div style="display:flex; gap:6px;">
              <button id="btnExtractMidiDeterministic" type="button" class="btn btn-outline btn-sm" style="font-size:10.5px; font-weight:700;">Extraer (100% Determinista)</button>
              <button id="btnExtractMidiAi" type="button" class="btn btn-primary btn-sm" style="font-size:10.5px; font-weight:700;">Extraer con IA (Local / BYOK)</button>
            </div>
          </div>
        </div>
      ` : ''}

      <div style="display:flex; flex-direction:column; gap:8px;" id="controlsContainer">
        ${ctrls.length > 0 ? ctrls.map((c, idx) => `
          <div data-provenance="${escapeHtml(c.provenance || '')}" data-midi-cc="${c.midiCc != null ? escapeHtml(String(c.midiCc)) : ''}" data-nrpn="${escapeHtml(c.nrpn || '')}" style="padding:8px 10px; background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); border-radius:6px; display:grid; grid-template-columns:2fr 1fr 1fr 1fr auto; gap:8px; align-items:center;">
            <div>
              <label style="font-size:9px; font-weight:700; color:var(--color-text-dim); display:flex; align-items:center; gap:5px;">
                <span>Name</span>
                ${c.provenance === 'Inferred' ? '<span class="badge badge-warning badge-xs" style="font-size:8px; padding:0 4px;">INFERRED</span>' : (c.provenance === 'UserConfirmed' ? '<span class="badge badge-accent badge-xs" style="font-size:8px; padding:0 4px;">CONFIRMED</span>' : '')}
                ${c.midiCc != null ? `<span style="font-family:var(--font-mono, monospace); font-size:8.5px; color:var(--color-text-dim);">CC${c.midiCc}</span>` : ''}
                ${c.nrpn ? `<span style="font-family:var(--font-mono, monospace); font-size:8.5px; color:var(--color-text-dim);">NRPN ${escapeHtml(c.nrpn)}</span>` : ''}
              </label>
              <input type="text" class="soundid-modal-input ctrl-name" data-ctrl-idx="${idx}" value="${escapeHtml(c.name || '')}" ${disabledAttr} placeholder="TONE, CUTOFF..." style="font-size:11px; padding:5px 8px;" />
            </div>
            <div>
              <label style="font-size:9px; font-weight:700; color:var(--color-text-dim);">Type</label>
              <select class="abd-select ctrl-type" data-ctrl-idx="${idx}" style="width:100%; font-size:11px; height:32px; min-height:32px;" ${disabledAttr}>
                <option value="Knob" ${c.type === 'Knob' ? 'selected' : ''}>Knob (Rotary)</option>
                <option value="Slider" ${c.type === 'Slider' ? 'selected' : ''}>Slider (Fader)</option>
                <option value="Switch" ${c.type === 'Switch' ? 'selected' : ''}>Switch</option>
              </select>
            </div>
            <div>
              <label style="font-size:9px; font-weight:700; color:var(--color-text-dim);">Default (0.0-1.0)</label>
              <input type="number" step="0.05" min="0" max="1" class="soundid-modal-input ctrl-default" data-ctrl-idx="${idx}" value="${typeof c.defaultVal === 'number' ? c.defaultVal : 0.5}" ${disabledAttr} style="font-size:11px; padding:5px 8px;" />
            </div>
            <div>
              <label style="font-size:9px; font-weight:700; color:var(--color-text-dim);">Unit</label>
              <input type="text" class="soundid-modal-input ctrl-unit" data-ctrl-idx="${idx}" value="${escapeHtml(c.unit || '%')}" ${disabledAttr} placeholder="%" style="font-size:11px; padding:5px 8px;" />
            </div>
            ${!isReadOnly ? `
              <div style="padding-top:14px; display:flex; align-items:center; gap:4px;">
                ${c.provenance === 'Inferred' ? `<button type="button" class="btn btn-outline btn-xs btn-confirm-control-hil" data-ctrl-idx="${idx}" style="font-size:9.5px; padding:3px 6px; color:var(--color-accent); border-color:var(--color-accent);" title="Promover a UserConfirmed tras verificacion HIL">Confirm HIL</button>` : ''}
                <button type="button" class="btn btn-outline btn-sm btn-delete-control" data-ctrl-idx="${idx}" style="color:var(--color-danger); border-color:rgba(197,34,31,0.3); padding:4px 8px; display:inline-flex; align-items:center; gap:4px;" title="Delete control">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                </button>
              </div>
            ` : '<div></div>'}
          </div>
        `).join('') : `
          <div style="padding:16px; text-align:center; color:var(--color-text-dim); font-size:11px; background:var(--color-panel-surface-elevated); border:1px dashed var(--color-panel-border); border-radius:6px;">
            No baseline controls declared.
          </div>
        `}
      </div>
    </div>
  `;
}

export function renderJsonTab(ctx, isReadOnly, diffs) {
  const { currentContract, baselineContract, showDiffs } = ctx;
  const disabledAttr = isReadOnly ? 'disabled' : '';
  const historyEntries = currentContract.history || [];

  return `
    <div style="display:flex; flex-direction:column; gap:12px;">
      ${showDiffs && diffs.summary.length > 0 ? `
        <div style="background:var(--color-panel-surface-elevated); border:1px solid ${diffs.isModified ? 'var(--color-accent)' : 'var(--color-panel-border)'}; border-radius:6px; padding:10px 12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span style="font-size:10.5px; font-weight:800; color:var(--color-text-main); text-transform:uppercase;">
              Modifications vs Baseline (${baselineContract.displayName || baselineContract.name || 'Official'})
            </span>
            <span class="badge ${diffs.isModified ? 'badge-accent' : 'badge-success'} badge-xs">
              ${diffs.isModified ? `${diffs.summary.length} CHANGE(S) DETECTED` : 'IDENTICAL TO BASELINE'}
            </span>
          </div>
          <ul style="margin:0; padding-left:18px; font-size:11px; color:var(--color-text-dim); display:flex; flex-direction:column; gap:3px;">
            ${diffs.summary.map(s => `<li>${escapeHtml(s)}</li>`).join('')}
          </ul>
        </div>
      ` : ''}

      <div>
        <div style="font-size:10.5px; font-weight:700; color:var(--color-text-muted); text-transform:uppercase; margin-bottom:6px;">Sealed Revision History</div>
        <div style="background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); border-radius:6px; padding:8px; max-height:130px; overflow-y:auto;">
          ${historyEntries.length > 0 ? historyEntries.map(h => `
            <div style="padding:4px 0; border-bottom:1px solid rgba(255,255,255,0.05); font-size:11px; display:flex; justify-content:space-between; align-items:center;">
              <div>
                <strong style="color:var(--color-accent);">${h.version || 'v2.0'}</strong> • <span>${escapeHtml(h.notes || 'Unannotated revision')}</span>
              </div>
              <span style="font-size:9.5px; color:var(--color-text-dim);">${h.timestamp ? new Date(h.timestamp).toLocaleDateString() : ''}</span>
            </div>
          `).join('') : `
            <div style="font-size:10.5px; color:var(--color-text-dim); text-align:center; padding:6px;">No previous revision history.</div>
          `}
        </div>
      </div>

      <div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <span style="font-size:10.5px; font-weight:700; color:var(--color-text-muted); text-transform:uppercase;">Raw JSON Schema 2.0 Editor</span>
          ${!isReadOnly ? '<button id="btnFormatJson" type="button" class="btn btn-outline btn-sm" style="font-size:10px; font-weight:700; padding:2px 8px;">Format JSON</button>' : ''}
        </div>
        <textarea id="txtRawJson" class="soundid-modal-input" rows="11" ${disabledAttr} style="font-family:var(--font-mono, monospace); font-size:11px; line-height:1.35; white-space:pre;">${escapeHtml(JSON.stringify(currentContract, null, 2))}</textarea>
      </div>
    </div>
  `;
}
