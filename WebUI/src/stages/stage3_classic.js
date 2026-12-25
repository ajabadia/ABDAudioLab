/**
 * Stage 3B: Classic / Pro Measurement Workspace
 */

import {
  getRecipeForTarget,
  getCompatibleCategoriesForTarget,
  getCompatiblePresetsForTarget
} from './stage3_data.js';
import { renderClassicWorkspace } from './stage3Classic/classicView.js';
import { bindSplitterAndCardEvents } from './stage3Classic/classicSplitterEvents.js';
import { bindTransportEvents } from './stage3Classic/classicTransportEvents.js';
import { bindQueueAndTabEvents } from './stage3Classic/classicQueueEvents.js';
import { bindObjectiveAndAddEvents } from './stage3Classic/classicObjectiveEvents.js';
import { bindClassicHostEvents } from './stage3Classic/classicHostEvents.js';

export function renderStage3Classic(container, suiteQueue, activeTestIndex, onSuiteUpdated, onActionTriggered, onNavigateToParams, targetInfo, sessionState) {
  const targetDisplayName = targetInfo ? (targetInfo.name || targetInfo.shortName || 'Target Device') : 'Generic Hardware';
  const factoryRecipe = getRecipeForTarget(targetInfo);
  const compatiblePresets = getCompatiblePresetsForTarget(targetInfo);
  const compatibleCategories = getCompatibleCategoriesForTarget(targetInfo);
  const hasStandardOptions = !!factoryRecipe || compatiblePresets.some(p => !p.isUserRecipe);

  const defaultObjective = factoryRecipe ? 'factory_target' : (compatiblePresets.length > 0 ? compatiblePresets[0].typologyId : 'custom_matrix');
  let currentSelectedObjective = window.__ABDAudioLab_selectedObjective__ || defaultObjective;
  const isSelectedObjectiveValid = currentSelectedObjective === 'factory_target'
    || currentSelectedObjective === 'custom_matrix'
    || compatiblePresets.some(p => p.typologyId === currentSelectedObjective);

  if (!isSelectedObjectiveValid) {
    currentSelectedObjective = defaultObjective;
    window.__ABDAudioLab_selectedObjective__ = currentSelectedObjective;
  }

  const ctx = {
    container,
    suiteQueue,
    activeTestIndex,
    onSuiteUpdated,
    onActionTriggered,
    onNavigateToParams,
    targetInfo,
    targetDisplayName,
    factoryRecipe,
    compatiblePresets,
    compatibleCategories,
    hasStandardOptions,
    currentSelectedObjective,
    activeTab: window.__ABDAudioLab_activeTab__ || 'Curve',
    activePalette: 'RetroEmerald',
    selectedPoint: null,
    selectedParamIndex: 0,
    centerSplitMode: window.__ABDAudioLab_centerSplitMode__ || 'Balanced',
    balancedQueueH: typeof window.__ABDAudioLab_queueH__ === 'number' ? window.__ABDAudioLab_queueH__ : 260,
    isDraggingSplitter: false,
    isSessionRunning: sessionState && typeof sessionState.isSessionRunning === 'boolean' ? sessionState.isSessionRunning : false,
    isPaused: sessionState && typeof sessionState.isPaused === 'boolean' ? sessionState.isPaused : false,
    lastMeters: { inDbfs: -96.0, outDbfs: -96.0 },
    lastSpectrum: null,
    lastMeasuredCurves: window.__ABDAudioLab_measuredCurves__ || null,
    notifySuiteUpdate: () => {
      if (typeof onSuiteUpdated === 'function') onSuiteUpdated(ctx.suiteQueue);
    },
    bindAllEvents: () => {
      bindSplitterAndCardEvents(ctx);
      bindTransportEvents(ctx);
      bindQueueAndTabEvents(ctx);
      bindObjectiveAndAddEvents(ctx);
    },
    render: () => {
      renderClassicWorkspace(ctx);
      ctx.bindAllEvents();
    }
  };

  const cleanupFn = bindClassicHostEvents(ctx);
  ctx.render();
  return cleanupFn;
}
