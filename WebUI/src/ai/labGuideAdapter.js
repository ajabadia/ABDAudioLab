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
import {
  buildNowPlayingSummary,
  buildNextActionChecklist,
  buildSuggestedPrompts
} from './labGuideContext.js';
import { callMcpBridge, registerMcpToolsOnOrchestrator } from './labMcpBridge.js';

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
    return buildNowPlayingSummary(this.currentStage, this.appState);
  }

  /**
   * Lista de comprobaciones prioritarias para avanzar al siguiente paso.
   */
  getNextActionChecklist() {
    return buildNextActionChecklist(this.currentStage, this.appState);
  }

  /**
   * Prompts sugeridos contextuales.
   */
  getSuggestedPrompts() {
    return buildSuggestedPrompts(this.currentStage);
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
    return callMcpBridge(this, method, params, timeoutMs);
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
    return registerMcpToolsOnOrchestrator(this, orchestrator);
  }
}
