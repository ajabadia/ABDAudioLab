import { AUDIOLAB_EN_CORE } from './en/en_core.js';
import { AUDIOLAB_EN_STAGES12 } from './en/en_stages12.js';
import { AUDIOLAB_EN_PREFLIGHT } from './en/en_preflight.js';
import { AUDIOLAB_EN_ACQ_VIEWS } from './en/en_acq_views.js';
import { AUDIOLAB_EN_STAGE5 } from './en/en_stage5.js';
import { AUDIOLAB_EN_COMPARATOR } from './en/en_comparator.js';
import { AUDIOLAB_EN_AI_SETTINGS } from './en/en_ai_settings.js';

export const AUDIOLAB_EN = {
  audiolab: {
    ...AUDIOLAB_EN_CORE,
    ...AUDIOLAB_EN_STAGES12,
    stage3Preflight: AUDIOLAB_EN_PREFLIGHT.stage3Preflight,
    stage4Acquisition: {
      ...AUDIOLAB_EN_PREFLIGHT.stage4AcquisitionBase,
      ...AUDIOLAB_EN_ACQ_VIEWS
    },
    stage5Export: AUDIOLAB_EN_STAGE5,
    comparator: AUDIOLAB_EN_COMPARATOR,
    aiSettings: AUDIOLAB_EN_AI_SETTINGS
  }
};
