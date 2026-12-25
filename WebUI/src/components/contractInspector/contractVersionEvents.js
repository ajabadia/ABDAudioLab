/**
 * Version CRUD, tab switching, and diff revert events for ContractInspectorModal.
 */

import { showModalConfirm } from '../SoundIdModal.js';
import { ContractVersionStore } from './contractVersionStore.js';
import { syncFormToContract } from './contractFormSync.js';
import { handleNewDraftFork } from './contractDraftHelpers.js';
import { handleDuplicateAsNewTarget, handleConsolidateVersion } from './contractConsolidateHelpers.js';
import { attachJsonIoEvents } from './contractJsonIoEvents.js';

export function attachVersionAndIoEvents(ctx) {
  const { overlay, baseId, factoryContract, isCustomTarget } = ctx;

  overlay.querySelectorAll('.contract-tab-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      syncFormToContract(ctx);
      ctx.activeTab = e.currentTarget.getAttribute('data-tab');
      ctx.render();
    });
  });

  overlay.querySelector('#cboContractVersion')?.addEventListener('change', (e) => {
    syncFormToContract(ctx);
    ctx.activeVersionId = e.target.value;
    const newVer = ctx.getActiveVersion();
    ctx.currentContract = JSON.parse(JSON.stringify(newVer.contract));
    ctx.render();
  });

  overlay.querySelector('#btnToggleDiffs')?.addEventListener('click', () => {
    ctx.showDiffs = !ctx.showDiffs;
    ctx.render();
  });

  overlay.querySelectorAll('.btn-revert-field').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const fieldKey = e.currentTarget.getAttribute('data-revert-field');
      if (fieldKey && ctx.baselineContract[fieldKey] !== undefined) {
        syncFormToContract(ctx);
        ctx.currentContract[fieldKey] = JSON.parse(JSON.stringify(ctx.baselineContract[fieldKey]));
        ctx.onToast(`Field "${fieldKey}" reverted to baseline.`, 'info');
        ctx.render();
      }
    });
  });

  overlay.querySelector('#btnModalClose')?.addEventListener('click', () => ctx.closeModal());
  overlay.querySelector('#btnCancelModal')?.addEventListener('click', () => ctx.closeModal());

  const forkHandler = () => handleNewDraftFork(ctx);
  overlay.querySelector('#btnNewDraftFork')?.addEventListener('click', forkHandler);
  overlay.querySelector('#btnBannerFork')?.addEventListener('click', forkHandler);
  overlay.querySelector('#btnBannerForkConsolidated')?.addEventListener('click', forkHandler);
  overlay.querySelector('#btnBannerForkCustom')?.addEventListener('click', forkHandler);

  overlay.querySelector('#btnDuplicateAsNewTarget')?.addEventListener('click', () => handleDuplicateAsNewTarget(ctx));
  overlay.querySelector('#btnConsolidateVersion')?.addEventListener('click', () => handleConsolidateVersion(ctx));

  overlay.querySelector('#btnSaveDraft')?.addEventListener('click', () => {
    const curVer = ctx.getActiveVersion();
    syncFormToContract(ctx);
    curVer.contract = JSON.parse(JSON.stringify(ctx.currentContract));
    curVer.updatedAt = new Date().toISOString();
    ContractVersionStore.saveUserVersion(baseId, curVer);
    ctx.onToast(`Draft saved successfully (${curVer.versionNumber}).`, 'success');
    ctx.render();
  });

  overlay.querySelector('#btnDiscardDraft')?.addEventListener('click', async () => {
    const curVer = ctx.getActiveVersion();
    if (!curVer.isDraft) return;
    const confirmed = await showModalConfirm({
      title: 'Discard Working Draft',
      message: `Are you sure you want to discard draft "${curVer.name}"? All unsealed changes will be lost.`,
      type: 'warning',
      confirmText: 'Discard Draft',
      cancelText: 'Keep Draft'
    });
    if (confirmed) {
      ContractVersionStore.deleteUserVersion(baseId, curVer.id);
      ctx.versions = ContractVersionStore.getVersions(baseId, isCustomTarget ? null : factoryContract);
      ctx.activeVersionId = ctx.versions[ctx.versions.length - 1].id;
      ctx.currentContract = JSON.parse(JSON.stringify(ctx.getActiveVersion().contract));
      ctx.onToast('Draft discarded successfully.', 'info');
      ctx.render();
    }
  });

  overlay.querySelector('#btnResetToFactory')?.addEventListener('click', async () => {
    const confirmed = await showModalConfirm({
      title: 'Reset to Factory Baseline',
      message: 'Are you sure you want to remove all custom drafts and revisions for this device? It will be restored 100% to certified factory defaults.',
      type: 'warning',
      confirmText: 'Reset to Factory',
      cancelText: 'Cancel'
    });
    if (confirmed) {
      ContractVersionStore.resetToFactory(baseId);
      ctx.versions = ContractVersionStore.getVersions(baseId, factoryContract);
      ctx.activeVersionId = ctx.versions[0].id;
      ctx.currentContract = JSON.parse(JSON.stringify(ctx.getActiveVersion().contract));
      ctx.onToast('Restored to official factory contract.', 'info');
      ctx.render();
    }
  });

  overlay.querySelector('#btnDeleteCustomProfile')?.addEventListener('click', async () => {
    const confirmed = await showModalConfirm({
      title: 'Delete Custom Profile',
      message: 'Are you sure you want to delete this custom hardware profile and all its versions from storage?',
      type: 'warning',
      confirmText: 'Delete Profile',
      cancelText: 'Cancel'
    });
    if (confirmed) {
      ContractVersionStore.resetToFactory(baseId);
      ctx.onToast('Custom profile removed.', 'info');
      ctx.closeModal();
    }
  });

  overlay.querySelector('#btnApplyToSession')?.addEventListener('click', () => {
    syncFormToContract(ctx);
    const curVer = ctx.getActiveVersion();
    if (curVer.isDraft || isCustomTarget) {
      curVer.contract = JSON.parse(JSON.stringify(ctx.currentContract));
      ContractVersionStore.saveUserVersion(baseId, curVer);
    }
    if (typeof ctx.onApply === 'function') ctx.onApply(JSON.parse(JSON.stringify(ctx.currentContract)));
    ctx.onToast(`Contract applied to active session (${curVer.versionNumber}).`, 'success');
    ctx.closeModal();
  });

  attachJsonIoEvents(ctx);
}
