import { UNLISTED_TYPOLOGIES } from './unlistedTypologies.js';

export function applyImportedContract(s1, state, contract, renderFn) {
  if (!contract) return;
  const targetObj = s1.candidateTarget || state.selectedTarget || {};

  if (contract.displayName) {
    targetObj.displayName = contract.displayName;
    if (!contract.name) targetObj.name = contract.displayName;
  }
  if (contract.name) {
    targetObj.name = contract.name;
    targetObj.shortName = contract.shortName || contract.displayName || contract.name;
    s1.unlistedCustomName = contract.name;
  }
  if (contract.id) targetObj.id = contract.id;
  if (contract.description) targetObj.description = contract.description;
  if (contract.category) targetObj.category = contract.category;
  if (contract.brand) targetObj.brand = contract.brand;
  if (contract.brandLogo) targetObj.brandLogo = contract.brandLogo;

  if (contract.deviceType) {
    targetObj.deviceType = contract.deviceType;
    const foundTypo = UNLISTED_TYPOLOGIES.find(t => t.deviceType === contract.deviceType);
    if (foundTypo) s1.unlistedTypologyId = foundTypo.id;
  }
  if (typeof contract.midi !== 'undefined') {
    targetObj.midi = !!contract.midi;
    s1.unlistedHasMidi = !!contract.midi;
  } else if (contract.deviceType) {
    const isAutoMidi = contract.deviceType.startsWith('AUTOMATED_');
    targetObj.midi = isAutoMidi;
    s1.unlistedHasMidi = isAutoMidi;
  }

  if (contract.protocol) targetObj.protocol = contract.protocol;
  if (contract.routingNotes) targetObj.routingNotes = contract.routingNotes;
  if (contract.details) targetObj.details = contract.details;
  if (contract.routingGuide) targetObj.routingGuide = contract.routingGuide;

  if (Array.isArray(contract.cablingSteps) && contract.cablingSteps.length > 0) {
    targetObj.cablingSteps = contract.cablingSteps;
  } else if (contract.routingGuide && Array.isArray(contract.routingGuide.steps) && contract.routingGuide.steps.length > 0) {
    targetObj.cablingSteps = contract.routingGuide.steps;
  }

  if (contract.lifecycle) targetObj.lifecycle = contract.lifecycle;

  if (Array.isArray(contract.controls) && contract.controls.length > 0) {
    targetObj.controls = contract.controls;
  } else if (Array.isArray(contract.functions) && contract.functions.length > 0) {
    const extractedControls = [];
    contract.functions.forEach(fn => {
      if (Array.isArray(fn.controls)) {
        fn.controls.forEach(c => {
          extractedControls.push({ name: c.name || 'Control', type: c.type || 'Knob', defaultVal: typeof c.defaultVal === 'number' ? c.defaultVal : 0.50, unit: c.unit || '%' });
        });
      }
    });
    if (extractedControls.length > 0) targetObj.controls = extractedControls;
  }

  if (contract.parameters && Array.isArray(contract.parameters)) {
    targetObj.parameters = contract.parameters;
  } else if (contract.functions && Array.isArray(contract.functions)) {
    const extracted = [];
    contract.functions.forEach(fn => {
      if (fn.controls && Array.isArray(fn.controls)) {
        fn.controls.forEach(c => {
          extracted.push({
            name: c.name,
            type: c.type || 'Knob',
            controlMethod: c.controlMethod || 'MIDI_CC',
            cc: c.cc,
            nrpn: c.nrpn,
            sysex: c.sysex || c.sysexTemplate,
            minPct: typeof c.minVal === 'number' ? c.minVal * 100 : 0,
            maxPct: typeof c.maxVal === 'number' ? c.maxVal * 100 : 100
          });
        });
      }
    });
    if (extracted.length > 0) targetObj.parameters = extracted;
  }

  if (contract.gallery && Array.isArray(contract.gallery)) targetObj.gallery = contract.gallery;
  const imgPath = contract.modelImage || contract.image;
  if (imgPath) {
    targetObj.image = imgPath;
    targetObj.modelImage = imgPath;
    targetObj.customImage = imgPath;
    s1.unlistedCustomImage = imgPath;
  }

  if (!s1.candidateTarget && !state.selectedTarget) s1.candidateTarget = targetObj;
  if (s1.candidateTarget) {
    Object.assign(s1.candidateTarget, targetObj);
    s1.notifyCandidateChanged(s1.candidateTarget);
  }
  if (state.selectedTarget) {
    Object.assign(state.selectedTarget, targetObj);
    s1.notifyCandidateChanged(state.selectedTarget);
  }
  if (typeof state.showToast === 'function') state.showToast(`Perfil importado: ${targetObj.name}`);
  renderFn();
}
