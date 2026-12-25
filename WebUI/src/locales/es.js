import { AUDIOLAB_ES_CORE } from './es/es_core.js';
import { AUDIOLAB_ES_STAGES12 } from './es/es_stages12.js';
import { AUDIOLAB_ES_PREFLIGHT } from './es/es_preflight.js';
import { AUDIOLAB_ES_ACQ_VIEWS } from './es/es_acq_views.js';
import { AUDIOLAB_ES_STAGE5 } from './es/es_stage5.js';
import { AUDIOLAB_ES_COMPARATOR } from './es/es_comparator.js';
import { AUDIOLAB_ES_AI_SETTINGS } from './es/es_ai_settings.js';

export const AUDIOLAB_ES = {
  audiolab: {
    ...AUDIOLAB_ES_CORE,
    ...AUDIOLAB_ES_STAGES12,
    stage3Preflight: AUDIOLAB_ES_PREFLIGHT.stage3Preflight,
    stage4Acquisition: {
      ...AUDIOLAB_ES_PREFLIGHT.stage4AcquisitionBase,
      ...AUDIOLAB_ES_ACQ_VIEWS
    },
    stage5Export: AUDIOLAB_ES_STAGE5,
    comparator: AUDIOLAB_ES_COMPARATOR,
    aiSettings: AUDIOLAB_ES_AI_SETTINGS
  }
};
