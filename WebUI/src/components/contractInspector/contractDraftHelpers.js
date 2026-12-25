/**
 * Working draft creation and fork helpers for ContractInspectorModal.
 */

import { showModalAlert, showModalConfirm, showSoundIdPrompt } from '../SoundIdModal.js';
import { ContractVersionStore } from './contractVersionStore.js';
import { syncFormToContract } from './contractFormSync.js';

export async function ensureEditableDraft(ctx, title = 'Start Working Draft', message = '') {
  const curVer = ctx.getActiveVersion();
  if (curVer.isDraft) return true;

  const existingDraft = ContractVersionStore.getActiveDraft(ctx.baseId, ctx.isCustomTarget ? null : ctx.factoryContract);
  if (existingDraft) {
    ctx.activeVersionId = existingDraft.id;
    ctx.currentContract = JSON.parse(JSON.stringify(existingDraft.contract));
    ctx.render();
    return true;
  }

  const confirmed = await showModalConfirm({
    title,
    message: message || `The active version "${curVer.versionNumber}" is an immutable certified contract. To customize photos, cabling, or parameters, a working draft will be created.\n\nStart working draft now?`,
    type: 'info',
    confirmText: 'Create Draft',
    cancelText: 'Cancel'
  });
  if (!confirmed) return false;

  const lastVer = ctx.versions[ctx.versions.length - 1];
  const parts = (lastVer.versionNumber || '1.0.0').replace(/-draft$/, '').split('.').map(n => parseInt(n, 10) || 0);
  const nextMinor = `${parts[0] || 1}.${(parts[1] || 0) + 1}.0-draft`;
  const draftId = `${ctx.baseId}_v${nextMinor.replace(/[^a-z0-9]/gi, '_')}_draft_${Date.now()}`;
  const contractCopy = JSON.parse(JSON.stringify(ctx.currentContract));
  contractCopy.schemaVersion = '2.0';

  const newDraftObj = {
    id: draftId,
    baseProfileId: ctx.baseId,
    versionNumber: nextMinor,
    name: `Draft ${nextMinor.replace('-draft', '')}`,
    notes: 'Working draft for custom parameters and photos.',
    author: 'User',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isFactory: false,
    isDraft: true,
    isConsolidated: false,
    contract: contractCopy
  };

  ContractVersionStore.saveUserVersion(ctx.baseId, newDraftObj);
  ctx.versions = ContractVersionStore.getVersions(ctx.baseId, ctx.isCustomTarget ? null : ctx.factoryContract);
  ctx.activeVersionId = draftId;
  ctx.currentContract = JSON.parse(JSON.stringify(contractCopy));
  ctx.onToast(`Working draft created: ${newDraftObj.name}`, 'success');
  ctx.render();
  return true;
}

export async function handleNewDraftFork(ctx) {
  syncFormToContract(ctx);
  const existingDraft = ContractVersionStore.getActiveDraft(ctx.baseId, ctx.isCustomTarget ? null : ctx.factoryContract);
  if (existingDraft) {
    showModalAlert({
      title: 'Draft Already in Progress',
      message: `An active working draft (${existingDraft.versionNumber}) is already in progress. Only one active draft is allowed per device. Switching to your active draft so you can continue editing.`,
      type: 'info'
    });
    ctx.activeVersionId = existingDraft.id;
    ctx.currentContract = JSON.parse(JSON.stringify(existingDraft.contract));
    ctx.render();
    return;
  }

  const lastVer = ctx.versions[ctx.versions.length - 1];
  const parts = (lastVer.versionNumber || '1.0.0').replace(/-draft$/, '').split('.').map(n => parseInt(n, 10) || 0);
  const nextMinor = `${parts[0] || 1}.${(parts[1] || 0) + 1}.0-draft`;

  const draftName = await showSoundIdPrompt({
    title: 'Create Working Draft',
    message: `Create working draft "${nextMinor}". You will be able to customize parameters, cabling, and photos in phases before sealing.`,
    defaultValue: `Draft ${nextMinor.replace('-draft', '')}`,
    confirmText: 'Create Draft',
    cancelText: 'Cancel'
  });
  if (!draftName) return;

  const draftId = `${ctx.baseId}_v${nextMinor.replace(/[^a-z0-9]/gi, '_')}_draft_${Date.now()}`;
  const contractCopy = JSON.parse(JSON.stringify(ctx.currentContract));
  contractCopy.schemaVersion = '2.0';

  const newDraftObj = {
    id: draftId,
    baseProfileId: ctx.baseId,
    versionNumber: nextMinor,
    name: draftName.trim(),
    notes: 'Working draft in progress.',
    author: 'User',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isFactory: false,
    isDraft: true,
    isConsolidated: false,
    contract: contractCopy
  };

  ContractVersionStore.saveUserVersion(ctx.baseId, newDraftObj);
  ctx.versions = ContractVersionStore.getVersions(ctx.baseId, ctx.isCustomTarget ? null : ctx.factoryContract);
  ctx.activeVersionId = draftId;
  ctx.currentContract = JSON.parse(JSON.stringify(contractCopy));
  ctx.onToast(`Working draft created: ${draftName}`, 'success');
  ctx.render();
}
