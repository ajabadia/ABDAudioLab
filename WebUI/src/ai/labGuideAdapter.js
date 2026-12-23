/**
 * ABDAudioLab - Adaptador de Guía Contextual y Lector de Logs (Modo 100% Determinista)
 * 
 * Conecta el estado del profiler y las entradas reales de C++ (SessionEventLog)
 * con el componente visual compartido CopilotShell de @abdsynths/shared/components/copilot.
 * 
 * Principio metrológico fundamental:
 * - 0% IA requerida: Lee los códigos exactos de C++ y la base de conocimiento local (kb_es.json / kb_en.json).
 * - Cero alucinaciones, cero telemetría inventada.
 */

import kbEs from '../kb/kb_es.json';
import kbEn from '../kb/kb_en.json';
import { getCurrentLocale } from '../locales/i18nHelper.js';

export class LabGuideAdapter {
  constructor() {
    this.sessionLogs = [];
    this.currentStage = 1;
    this.appState = null;
  }

  updateState(stage, appState) {
    this.currentStage = stage;
    this.appState = appState;
  }

  appendLogEntries(newEntries) {
    if (!Array.isArray(newEntries) || newEntries.length === 0) return;
    this.sessionLogs = [...this.sessionLogs, ...newEntries].slice(-256);
  }

  getArticles() {
    const locale = getCurrentLocale();
    return locale === 'en' ? kbEn : kbEs;
  }

  /**
   * Resumen conciso del estado actual para la cabecera del Asistente.
   */
  getNowPlayingSummary() {
    const state = this.appState || {};
    const target = state.selectedTarget;
    const isLocked = target && target.isLocked;
    const stage = this.currentStage;

    if (stage === 1) {
      if (isLocked) {
        return `Dispositivo seleccionado: ${target.name}. Listo para calibrar interfaz.`;
      }
      return 'Paso 1: Selecciona el equipo físico o plugin VST3 a medir.';
    }

    if (stage === 2) {
      const calib = state.calibrationMetrics;
      if (calib && (calib.isCalibrated || calib.latencySamples >= 0)) {
        return `Interfaz calibrada (Retardo: ${calib.latencyMs?.toFixed(2) || 0} ms, SNR: ${calib.snrDb?.toFixed(1) || 0} dB).`;
      }
      return 'Paso 2: Conecta cable directo de salida a entrada para calibración loopback.';
    }

    if (stage === 3) {
      if (window.__ABDAudioLab_signalPathVerified__) {
        return 'Paso 3: Señal de audio verificada con éxito. Listo para medir.';
      }
      return 'Paso 3: Conecta tu equipo y envía tono de prueba para comprobar continuidad.';
    }

    if (stage === 4) {
      const suite = window.__ABDAudioLab_suiteQueue__ || [];
      const total = suite.length;
      return `Paso 4: Adquisición activa de barridos sinusoidales (${total} ensayos).`;
    }

    if (stage === 5) {
      const data = state.currentData;
      if (data && data.status === 'Accepted') {
        return `Paso 5: Medición completada y validada (ESR: ${data.metrics?.validationEsrDb || '--'} dB).`;
      }
      return 'Paso 5: Revisión de resultados metrológicos y exportación de modelos.';
    }

    return 'ABDAudioLab en espera.';
  }

  /**
   * Lista de comprobaciones prioritarias para avanzar al siguiente paso.
   */
  getNextActionChecklist() {
    const state = this.appState || {};
    const stage = this.currentStage;
    const checklist = [];

    if (stage === 1) {
      const isLocked = state.selectedTarget && state.selectedTarget.isLocked;
      checklist.push({
        id: 'chk_target',
        label: isLocked ? 'Dispositivo seleccionado y bloqueado' : 'Elegir equipo y pulsar "Confirmar Dispositivo"',
        done: !!isLocked,
        targetSelector: '#btnLockTarget'
      });
      checklist.push({
        id: 'chk_topology',
        label: 'Verificar conexiones en el mapa de topología',
        done: !!isLocked,
        targetSelector: '#studioTopologyContainer'
      });
    } else if (stage === 2) {
      const calib = state.calibrationMetrics;
      const isDone = !!(calib && (calib.isCalibrated || calib.latencySamples >= 0));
      checklist.push({
        id: 'chk_noise',
        label: 'Comprobar suelo de ruido de entrada (2A)',
        done: isDone,
        targetSelector: '#btnStartNoiseCheck'
      });
      checklist.push({
        id: 'chk_loopback',
        label: 'Ejecutar barrido de latencia loopback (2B)',
        done: isDone,
        targetSelector: '#btnStartLoopbackSweep'
      });
    } else if (stage === 3) {
      const verified = !!window.__ABDAudioLab_signalPathVerified__;
      checklist.push({
        id: 'chk_ping',
        label: 'Enviar tono de prueba de 1 kHz (Preflight Ping)',
        done: verified,
        targetSelector: '#btnRunPreflightPing'
      });
    } else if (stage === 4) {
      checklist.push({
        id: 'chk_run_suite',
        label: 'Iniciar adquisición automática de barridos',
        done: false,
        targetSelector: '#btnStartAcquisition'
      });
    } else if (stage === 5) {
      checklist.push({
        id: 'chk_export',
        label: 'Exportar paquete de código DSP nativo o informe',
        done: false,
        targetSelector: '#btnExportCpp'
      });
    }

    return checklist;
  }

  /**
   * Prompts sugeridos contextuales.
   */
  getSuggestedPrompts() {
    const stage = this.currentStage;
    if (stage === 1) {
      return [
        '¿Cómo conecto un pedal analógico?',
        '¿Cómo mido un sintetizador por MIDI?',
        '¿Qué precauciones tener con un módulo Eurorack?'
      ];
    }
    if (stage === 2) {
      return [
        '¿Por qué desactivar Direct Monitoring en la tarjeta?',
        '¿Qué hacer si el suelo de ruido es alto?',
        '¿Por qué se salta la calibración en plugins VST3?'
      ];
    }
    if (stage === 3) {
      return [
        'No detecto señal de audio en el preflight',
        'La señal está saturando (Clipping)',
        '¿Cómo pruebo la respuesta MIDI del teclado?'
      ];
    }
    if (stage === 4) {
      return [
        '¿Qué es un barrido Farina log swept-sine?',
        '¿Cómo se mide el tiempo de decaimiento adaptativo?'
      ];
    }
    return [
      '¿Qué modelo acústico elegir (LUT vs Red Neuronal)?',
      '¿Qué significa el valor de Error ESR (dB)?',
      '¿Cómo usar el Comparador A/B ciegas?'
    ];
  }

  /**
   * Retorna las entradas formateadas para la pestaña "Registro" de CopilotShell.
   */
  getFormattedLogEntries() {
    return this.sessionLogs.map(e => ({
      seq: e.seq,
      time: e.timestampUtc ? e.timestampUtc.substring(11, 19) : '',
      stage: e.stage,
      severity: e.severity,
      code: e.code,
      message: e.summary,
      metrics: e.metricsJson && e.metricsJson !== '{}' ? e.metricsJson : null
    }));
  }

  /**
   * Invoca en memoria el servidor MCP nativo de ABDAudioLab a través del puente WebView2.
   */
  callMcp(method, params = {}, timeoutMs = 15000) {
    const hasNative = typeof window !== 'undefined'
      && window.__JUCE__ && window.__JUCE__.backend
      && typeof window.__JUCE__.backend.emitEvent === 'function';
    if (!hasNative) {
      return Promise.reject(new Error('MCP in-memory bridge requires ABDAudioLab Desktop (JUCE WebView2).'));
    }

    if (!this._mcpPending) {
      this._mcpSeq = 1;
      this._mcpPending = new Map();
      window.__JUCE__.backend.addEventListener('mcpJsonRpcResponse', (resp) => {
        if (!resp || resp.id == null) return;
        const entry = this._mcpPending.get(resp.id);
        if (!entry) return;
        this._mcpPending.delete(resp.id);
        clearTimeout(entry.timer);
        if (resp.error) {
          entry.reject(new Error(resp.error.message || 'MCP JSON-RPC error'));
        } else {
          entry.resolve(resp.result);
        }
      });
    }

    const id = this._mcpSeq++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this._mcpPending.delete(id);
        reject(new Error(`MCP request timeout (${method})`));
      }, timeoutMs);
      this._mcpPending.set(id, { resolve, reject, timer });
      window.__JUCE__.backend.emitEvent('nativeEvent', {
        action: 'mcpJsonRpc',
        id,
        method,
        params
      });
    });
  }

  listMcpTools() {
    return this.callMcp('tools/list', {});
  }

  callMcpTool(name, args = {}) {
    return this.callMcp('tools/call', { name, arguments: args });
  }

  readMcpResource(uri) {
    return this.callMcp('resources/read', { uri });
  }

  /**
   * Descubre las herramientas MCP nativas en memoria y las registra en CopilotOrchestrator.
   * Permite que el Copilot de Escritorio invoque las 15 herramientas audiolab_* sin subprocesos.
   */
  async registerMcpTools(orchestrator) {
    if (!orchestrator || typeof orchestrator.registerTool !== 'function') {
      return [];
    }
    let toolsList = [];
    try {
      const res = await this.listMcpTools();
      toolsList = Array.isArray(res?.tools) ? res.tools : [];
    } catch {
      // Modo navegador sin backend JUCE WebView2: no hay puente MCP en memoria
      return [];
    }

    const registered = [];
    const sideEffectTools = new Set([
      'audiolab_capture_hardware',
      'audiolab_generate_stimulus',
      'audiolab_render_vst3',
      'audiolab_extract_wet_stage'
    ]);

    for (const mcpTool of toolsList) {
      if (!mcpTool || !mcpTool.name) continue;
      const schemaProps = mcpTool.inputSchema?.properties || {};
      const requiredList = Array.isArray(mcpTool.inputSchema?.required) ? mcpTool.inputSchema.required : [];
      const jsonParamKeys = new Set();
      const params = {};

      for (const [key, def] of Object.entries(schemaProps)) {
        const rawType = def?.type || 'string';
        let mappedType = 'string';
        let desc = def?.description || key;
        if (rawType === 'number' || rawType === 'integer') {
          mappedType = 'number';
        } else if (rawType === 'boolean') {
          mappedType = 'boolean';
        } else if (rawType === 'array' || rawType === 'object') {
          mappedType = 'string';
          jsonParamKeys.add(key);
          desc = `${desc} (JSON ${rawType})`;
        }

        params[key] = {
          type: mappedType,
          required: requiredList.includes(key),
          description: desc,
          ...(Array.isArray(def?.enum) ? { enumValues: def.enum } : {})
        };
      }

      const isDestructive = sideEffectTools.has(mcpTool.name);
      orchestrator.registerTool({
        name: mcpTool.name,
        description: mcpTool.description || mcpTool.name,
        scopes: ['global'],
        readOnlyNavigation: false,
        destructive: isDestructive,
        params,
        execute: async (rawArgs = {}) => {
          const parsedArgs = { ...rawArgs };
          for (const key of jsonParamKeys) {
            if (typeof parsedArgs[key] === 'string') {
              try {
                parsedArgs[key] = JSON.parse(parsedArgs[key]);
              } catch (err) {
                return { ok: false, summary: `JSON inválido en parámetro '${key}': ${err.message}` };
              }
            }
          }
          if (mcpTool.name === 'audiolab_capture_hardware' && parsedArgs.confirmHardwareCapture !== true) {
            return {
              ok: false,
              summary: 'Seguridad: audiolab_capture_hardware requiere confirmHardwareCapture=true explícito.'
            };
          }
          try {
            const mcpRes = await this.callMcpTool(mcpTool.name, parsedArgs);
            const textSummary = Array.isArray(mcpRes?.content)
              ? mcpRes.content.map((c) => c?.text || '').filter(Boolean).join('\n')
              : JSON.stringify(mcpRes);
            return {
              ok: !mcpRes?.isError,
              summary: textSummary || 'OK'
            };
          } catch (err) {
            return { ok: false, summary: err?.message || 'Error ejecutando herramienta MCP' };
          }
        }
      });
      registered.push(mcpTool.name);
    }

    return registered;
  }
}
