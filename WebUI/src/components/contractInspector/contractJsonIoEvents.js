/**
 * JSON contract import and export events for ContractInspectorModal.
 */

import { showModalAlert, showModalConfirm } from '../SoundIdModal.js';
import { ContractVersionStore } from './contractVersionStore.js';
import { validateContractSchema } from './contractSchemaValidator.js';
import { syncFormToContract } from './contractFormSync.js';

export function attachJsonIoEvents(ctx) {
  const { overlay, baseId, factoryContract, isCustomTarget } = ctx;

  overlay.querySelector('#btnExportJsonFile')?.addEventListener('click', () => {
    syncFormToContract(ctx);
    const curVer = ctx.getActiveVersion();
    const exportCopy = JSON.parse(JSON.stringify(ctx.currentContract));
    exportCopy.schemaVersion = '2.0';
    exportCopy.profileVersion = curVer.versionNumber || '1.0.0';
    const blob = new Blob([JSON.stringify(exportCopy, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${baseId}_${curVer.versionNumber || 'contract'}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    ctx.onToast(`Contract exported: ${a.download}`, 'info');
  });

  const btnImportModal = overlay.querySelector('#btnImportJsonModal');
  const fileImportInput = overlay.querySelector('#fileImportJsonModal');
  if (!btnImportModal || !fileImportInput) return;

  btnImportModal.addEventListener('click', () => fileImportInput.click());
  fileImportInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const imported = JSON.parse(ev.target.result);
        const valErrors = validateContractSchema(imported);
        if (valErrors.length > 0) {
          showModalAlert({ title: 'Invalid JSON Contract Schema', message: 'The imported file violates Schema 2.0:\n\n• ' + valErrors.join('\n• '), type: 'error' });
          return;
        }
        const curVer = ctx.getActiveVersion();
        if (curVer.isDraft) {
          const confirmReplace = await showModalConfirm({
            title: 'Import Contract into Active Draft',
            message: `Do you want to replace current draft (${curVer.versionNumber}) contents with data from "${file.name}"?`,
            type: 'info',
            confirmText: 'Replace in Draft',
            cancelText: 'Cancel'
          });
          if (confirmReplace) {
            ctx.currentContract = imported;
            curVer.contract = imported;
            ContractVersionStore.saveUserVersion(baseId, curVer);
            ctx.onToast('Contract loaded into active draft.', 'success');
            ctx.render();
          }
        } else {
          const newDraftId = `${baseId}_imported_${Date.now()}`;
          ContractVersionStore.saveUserVersion(baseId, {
            id: newDraftId,
            baseProfileId: baseId,
            versionNumber: `${imported.profileVersion || '1.1.0'}-draft`,
            name: `Imported Draft (${file.name})`,
            notes: `Loaded from external file ${file.name}`,
            author: 'User',
            createdAt: new Date().toISOString(),
            isFactory: false,
            isDraft: true,
            isConsolidated: false,
            contract: imported
          });
          ctx.versions = ContractVersionStore.getVersions(baseId, isCustomTarget ? null : factoryContract);
          ctx.activeVersionId = newDraftId;
          ctx.currentContract = imported;
          ctx.onToast(`Contract loaded as working draft (${file.name}).`, 'success');
          ctx.render();
        }
      } catch (err) {
        showModalAlert({ title: 'JSON Parse Error', message: 'Failed to read file:\n' + err.message, type: 'error' });
      }
    };
    reader.readAsText(file);
    fileImportInput.value = '';
  });
}
