/**
 * Contexto determinista por etapa para LabGuideAdapter (resumen, checklist, prompts).
 */

export function buildNowPlayingSummary(currentStage, appState) {
  const state = appState || {};
  const target = state.selectedTarget;
  const isLocked = target && target.isLocked;
  const stage = currentStage;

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

export function buildNextActionChecklist(currentStage, appState) {
  const state = appState || {};
  const stage = currentStage;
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

export function buildSuggestedPrompts(currentStage) {
  const stage = currentStage;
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
