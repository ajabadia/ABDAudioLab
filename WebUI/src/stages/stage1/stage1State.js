import { ContractVersionStore } from '../../components/ContractInspectorModal.js';
import { getThemeVstImage, getThemeEurorackImage, resolveThemeImage } from './themeImages.js';
import { FACTORY_BRANDS } from './hardwareCatalog.js';
import { UNLISTED_TYPOLOGIES } from './unlistedTypologies.js';

export function createStage1State(state, onUpdate) {
  const s1 = {
    isTargetLocked: !!(state.selectedTarget && state.selectedTarget.isLocked),
    selectedRootType: null,
    selectedBrandId: null,
    selectedModelId: null,
    candidateTarget: state.selectedTarget || null,
    currentTopologyInstance: null,
    brandViewMode: 'grid',
    modelViewMode: 'grid',
    pluginViewMode: 'grid',
    unlistedCustomName: 'Custom Hardware Device',
    unlistedTypologyId: null,
    unlistedHasMidi: false,
    unlistedCustomImage: null
  };

  try {
    s1.brandViewMode = localStorage.getItem('abdaudiolab_brand_view_mode') || 'grid';
    s1.modelViewMode = localStorage.getItem('abdaudiolab_model_view_mode') || 'grid';
    s1.pluginViewMode = localStorage.getItem('abdaudiolab_vst_view_mode') || 'grid';
  } catch (_) {}

  if (state.selectedTarget) {
    if (state.selectedTarget.isPlugin) {
      s1.selectedRootType = 'VST3';
    } else {
      s1.selectedRootType = 'PHYSICAL';
      const foundBrand = FACTORY_BRANDS.find(b => b.models && b.models.some(m => m.id === state.selectedTarget.id));
      if (foundBrand) {
        s1.selectedBrandId = foundBrand.id;
        s1.selectedModelId = state.selectedTarget.id;
      } else {
        s1.selectedBrandId = 'unlisted';
        s1.selectedModelId = state.selectedTarget.id;
        s1.unlistedCustomName = state.selectedTarget.name || 'Custom Hardware Device';
        const foundTypo = UNLISTED_TYPOLOGIES.find(t => t.deviceType === state.selectedTarget.deviceType);
        if (foundTypo) s1.unlistedTypologyId = foundTypo.id;
      }
    }
  }

  s1.notifyCandidateChanged = (target) => {
    if (typeof onUpdate === 'function') {
      onUpdate('targetCandidateChanged', target);
    }
  };

  s1.setCandidateTarget = (target) => {
    s1.candidateTarget = target;
    if (s1.candidateTarget) s1.candidateTarget.isLocked = false;
    state.selectedTarget = s1.candidateTarget;
    window.__ABDAudioLab_suiteQueue__ = null;
    window.__ABDAudioLab_suiteTargetId__ = target ? target.id : null;
    window.__ABDAudioLab_activeTestIndex__ = 1;
    window.__ABDAudioLab_selectedObjective__ = null;
    s1.notifyCandidateChanged(s1.candidateTarget);
  };

  s1.syncCandidateFromUnlisted = () => {
    const typo = UNLISTED_TYPOLOGIES.find(t => t.id === s1.unlistedTypologyId) || UNLISTED_TYPOLOGIES[0];
    const cleanName = (s1.unlistedCustomName || typo.name || 'custom_device').trim();
    const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    s1.candidateTarget = {
      id: `custom_${slug || typo.id || 'hardware'}`,
      name: s1.unlistedCustomName || typo.name,
      shortName: s1.unlistedCustomName || typo.name,
      category: typo.name,
      deviceType: typo.deviceType,
      image: s1.unlistedCustomImage || (typo.id === 'modular' ? getThemeEurorackImage() : resolveThemeImage(typo.image)),
      midi: s1.unlistedHasMidi,
      protocol: s1.unlistedHasMidi ? 'MIDI CC Channel 1 Automation' : 'Manual Potentiometer / Physical Sweep',
      routingNotes: 'DAC Out 1 -> Audio In -> Output -> ADC In 1',
      details: typo.details,
      isCustom: true
    };
    state.selectedTarget = s1.candidateTarget;
    s1.notifyCandidateChanged(s1.candidateTarget);
  };

  s1.resolvePluginCover = (p) => {
    if (!p) return resolveThemeImage(getThemeVstImage());
    const isGeneric = (src) => !src || src.includes('generic-vst3') || src.includes('vst3_');
    if (p.snapshotUrl && !isGeneric(p.snapshotUrl)) return p.snapshotUrl;
    if (p.image && !isGeneric(p.image)) return resolveThemeImage(p.image);
    if (p.customImage && !isGeneric(p.customImage)) return resolveThemeImage(p.customImage);

    try {
      const coversStr = localStorage.getItem('abdaudiolab_vst_covers');
      if (coversStr) {
        const covers = JSON.parse(coversStr);
        for (const k of [p.name, p.fileName, p.fileOrIdentifier, String(p.uniqueId || p.pluginId || '')]) {
          if (k && covers[k] && !isGeneric(covers[k])) return covers[k];
        }
      }
    } catch (_) {}

    if (Array.isArray(state.availablePlugins)) {
      const match = state.availablePlugins.find(item =>
        (item.name && p.name && item.name.toLowerCase() === p.name.toLowerCase()) ||
        (item.uniqueId && p.uniqueId && String(item.uniqueId) === String(p.uniqueId)) ||
        (item.fileOrIdentifier && p.fileOrIdentifier && item.fileOrIdentifier.toLowerCase() === p.fileOrIdentifier.toLowerCase())
      );
      if (match && match.snapshotUrl && !isGeneric(match.snapshotUrl)) return match.snapshotUrl;
    }

    if (s1.candidateTarget?.isPlugin && s1.candidateTarget.image && !isGeneric(s1.candidateTarget.image)) {
      return resolveThemeImage(s1.candidateTarget.image);
    }
    if (state.selectedTarget?.isPlugin && state.selectedTarget.image && !isGeneric(state.selectedTarget.image)) {
      return resolveThemeImage(state.selectedTarget.image);
    }
    return resolveThemeImage(getThemeVstImage());
  };

  return s1;
}

export function getTargetVersionBadge(targetObj) {
  if (!targetObj) return { text: '1.0.0', badgeClass: 'badge-outline' };
  const baseId = targetObj.id || 'custom_device';
  const isCustom = baseId.startsWith('custom_') || !!targetObj.isCustom;
  let factoryBase = null;
  if (!isCustom) {
    for (const b of FACTORY_BRANDS) {
      if (b.models) {
        const match = b.models.find(m => m.id === targetObj.id || (m.name && m.name === targetObj.name));
        if (match) { factoryBase = match; break; }
      }
    }
  }
  const versions = ContractVersionStore.getVersions(baseId, isCustom ? null : (factoryBase || targetObj));
  const activeDraft = ContractVersionStore.getActiveDraft(baseId, isCustom ? null : (factoryBase || targetObj));
  if (activeDraft) return { text: `${activeDraft.versionNumber} [Draft]`, badgeClass: 'badge-warning' };
  const latest = versions[versions.length - 1];
  if (latest && latest.isFactory && !isCustom) return { text: `${latest.versionNumber} [Factory]`, badgeClass: 'badge-success' };
  if (latest && latest.isConsolidated) return { text: `${latest.versionNumber} [Consolidated]`, badgeClass: 'badge-accent' };
  return { text: `${latest?.versionNumber || '1.0.0'} [Custom]`, badgeClass: 'badge-outline' };
}
