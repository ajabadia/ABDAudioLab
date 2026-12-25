/**
 * Bisection (P1) & Corpus Parity Gate (P4) via in-memory MCP.
 */

import { escapeForensicHtml } from './abHelpers.js';
import { invokeMcpProbeTool } from './abMcpProbes.js';

function computeCompositeParityPct(comp) {
  const rho = typeof comp?.spectralCorrelation === 'number' ? comp.spectralCorrelation : 0;
  const specScore = Math.max(0, Math.min(100, rho * 100));
  const rmsDelta = Math.abs(Number(comp?.rmsDeltaDb ?? comp?.levelDeltaDb ?? 0) || 0);
  const levelScore = Math.max(0, Math.min(100, 100 - rmsDelta * 4.0));
  const envSlope = Math.abs(Number(comp?.envelopeSlopeDeltaDb ?? 0) || 0);
  const envScore = Math.max(0, Math.min(100, 100 - envSlope * 3.0));
  const esr = typeof comp?.esrDb === 'number' ? comp.esrDb : 0;
  const centroidScore = Math.max(0, Math.min(100, 100 - Math.max(0, 20 + esr) * 1.5));
  return (0.40 * specScore) + (0.25 * envScore) + (0.20 * levelScore) + (0.15 * centroidScore);
}

export function setupParityGate(ctx) {
  const { overlay } = ctx;
  const parityGateToggleBtn = overlay.querySelector('#abParityGateToggleBtn');
  const parityGateCard = overlay.querySelector('#abParityGateCard');
  const closeParityGateBtn = overlay.querySelector('#abCloseParityGateBtn');
  const runBisectBtn = overlay.querySelector('#abRunBisectBtn');
  const bisectResultEl = overlay.querySelector('#abBisectResult');
  const runCorpusGateBtn = overlay.querySelector('#abRunCorpusGateBtn');
  const corpusGateResultEl = overlay.querySelector('#abCorpusGateResult');

  parityGateToggleBtn?.addEventListener('click', () => {
    if (parityGateCard) parityGateCard.style.display = parityGateCard.style.display === 'none' ? 'block' : 'none';
  });
  closeParityGateBtn?.addEventListener('click', () => {
    if (parityGateCard) parityGateCard.style.display = 'none';
  });

  const invokeCompareMcp = async (refWav, candWav) => {
    const parsed = await invokeMcpProbeTool(ctx, 'audiolab_compare_audio', { refWav, candWav, align: true });
    return parsed?.comparison || parsed?.hw || parsed;
  };

  if (runBisectBtn && bisectResultEl) {
    runBisectBtn.addEventListener('click', async () => {
      let steps = [];
      try {
        steps = JSON.parse(overlay.querySelector('#abBisectStepsJson')?.value || '[]');
        if (!Array.isArray(steps) || steps.length === 0) throw new Error('Array de pasos vacio.');
      } catch (err) {
        bisectResultEl.innerHTML = `<span style="color:#ef4444;">JSON invalido: ${escapeForensicHtml(err.message)}</span>`;
        return;
      }
      bisectResultEl.textContent = 'Ejecutando biseccion P1 via MCP C++...';
      try {
        let firstCulprit = null;
        const rowsHtml = [];
        for (const s of steps) {
          const comp = await invokeCompareMcp(s.refWav, s.candWav);
          const esr = Number(comp?.esrDb ?? 0);
          const rho = Number(comp?.spectralCorrelation ?? 0);
          const failed = (typeof s.maxEsrDb === 'number' && esr > s.maxEsrDb) || (typeof s.minSpectralCorr === 'number' && rho < s.minSpectralCorr);
          let st = 'PASS';
          if (failed && !firstCulprit) { firstCulprit = s; st = 'ROOT CULPRIT'; }
          else if (failed) { st = 'DOWNSTREAM'; }
          rowsHtml.push(`<div>${escapeForensicHtml(s.stepId || '?')} (${escapeForensicHtml(s.subsystem || 'Custom')}): <b style="color:${st === 'PASS' ? 'var(--color-accent)' : '#ef4444'};">${st}</b> | ESR=${esr.toFixed(2)} dB, rho=${rho.toFixed(4)}</div>`);
        }
        const header = firstCulprit
          ? `<div style="margin-bottom:4px; color:#ef4444;"><b>Primer bloque culpable:</b> ${escapeForensicHtml(firstCulprit.stepId)} (${escapeForensicHtml(firstCulprit.subsystem)})</div>`
          : '<div style="margin-bottom:4px; color:var(--color-accent);"><b>Todos los bloques superan la biseccion (PASS).</b></div>';
        bisectResultEl.innerHTML = header + rowsHtml.join('');
      } catch (err) {
        bisectResultEl.innerHTML = `<span style="color:#f59e0b;">${escapeForensicHtml(err.message)}</span>`;
      }
    });
  }

  if (runCorpusGateBtn && corpusGateResultEl) {
    runCorpusGateBtn.addEventListener('click', async () => {
      let pairs = [];
      try {
        pairs = JSON.parse(overlay.querySelector('#abCorpusPairsJson')?.value || '[]');
        if (!Array.isArray(pairs) || pairs.length === 0) throw new Error('Array de corpus vacio.');
      } catch (err) {
        corpusGateResultEl.innerHTML = `<span style="color:#ef4444;">JSON invalido: ${escapeForensicHtml(err.message)}</span>`;
        return;
      }
      corpusGateResultEl.textContent = 'Evaluando corpus P4 via MCP C++...';
      try {
        const rows = [];
        let regFailures = 0;
        for (const p of pairs) {
          const comp = await invokeCompareMcp(p.refWav, p.candWav);
          const score = computeCompositeParityPct(comp);
          const hasBase = typeof p.baselineScore === 'number';
          const isReg = hasBase && (p.baselineScore - score) > 10.0;
          if (isReg) regFailures++;
          rows.push(`<tr><td>${escapeForensicHtml(p.id || '')}</td><td>${escapeForensicHtml(p.name || '')}</td><td>${score.toFixed(1)}%</td><td>${isReg ? '<b style="color:#ef4444;">REGRESSION</b>' : '<b style="color:var(--color-accent);">PASS</b>'}</td></tr>`);
        }
        corpusGateResultEl.innerHTML = `
          <div style="margin-bottom:4px;">Veredicto Gate (&le; 10%): <b style="color:${regFailures === 0 ? 'var(--color-accent)' : '#ef4444'};">${regFailures === 0 ? 'PASS' : `FAIL (${regFailures})`}</b></div>
          <table style="width:100%; border-collapse:collapse; font-size:10px;">
            <thead><tr style="text-align:left; border-bottom:1px solid var(--color-panel-border);"><th>ID</th><th>Preset</th><th>Score</th><th>Gate</th></tr></thead>
            <tbody>${rows.join('')}</tbody>
          </table>
        `;
      } catch (err) {
        corpusGateResultEl.innerHTML = `<span style="color:#f59e0b;">${escapeForensicHtml(err.message)}</span>`;
      }
    });
  }
}
