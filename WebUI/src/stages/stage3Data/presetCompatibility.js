import { CONTRACT_FAMILIES, PRESET_CATEGORIES } from './constants.js';
import { MASTER_PRESETS } from './masterPresetsStore.js';

export function getTargetFamily(target) {
  if (!target) return null;
  const tid = (target.id || '').toLowerCase().replace(/-/g, '_');
  const tname = (target.name || target.shortName || '').toLowerCase();

  for (const famKey of Object.keys(CONTRACT_FAMILIES)) {
    const fam = CONTRACT_FAMILIES[famKey];
    if (fam.models.some(m => tid === m || tid.includes(m) || m.includes(tid))) {
      return fam.id;
    }
    if (tname && fam.models.some(m => tname.includes(m))) {
      return fam.id;
    }
  }
  return null;
}

export function getTargetDeviceType(target) {
  if (!target) return 'UNKNOWN';
  if (target.deviceType) return target.deviceType;
  if (target.isPlugin) return 'VIRTUAL_PLUGIN';
  const cat = `${target.category || ''} ${target.name || ''}`.toLowerCase();
  if (cat.includes('pedal') || cat.includes('distortion') || cat.includes('overdrive')) return 'ANALOGUE_PEDAL';
  if (cat.includes('eurorack') || cat.includes('modular')) return 'MANUAL_EURORACK';
  if (cat.includes('synth')) return 'ANALOGUE_SYNTH';
  if (cat.includes('rack') || cat.includes('outboard')) return 'STUDIO_OUTBOARD';
  if (cat.includes('preamp')) return 'PREAMP';
  return 'GENERIC_HARDWARE';
}

export function getCompatiblePresetsForTarget(target) {
  if (!target) return MASTER_PRESETS;
  const targetFamily = getTargetFamily(target);
  const deviceType = getTargetDeviceType(target);
  const isPedal = deviceType === 'ANALOGUE_PEDAL' || (target.category && target.category.toLowerCase().includes('pedal')) || (target.name && target.name.toLowerCase().includes('pedal'));
  const isSynth = deviceType === 'ANALOGUE_SYNTH' || deviceType === 'DIGITAL_SYNTH' || deviceType === 'MANUAL_SYNTH' || (target.category && target.category.toLowerCase().includes('synth'));
  const tId = (target.id || '').toLowerCase().replace(/[-_\s]/g, '');
  const tName = (target.name || target.shortName || '').toLowerCase().replace(/[-_\s]/g, '');

  return MASTER_PRESETS.filter(preset => {
    if (preset.isUserRecipe || preset.isUserPreset || preset.category === 'UserRecipes') {
      return isUserPresetCompatible(preset, { tId, tName, isPedal, isSynth });
    }
    if (preset.contractFamily) return targetFamily === preset.contractFamily;
    if (isPedal) {
      if (preset.compatibleDeviceTypes && !preset.compatibleDeviceTypes.includes('ANALOGUE_PEDAL')) return false;
      return preset.category === 'DynamicsAndNonLinear' || preset.typologyId === 'eq_parametric_graphic';
    }
    if (preset.compatibleDeviceTypes && preset.compatibleDeviceTypes.length > 0) {
      if (!preset.compatibleDeviceTypes.includes(deviceType) && !preset.compatibleDeviceTypes.includes('ALL')) return false;
    }
    if ((target.isPlugin || deviceType === 'VIRTUAL_PLUGIN') && !preset.isUserRecipe && !preset.isUserPreset) {
      if (!targetFamily || preset.contractFamily !== targetFamily) return false;
    }
    return true;
  });
}

function isUserPresetCompatible(preset, { tId, tName, isPedal, isSynth }) {
  const pTid = (preset.targetId || '').toLowerCase().replace(/[-_\s]/g, '');
  const pTname = (preset.targetName || '').toLowerCase().replace(/[-_\s]/g, '');
  const pDisplayName = (preset.displayName || preset.recipeName || preset.typologyId || '').toLowerCase();

  if (pTid || pTname) {
    const matchesId = pTid && (pTid === tId || tId.includes(pTid) || pTid.includes(tId));
    const matchesName = pTname && (pTname === tName || tName.includes(pTname) || pTname.includes(tName));
    return Boolean(matchesId || matchesName);
  }

  const hardwareKeywords = [
    { key: 'juno', matches: tId.includes('juno') || tName.includes('juno') },
    { key: 'dx7', matches: tId.includes('dx7') || tName.includes('dx7') },
    { key: 'ms2000', matches: tId.includes('ms2000') || tName.includes('ms2000') },
    { key: 'microkorg', matches: tId.includes('microkorg') || tName.includes('microkorg') },
    { key: 'pro800', matches: tId.includes('pro800') || tName.includes('pro800') },
    { key: 'deepmind', matches: tId.includes('deepmind') || tName.includes('deepmind') },
    { key: 'cz', matches: tId.includes('cz') || tName.includes('cz') },
    { key: 'ds1', matches: tId.includes('ds1') || tName.includes('ds1') },
    { key: 'distortion', matches: isPedal || tName.includes('distortion') },
    { key: 'overdrive', matches: isPedal || tName.includes('overdrive') }
  ];
  for (const hw of hardwareKeywords) {
    if (pDisplayName.includes(hw.key) && !hw.matches) return false;
  }
  if (isPedal) {
    if (pDisplayName.includes('vcf') || pDisplayName.includes('synth') || pDisplayName.includes('osc') || pDisplayName.includes('dco') || pDisplayName.includes('env') || pDisplayName.includes('lfo')) {
      if (!pDisplayName.includes('distortion') && !pDisplayName.includes('overdrive') && !pDisplayName.includes('pedal')) return false;
    }
    if (preset.category === 'FiltersAndToneShapers' && !preset.typologyId?.includes('eq')) return false;
    if (preset.category === 'ModulatorsAndEnvelopes' || preset.category === 'CasioCZ' || preset.category === 'EurorackAiraSubmodules') return false;
    if (preset.compatibleDeviceTypes && !preset.compatibleDeviceTypes.includes('ANALOGUE_PEDAL')) return false;
  }
  if (isSynth && preset.category === 'DynamicsAndNonLinear' && pDisplayName.includes('guitar pedal')) return false;
  return true;
}

export function getCompatibleCategoriesForTarget(target) {
  const compatiblePresets = getCompatiblePresetsForTarget(target);
  const activeCategoryIds = new Set(compatiblePresets.map(p => p.category));
  return PRESET_CATEGORIES.filter(cat => activeCategoryIds.has(cat.id));
}

export function isAnalogueAudioDevice(target) {
  if (!target) return false;
  if (target.isPlugin || target.midi) return false;
  const devType = getTargetDeviceType(target);
  if (devType === 'ANALOGUE_PEDAL' || devType === 'PREAMP' || devType === 'STUDIO_OUTBOARD' || devType === 'MANUAL_EURORACK') {
    return true;
  }
  const cat = `${target.category || ''} ${target.name || ''} ${target.shortName || ''}`.toLowerCase();
  return cat.includes('pedal') || cat.includes('distortion') || cat.includes('overdrive') || cat.includes('preamp') || cat.includes('outboard');
}

export function getRecommendedPresetForTarget(target) {
  if (!target) return MASTER_PRESETS[0];
  const cat = `${target.category || ''} ${target.name || ''} ${target.shortName || ''} ${target.deviceType || ''}`.toLowerCase();
  if (cat.includes('pedal') || cat.includes('distortion') || cat.includes('overdrive') || cat.includes('fuzz') || cat.includes('drive')) {
    return MASTER_PRESETS.find(p => p.typologyId === 'pedal_overdrive_distortion') || MASTER_PRESETS[0];
  }
  if (cat.includes('eq') || cat.includes('equalizer')) {
    return MASTER_PRESETS.find(p => p.typologyId === 'eq_parametric_graphic') || MASTER_PRESETS[0];
  }
  if (cat.includes('compressor') || cat.includes('limiter') || cat.includes('dynamics') || cat.includes('gate')) {
    return MASTER_PRESETS.find(p => p.typologyId === 'compressor_limiter_gate') || MASTER_PRESETS[0];
  }
  if (cat.includes('modular') || cat.includes('eurorack') || cat.includes('aira')) {
    return MASTER_PRESETS.find(p => p.typologyId === 'aira_01_ladder_lpf') || MASTER_PRESETS[0];
  }
  if (cat.includes('vca') || cat.includes('attenu')) {
    return MASTER_PRESETS.find(p => p.typologyId === 'vca_attenuverter') || MASTER_PRESETS[0];
  }
  if (cat.includes('tape') || cat.includes('saturat')) {
    return MASTER_PRESETS.find(p => p.typologyId === 'analog_tape_saturation') || MASTER_PRESETS[0];
  }
  if (cat.includes('cz') || cat.includes('casio')) {
    return MASTER_PRESETS.find(p => p.typologyId === 'cz_dcw_waveshaping') || MASTER_PRESETS[0];
  }
  return MASTER_PRESETS.find(p => p.typologyId === 'vcf_ladder_ota_svf') || MASTER_PRESETS[0];
}
