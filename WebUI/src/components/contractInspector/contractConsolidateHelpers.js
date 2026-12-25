/**
 * Target duplication and version consolidation handlers for ContractInspectorModal.
 */

import { showModalAlert, showSoundIdPrompt } from '../SoundIdModal.js';
import { ContractVersionStore } from './contractVersionStore.js';
import { validateContractSchema } from './contractSchemaValidator.js';
import { syncFormToContract } from './contractFormSync.js';

export async function handleDuplicateAsNewTarget(ctx) {
  syncFormToContract(ctx);
  const currentName = ctx.currentContract.displayName || ctx.currentContract.name || 'Custom Hardware';
  const newName = await showSoundIdPrompt({
    title: 'Duplicate as Independent Target',
    message: 'Enter the commercial name for the new independent device profile in your catalog:',
    defaultValue: `${currentName} (Custom)`,
    confirmText: 'Create Target',
    cancelText: 'Cancel'
  });
  if (!newName || !newName.trim()) return;

  const cleanNewId = 'custom_' + newName.toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/^_+|_+$/g, '');
  const newContract = JSON.parse(JSON.stringify(ctx.currentContract));
  newContract.id = cleanNewId;
  newContract.displayName = newName.trim();
  newContract.name = newName.trim();
  newContract.schemaVersion = '2.0';

  const initialVer = {
    id: `${cleanNewId}_v1_0_0_user`,
    baseProfileId: cleanNewId,
    versionNumber: '1.0.0',
    name: `${newName.trim()} (v1.0.0)`,
    notes: `Cloned from ${ctx.baseId}`,
    author: 'User',
    createdAt: new Date().toISOString(),
    isFactory: false,
    isDraft: false,
    isConsolidated: true,
    isCustom: true,
    contract: newContract
  };

  ContractVersionStore.saveUserVersion(cleanNewId, initialVer);
  ctx.onToast(`Cloned target created: ${newName.trim()}`, 'success');
  if (typeof ctx.onApply === 'function') ctx.onApply(newContract);
  ctx.closeModal();
}

export async function handleConsolidateVersion(ctx) {
  const curVer = ctx.getActiveVersion();
  syncFormToContract(ctx);

  const schemaErrors = validateContractSchema(ctx.currentContract);
  if (schemaErrors.length > 0) {
    showModalAlert({
      title: 'Contract Validation Errors (Schema 2.0)',
      message: 'Please resolve the following issues before consolidating:\n\n• ' + schemaErrors.join('\n• '),
      type: 'error'
    });
    return;
  }

  const cleanVerNumber = (curVer.versionNumber || '1.1.0').replace(/-draft$/, '');
  const notes = await showSoundIdPrompt({
    title: `Consolidate Version ${cleanVerNumber}`,
    message: 'Briefly describe your calibrations or improvements to seal into the permanent history log:',
    defaultValue: 'Verified level calibration and physical cabling routine.',
    confirmText: 'Seal & Consolidate',
    cancelText: 'Cancel'
  });
  if (notes === null) return;

  if (!Array.isArray(ctx.currentContract.history)) ctx.currentContract.history = [];
  ctx.currentContract.history.push({
    version: cleanVerNumber,
    timestamp: new Date().toISOString(),
    author: 'User',
    notes: notes.trim() || 'Consolidated release'
  });

  curVer.versionNumber = cleanVerNumber;
  curVer.name = curVer.name.replace(/\s*\(Draft\)/i, '').replace(/-draft/i, '') || `Version ${cleanVerNumber}`;
  curVer.notes = notes.trim();
  curVer.isDraft = false;
  curVer.isConsolidated = true;
  curVer.consolidatedAt = new Date().toISOString();
  curVer.contract = JSON.parse(JSON.stringify(ctx.currentContract));

  ContractVersionStore.saveUserVersion(ctx.baseId, curVer);
  ctx.versions = ContractVersionStore.getVersions(ctx.baseId, ctx.isCustomTarget ? null : ctx.factoryContract);
  ctx.onToast(`Version ${cleanVerNumber} consolidated successfully!`, 'success');
  ctx.render();
}
