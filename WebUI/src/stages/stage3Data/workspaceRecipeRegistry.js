import { saveUserRecipe } from './masterPresetsStore.js';

export function registerWorkspaceRecipes(recipes) {
  if (!Array.isArray(recipes)) return;
  const targetKindMap = {
    Plugin: ['VIRTUAL_PLUGIN'],
    InternalSynth: ['MOCK_DSP'],
    HardwareMidiOutboard: ['AUTOMATED_MIDI_CC', 'AUTOMATED_NRPN', 'AUTOMATED_SYSEX', 'ANALOGUE_SYNTH', 'DIGITAL_SYNTH'],
    ModularDut: ['MANUAL_EURORACK', 'ANALOGUE_PEDAL', 'MANUAL_SYNTH'],
    SyntheticFixture: ['MOCK_DSP']
  };

  recipes.forEach(r => {
    if (!r) return;
    const typologyId = r.typologyId || r.recipeId || (r.displayName ? `recipe_${r.displayName.toLowerCase().replace(/[^a-z0-9]/g, '_')}` : `recipe_${Date.now()}`);
    let autoCompat = Array.isArray(r.compatibleDeviceTypes) && r.compatibleDeviceTypes.length > 0 ? r.compatibleDeviceTypes : null;
    if (!autoCompat && Array.isArray(r.targetConstraints?.targetKinds) && r.targetConstraints.targetKinds.length > 0) {
      const mapped = new Set();
      r.targetConstraints.targetKinds.forEach(k => {
        (targetKindMap[k] || []).forEach(dt => mapped.add(dt));
      });
      if (mapped.size > 0) autoCompat = Array.from(mapped);
    }
    if (!autoCompat) autoCompat = ['ALL'];

    let derivedControls = Array.isArray(r.defaultControls) && r.defaultControls.length > 0
      ? r.defaultControls
      : (Array.isArray(r.controls) && r.controls.length > 0 ? r.controls : []);

    if (derivedControls.length === 0 && Array.isArray(r.measurement?.points) && r.measurement.points.length > 0) {
      const grouped = new Map();
      r.measurement.points.forEach(pt => {
        if (!pt || !pt.parameter) return;
        const pName = String(pt.parameter);
        if (!grouped.has(pName)) grouped.set(pName, []);
        if (typeof pt.normalizedValue === 'number') {
          grouped.get(pName).push(pt.normalizedValue);
        }
      });
      derivedControls = Array.from(grouped.entries()).map(([pName, vals]) => ({
        id: pName,
        name: pName,
        type: 'Knob',
        steps: Math.max(1, vals.length),
        minPct: vals.length > 0 ? Math.round(Math.min(...vals) * 100) : 0,
        maxPct: vals.length > 0 ? Math.round(Math.max(...vals) * 100) : 100
      }));
    }

    const assistanceLevel = r.assistanceLevel || 'Configurable';
    const defaultBadge = assistanceLevel === 'Quick' ? 'QCK' : (assistanceLevel === 'Advanced' ? 'ADV' : 'REC');

    saveUserRecipe({
      typologyId,
      displayName: r.displayName || r.recipeName || typologyId,
      badgeText: r.badgeText || defaultBadge,
      category: r.category || 'UserRecipes',
      isUserRecipe: true,
      assistanceLevel,
      analysisPolicy: r.measurement?.analysisPolicy || 'CanonicalV1',
      calibrationPolicy: r.measurement?.calibrationPolicy || 'Optional',
      evaluationPolicy: r.evaluationPolicy || null,
      stimulusType: r.stimulusType || 'LogFarinaSweep',
      burstDurationSec: typeof r.burstDurationSec === 'number' ? r.burstDurationSec : 1.0,
      captureMode: r.captureMode || 'FIXED_TIME',
      targetId: r.targetId || '',
      targetName: r.targetName || '',
      compatibleDeviceTypes: autoCompat,
      defaultControls: derivedControls
    });
  });
}
