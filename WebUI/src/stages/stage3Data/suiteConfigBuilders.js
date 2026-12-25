import { calculatePlanEstimate, generateTestPoints } from './planEstimation.js';
import { getRecipeForTarget } from './targetRecipeStore.js';

export function createDefaultSuite(target) {
  const queue = [];
  if (!target) return queue;
  const primaryConfig = createStandardTestConfig(target);
  if (primaryConfig) {
    const queueItem = buildQueueItemFromConfig(primaryConfig);
    queueItem.id = 'test_1_primary_measurement';
    queueItem.title = `1. ${primaryConfig.testName}`;
    queue.push(queueItem);
  }
  return queue;
}

export function createTestConfigFromPreset(preset, target) {
  const isManual = target ? !!(target.deviceType === 'ANALOGUE_PEDAL' || target.deviceType === 'MANUAL_EURORACK' || target.deviceType === 'MANUAL_SYNTH') : false;
  const controls = (preset.defaultControls || []).map(c => ({
    name: c.name,
    type: c.type || 'Knob',
    steps: c.steps || 4,
    minPct: c.minPct || 0,
    maxPct: c.maxPct || 100
  }));

  return {
    id: `test_${Date.now()}`,
    testName: preset.displayName,
    typologyId: preset.typologyId,
    badgeText: preset.badgeText || 'TEST',
    stimulusType: preset.stimulusType || 'LogFarinaSweep',
    burstDurationSec: preset.burstDurationSec || 1.0,
    captureMode: preset.captureMode || 'FIXED_TIME',
    isManual,
    isStandard: true,
    hardwareImage: target ? target.image : null,
    controls
  };
}

export function buildQueueItemFromConfig(testConfig) {
  const estimate = calculatePlanEstimate(testConfig.controls, testConfig.burstDurationSec, testConfig.isManual);
  const points = generateTestPoints(testConfig.controls, estimate.states);

  return {
    id: testConfig.id || `test_${Date.now()}`,
    badgeText: testConfig.badgeText || 'TEST',
    badgeColor: 'var(--color-accent)',
    title: testConfig.testName || 'Measurement Profile',
    description: `${testConfig.stimulusType || 'LogFarinaSweep'} battery across ${estimate.states} physical parameter states (${estimate.durationStr})`,
    stimulusType: testConfig.stimulusType || 'LogFarinaSweep',
    burstDurationSec: typeof testConfig.burstDurationSec === 'number' ? testConfig.burstDurationSec : 1.0,
    captureMode: testConfig.captureMode || 'FIXED_TIME',
    isPinned: false,
    isSkipped: false,
    isExpanded: true,
    status: 'QUEUED',
    currentRunningPoint: 0,
    totalPoints: estimate.states,
    controls: testConfig.controls || [],
    points,
    isManual: !!testConfig.isManual,
    isStandard: typeof testConfig.isStandard === 'boolean' ? testConfig.isStandard : true,
    hardwareImage: testConfig.hardwareImage || null
  };
}

export function createStandardTestConfig(target) {
  const recipe = getRecipeForTarget(target);
  if (!recipe) return null;

  const controls = recipe.controls.map((c, idx) => ({
    name: c.name,
    type: c.type || 'Knob',
    steps: idx === 0 ? 8 : (idx === 1 ? 4 : 1),
    minPct: c.minPct || 0,
    maxPct: c.maxPct || 100
  }));

  return {
    id: `test_${Date.now()}`,
    testName: recipe.recipeName,
    typologyId: (target && target.category) || 'Standard',
    badgeText: recipe.badgeText || 'STD',
    stimulusType: recipe.stimulusType || 'LogFarinaSweep',
    burstDurationSec: recipe.burstDurationSec || 1.0,
    captureMode: recipe.captureMode || 'FIXED_TIME',
    isManual: !!recipe.isManual,
    isStandard: true,
    hardwareImage: (target && target.image) || recipe.hardwareImage || null,
    controls
  };
}

export function createCustomTestConfig(target) {
  const isManual = target ? !!(target.deviceType === 'ANALOGUE_PEDAL' || target.deviceType === 'MANUAL_EURORACK' || target.deviceType === 'MANUAL_SYNTH') : false;

  return {
    id: `test_${Date.now()}`,
    testName: 'Custom Profile',
    typologyId: 'Custom',
    badgeText: 'CST',
    stimulusType: 'LogFarinaSweep',
    burstDurationSec: 1.0,
    captureMode: 'FIXED_TIME',
    isManual,
    isStandard: false,
    hardwareImage: target ? target.image : null,
    controls: []
  };
}
