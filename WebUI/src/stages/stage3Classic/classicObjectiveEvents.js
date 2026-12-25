import {
  createStandardTestConfig,
  createTestConfigFromPreset,
  buildQueueItemFromConfig,
  registerWorkspaceRecipes,
  MASTER_PRESETS
} from '../stage3_data.js';

export function bindObjectiveAndAddEvents(ctx) {
  const { container, suiteQueue, targetInfo, compatiblePresets, onNavigateToParams } = ctx;

  const selObj = container.querySelector('#selMeasurementObjective');
  if (selObj) {
    selObj.addEventListener('change', (e) => {
      ctx.currentSelectedObjective = e.target.value;
      window.__ABDAudioLab_selectedObjective__ = ctx.currentSelectedObjective;
    });
  }

  const resolveObjectiveConfig = () => {
    const val = selObj ? selObj.value : ctx.currentSelectedObjective;
    if (val === 'factory_target') return createStandardTestConfig(targetInfo);
    if (val === 'custom_matrix') {
      onNavigateToParams?.('custom');
      return null;
    }
    const preset = compatiblePresets.find(p => p.typologyId === val) || MASTER_PRESETS.find(p => p.typologyId === val);
    return preset ? createTestConfigFromPreset(preset, targetInfo) : null;
  };

  container.querySelector('#btnLoadSelectedObjective')?.addEventListener('click', () => {
    const testConfig = resolveObjectiveConfig();
    if (!testConfig) return;
    const newItem = buildQueueItemFromConfig(testConfig);
    newItem.title = `1. ${testConfig.testName}`;
    newItem.id = 'test_1_primary_measurement';

    if (suiteQueue.length > 0) suiteQueue[0] = newItem;
    else suiteQueue.push(newItem);
    ctx.activeTestIndex = 0;
    window.__ABDAudioLab_activeTestIndex__ = ctx.activeTestIndex;
    ctx.notifySuiteUpdate();
    ctx.render();
  });

  container.querySelector('#btnAddObjectiveToQueue')?.addEventListener('click', () => {
    const testConfig = resolveObjectiveConfig();
    if (!testConfig) return;
    const newItem = buildQueueItemFromConfig(testConfig);
    newItem.title = `${suiteQueue.length}. ${testConfig.testName}`;
    newItem.id = `test_${Date.now()}`;

    suiteQueue.push(newItem);
    ctx.activeTestIndex = suiteQueue.length - 1;
    window.__ABDAudioLab_activeTestIndex__ = ctx.activeTestIndex;
    ctx.notifySuiteUpdate();
    ctx.render();
  });

  const btnImportRecipe = container.querySelector('#btnImportRecipeJson');
  const fileImportRecipe = container.querySelector('#fileImportRecipeJson');
  if (btnImportRecipe && fileImportRecipe) {
    btnImportRecipe.addEventListener('click', () => fileImportRecipe.click());
    fileImportRecipe.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        let recipeObj = null;
        if (parsed && typeof parsed === 'object' && Array.isArray(parsed.measurement?.points)) {
          recipeObj = parsed;
        } else if (parsed && typeof parsed === 'object' && Array.isArray(parsed.takes) && parsed.takes.length > 0) {
          recipeObj = {
            schemaVersion: '1.0',
            kind: 'abd.measurement-recipe',
            recipeId: `imported_${Date.now()}`,
            displayName: file.name.replace(/\.json$/i, ''),
            description: parsed.description || 'Imported CLI campaign recipe',
            compatibleDeviceTypes: ['ALL'],
            measurement: {
              points: parsed.takes.map((tk, idx) => ({
                parameter: tk.parameter || tk.id || `take_${idx + 1}`,
                normalizedValue: typeof tk.normalizedValue === 'number'
                  ? tk.normalizedValue
                  : (parsed.takes.length > 1 ? idx / (parsed.takes.length - 1) : 0.5)
              }))
            }
          };
        }
        if (!recipeObj) return;
        const typologyId = recipeObj.typologyId || recipeObj.recipeId || `recipe_${Date.now()}`;
        recipeObj.typologyId = typologyId;
        registerWorkspaceRecipes([recipeObj]);
        ctx.currentSelectedObjective = typologyId;
        window.__ABDAudioLab_selectedObjective__ = typologyId;
        const importedPreset = MASTER_PRESETS.find(p => p.typologyId === typologyId);
        if (importedPreset) {
          const testConfig = createTestConfigFromPreset(importedPreset, targetInfo);
          if (testConfig) {
            const newItem = buildQueueItemFromConfig(testConfig);
            newItem.title = `1. ${testConfig.testName}`;
            newItem.id = 'test_1_primary_measurement';
            if (suiteQueue.length > 0) suiteQueue[0] = newItem;
            else suiteQueue.push(newItem);
            ctx.activeTestIndex = 0;
            window.__ABDAudioLab_activeTestIndex__ = 0;
            ctx.notifySuiteUpdate();
          }
        }
        ctx.render();
      } catch (err) {
        console.warn('[Stage3] Error importing recipe JSON:', err);
      }
    });
  }

  container.querySelector('#btnAddStandardTest')?.addEventListener('click', () => {
    onNavigateToParams?.('standard');
  });
  container.querySelector('#btnAddCustomTest')?.addEventListener('click', () => {
    onNavigateToParams?.('custom');
  });
}
