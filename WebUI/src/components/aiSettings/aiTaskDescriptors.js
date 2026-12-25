/**
 * AI task descriptors and presets for UnifiedAiSettingsPanel.
 */

import { applyLabAiPreset, LAB_AI_PRESETS } from '../../ai/labAiConfig.js';

export function buildTaskDescriptors(tr) {
  return [
    {
      id: 'guideAndLogs',
      title: tr('audiolab.aiSettings.task1Title', '1. Guía Contextual y Lectura de Logs (F1 / Copilot)'),
      description: tr('audiolab.aiSettings.task1Desc', 'Explica estados de la interfaz y los eventos reales emitidos por C++.'),
      defaultValue: 'deterministic',
      options: [
        {
          value: 'deterministic',
          label: tr('audiolab.aiSettings.task1OptDet', 'Reglas Deterministas'),
          hint: tr('audiolab.aiSettings.task1OptDetHint', 'Base de conocimiento local y reglas estáticas sin modelos generativos.')
        },
        {
          value: 'local-llm',
          label: tr('audiolab.aiSettings.task1OptLocal', 'LLM Local (Ollama / LM Studio)'),
          hint: tr('audiolab.aiSettings.task1OptLocalHint', '100% privado en tu máquina mediante endpoint loopback local.')
        },
        {
          value: 'cloud-byok',
          label: tr('audiolab.aiSettings.task1OptCloud', 'Cloud BYOK (API personal)'),
          hint: tr('audiolab.aiSettings.task1OptCloudHint', 'Usa tu clave personal configurada en la pestaña Cloud BYOK.')
        }
      ]
    },
    {
      id: 'nonlinearModeling',
      title: tr('audiolab.aiSettings.task2Title', '2. Modelado No Lineal y Redes Neuronales (Paso 5)'),
      description: tr('audiolab.aiSettings.task2Desc', 'Modelado de saturación analógica y respuesta dinámica.'),
      defaultValue: 'deterministic-first',
      options: [
        {
          value: 'deterministic-first',
          label: tr('audiolab.aiSettings.task2OptDet', 'Tablas LUT SIMD 2D (Sin IA)'),
          hint: tr('audiolab.aiSettings.task2OptDetHint', 'Síntesis DSP determinista C++20 con trazabilidad matemática.')
        },
        {
          value: 'python-local-rtneural',
          label: tr('audiolab.aiSettings.task2OptLocal', 'Red Neuronal Local (PyTorch / RTNeural)'),
          hint: tr('audiolab.aiSettings.task2OptSoonHint', 'Entrenamiento integrado conectado al almacén compartido de pesos.'),
          comingSoon: true
        }
      ]
    },
    {
      id: 'greyBoxFitting',
      title: tr('audiolab.aiSettings.task3Title', '3. Ajuste de Leyes Grey-Box Analíticas'),
      description: tr('audiolab.aiSettings.task3Desc', 'Cálculo de componentes físicos equivalentes (R, C, transconductancia).'),
      defaultValue: 'deterministic-scipy',
      options: [
        {
          value: 'deterministic-scipy',
          label: tr('audiolab.aiSettings.task3OptDet', 'Ajuste Numérico SciPy'),
          hint: tr('audiolab.aiSettings.task3OptDetHint', 'Regresión científica determinista sobre la respuesta medida.')
        },
        {
          value: 'cloud-advisor',
          label: tr('audiolab.aiSettings.task3OptCloud', 'Asesor Simbólico Cloud'),
          hint: tr('audiolab.aiSettings.task3OptSoonHint', 'Sugerencia simbólica asistida sobre topologías de circuito.'),
          comingSoon: true
        }
      ]
    },
    {
      id: 'contractIngestion',
      title: tr('audiolab.aiSettings.task4Title', '4. Ingestión de Contratos y Manuales de Hardware'),
      description: tr('audiolab.aiSettings.task4Desc', 'Validación de esquemas JSON y extracción de tablas de implementación MIDI.'),
      defaultValue: 'deterministic-schema',
      options: [
        {
          value: 'deterministic-schema',
          label: tr('audiolab.aiSettings.task4OptDet', 'Validador RFC 8785'),
          hint: tr('audiolab.aiSettings.task4OptDetHint', 'Validación canónica determinista de contratos hardware.')
        },
        {
          value: 'multimodal-ocr',
          label: tr('audiolab.aiSettings.task4OptCloud', 'Asistente de Extracción Multimodal'),
          hint: tr('audiolab.aiSettings.task4OptSoonHint', 'Lectura automática de manuales PDF de hardware.'),
          comingSoon: true
        }
      ]
    },
    {
      id: 'abForensicReport',
      title: tr('audiolab.aiSettings.task5Title', '5. Informe Forense del Comparador A/B'),
      description: tr('audiolab.aiSettings.task5Desc', 'Diagnóstico de discrepancias entre hardware analógico y modelo simulado.'),
      defaultValue: 'deterministic-rules',
      options: [
        {
          value: 'deterministic-rules',
          label: tr('audiolab.aiSettings.task5OptDet', 'Diagnóstico Métrico Físico'),
          hint: tr('audiolab.aiSettings.task5OptDetHint', 'Umbrales deterministas ESR, correlación espectral y envolvente.')
        },
        {
          value: 'local-llm',
          label: tr('audiolab.aiSettings.task5OptLocal', 'Explicación LLM Local'),
          hint: tr('audiolab.aiSettings.task5OptLocalHint', 'Resumen técnico redactado por Ollama / LM Studio sin salir del equipo.')
        },
        {
          value: 'cloud-byok',
          label: tr('audiolab.aiSettings.task5OptCloud', 'Explicación Cloud BYOK'),
          hint: tr('audiolab.aiSettings.task5OptCloudHint', 'Síntesis técnica de discrepancias usando tu proveedor BYOK.')
        }
      ]
    }
  ];
}

export function buildAiPresets(tr, getConfig, setConfig) {
  return [
    {
      id: 'deterministic',
      label: tr('audiolab.aiSettings.presetDeterministic', '100% Determinista (Sin IA)'),
      apply: () => {
        const next = applyLabAiPreset(LAB_AI_PRESETS.DETERMINISTIC, getConfig());
        setConfig(next);
        return { enabled: next.enabled, tasks: { ...next.tasks } };
      }
    },
    {
      id: 'local-only',
      label: tr('audiolab.aiSettings.presetLocalOnly', 'Solo Local y Privado (0 bytes a internet)'),
      apply: () => {
        const next = applyLabAiPreset(LAB_AI_PRESETS.LOCAL_ONLY, getConfig());
        setConfig(next);
        return { enabled: next.enabled, tasks: { ...next.tasks } };
      }
    },
    {
      id: 'hybrid-cloud',
      label: tr('audiolab.aiSettings.presetHybrid', 'Híbrido Científico + Cloud BYOK'),
      apply: () => {
        const next = applyLabAiPreset(LAB_AI_PRESETS.HYBRID_CLOUD, getConfig());
        setConfig(next);
        return { enabled: next.enabled, tasks: { ...next.tasks } };
      }
    }
  ];
}
