/**
 * Modal shell (header, version selector, tabs, status banners, footer) for ContractInspectorModal.
 */

export function renderContractModalShell(ctx, tabBodyHtml, diffs) {
  const { versions, activeVersionId, activeTab, currentContract, showDiffs, isCustomTarget } = ctx;
  const ver = ctx.getActiveVersion();
  const isFactory = !!ver.isFactory;
  const isDraft = !!ver.isDraft;

  let badgeHtml = '';
  if (isFactory) {
    badgeHtml = '<span class="badge badge-success badge-sm" style="font-size:9.5px; font-weight:800;">FACTORY BASELINE (IMMUTABLE)</span>';
  } else if (isDraft) {
    badgeHtml = '<span class="badge badge-accent badge-sm" style="font-size:9.5px; font-weight:800; background:rgba(217, 119, 6, 0.2); color:#d97706; border-color:#d97706;">ACTIVE DRAFT</span>';
  } else if (isCustomTarget) {
    badgeHtml = '<span class="badge badge-accent badge-sm" style="font-size:9.5px; font-weight:800;">CUSTOM PROFILE</span>';
  } else {
    badgeHtml = '<span class="badge badge-accent badge-sm" style="font-size:9.5px; font-weight:800;">CONSOLIDATED RELEASE</span>';
  }

  let bannerHtml = '';
  if (isFactory) {
    bannerHtml = `
      <div style="padding:8px 12px; background:rgba(0, 122, 77, 0.08); border:1px solid rgba(0, 122, 77, 0.25); border-radius:6px; font-size:11px; color:var(--color-text-main); margin-bottom:12px; display:flex; align-items:center; justify-content:space-between; gap:10px;">
        <span><strong>Official Factory Contract (Immutable):</strong> To customize parameters, physical cabling or setup routines, create a <strong>Working Draft</strong>. The certified master contract will never be overwritten.</span>
        <button id="btnBannerFork" type="button" class="btn btn-primary btn-sm" style="font-size:10px; font-weight:700; padding:3px 8px; flex-shrink:0;">+ Start Working Draft</button>
      </div>`;
  } else if (isDraft) {
    bannerHtml = `
      <div style="padding:8px 12px; background:rgba(217, 119, 6, 0.08); border:1px solid rgba(217, 119, 6, 0.25); border-radius:6px; font-size:11px; color:var(--color-text-main); margin-bottom:12px; display:flex; align-items:center; justify-content:space-between; gap:10px;">
        <span><strong>Active Working Draft (${ver.versionNumber}):</strong> You can edit parameters, photos, cabling and setup actions in phases. Click <em>Save Draft</em> anytime, and click <strong>Consolidate Version</strong> when tests are complete.</span>
        <span class="badge badge-accent badge-sm" style="font-weight:700;">EDITABLE</span>
      </div>`;
  } else if (isCustomTarget) {
    bannerHtml = `
      <div style="padding:8px 12px; background:rgba(59, 130, 246, 0.08); border:1px solid rgba(59, 130, 246, 0.25); border-radius:6px; font-size:11px; color:var(--color-text-main); margin-bottom:12px; display:flex; align-items:center; justify-content:space-between; gap:10px;">
        <span><strong>Custom Equipment Contract:</strong> This is your custom hardware profile (${ver.versionNumber}). Click <em>+ New Draft</em> to edit parameters or upload photos.</span>
        <button id="btnBannerForkCustom" type="button" class="btn btn-primary btn-sm" style="font-size:10px; font-weight:700; padding:3px 8px; flex-shrink:0;">+ Start Draft</button>
      </div>`;
  } else {
    bannerHtml = `
      <div style="padding:8px 12px; background:rgba(59, 130, 246, 0.08); border:1px solid rgba(59, 130, 246, 0.25); border-radius:6px; font-size:11px; color:var(--color-text-main); margin-bottom:12px; display:flex; align-items:center; justify-content:space-between; gap:10px;">
        <span><strong>Consolidated Release (${ver.versionNumber}):</strong> This version is sealed for measurement traceability. Start a new working draft to continue customizing.</span>
        <button id="btnBannerForkConsolidated" type="button" class="btn btn-primary btn-sm" style="font-size:10px; font-weight:700; padding:3px 8px; flex-shrink:0;">+ New Draft from this</button>
      </div>`;
  }

  const tabBtn = (id, label) => {
    const isAct = activeTab === id;
    return `<button data-tab="${id}" class="contract-tab-btn ${isAct ? 'active' : ''}" style="font-size:11px; font-weight:700; padding:5px 12px; border-radius:12px; border:1px solid transparent; cursor:pointer; background:${isAct ? 'var(--color-accent-dim)' : 'transparent'}; color:${isAct ? 'var(--color-accent)' : 'var(--color-text-dim)'}; border-color:${isAct ? 'var(--color-accent)' : 'transparent'};">${label}</button>`;
  };

  return `
    <div class="test-config-modal-card" style="width:940px; max-width:96vw; height:84vh; min-height:640px; max-height:88vh; display:flex; flex-direction:column;">
      <div class="test-config-modal-header" style="padding:10px 18px; border-bottom:1px solid var(--color-panel-border); background:var(--color-panel-surface);">
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap; min-width:0;">
          <div style="display:flex; align-items:center; gap:6px;">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--color-accent)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14 2 14 8 20 8"></polyline>
              <line x1="16" y1="13" x2="8" y2="13"></line>
              <line x1="16" y1="17" x2="8" y2="17"></line>
              <polyline points="10 9 9 9 8 9"></polyline>
            </svg>
            <span style="font-size:12px; font-weight:800; letter-spacing:0.6px; text-transform:uppercase; color:var(--color-text-main);">Contract Inspector &amp; Versions</span>
          </div>
          <div style="display:flex; align-items:center; gap:6px; margin-left:6px;">
            <select id="cboContractVersion" class="abd-select" style="height:28px; min-height:28px; font-size:11px; font-weight:700; padding:2px 8px; border-radius:6px; max-width:240px;">
              ${versions.map(v => `
                <option value="${v.id}" ${v.id === activeVersionId ? 'selected' : ''}>
                  ${v.versionNumber} • ${v.name} ${v.isFactory ? '[Factory]' : (v.isDraft ? '[Draft]' : '[Consolidated]')}
                </option>
              `).join('')}
            </select>
            ${badgeHtml}
          </div>
          ${!isCustomTarget || versions.length > 1 ? `
            <button id="btnToggleDiffs" type="button" class="btn btn-outline btn-sm ${showDiffs ? 'active' : ''}" style="display:flex; align-items:center; gap:4px; font-size:10px; font-weight:700; padding:3px 8px; ${showDiffs ? 'background:var(--color-accent-dim); color:var(--color-accent); border-color:var(--color-accent);' : 'color:var(--color-text-dim);'}" title="Toggle diff highlighting against baseline">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="3"/><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/></svg>
              <span>${showDiffs ? 'Diffs: ON' : 'Diffs: OFF'}</span>
              ${diffs.isModified && showDiffs ? `<span class="badge badge-accent badge-xs" style="font-size:8.5px; padding:0 4px;">${Object.keys(diffs.fields).length}</span>` : ''}
            </button>
          ` : ''}
        </div>

        <div style="display:flex; align-items:center; gap:6px;">
          ${!isDraft ? `
            <button id="btnNewDraftFork" type="button" class="btn btn-outline btn-sm" style="display:flex; align-items:center; gap:5px; font-size:10.5px; font-weight:700; padding:4px 10px; color:var(--color-accent); border-color:var(--color-accent);" title="Create a new editable working draft from this version">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              <span>+ New Draft</span>
            </button>
          ` : ''}
          <button id="btnDuplicateAsNewTarget" type="button" class="btn btn-outline btn-sm" style="font-size:10.5px; font-weight:600; padding:4px 8px;" title="Clone this contract as an independent hardware device in catalog">Duplicate Target...</button>
          <button id="btnModalClose" type="button" class="btn btn-outline btn-circle btn-sm" title="Close inspector" style="display:inline-flex; align-items:center; justify-content:center;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
      </div>

      <div style="display:flex; align-items:center; gap:4px; padding:6px 18px; background:var(--color-panel-bg); border-bottom:1px solid var(--color-panel-border); overflow-x:auto;">
        ${tabBtn('general', '1. General &amp; Typology')}
        ${tabBtn('cabling', `2. Physical Cabling (${(currentContract.cablingSteps || []).length})`)}
        ${tabBtn('lifecycle', `3. Ground State / Setup (${(currentContract.lifecycle?.preSessionSetup || []).length})`)}
        ${tabBtn('controls', `4. Baseline Controls (${(currentContract.controls || []).length})`)}
        ${tabBtn('json', '5. JSON Schema &amp; History')}
      </div>

      <div class="test-config-modal-body" style="flex:1; overflow-y:auto; padding:16px 20px; box-sizing:border-box;">
        ${bannerHtml}
        ${tabBodyHtml}
      </div>

      <div class="test-config-modal-footer" style="padding:10px 18px; border-top:1px solid var(--color-panel-border); background:var(--color-panel-surface); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div style="display:flex; align-items:center; gap:6px;">
          <input type="file" id="fileImportJsonModal" accept=".json" style="display:none;" />
          <button id="btnImportJsonModal" type="button" class="btn btn-outline btn-sm" style="font-size:10.5px; font-weight:700; display:flex; align-items:center; gap:4px;" title="Import external JSON profile contract">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
            <span>Load JSON...</span>
          </button>
          <button id="btnExportJsonFile" type="button" class="btn btn-outline btn-sm" style="font-size:10.5px; font-weight:700; display:flex; align-items:center; gap:4px;" title="Download active JSON contract for offline editing in any text editor">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            <span>Download .json</span>
          </button>
          ${isDraft ? '<button id="btnDiscardDraft" type="button" class="btn btn-outline btn-sm" style="font-size:10.5px; font-weight:700; color:var(--color-danger); border-color:rgba(197,34,31,0.3);">Discard Draft</button>' : ''}
          ${!isCustomTarget && !isFactory ? '<button id="btnResetToFactory" type="button" class="btn btn-outline btn-sm" style="font-size:10.5px; font-weight:600; color:var(--color-danger); border-color:rgba(197,34,31,0.25);">Reset to Factory</button>' : ''}
          ${isCustomTarget && versions.length > 0 ? '<button id="btnDeleteCustomProfile" type="button" class="btn btn-outline btn-sm" style="font-size:10.5px; font-weight:600; color:var(--color-danger); border-color:rgba(197,34,31,0.25);">Delete Profile</button>' : ''}
        </div>
        <div style="display:flex; align-items:center; gap:6px;">
          <button id="btnCancelModal" type="button" class="btn btn-outline btn-sm" style="font-size:11px; font-weight:600; padding:5px 12px;">Close</button>
          ${isDraft ? `
            <button id="btnSaveDraft" type="button" class="btn btn-outline btn-sm" style="font-size:11px; font-weight:700; color:var(--color-accent); border-color:var(--color-accent); padding:5px 12px;">Save Draft</button>
            <button id="btnConsolidateVersion" type="button" class="btn btn-outline btn-sm" style="font-size:11px; font-weight:800; background:rgba(0, 122, 77, 0.12); color:#007a4d; border-color:#007a4d; padding:5px 14px;">Consolidate Version</button>
          ` : ''}
          <button id="btnApplyToSession" type="button" class="btn btn-primary btn-sm" style="font-size:11.5px; font-weight:800; padding:6px 16px; letter-spacing:0.3px;">Apply to Device &rarr;</button>
        </div>
      </div>
    </div>
  `;
}
