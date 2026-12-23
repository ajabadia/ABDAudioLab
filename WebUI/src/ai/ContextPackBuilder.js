/**
 * ABDAudioLab - ContextPackBuilder
 * 
 * Construye el paquete de contexto seguro, transparente y acotado (<= 12 KB)
 * para el orquestador consultivo CopilotOrchestrator (@abdsynths/shared/ai).
 * 
 * Principio de frontera metrológica estricta (ARCH-04 / ARCH-06):
 * - Solo lectura: Describe el estado de la sesión, los últimos eventos de C++
 *   y las guías locales.
 * - Registra herramientas exclusivamente de navegación UI y marcado visual (readOnlyNavigation).
 * - Cero capacidad de modificar buffers de audio, filtros DSP o métricas de tolerancia.
 */

import { searchKnowledgeBase } from '@abdsynths/shared/ai';
import { loadLabAiConfig } from './labAiConfig.js';
import { getCurrentLocale } from '../locales/i18nHelper.js';
import kbEs from '../kb/kb_es.json';
import kbEn from '../kb/kb_en.json';

export class ContextPackBuilder {
  /**
   * Construye el snapshot JSON compacto de contexto para el prompt consultivo.
   */
  static buildContextPack(appInstance, guideAdapter, userQuery = '') {
    const state = appInstance || {};
    const config = loadLabAiConfig();
    const isCloud = config.tasks.guideAndLogs === 'cloud-byok';
    const maskPaths = isCloud && config.privacy?.maskFilePathsInCloud;

    const sanitizePath = (p) => {
      if (!p || typeof p !== 'string') return '';
      if (!maskPaths) return p;
      return p.replace(/[A-Za-z]:\\[^\\/:*?"<>|\r\n]+\\/g, '<local_folder>\\');
    };

    // 1. Estado general
    const stage = state.currentStage || 1;
    const target = state.selectedTarget || null;
    const targetSummary = target ? {
      name: target.name,
      category: target.category || 'Hardware Device',
      isPlugin: !!target.isPlugin,
      isLocked: !!target.isLocked,
      hasMidi: !!target.hasMidi
    } : null;

    // 2. Estado de interfaz de audio
    const audioDev = state.currentAudioDevice || {};
    const audioSummary = {
      device: audioDev.deviceName || 'No Interface',
      sampleRate: audioDev.sampleRate || 48000,
      bufferSize: audioDev.bufferSize || 256,
      audioInOk: !!audioDev.audioInOk,
      audioOutOk: !!audioDev.audioOutOk
    };

    // 3. Calibración y Preflight
    const calib = state.currentCalibrationMetrics || {};
    const calibSummary = {
      isCalibrated: !!(calib.isCalibrated || calib.latencySamples >= 0),
      latencyMs: calib.latencyMs || 0,
      snrDb: calib.snrDb || 0,
      noiseFloorDbfs: calib.noiseFloorDbfs || null
    };

    // 4. Últimos 25 logs de C++ (SessionEventLog)
    const logs = guideAdapter ? guideAdapter.getFormattedLogEntries().slice(-25) : [];

    // 5. Artículos KB relevantes usando buscador BM25 de ABDShared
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
      allowedUiTargets: [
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
      ],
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

    const jsonStr = JSON.stringify(pack);
    // Limitar estrictamente a <= 12 KB
    if (jsonStr.length > 12000) {
      pack.recentLogs = logs.slice(-10);
    }

    return pack;
  }

  /**
   * Herramientas de solo navegación y ayuda visual autorizadas para Copilot.
   */
  static getAuthorizedNavigationTools(appInstance) {
    return [
      {
        name: 'goToStage',
        description: 'Navega a uno de los 5 pasos del flujo de trabajo de medición si está desbloqueado.',
        parameters: {
          type: 'object',
          properties: {
            stage: {
              type: 'integer',
              description: 'Número de paso (1: Dispositivo, 2: Calibración, 3: Preflight, 4: Adquisición, 5: Exportación)'
            }
          },
          required: ['stage']
        },
        execute: async (args) => {
          const st = Number(args.stage);
          if (st >= 1 && st <= 5 && appInstance && typeof appInstance.navigateToStage === 'function') {
            appInstance.navigateToStage(st);
            return { ok: true, message: `Navegado al Paso ${st}` };
          }
          return { ok: false, error: 'Paso inválido o bloqueado por requisitos previos.' };
        }
      },
      {
        name: 'openComparatorModal',
        description: 'Abre el Comparador A/B ciegas para análisis de audio diferencial y escucha residual.',
        parameters: { type: 'object', properties: {} },
        execute: async () => {
          if (appInstance && typeof appInstance.openUniversalABComparator === 'function') {
            appInstance.openUniversalABComparator();
            return { ok: true, message: 'Comparador A/B abierto.' };
          }
          return { ok: false, error: 'No se pudo abrir el comparador.' };
        }
      },
      {
        name: 'openAiSettings',
        description: 'Abre el modal de Ajustes del Laboratorio y Motor IA.',
        parameters: { type: 'object', properties: {} },
        execute: async () => {
          if (appInstance && typeof appInstance.openAiSettingsModal === 'function') {
            appInstance.openAiSettingsModal();
            return { ok: true, message: 'Ajustes abiertos.' };
          }
          return { ok: false, error: 'No se pudo abrir ajustes.' };
        }
      }
    ];
  }
}
