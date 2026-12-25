import { FACTORY_BRANDS } from './hardwareCatalog.js';
import { UNLISTED_TYPOLOGIES } from './unlistedTypologies.js';

export function morphAndAdvance(container, clickedEl, siblingSelector, callback) {
  if (!clickedEl) { callback(); return; }
  container.querySelectorAll(siblingSelector).forEach(s => {
    if (s !== clickedEl) s.classList.add('morph-fade-out');
  });
  setTimeout(() => {
    clickedEl.classList.add('morph-expand-header');
    setTimeout(callback, 280);
  }, 200);
}

export function bindSelectionEvents(container, s1, state, renderFn) {
  container.querySelector('#btnUnlockTarget')?.addEventListener('click', () => {
    s1.isTargetLocked = false;
    if (state.selectedTarget) state.selectedTarget.isLocked = false;
    if (s1.candidateTarget) s1.candidateTarget.isLocked = false;
    s1.notifyCandidateChanged(s1.candidateTarget);
    renderFn();
  });

  container.querySelector('#choicePhysical')?.addEventListener('click', (e) => {
    morphAndAdvance(container, e.currentTarget, '.target-type-choice', () => {
      s1.selectedRootType = 'PHYSICAL';
      s1.selectedBrandId = null;
      s1.selectedModelId = null;
      s1.setCandidateTarget(null);
      renderFn();
    });
  });

  container.querySelector('#choiceVst3')?.addEventListener('click', (e) => {
    morphAndAdvance(container, e.currentTarget, '.target-type-choice', () => {
      s1.selectedRootType = 'VST3';
      s1.selectedBrandId = null;
      s1.selectedModelId = null;
      if (state.activePlugin) {
        const cover = s1.resolvePluginCover(state.activePlugin);
        s1.setCandidateTarget({
          id: state.activePlugin.pluginId || 'vst3_plugin',
          name: state.activePlugin.name || state.activePlugin.fileName,
          shortName: state.activePlugin.name || state.activePlugin.fileName,
          category: 'Virtual Audio Plugin',
          deviceType: 'VIRTUAL_PLUGIN',
          image: cover,
          customImage: cover,
          midi: !!state.activePlugin.acceptsMidi,
          isPlugin: true
        });
      } else {
        s1.setCandidateTarget(null);
      }
      renderFn();
    });
  });

  container.querySelector('#btnChangeTargetType')?.addEventListener('click', () => {
    s1.selectedRootType = null;
    s1.selectedBrandId = null;
    s1.selectedModelId = null;
    s1.setCandidateTarget(null);
    renderFn();
  });

  container.querySelector('#btnStage1AutoDetectMidi')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (typeof state.autoDetectHardware === 'function') state.autoDetectHardware();
  });

  const bindViewBtn = (sel, key, lsKey, val) => {
    container.querySelector(sel)?.addEventListener('click', (e) => {
      e.stopPropagation();
      s1[key] = val;
      try { localStorage.setItem(lsKey, val); } catch (_) {}
      renderFn();
    });
  };
  bindViewBtn('#btnViewBrandGrid', 'brandViewMode', 'abdaudiolab_brand_view_mode', 'grid');
  bindViewBtn('#btnViewBrandList', 'brandViewMode', 'abdaudiolab_brand_view_mode', 'list');
  bindViewBtn('#btnViewModelGrid', 'modelViewMode', 'abdaudiolab_model_view_mode', 'grid');
  bindViewBtn('#btnViewModelList', 'modelViewMode', 'abdaudiolab_model_view_mode', 'list');

  container.querySelectorAll('[data-brand]').forEach(card => {
    card.addEventListener('click', (e) => {
      const bId = e.currentTarget.dataset.brand;
      morphAndAdvance(container, e.currentTarget, '.brand-card-item, .brand-list-item', () => {
        s1.selectedBrandId = bId;
        s1.selectedModelId = null;
        s1.unlistedTypologyId = null;
        if (bId === 'unlisted') s1.syncCandidateFromUnlisted();
        else s1.setCandidateTarget(null);
        renderFn();
      });
    });
  });

  container.querySelector('#btnChangeBrand')?.addEventListener('click', () => {
    s1.selectedBrandId = null;
    s1.selectedModelId = null;
    s1.setCandidateTarget(null);
    s1.unlistedTypologyId = null;
    renderFn();
  });

  container.querySelectorAll('[data-model-id]').forEach(card => {
    card.addEventListener('click', (e) => {
      const mId = e.currentTarget.dataset.modelId;
      const brand = FACTORY_BRANDS.find(b => b.id === s1.selectedBrandId);
      const m = brand && brand.models && brand.models.find(mod => mod.id === mId);
      if (m) {
        morphAndAdvance(container, e.currentTarget, '.model-item-card, .model-list-item', () => {
          s1.selectedModelId = m.id;
          s1.setCandidateTarget(m);
          renderFn();
        });
      }
    });
  });

  container.querySelector('#btnConfirmUnlistedModel')?.addEventListener('click', () => {
    s1.syncCandidateFromUnlisted();
    s1.selectedModelId = s1.candidateTarget.id;
    renderFn();
  });

  container.querySelector('#btnChangeModel')?.addEventListener('click', () => {
    s1.selectedModelId = null;
    s1.setCandidateTarget(null);
    renderFn();
  });

  container.querySelector('#txtUnlistedName')?.addEventListener('input', (e) => {
    s1.unlistedCustomName = e.target.value;
    s1.syncCandidateFromUnlisted();
  });

  container.querySelectorAll('[data-typology]').forEach(card => {
    card.addEventListener('click', (e) => {
      const typo = UNLISTED_TYPOLOGIES.find(t => t.id === e.currentTarget.dataset.typology);
      if (typo) {
        morphAndAdvance(container, e.currentTarget, '.hardware-typology-grid .model-item-card', () => {
          s1.unlistedTypologyId = typo.id;
          if (!s1.unlistedCustomName || s1.unlistedCustomName === 'Custom Hardware Device' || s1.unlistedCustomName.startsWith('Custom ')) {
            s1.unlistedCustomName = `Custom ${typo.name}`;
          }
          s1.unlistedHasMidi = (typo.deviceType === 'AUTOMATED_MIDI_CC' || typo.id.includes('synth'));
          s1.syncCandidateFromUnlisted();
          renderFn();
        });
      }
    });
  });

  container.querySelector('#btnChangeTypology')?.addEventListener('click', () => {
    s1.unlistedTypologyId = null;
    s1.setCandidateTarget(null);
    renderFn();
  });
}
