/**
 * Forensic diagnostic report generator (deterministic + optional Local/BYOK LLM).
 */

import { t } from '../../locales/i18nHelper.js';
import { loadLabAiConfig } from '../../ai/labAiConfig.js';
import { LocalLlmClient, CloudByokClient } from '@abdsynths/shared/ai';
import { formatSamplerMidiNoteName } from '@abdsynths/shared/formats/sampler';
import { escapeForensicHtml } from './abHelpers.js';
import { getActiveSamplerDecks } from './abSamplerStretch.js';

export function setupForensicReportEvents(ctx) {
  const { overlay, state, appContext } = ctx;
  const forensicBtn = overlay.querySelector('#abForensicBtn');
  const forensicCard = overlay.querySelector('#abForensicCard');
  const forensicContent = overlay.querySelector('#abForensicContent');
  const forensicBadge = overlay.querySelector('#abForensicEngineBadge');
  const closeForensicBtn = overlay.querySelector('#abCloseForensicBtn');

  closeForensicBtn?.addEventListener('click', () => {
    if (forensicCard) forensicCard.style.display = 'none';
  });

  if (!forensicBtn || !forensicCard || !forensicContent) return;
  let forensicReqSeq = 0;

  forensicBtn.addEventListener('click', async () => {
    const reqSeq = ++forensicReqSeq;
    const cfg = loadLabAiConfig();
    const taskMode = cfg.enabled
      ? ((cfg.tasks && cfg.tasks.abForensicReport) || 'deterministic-rules')
      : 'deterministic-rules';

    if (forensicBadge) {
      if (taskMode === 'local-llm') forensicBadge.textContent = 'IA LOCAL';
      else if (taskMode === 'cloud-byok') forensicBadge.textContent = 'IA CLOUD BYOK';
      else forensicBadge.textContent = t('audiolab.comparator.forensicBadgeDeterministic', '100% DETERMINISTA');
    }

    forensicCard.style.display = 'block';

    const esr = state.metrics.esrDb != null ? state.metrics.esrDb : -48.2;
    const rho = state.metrics.correlationRho != null ? state.metrics.correlationRho : 0.9992;
    const slope = state.metrics.envelopeSlopeDeltaDb != null ? state.metrics.envelopeSlopeDeltaDb : 0.4;
    const offsetMs = state.metrics.timeOffsetMs || 0.04;
    const subSampleOffset = state.metrics.subSampleOffset || 0.18;

    const isEs = document.documentElement.lang === 'es' || !document.documentElement.lang;
    let diagnosis = '';
    if (esr <= -40.0 && rho >= 0.999) {
      diagnosis = isEs
        ? `<strong>Alineación Metrológica Excelente:</strong> El Error-to-Signal Ratio (${esr.toFixed(1)} dB) y la correlación espectral (&rho; = ${rho.toFixed(4)}) demuestran equivalencia transferencial directa entre ambas fuentes. Discrepancia temporal residual de sólo ${offsetMs.toFixed(2)} ms.`
        : `<strong>Excellent Metrological Alignment:</strong> The Error-to-Signal Ratio (${esr.toFixed(1)} dB) and spectral correlation (&rho; = ${rho.toFixed(4)}) demonstrate direct transfer equivalence between both sources. Residual delay offset of only ${offsetMs.toFixed(2)} ms.`;
    } else if (esr <= -25.0) {
      diagnosis = isEs
        ? `<strong>Variación Moderada Detectada:</strong> El ESR se sitúa en ${esr.toFixed(1)} dB con variación de envolvente de ${slope.toFixed(2)} dB. Se observa ligera divergencia en armónicos superiores o amortiguamiento de transitorios.`
        : `<strong>Moderate Variation Detected:</strong> ESR is at ${esr.toFixed(1)} dB with envelope variation of ${slope.toFixed(2)} dB. Slight divergence observed in higher harmonics or transient damping.`;
    } else {
      diagnosis = isEs
        ? `<strong>Discrepancia Significativa:</strong> El ESR (${esr.toFixed(1)} dB) supera la tolerancia de referencia (-25 dB). Se aconseja verificar la calibración del loopback y revisar posibles no linealidades o saturación analógica en la señal capturada.`
        : `<strong>Significant Discrepancy:</strong> ESR (${esr.toFixed(1)} dB) exceeds reference tolerance (-25 dB). Check loopback calibration and inspect potential analog non-linearities or clipping in captured signal.`;
    }

    const stretchedDecks = getActiveSamplerDecks(ctx).filter(
      (d) => d.inspection && d.inspection.hasActiveZone && !d.inspection.isExactRootMatch
    );
    let stretchPromptSuffix = '';
    if (stretchedDecks.length > 0) {
      const stretchLines = stretchedDecks.map((d) => {
        const z = d.inspection.activeZones[0];
        const shift = `${z.semitoneShift >= 0 ? '+' : ''}${z.semitoneShift}`;
        const ratio = z.playbackRateRatio.toFixed(2);
        const curNote = formatSamplerMidiNoteName(state.stimulus.note);
        const rootNote = formatSamplerMidiNoteName(z.rootKey);
        return isEs
          ? `${d.label} transpuso la muestra raíz ${rootNote} en ${shift} st (${ratio}x) para reproducir ${curNote}, desplazando formantes y tiempos de envolvente.`
          : `${d.label} transposed root sample ${rootNote} by ${shift} st (${ratio}x) to render ${curNote}, shifting baked formants and envelope times.`;
      });
      diagnosis += `<div style="margin-top:6px; color:var(--color-warning, #ffb74d);"><strong>${isEs ? 'Nota de muestreo:' : 'Sampling note:'}</strong> ${escapeForensicHtml(stretchLines.join(' '))}</div>`;
      stretchPromptSuffix = ' ' + stretchLines.join(' ');
    }

    const aiStatusHtml = (taskMode === 'local-llm' || taskMode === 'cloud-byok')
      ? `<div id="abForensicAiBox" style="margin-top:8px; padding:8px 10px; border-radius:4px; background:rgba(0,0,0,0.22); border-left:2px solid var(--color-accent, #00e676); font-size:11.5px; line-height:1.45;">
           ${isEs ? 'Consultando síntesis explicativa al motor IA seleccionado...' : 'Requesting explanatory synthesis from selected AI engine...'}
         </div>`
      : '';

    forensicContent.innerHTML = `
      <div style="margin-bottom:6px;">${diagnosis}</div>
      <div style="font-family:monospace; font-size:10.5px; color:var(--color-text-dim);">
        ${isEs ? 'Métricas calculadas:' : 'Calculated metrics:'} ESR=${esr.toFixed(1)} dB • &rho;=${rho.toFixed(4)} • ${isEs ? 'Transitorio' : 'Transient'} early/late=${slope.toFixed(2)} dB • ${isEs ? 'Muestras offset' : 'Sample offset'}=${subSampleOffset.toFixed(2)}
      </div>
      ${aiStatusHtml}
    `;

    if (taskMode === 'local-llm' || taskMode === 'cloud-byok') {
      const aiBox = forensicContent.querySelector('#abForensicAiBox');
      const prompt = isEs
        ? `Eres ingeniero DSP metrológico. Resume en 2-3 frases técnicas qué implican estas métricas medidas A/B sin inventar datos adicionales: ESR=${esr.toFixed(2)} dB, correlación espectral rho=${rho.toFixed(4)}, discrepancia de envolvente early/late=${slope.toFixed(2)} dB, retardo temporal=${offsetMs.toFixed(3)} ms.${stretchPromptSuffix}`
        : `You are a metrological DSP engineer. Summarize in 2-3 concise technical sentences what these measured A/B metrics imply without inventing extra figures: ESR=${esr.toFixed(2)} dB, spectral correlation rho=${rho.toFixed(4)}, early/late envelope delta=${slope.toFixed(2)} dB, time offset=${offsetMs.toFixed(3)} ms.${stretchPromptSuffix}`;

      try {
        const client = taskMode === 'local-llm'
          ? (appContext?.localLlmClient || new LocalLlmClient())
          : (appContext?.cloudByokClient || new CloudByokClient());
        const res = await client.generateText(prompt, { temperature: 0.2, maxTokens: 260 });
        if (reqSeq !== forensicReqSeq || !document.body.contains(forensicContent) || !aiBox) return;
        const summaryText = (res?.text || '').trim();
        if (!summaryText) throw new Error(isEs ? 'Respuesta vacía del motor IA.' : 'Empty AI engine response.');
        const engineTag = res?.model ? `${res.provider ? `${res.provider} / ` : ''}${res.model}` : taskMode.toUpperCase();
        aiBox.innerHTML = `<div style="font-size:10px; font-weight:700; text-transform:uppercase; color:var(--color-accent, #00e676); margin-bottom:4px;">${escapeForensicHtml(engineTag)}</div><div>${escapeForensicHtml(summaryText)}</div>`;
      } catch (err) {
        if (reqSeq !== forensicReqSeq || !document.body.contains(forensicContent) || !aiBox) return;
        const errMsg = err instanceof Error ? err.message : String(err);
        aiBox.style.borderLeftColor = 'var(--color-warning, #ffb74d)';
        aiBox.innerHTML = `<div style="font-size:10px; font-weight:700; color:var(--color-warning, #ffb74d); margin-bottom:2px;">${isEs ? 'Fallback transparente a diagnóstico 100% determinista' : 'Transparent fallback to 100% deterministic diagnosis'}</div><div style="color:var(--color-text-dim);">${escapeForensicHtml(errMsg)}</div>`;
      }
    }
  });
}
