/**
 * Helpers para construir el paquete de contexto acotado (<= 12 KB) de Copilot.
 */
import { searchKnowledgeBase } from '@abdsynths/shared/ai';
import { loadLabAiConfig } from './labAiConfig.js';
import { getCurrentLocale } from '../locales/i18nHelper.js';
import kbEs from '../kb/kb_es.json';
import kbEn from '../kb/kb_en.json';

export const ALLOWED_UI_TARGETS = [
  '#btnLockTarget',
  '#studioTopologyContainer',
  '#btnOpenPluginGui',
  '#btnStartNoiseCheck',
  '#btnStartLoopbackSweep',
  '#btnSaveCalibProfile',
  '#btnRunPreflightPing',
  '#btnExportCpp',
  '#btnExportNam',
  '#btnExportLut',
  '#modelCard',
  '#btnOpenHtmlReport',
  'navAudioMidiPill',
  'navAbCompareBtn',
  'navVirtualKeyboardBtn',
  'navAiStatusPill',
  'navCopilotBtn',
  'navTargetDeviceBtn',
  'stage-1',
  'stage-2',
  'stage-3',
  'stage-4',
  'stage-5'
];

export function buildContextPackPayload(appInstance, guideAdapter, userQuery = '') {
  const state = appInstance || {};
  const config = loadLabAiConfig();
  const isCloud = config.tasks.guideAndLogs === 'cloud-byok';
  const maskPaths = isCloud && config.privacy?.maskFilePathsInCloud;

  const sanitizePath = (p) => {
    if (!p || typeof p !== 'string') return '';
    if (!maskPaths) return p;
    return p.replace(/[A-Za-z]:\\[^\\/:*?"<>|\r\n]+\\/g, '<local_folder>\\');
  };
  void sanitizePath;

  const stage = state.currentStage || 1;
  const target = state.selectedTarget || null;
  const targetSummary = target ? {
    name: target.name,
    category: target.category || 'Hardware Device',
    isPlugin: !!target.isPlugin,
    isLocked: !!target.isLocked,
    hasMidi: !!target.hasMidi
  } : null;

  const audioDev = state.currentAudioDevice || {};
  const audioSummary = {
    device: audioDev.deviceName || 'No Interface',
    sampleRate: audioDev.sampleRate || 48000,
    bufferSize: audioDev.bufferSize || 256,
    audioInOk: !!audioDev.audioInOk,
    audioOutOk: !!audioDev.audioOutOk
  };

  const calib = state.currentCalibrationMetrics || {};
  const calibSummary = {
    isCalibrated: !!(calib.isCalibrated || calib.latencySamples >= 0),
    latencyMs: calib.latencyMs || 0,
    snrDb: calib.snrDb || 0,
    noiseFloorDbfs: calib.noiseFloorDbfs || null
  };

  const logs = guideAdapter ? guideAdapter.getFormattedLogEntries().slice(-25) : [];
  const locale = getCurrentLocale();
  const articlesPool = locale === 'en' ? kbEn : kbEs;
  let relevantArticles = [];
  if (userQuery && userQuery.trim().length > 1) {
    try {
      relevantArticles = searchKnowledgeBase(articlesPool, userQuery, { limit: 3 });
    } catch (_) {
      relevantArticles = articlesPool.filter(a => a.stage === stage).slice(0, 3);
    }
  } else {
    relevantArticles = articlesPool.filter(a => a.stage === stage).slice(0, 3);
  }

  const kbSummary = relevantArticles.map(a => ({
    id: a.id,
    title: a.title,
    whatItMeans: a.whatItMeans,
    fixSteps: a.howToFixSteps
  }));

  const pack = {
    app: 'ABDAudioLab',
    version: '1.1.0',
    activeScope: `stage-${stage}`,
    systemPromptBase: `Eres el Asistente Metrológico de ABDAudioLab.
Tu rol es consultivo: orientar sobre calibración, conexiones de hardware, topología y diagnóstico de mediciones acústicas.
Las mediciones acústicas y el motor C++ son 100% deterministas.`,
    knowledgeBase: articlesPool,
    allowedUiTargets: ALLOWED_UI_TARGETS,
    sessionSnapshot: {
      stage,
      target: targetSummary,
      audioInterface: audioSummary,
      calibration: calibSummary,
      preflightVerified: !!window.__ABDAudioLab_signalPathVerified__
    },
    nowPlayingSummary: guideAdapter ? guideAdapter.getNowPlayingSummary() : 'ABDAudioLab en espera.',
    nextActionChecklist: guideAdapter ? guideAdapter.getNextActionChecklist() : [],
    suggestedPrompts: guideAdapter ? guideAdapter.getSuggestedPrompts() : [],
    stateSnapshot: {
      modelName: targetSummary?.name || 'Ninguno',
      zoneCount: targetSummary?.isPlugin ? 1 : 0
    },
    acousticSnapshot: {
      detectedF0Hz: calibSummary?.latencyMs || 0,
      instrumentClass: targetSummary?.category || 'Hardware Profile'
    },
    activeStage: stage,
    target: targetSummary,
    audioInterface: audioSummary,
    calibration: calibSummary,
    preflightVerified: !!window.__ABDAudioLab_signalPathVerified__,
    recentLogs: logs,
    knowledgeBaseTips: kbSummary
  };

  if (JSON.stringify(pack).length > 12000) {
    pack.recentLogs = logs.slice(-10);
  }

  return pack;
}
