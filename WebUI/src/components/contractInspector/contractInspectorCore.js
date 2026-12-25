/**
 * Core modal orchestrator for ContractInspectorModal.
 */

import { ContractVersionStore } from './contractVersionStore.js';
import { computeContractDiffs } from './contractDiffEngine.js';
import { renderGeneralTab } from './contractTabGeneral.js';
import { renderCablingTab, renderLifecycleTab } from './contractTabSpecs.js';
import { renderControlsTab, renderJsonTab } from './contractTabControlsJson.js';
import { renderContractModalShell } from './contractModalShell.js';
import { attachGalleryEvents } from './contractGalleryEvents.js';
import { attachVersionAndIoEvents } from './contractVersionEvents.js';
import { attachSpecAndDrafterEvents } from './contractSpecEvents.js';

export function openContractInspectorModal(options = {}) {
  const {
    target,
    factoryContract = null,
    onApply,
    onToast = (msg) => console.log(msg)
  } = options;

  if (!target) return;

  const baseId = target.id || 'custom_device';
  const isCustomTarget = !!(target.isCustom || baseId.startsWith('custom_') || !factoryContract);
  const versions = ContractVersionStore.getVersions(baseId, isCustomTarget ? null : factoryContract);
  const activeDraft = ContractVersionStore.getActiveDraft(baseId, isCustomTarget ? null : factoryContract);
  const activeVersionId = activeDraft ? activeDraft.id : versions[versions.length - 1].id;

  const overlay = document.createElement('div');
  overlay.className = 'soundid-modal-overlay contract-inspector-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');

  const ctx = {
    baseId,
    factoryContract,
    isCustomTarget,
    onApply,
    onToast,
    versions,
    activeVersionId,
    activeTab: 'general',
    showDiffs: !isCustomTarget,
    showMidiDrafter: false,
    midiDrafterDraftText: '',
    midiDrafterStatusMsg: '',
    currentContract: null,
    baselineContract: ContractVersionStore.getBaselineContract(baseId, isCustomTarget ? null : factoryContract),
    overlay,
    getActiveVersion() {
      return this.versions.find(v => v.id === this.activeVersionId) || this.versions[0];
    },
    closeModal() {
      overlay.classList.remove('active');
      setTimeout(() => {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }, 220);
    },
    render() {
      const ver = this.getActiveVersion();
      const isReadOnly = !ver.isDraft;
      const diffs = computeContractDiffs(this.currentContract, this.baselineContract);
      let tabHtml = '';
      if (this.activeTab === 'general') tabHtml = renderGeneralTab(this, isReadOnly, diffs);
      else if (this.activeTab === 'cabling') tabHtml = renderCablingTab(this, isReadOnly, diffs);
      else if (this.activeTab === 'lifecycle') tabHtml = renderLifecycleTab(this, isReadOnly, diffs);
      else if (this.activeTab === 'controls') tabHtml = renderControlsTab(this, isReadOnly, diffs);
      else if (this.activeTab === 'json') tabHtml = renderJsonTab(this, isReadOnly, diffs);

      overlay.innerHTML = renderContractModalShell(this, tabHtml, diffs);
      attachVersionAndIoEvents(this);
      attachGalleryEvents(this);
      attachSpecAndDrafterEvents(this);
    }
  };

  ctx.currentContract = JSON.parse(JSON.stringify(ctx.getActiveVersion().contract));
  if (!Array.isArray(ctx.currentContract.gallery)) {
    ctx.currentContract.gallery = [];
    const mainImg = ctx.currentContract.modelImage || ctx.currentContract.image || target.image;
    if (mainImg) ctx.currentContract.gallery.push(mainImg);
  }

  document.body.appendChild(overlay);
  ctx.render();
  requestAnimationFrame(() => {
    overlay.classList.add('active');
  });
}
