import { getTargetDeviceType, saveUserRecipe } from '../stage3_data.js';
import { showModalAlert, showSoundIdPrompt } from '../../components/SoundIdModal.js';
import { t } from '../../locales/i18nHelper.js';

export function handlePromoteAndModeActions(ctx, action, payload) {
  const { state, suiteQueue, isNativeHost } = ctx;

  if (action === 'promoteToRecipe') {
    const activeTest = suiteQueue[ctx.activeTestIndex] || suiteQueue[1] || suiteQueue[0];
    const defaultName = activeTest ? `${activeTest.title.replace(/^[0-9]+\.\s*/, '')} Recipe` : 'New Measurement Recipe';
    showSoundIdPrompt({
      title: t('audiolab.stage4Acquisition.promotePromptTitle', 'Convertir Batería a Receta Reutilizable'),
      message: t('audiolab.stage4Acquisition.promotePromptMsg', 'Certifica y guarda "{title}" ({points} estados de parámetros) como plantilla de Receta de Medición portátil.\n\nIntroduce un nombre para la nueva plantilla:')
        .replace('{title}', activeTest ? activeTest.title : 'Active Test Battery').replace('{points}', activeTest ? activeTest.totalPoints : 0),
      defaultValue: defaultName, placeholder: 'ej. Lead Tone Distortion Sweep', type: 'info',
      confirmText: t('audiolab.stage4Acquisition.promotePromptBtn', 'Promover a Receta'), cancelText: t('audiolab.dialogs.cancelBtn', 'Cancelar')
    }).then(chosenName => {
      if (!chosenName) return;
      const currentTarget = state.selectedTarget || state.target;
      const targetDeviceType = getTargetDeviceType(currentTarget);
      const isPedalOrDist = targetDeviceType === 'ANALOGUE_PEDAL'
        || (currentTarget?.category || '').toLowerCase().includes('distortion')
        || (currentTarget?.name || '').toLowerCase().includes('distortion')
        || (currentTarget?.name || '').toLowerCase().includes('pedal');
      const defaultCategory = isPedalOrDist
        ? 'DynamicsAndNonLinear'
        : ((currentTarget?.category || '').toLowerCase().includes('filter') ? 'FiltersAndToneShapers' : 'UserRecipes');

      const newRecipe = {
        typologyId: `recipe_user_${Date.now()}`,
        displayName: chosenName,
        badgeText: activeTest ? (activeTest.badgeText || 'USR') : 'USR',
        category: defaultCategory,
        isUserRecipe: true,
        targetId: currentTarget ? (currentTarget.id || '') : '',
        targetName: currentTarget ? (currentTarget.name || currentTarget.shortName || '') : '',
        compatibleDeviceTypes: [targetDeviceType],
        stimulusType: activeTest ? activeTest.stimulusType : 'LogFarinaSweep',
        burstDurationSec: activeTest ? activeTest.burstDurationSec : 1.0,
        captureMode: activeTest ? activeTest.captureMode : 'FIXED_TIME',
        defaultControls: activeTest?.controls ? activeTest.controls.map((c, i) => ({
          id: `ctrl_${i}`, name: c.name, type: c.type || 'Knob', steps: c.steps || 4, minPct: c.minPct || 0, maxPct: c.maxPct || 100
        })) : []
      };
      saveUserRecipe(newRecipe);
      if (isNativeHost) window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'promoteToRecipe', testIndex: ctx.activeTestIndex, recipe: newRecipe });
      window.__ABDAudioLab_selectedObjective__ = newRecipe.typologyId;
      ctx.renderFrame();
      showModalAlert({
        title: t('audiolab.stage4Acquisition.promoteSuccessTitle', 'Plantilla de Receta Promovida'),
        message: t('audiolab.stage4Acquisition.promoteSuccessMsg', 'La receta "{name}" se ha guardado en tus presets del Directorio de Trabajo y se ha registrado en el Catálogo de Recetas.\n\nYa está disponible cada vez que añadas un nuevo ensayo.').replace('{name}', chosenName),
        type: 'success', confirmText: t('audiolab.common.close', 'CERRAR')
      });
    });
    return;
  }

  if (action === 'autoRunAcquisition') {
    const targetIdx = (payload && typeof payload.testIndex === 'number') ? payload.testIndex : ctx.activeTestIndex;
    ctx.handleClassicAction('startAcquisition', { testIndex: targetIdx });
  } else if (action === 'setAcquisitionMode') {
    if (payload && payload.mode) window.__ABDAudioLab_acquisitionMode__ = payload.mode;
    ctx.renderFrame();
  }
}
