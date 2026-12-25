import { openContractInspectorModal } from '../../components/ContractInspectorModal.js';
import { FACTORY_BRANDS } from './hardwareCatalog.js';
import { applyImportedContract } from './contractImport.js';

export function bindContractAndLockEvents(container, s1, state, onUpdate, renderFn) {
  const openInspector = (targetObj) => {
    if (!targetObj) {
      if (typeof state.showToast === 'function') state.showToast('Please select or configure a hardware target first');
      return;
    }
    const isCustom = targetObj.id?.startsWith('custom_') || !!targetObj.isCustom;
    let factoryBase = null;
    if (!isCustom) {
      for (const b of FACTORY_BRANDS) {
        const match = b.models?.find(m => m.id === targetObj.id || (m.name && m.name === targetObj.name));
        if (match) { factoryBase = match; break; }
      }
    }
    openContractInspectorModal({
      target: targetObj,
      factoryContract: isCustom ? null : factoryBase,
      onApply: (updated) => applyImportedContract(s1, state, updated, renderFn),
      onToast: (msg) => { if (typeof state.showToast === 'function') state.showToast(msg); }
    });
  };

  container.querySelector('#btnInspectContractLocked')?.addEventListener('click', () => openInspector(state.selectedTarget || s1.candidateTarget));
  container.querySelector('#btnInspectContractCandidate')?.addEventListener('click', () => openInspector(s1.candidateTarget || state.selectedTarget));
  container.querySelector('#btnInspectContractUnlisted')?.addEventListener('click', () => {
    if (!s1.candidateTarget) s1.syncCandidateFromUnlisted();
    openInspector(s1.candidateTarget);
  });
  container.querySelector('#btnOpenContractQuickSummary')?.addEventListener('click', () => {
    if (!s1.candidateTarget) s1.syncCandidateFromUnlisted();
    openInspector(s1.candidateTarget);
  });

  container.querySelector('#btnSaveSession')?.addEventListener('click', () => {
    if (typeof state.saveSession === 'function') state.saveSession();
    else if (typeof onUpdate === 'function') onUpdate('saveSession');
  });
  container.querySelector('#btnSaveSessionAs')?.addEventListener('click', () => {
    if (typeof state.saveSessionAs === 'function') state.saveSessionAs();
    else if (typeof onUpdate === 'function') onUpdate('saveSessionAs');
  });

  container.querySelector('#btnConfirmAndLock')?.addEventListener('click', () => {
    if (!s1.candidateTarget) return;
    if (s1.candidateTarget.isPlugin) {
      const cover = s1.resolvePluginCover(s1.candidateTarget);
      if (cover && !cover.includes('generic-vst3') && !cover.includes('vst3_')) {
        s1.candidateTarget.image = cover;
        s1.candidateTarget.customImage = cover;
      }
    }
    s1.candidateTarget.isLocked = true;
    s1.isTargetLocked = true;
    state.selectedTarget = s1.candidateTarget;
    window.__ABDAudioLab_suiteQueue__ = null;
    window.__ABDAudioLab_activeTestIndex__ = 0;
    if (typeof onUpdate === 'function') onUpdate('targetSelected', s1.candidateTarget);
    renderFn();
  });
}
