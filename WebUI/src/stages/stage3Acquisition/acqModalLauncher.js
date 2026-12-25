import { openTestConfigModal } from '../stage3_params.js';
import {
  createStandardTestConfig,
  createCustomTestConfig,
  getRecommendedPresetForTarget,
  createTestConfigFromPreset,
  generateTestPoints,
  calculatePlanEstimate
} from '../stage3_data.js';
import { t } from '../../locales/i18nHelper.js';

export function handleOpenTestModal(ctx, testModeOrIndex) {
  const { state, suiteQueue } = ctx;
  let targetTest = null;
  let editingIndex = -1;
  let isNew = false;

  if (typeof testModeOrIndex === 'number' && testModeOrIndex >= 0) {
    editingIndex = testModeOrIndex;
    targetTest = suiteQueue[editingIndex];
    isNew = false;
  } else if (testModeOrIndex === 'standard') {
    isNew = true;
    targetTest = createStandardTestConfig(state.selectedTarget);
    if (!targetTest) {
      const rec = getRecommendedPresetForTarget(state.selectedTarget);
      targetTest = createTestConfigFromPreset(rec, state.selectedTarget);
    }
  } else {
    isNew = true;
    targetTest = createCustomTestConfig(state.selectedTarget);
  }

  openTestConfigModal({
    initialConfig: targetTest,
    targetInfo: state.selectedTarget,
    isNewTest: isNew,
    onSave: (savedConfig) => {
      const est = calculatePlanEstimate(savedConfig.controls, savedConfig.burstDurationSec, savedConfig.isManual);
      const totalPts = Math.max(1, est.states);
      savedConfig.totalPoints = totalPts;
      savedConfig.points = generateTestPoints(savedConfig.controls, totalPts);
      savedConfig.status = 'QUEUED';
      savedConfig.id = savedConfig.id || `test_${Date.now()}`;
      savedConfig.badgeText = savedConfig.badgeText || (savedConfig.isStandard ? 'STD' : 'CST');
      savedConfig.title = savedConfig.testName || 'Custom Profile';
      savedConfig.description = `${savedConfig.stimulusType || 'LogFarinaSweep'} battery across ${totalPts} physical parameter states (${est.durationStr})`;
      savedConfig.isExpanded = true;
      savedConfig.isPinned = false;
      savedConfig.isSkipped = false;
      savedConfig.currentRunningPoint = 0;

      if (editingIndex >= 0) {
        if (ctx.activeOperatorModal) {
          ctx.activeOperatorModal.close();
          ctx.activeOperatorModal = null;
        }
        if (ctx.simTimer) {
          clearTimeout(ctx.simTimer);
          ctx.simTimer = null;
        }
        ctx.isSessionRunning = false;
        window.__ABDAudioLab_isSessionRunning__ = false;
        ctx.isPaused = false;

        ctx.suiteQueue[editingIndex] = savedConfig;
        ctx.activeTestIndex = editingIndex;
        window.__ABDAudioLab_activeTestIndex__ = ctx.activeTestIndex;
      } else {
        ctx.suiteQueue.push(savedConfig);
        ctx.activeTestIndex = ctx.suiteQueue.length - 1;
        window.__ABDAudioLab_activeTestIndex__ = ctx.activeTestIndex;
      }

      window.__ABDAudioLab_suiteQueue__ = ctx.suiteQueue;
      ctx.renderFrame();
    }
  });
}

export function buildOperatorStepData(ctx, test, pIdx, isInspect = false) {
  if (!test || !test.points || !test.points[pIdx]) return null;
  const pt = test.points[pIdx];
  const history = test.points.filter((p, i) => i < pIdx && p.status === 'COMPLETED');
  const testIdx = ctx.suiteQueue.findIndex(item => item === test || item.id === test.id);
  const measuredCurve = pt.curve || (window.__ABDAudioLab_measuredCurves__ && window.__ABDAudioLab_measuredCurves__[0]) || null;
  const posStr = (pt.posPct || 0).toFixed(1);
  return {
    testIndex: testIdx >= 0 ? testIdx : ctx.activeTestIndex,
    pointIndex: pIdx,
    testTitle: test.title || test.recipeName || 'Parameter Profile',
    typologyId: test.typologyId || 'pedal_overdrive_distortion',
    currentStep: pIdx + 1,
    totalSteps: test.points.length,
    posPct: typeof pt.posPct === 'number' ? pt.posPct : 50,
    controls: test.controls || [],
    promptMessage: isInspect
      ? t('audiolab.stage4Acquisition.stepPromptInspect', 'Modo Inspección: Punto #{current} de {total} (Posición {pos}%)')
          .replace('{current}', pIdx + 1)
          .replace('{total}', test.points.length)
          .replace('{pos}', posStr)
      : t('audiolab.stage4Acquisition.stepPromptManual', 'Paso #{current} de {total}: Ajusta los controles físicos a las marcas indicadas y pulsa [Espacio] para medir.')
          .replace('{current}', pIdx + 1)
          .replace('{total}', test.points.length),
    historyPoints: history,
    curve: measuredCurve,
    pointsList: test.points.map(p => ({
      index: p.index,
      status: p.status,
      posPct: p.posPct,
      isSelected: !!p.isSelected,
      curve: p.curve
    })),
    telemetry: pt.telemetry || { peakDbfs: -18.2, rmsDbfs: -23.5, snrDb: 98.4 }
  };
}
