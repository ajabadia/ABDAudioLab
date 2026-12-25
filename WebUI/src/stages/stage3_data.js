/**
 * Stage 3 Data Models, Preset Catalogs and Estimation Engine
 * Canonical mirror of C++ backend:
 * - src/core/AutoTestPresetEngine.cpp
 * - src/gui/TestConfiguration.h
 * - src/gui/suite/SuiteDataModels.h
 */

export {
  STIMULUS_TYPES,
  DURATION_PRESETS,
  RESOLUTION_PRESETS,
  CONTRACT_FAMILIES,
  PRESET_CATEGORIES,
  STORAGE_KEY_USER_RECIPES,
  MAX_MATRIX_POINTS
} from './stage3Data/constants.js';

export {
  MASTER_PRESETS,
  loadUserRecipesFromStorage,
  saveUserRecipe
} from './stage3Data/masterPresetsStore.js';

export { registerWorkspaceRecipes } from './stage3Data/workspaceRecipeRegistry.js';

export {
  getTargetFamily,
  getTargetDeviceType,
  getCompatiblePresetsForTarget,
  getCompatibleCategoriesForTarget,
  isAnalogueAudioDevice,
  getRecommendedPresetForTarget
} from './stage3Data/presetCompatibility.js';

export {
  TARGET_RECIPES,
  hasStandardRecipe,
  getRecipeForTarget,
  registerDynamicContractRecipes
} from './stage3Data/targetRecipeStore.js';

export {
  calculatePlanEstimate,
  generateTestPoints
} from './stage3Data/planEstimation.js';

export {
  createDefaultSuite,
  createTestConfigFromPreset,
  buildQueueItemFromConfig,
  createStandardTestConfig,
  createCustomTestConfig
} from './stage3Data/suiteConfigBuilders.js';
