/**
 * Herramientas de solo navegación y ayuda visual autorizadas para Copilot.
 */
export function buildAuthorizedNavigationTools(appInstance) {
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
