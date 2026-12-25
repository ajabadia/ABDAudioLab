/**
 * Cabling & Lifecycle tab renderers for ContractInspectorModal.
 */

import { escapeHtml, renderDiffMarker } from './contractDiffEngine.js';

export function renderCablingTab(ctx, isReadOnly, diffs) {
  const { currentContract, showDiffs } = ctx;
  const disabledAttr = isReadOnly ? 'disabled' : '';
  const steps = currentContract.cablingSteps || (currentContract.routingGuide && currentContract.routingGuide.steps) || [];

  return `
    <div style="display:flex; flex-direction:column; gap:10px;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div style="font-size:11px; color:var(--color-text-dim); display:flex; align-items:center;">
          <span>Step-by-step physical cabling checklist for the operator before test excitation.</span>
          ${renderDiffMarker(showDiffs, diffs, 'cablingSteps')}
        </div>
        ${!isReadOnly ? `
          <button id="btnAddCablingStep" type="button" class="btn btn-outline btn-sm" style="font-size:10.5px; font-weight:700; color:var(--color-accent); border-color:var(--color-accent); padding:3px 10px;">
            + Add Step
          </button>
        ` : ''}
      </div>

      <div style="display:flex; flex-direction:column; gap:8px;" id="cablingStepsListContainer">
        ${steps.length > 0 ? steps.map((s, idx) => `
          <div class="cabling-step-row" style="display:flex; align-items:center; gap:8px; padding:8px 10px; background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); border-radius:6px;">
            <span class="badge badge-accent badge-sm" style="font-weight:800; width:22px; text-align:center; flex-shrink:0;">${idx + 1}</span>
            <input type="text" class="soundid-modal-input cabling-step-input" data-step-idx="${idx}" value="${escapeHtml(s)}" ${disabledAttr} style="flex:1; padding:6px 10px; font-size:11.5px;" />
            ${!isReadOnly ? `
              <button type="button" class="btn btn-outline btn-sm btn-delete-cabling-step" data-step-idx="${idx}" style="color:var(--color-danger); border-color:rgba(197,34,31,0.3); padding:4px 8px;" title="Delete this step">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            ` : ''}
          </div>
        `).join('') : `
          <div style="padding:16px; text-align:center; color:var(--color-text-dim); font-size:11px; background:var(--color-panel-surface-elevated); border:1px dashed var(--color-panel-border); border-radius:6px;">
            No physical cabling steps defined.
          </div>
        `}
      </div>
    </div>
  `;
}

export function renderLifecycleTab(ctx, isReadOnly, diffs) {
  const { currentContract, showDiffs } = ctx;
  const disabledAttr = isReadOnly ? 'disabled' : '';
  const actions = currentContract.lifecycle?.preSessionSetup || [];

  return `
    <div style="display:flex; flex-direction:column; gap:10px;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div style="font-size:11px; color:var(--color-text-dim); display:flex; align-items:center;">
          <span>Idempotent initialization sequence executed automatically before measurement.</span>
          ${renderDiffMarker(showDiffs, diffs, 'lifecycle')}
        </div>
        ${!isReadOnly ? `
          <button id="btnAddLifecycleAction" type="button" class="btn btn-outline btn-sm" style="font-size:10.5px; font-weight:700; color:var(--color-accent); border-color:var(--color-accent); padding:3px 10px;">
            + Add Setup Action
          </button>
        ` : ''}
      </div>

      <div style="display:flex; flex-direction:column; gap:8px;" id="lifecycleActionsContainer">
        ${actions.length > 0 ? actions.map((act, idx) => `
          <div style="padding:10px; background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); border-radius:6px; display:flex; flex-direction:column; gap:6px;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span style="font-size:10px; font-weight:800; color:var(--color-text-muted); text-transform:uppercase;">Action #${idx + 1}</span>
              ${!isReadOnly ? `
                <button type="button" class="btn btn-outline btn-sm btn-delete-lifecycle-action" data-action-idx="${idx}" style="color:var(--color-danger); border-color:rgba(197,34,31,0.3); padding:2px 6px; font-size:10px; display:inline-flex; align-items:center; gap:4px;">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                  Delete
                </button>
              ` : ''}
            </div>
            <div style="display:grid; grid-template-columns:2fr 1fr; gap:8px;">
              <div>
                <label style="font-size:9.5px; font-weight:700; color:var(--color-text-dim);">Action Description</label>
                <input type="text" class="soundid-modal-input lf-desc" data-action-idx="${idx}" value="${escapeHtml(act.description || '')}" ${disabledAttr} placeholder="e.g. Reset All Controllers (MIDI CC 121)" style="font-size:11px; padding:5px 8px;" />
              </div>
              <div>
                <label style="font-size:9.5px; font-weight:700; color:var(--color-text-dim);">Dispatch Method</label>
                <select class="abd-select lf-method" data-action-idx="${idx}" style="width:100%; font-size:11px; height:32px; min-height:32px;" ${disabledAttr}>
                  <option value="MIDI_CC" ${act.method === 'MIDI_CC' ? 'selected' : ''}>MIDI_CC (Control Change)</option>
                  <option value="SYSEX_RAW" ${act.method === 'SYSEX_RAW' ? 'selected' : ''}>SYSEX_RAW (System Exclusive)</option>
                  <option value="MANUAL_PROMPT" ${act.method === 'MANUAL_PROMPT' ? 'selected' : ''}>MANUAL_PROMPT (Operator Prompt)</option>
                  <option value="NRPN" ${act.method === 'NRPN' ? 'selected' : ''}>NRPN (14-bit)</option>
                </select>
              </div>
            </div>
            <div style="display:grid; grid-template-columns:1fr 1fr 1fr 1fr; gap:8px;">
              <div>
                <label style="font-size:9.5px; font-weight:700; color:var(--color-text-dim);">MIDI Ch (1-16)</label>
                <input type="number" min="1" max="16" class="soundid-modal-input lf-channel" data-action-idx="${idx}" value="${act.channel || 1}" ${disabledAttr} style="font-size:11px; padding:5px 8px;" />
              </div>
              <div>
                <label style="font-size:9.5px; font-weight:700; color:var(--color-text-dim);">CC / Parameter</label>
                <input type="number" min="-1" max="127" class="soundid-modal-input lf-cc" data-action-idx="${idx}" value="${typeof act.cc === 'number' ? act.cc : (act.controlNumber || -1)}" ${disabledAttr} style="font-size:11px; padding:5px 8px;" />
              </div>
              <div>
                <label style="font-size:9.5px; font-weight:700; color:var(--color-text-dim);">Value (0.0 - 1.0)</label>
                <input type="number" step="0.01" min="0" max="1" class="soundid-modal-input lf-val" data-action-idx="${idx}" value="${typeof act.normalizedValue === 'number' ? act.normalizedValue : (typeof act.value === 'number' ? act.value : 0.5)}" ${disabledAttr} style="font-size:11px; padding:5px 8px;" />
              </div>
              <div>
                <label style="font-size:9.5px; font-weight:700; color:var(--color-text-dim);">Delay (ms)</label>
                <input type="number" min="0" max="5000" class="soundid-modal-input lf-delay" data-action-idx="${idx}" value="${act.settlingDelayMs || 50}" ${disabledAttr} style="font-size:11px; padding:5px 8px;" />
              </div>
            </div>
            ${(act.method === 'SYSEX_RAW' || act.sysexHexPayload) ? `
              <div>
                <label style="font-size:9.5px; font-weight:700; color:var(--color-text-dim);">SysEx Hex Payload</label>
                <input type="text" class="soundid-modal-input lf-sysex" data-action-idx="${idx}" value="${escapeHtml(act.sysexHexPayload || '')}" ${disabledAttr} placeholder="F0 41 10 00 ... F7" style="font-family:var(--font-mono, monospace); font-size:10.5px; padding:5px 8px;" />
              </div>
            ` : ''}
          </div>
        `).join('') : `
          <div style="padding:16px; text-align:center; color:var(--color-text-dim); font-size:11px; background:var(--color-panel-surface-elevated); border:1px dashed var(--color-panel-border); border-radius:6px;">
            No setup actions defined.
          </div>
        `}
      </div>
    </div>
  `;
}
