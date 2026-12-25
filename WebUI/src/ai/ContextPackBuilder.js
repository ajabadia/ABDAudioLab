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
import { buildContextPackPayload } from './contextPackHelpers.js';
import { buildAuthorizedNavigationTools } from './copilotNavTools.js';

export class ContextPackBuilder {
  /**
   * Construye el snapshot JSON compacto de contexto para el prompt consultivo.
   */
  static buildContextPack(appInstance, guideAdapter, userQuery = '') {
    return buildContextPackPayload(appInstance, guideAdapter, userQuery);
  }

  /**
   * Herramientas de solo navegación y ayuda visual autorizadas para Copilot.
   */
  static getAuthorizedNavigationTools(appInstance) {
    return buildAuthorizedNavigationTools(appInstance);
  }
}
