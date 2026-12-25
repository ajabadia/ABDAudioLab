/**
 * Metrological probes (Stage Diff, Knob Law, Spectral Envelope, Glide Tracking).
 */

import { escapeForensicHtml } from './abHelpers.js';

export async function invokeMcpProbeTool(ctx, toolName, args) {
  const adapter = ctx.appContext?.guideAdapter || (typeof window !== 'undefined' ? window.app?.guideAdapter : null);
  if (!adapter || typeof adapter.callMcpTool !== 'function' || !ctx.isNativeHost) {
    throw new Error('Puente MCP en memoria requiere ABDAudioLab Desktop (WebView2).');
  }
  const mcpRes = await adapter.callMcpTool(toolName, args);
  if (mcpRes?.isError) {
    const errTxt = mcpRes?.content?.map(c => c?.text || '').join('\n') || 'MCP error';
    throw new Error(errTxt);
  }
  if (mcpRes?.structuredContent) return mcpRes.structuredContent;
  const rawTxt = mcpRes?.content?.map(c => c?.text || '').join('\n') || '{}';
  return JSON.parse(rawTxt);
}

export function setupMcpProbes(ctx) {
  const { overlay, isNativeHost } = ctx;
  const probesToggleBtn = overlay.querySelector('#abProbesToggleBtn');
  const probesCard = overlay.querySelector('#abProbesCard');
  const closeProbesBtn = overlay.querySelector('#abCloseProbesBtn');
  const probeStageRunBtn = overlay.querySelector('#probeStageRunBtn');
  const probeStageResult = overlay.querySelector('#probeStageResult');
  const probeKnobRunBtn = overlay.querySelector('#probeKnobRunBtn');
  const probeKnobResult = overlay.querySelector('#probeKnobResult');
  const probeSpecEnvRunBtn = overlay.querySelector('#probeSpecEnvRunBtn');
  const probeSpecEnvResult = overlay.querySelector('#probeSpecEnvResult');
  const probeGlideRunBtn = overlay.querySelector('#probeGlideRunBtn');
  const probeGlideResult = overlay.querySelector('#probeGlideResult');

  probesToggleBtn?.addEventListener('click', () => {
    if (probesCard) probesCard.style.display = probesCard.style.display === 'none' ? 'block' : 'none';
  });
  closeProbesBtn?.addEventListener('click', () => {
    if (probesCard) probesCard.style.display = 'none';
  });

  probeSpecEnvRunBtn?.addEventListener('click', async () => {
    if (!probeSpecEnvResult) return;
    const wav = (overlay.querySelector('#probeSpecEnvWav')?.value || '').trim();
    const refWav = (overlay.querySelector('#probeSpecEnvRefWav')?.value || '').trim();
    const hopMs = parseFloat(overlay.querySelector('#probeSpecEnvHopMs')?.value || '25') || 25;
    if (!wav) { probeSpecEnvResult.innerHTML = '<span style="color:#f59e0b;">Provide Audio WAV path.</span>'; return; }
    probeSpecEnvResult.textContent = 'Running spectral_envelope via MCP...';
    try {
      const parsed = await invokeMcpProbeTool(ctx, 'audiolab_measure_spectral_envelope', { wav, ...(refWav ? { refWav } : {}), hopMs });
      const hw = parsed?.hw || parsed;
      if (!hw?.valid) { probeSpecEnvResult.innerHTML = `<span style="color:#ef4444;">Error: ${escapeForensicHtml(hw?.error || 'spectral_envelope failed')}</span>`; return; }
      let html = `<div>Onset: <b>${Number(hw.detectedOnsetSec || 0).toFixed(4)} s</b> | Frames: <b>${hw.frameCount}</b></div>`
        + `<div>Centroid (init/pk/sus): <b>${Number(hw.initialCentroidHz).toFixed(0)}</b> / <b>${Number(hw.peakCentroidHz).toFixed(0)}</b> / <b>${Number(hw.sustainCentroidHz).toFixed(0)} Hz</b></div>`
        + `<div>Rolloff85 (sus/pk): <b>${Number(hw.sustainRolloff85Hz).toFixed(0)}</b> / <b>${Number(hw.peakRolloff85Hz).toFixed(0)} Hz</b></div>`;
      if (hw.refDiff) html += `<div>Ref Diff: MAE=<b>${Number(hw.refDiff.meanAbsCentroidErrorHz).toFixed(1)} Hz</b>, Bias=<b>${Number(hw.refDiff.meanSignedCentroidBiasHz).toFixed(1)} Hz</b> (${hw.refDiff.alignedFrames} frm)</div>`;
      probeSpecEnvResult.innerHTML = html;
    } catch (err) {
      probeSpecEnvResult.innerHTML = `<span style="color:#f59e0b;">${escapeForensicHtml(err.message)}</span>`;
    }
  });

  probeGlideRunBtn?.addEventListener('click', async () => {
    if (!probeGlideResult) return;
    const wav = (overlay.querySelector('#probeGlideWav')?.value || '').trim();
    const nomVal = parseFloat(overlay.querySelector('#probeGlideNomHz')?.value || '');
    const hopMs = parseFloat(overlay.querySelector('#probeGlideHopMs')?.value || '10') || 10;
    if (!wav) { probeGlideResult.innerHTML = '<span style="color:#f59e0b;">Provide Monophonic WAV path.</span>'; return; }
    probeGlideResult.textContent = 'Running glide_tracking via MCP...';
    try {
      const req = { wav, hopMs };
      if (Number.isFinite(nomVal) && nomVal > 0) req.nominalHz = nomVal;
      const parsed = await invokeMcpProbeTool(ctx, 'audiolab_measure_glide_tracking', req);
      const hw = parsed?.hw || parsed;
      if (!hw?.valid) { probeGlideResult.innerHTML = `<span style="color:#ef4444;">Error: ${escapeForensicHtml(hw?.error || 'glide_tracking failed')}</span>`; return; }
      probeGlideResult.innerHTML = `<div>f0: <b>${Number(hw.startFreqHz).toFixed(2)}</b> &rarr; <b>${Number(hw.endFreqHz).toFixed(2)} Hz</b> (&Delta; ${Number(hw.totalShiftSemitones).toFixed(2)} st)</div>`
        + `<div>Glide: <b>${hw.glideDetected ? `${Number(hw.glideTime10to90Ms).toFixed(1)} ms (${escapeForensicHtml(hw.curveShape)})` : 'none'}</b></div>`
        + `<div>Vibrato: <b>${hw.vibratoDetected ? `${Number(hw.vibratoRateHz).toFixed(2)} Hz @ ${Number(hw.vibratoDepthPeakToPeakCents).toFixed(1)} ct pp` : 'none'}</b> (sd ${Number(hw.pitchStdDevCents).toFixed(1)} ct)</div>`;
    } catch (err) {
      probeGlideResult.innerHTML = `<span style="color:#f59e0b;">${escapeForensicHtml(err.message)}</span>`;
    }
  });

  probeStageRunBtn?.addEventListener('click', () => {
    if (!probeStageResult) return;
    const wavPath = (overlay.querySelector('#probeStageWetPath')?.value || '').trim();
    const refWavPath = (overlay.querySelector('#probeStageDryPath')?.value || '').trim();
    const maxLagMs = parseFloat(overlay.querySelector('#probeStageLagMs')?.value || '10.0') || 10.0;
    const exportWetPath = (overlay.querySelector('#probeStageExportPath')?.value || '').trim();
    if (!wavPath || !refWavPath) { probeStageResult.innerHTML = '<span style="color:#f59e0b;">Provide both Wet+Dry and Dry WAV paths.</span>'; return; }
    if (!isNativeHost) { probeStageResult.innerHTML = '<span style="color:#f59e0b;">Stage Diff requires native ABDAudioLab host (JUCE WebView2).</span>'; return; }
    probeStageResult.textContent = 'Running isolateWetStageResidual...';
    window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'runMetrologicalStageDiff', wavPath, refWavPath, maxLagMs, exportWetPath });
  });

  probeKnobRunBtn?.addEventListener('click', () => {
    if (!probeKnobResult) return;
    const rawText = (overlay.querySelector('#probeKnobPoints')?.value || '').trim();
    const points = [];
    if (rawText.startsWith('[')) {
      try {
        const parsed = JSON.parse(rawText);
        if (Array.isArray(parsed)) parsed.forEach((p) => { if (p && typeof p.knob === 'number' && typeof p.value === 'number') points.push({ knob: p.knob, value: p.value }); });
      } catch (_err) {
        probeKnobResult.innerHTML = '<span style="color:#ef4444;">Invalid JSON array.</span>';
        return;
      }
    } else {
      rawText.split(/\r?\n/).forEach((line) => {
        const parts = line.trim().split(/[\s,;]+/);
        if (parts.length >= 2) {
          const k = parseFloat(parts[0]), v = parseFloat(parts[1]);
          if (Number.isFinite(k) && Number.isFinite(v)) points.push({ knob: k, value: v });
        }
      });
    }
    if (points.length < 3) { probeKnobResult.innerHTML = '<span style="color:#f59e0b;">Need at least 3 valid (knob, value) pairs.</span>'; return; }
    if (!isNativeHost) { probeKnobResult.innerHTML = '<span style="color:#f59e0b;">Knob Law fit requires native ABDAudioLab host (JUCE WebView2).</span>'; return; }
    probeKnobResult.textContent = `Fitting ${points.length} points...`;
    window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'runMetrologicalKnobLaw', points });
  });

  if (isNativeHost) {
    window.__JUCE__.backend.addEventListener('metrologicalStageDiffComplete', (res) => {
      if (!probeStageResult || !res) return;
      if (!res.valid) { probeStageResult.innerHTML = `<span style="color:#ef4444;">Error: ${res.error || 'Stage diff failed'}</span>`; return; }
      const cancelBadge = res.phaseCancellationWarning ? '<span style="color:#f59e0b; font-weight:700;">[PHASE CANCELLATION WARNING]</span>' : '<span style="color:var(--color-accent);">[CLEAN ISOLATION]</span>';
      probeStageResult.innerHTML = `<div>${cancelBadge} Lag: <b>${res.alignmentLagSamples}</b> smp</div><div>Dry Feedthrough: <b>${Number(res.dryFeedthroughGain).toFixed(4)}</b> (${Number(res.dryFeedthroughDb).toFixed(2)} dB)</div><div>Wet RMS: <b>${Number(res.wetIsolatedRmsDbfs).toFixed(2)} dBFS</b> | Wet/Dry: <b>${Number(res.wetToDryDb).toFixed(2)} dB</b></div><div>Dry-Wet Corr: <b>${Number(res.dryWetPhaseCorrelation).toFixed(4)}</b> | L/R Bal: <b>${Number(res.lrWetBalanceDb).toFixed(2)} dB</b></div>${res.exportedWetWav ? `<div>Exported: <code>${res.exportedWetWav}</code></div>` : ''}`;
    });

    window.__JUCE__.backend.addEventListener('metrologicalKnobLawComplete', (res) => {
      if (!probeKnobResult || !res) return;
      if (!res.valid) { probeKnobResult.innerHTML = `<span style="color:#ef4444;">Error: ${res.error || 'Knob law fit failed'}</span>`; return; }
      const rows = (res.families || []).slice(0, 5).map((f) => `<tr><td>${f.family}</td><td>${Number(f.r2).toFixed(5)}</td><td>${Number(f.maxAbsError).toFixed(4)}</td></tr>`).join('');
      probeKnobResult.innerHTML = `<div>Best: <b style="color:var(--color-accent);">${res.bestFamily}</b> (R² = <b>${Number(res.bestR2).toFixed(6)}</b>, MaxErr = ${Number(res.bestMaxAbsError).toFixed(4)})</div><div style="margin:4px 0; padding:4px 6px; background:rgba(0,0,0,0.3); border-radius:4px; word-break:break-all;"><code>${res.bestCppExpression || ''}</code></div>${rows ? `<table style="width:100%; border-collapse:collapse; font-size:10px; margin-top:4px;"><thead><tr style="text-align:left; border-bottom:1px solid var(--color-panel-border);"><th>Family</th><th>R²</th><th>MaxErr</th></tr></thead><tbody>${rows}</tbody></table>` : ''}`;
    });
  }
}
