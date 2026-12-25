import { CONTRACT_FAMILIES } from './constants.js';
import { getTargetFamily } from './presetCompatibility.js';
import { TARGET_RECIPES_PART1 } from './targetRecipesPart1.js';
import { TARGET_RECIPES_PART2 } from './targetRecipesPart2.js';

export const TARGET_RECIPES = {
  ...TARGET_RECIPES_PART1,
  ...TARGET_RECIPES_PART2
};

export function hasStandardRecipe(target) {
  if (!target || target.isUnlisted) return false;
  return !!getRecipeForTarget(target);
}

export function getRecipeForTarget(target) {
  if (!target) return null;
  const tid = target.id || '';
  const normTid = tid.toLowerCase().replace(/-/g, '_');

  if (TARGET_RECIPES[tid]) return TARGET_RECIPES[tid];
  if (TARGET_RECIPES[normTid]) return TARGET_RECIPES[normTid];

  const famId = getTargetFamily(target);
  if (famId && CONTRACT_FAMILIES[famId]) {
    for (const modelKey of CONTRACT_FAMILIES[famId].models) {
      const normKey = modelKey.toLowerCase().replace(/-/g, '_');
      if (TARGET_RECIPES[normKey]) {
        return {
          ...TARGET_RECIPES[normKey],
          hardwareName: target.name || target.shortName || TARGET_RECIPES[normKey].hardwareName,
          hardwareImage: target.image || TARGET_RECIPES[normKey].hardwareImage
        };
      }
    }
  }

  if (!target.isUnlisted && !target.isPlugin && (target.deviceType || (Array.isArray(target.controls) && target.controls.length > 0))) {
    const devType = target.deviceType || 'AUTOMATED_MIDI_CC';
    const isManual = devType === 'ANALOGUE_PEDAL' || devType === 'MANUAL_EURORACK' || devType === 'MANUAL_SYNTH' || devType === 'MANUAL_PROMPT';
    const ctrls = Array.isArray(target.controls) && target.controls.length > 0
      ? target.controls.slice(0, 6).map((c, idx) => ({
          name: c.name || `Control ${idx + 1}`,
          type: c.type || 'Knob',
          minPct: 0,
          maxPct: 100,
          defaultSteps: idx === 0 ? 8 : (idx === 1 ? 4 : 1)
        }))
      : [{ name: 'Primary Parameter', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 8 }];
    return {
      targetId: normTid || tid,
      hardwareImage: target.image || '',
      hardwareName: target.name || target.shortName || tid,
      recipeName: `${target.name || tid} (Contract Standard Profile)`,
      badgeText: (target.shortName || target.name || tid).slice(0, 6).toUpperCase(),
      stimulusType: target.midi ? 'MidiNoteSweep' : 'LogFarinaSweep',
      burstDurationSec: 1.0,
      captureMode: 'FIXED_TIME',
      isManual,
      controls: ctrls
    };
  }

  return null;
}

export function registerDynamicContractRecipes(contracts) {
  if (!Array.isArray(contracts)) return;
  const stimMap = {
    LOG_SINE_SWEEP: 'LogFarinaSweep',
    GATE_PULSE: 'Impulse',
    SILENT_CAPTURE: 'SilenceFloor',
    MULTILEVEL_RAMP: 'LevelRamp',
    MULTI_CYCLE_MODULATION: 'LogFarinaSweep',
    MIDI_NOTE_SWEEP: 'MidiNoteSweep'
  };

  for (const c of contracts) {
    if (!c || !c.id) continue;
    const normId = String(c.id).toLowerCase().replace(/-/g, '_');
    if (TARGET_RECIPES[normId] || TARGET_RECIPES[c.id]) continue;

    const firstFn = Array.isArray(c.functions) && c.functions.length > 0 ? c.functions[0] : null;
    const allControls = [];
    if (Array.isArray(c.functions)) {
      for (const fn of c.functions) {
        if (Array.isArray(fn.controls)) {
          for (const ctrl of fn.controls) {
            if (ctrl && ctrl.name && !allControls.some(x => x.name === ctrl.name)) {
              allControls.push(ctrl);
            }
          }
        }
      }
    }

    const devType = c.deviceType || 'AUTOMATED_MIDI_CC';
    const isManual = devType === 'ANALOGUE_PEDAL' || devType === 'MANUAL_EURORACK' || devType === 'MANUAL_SYNTH' || devType === 'MANUAL_PROMPT';
    const stim = firstFn && firstFn.suggestedStimulus
      ? (stimMap[firstFn.suggestedStimulus] || (c.midi ? 'MidiNoteSweep' : 'LogFarinaSweep'))
      : (c.midi ? 'MidiNoteSweep' : 'LogFarinaSweep');

    TARGET_RECIPES[normId] = {
      targetId: normId,
      hardwareImage: c.modelImage || '',
      hardwareName: c.displayName || c.id,
      recipeName: `${c.displayName || c.id}${firstFn && firstFn.name ? ` (${firstFn.name})` : ''}`,
      badgeText: String(c.model || c.displayName || c.id).replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase() || 'HW',
      stimulusType: stim,
      burstDurationSec: (firstFn && Number(firstFn.defaultBurstDurationSec)) || 1.0,
      captureMode: (firstFn && firstFn.captureMode) || 'FIXED_TIME',
      isManual,
      controls: (allControls.length > 0 ? allControls.slice(0, 6) : [{ name: 'Primary Parameter', type: 'Knob' }]).map((ctrl, idx) => ({
        name: ctrl.name,
        type: ctrl.type || 'Knob',
        minPct: 0,
        maxPct: 100,
        defaultSteps: idx === 0 ? 8 : (idx === 1 ? 4 : 1)
      }))
    };
  }
}
