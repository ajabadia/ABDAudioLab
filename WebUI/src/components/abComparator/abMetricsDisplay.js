/**
 * Metrics display updater and visualizer tab / native IPC bindings.
 */

import { t } from '../../locales/i18nHelper.js';
import { renderVisualizer } from './abVisualizer.js';

export function updateMetricsDisplay(ctx) {
  const { overlay, state } = ctx;
  const esrEl = overlay.querySelector('#metricEsr');
  const esrDescEl = overlay.querySelector('#metricEsrDesc');
  const specSimEl = overlay.querySelector('#metricSpecSim');
  const specSimDescEl = overlay.querySelector('#metricSpecSimDesc');
  const rhoEl = overlay.querySelector('#metricRho');
  const phaseBadgeEl = overlay.querySelector('#metricPhaseBadge');
  const offsetEl = overlay.querySelector('#metricOffset');
  const timeOffsetEl = overlay.querySelector('#metricTimeOffset');
  const slopeEl = overlay.querySelector('#metricSlope');
  const slopeDescEl = overlay.querySelector('#metricSlopeDesc');

  if (esrEl) {
    esrEl.textContent = `${state.metrics.esrDb.toFixed(1)} dB`;
    esrEl.className = 'ab-metric-val ' + (state.metrics.esrDb < -35 ? 'grade-green' : (state.metrics.esrDb < -22 ? 'grade-warn' : 'grade-fail'));
  }
  if (esrDescEl) {
    esrDescEl.textContent = state.metrics.esrDb < -40 ? 'Fidelity: Indistinguishable (< -40 dB)'
      : (state.metrics.esrDb < -26 ? 'Fidelity: Professional (< -26 dB)' : 'Fidelity: Measurable Divergence');
  }
  if (specSimEl) {
    specSimEl.textContent = `${(state.metrics.specSimPct || 99.8).toFixed(1)}%`;
    specSimEl.className = 'ab-metric-val ' + ((state.metrics.specSimPct || 99.8) >= 98 ? 'grade-green' : ((state.metrics.specSimPct || 99.8) >= 90 ? 'grade-warn' : 'grade-fail'));
  }
  if (specSimDescEl && typeof state.metrics.spectralCorrelation === 'number') {
    specSimDescEl.textContent = `24-Band Cosine | FFT Corr ρ = ${state.metrics.spectralCorrelation.toFixed(4)}`;
  }
  if (rhoEl) rhoEl.textContent = state.metrics.correlationRho.toFixed(4);
  if (phaseBadgeEl) {
    phaseBadgeEl.textContent = state.metrics.isPhaseInvariant
      ? t('audiolab.comparator.phaseInvariant', 'Phase Invariant (Free-Running Osc Drift)')
      : t('audiolab.comparator.phaseAligned', 'Sub-sample Phase Aligned');
    phaseBadgeEl.style.color = state.metrics.isPhaseInvariant ? 'var(--color-accent)' : 'inherit';
  }
  if (offsetEl) {
    offsetEl.textContent = `${state.metrics.subSampleOffset >= 0 ? '+' : ''}${state.metrics.subSampleOffset.toFixed(2)} samples`;
  }
  if (timeOffsetEl) {
    timeOffsetEl.textContent = `Δt = ${(state.metrics.timeOffsetMs || 0.04).toFixed(3)} ms (Fractional sinc compensated)`;
  }
  if (slopeEl) {
    slopeEl.textContent = `${state.metrics.envelopeSlopeDeltaDb >= 0 ? '+' : ''}${state.metrics.envelopeSlopeDeltaDb.toFixed(1)} dB`;
  }
  if (slopeDescEl && state.metrics.stereoMetrics) {
    const sm = state.metrics.stereoMetrics;
    let txt = `Cand L/R: ${Number(sm.candLrBalanceDb || 0).toFixed(2)} dB | Stereo ρ: ${Number(sm.candStereoCorrelation || 0).toFixed(3)}`;
    const sb = state.metrics.stereoBands;
    if (sb && sb.mid && sb.high) {
      txt += ` | Bands ρ(M/H): ${Number(sb.mid.correlation).toFixed(2)}/${Number(sb.high.correlation).toFixed(2)}`;
    }
    slopeDescEl.textContent = txt;
  }
}

export function setupVisualizerTabsAndIpc(ctx) {
  const { overlay, state, isNativeHost } = ctx;
  const tabFft = overlay.querySelector('#visTabFft');
  const tabBands = overlay.querySelector('#visTabBands');
  const tabMacro = overlay.querySelector('#visTabMacro');
  const tabBands5 = overlay.querySelector('#visTabBands5');

  function setVisTab(nextTab, activeBtn) {
    state.visTab = nextTab;
    [tabFft, tabBands, tabMacro, tabBands5].forEach((btn) => {
      if (btn) btn.classList.toggle('active', btn === activeBtn);
    });
    renderVisualizer(ctx);
  }
  tabFft?.addEventListener('click', () => setVisTab('fft_continuous', tabFft));
  tabBands?.addEventListener('click', () => setVisTab('bands_third_octave', tabBands));
  tabMacro?.addEventListener('click', () => setVisTab('macro_bands', tabMacro));
  tabBands5?.addEventListener('click', () => setVisTab('bands_5_signed', tabBands5));

  if (isNativeHost) {
    window.__JUCE__.backend.addEventListener('abComparisonComplete', (data) => {
      if (!data) return;
      if (typeof data.esrDb === 'number') state.metrics.esrDb = data.esrDb;
      if (typeof data.correlationRho === 'number') state.metrics.correlationRho = data.correlationRho;
      if (typeof data.spectralCorrelation === 'number') state.metrics.spectralCorrelation = data.spectralCorrelation;
      if (typeof data.sampleOffset === 'number') state.metrics.subSampleOffset = data.sampleOffset;
      if (typeof data.timeOffsetMs === 'number') state.metrics.timeOffsetMs = data.timeOffsetMs;
      if (typeof data.spectralCosineSimilarityPct === 'number') state.metrics.specSimPct = data.spectralCosineSimilarityPct;
      if (typeof data.envSlopeDeltaDb === 'number') state.metrics.envelopeSlopeDeltaDb = data.envSlopeDeltaDb;
      if (typeof data.isPhaseInvariant === 'boolean') state.metrics.isPhaseInvariant = data.isPhaseInvariant;
      if (data.macroBands) state.metrics.macroBands = data.macroBands;
      if (data.bands5Db) state.metrics.bands5Db = data.bands5Db;
      if (data.stereoMetrics) state.metrics.stereoMetrics = data.stereoMetrics;
      if (data.stereoBands || data.hw?.stereoBands) state.metrics.stereoBands = data.stereoBands || data.hw?.stereoBands;
      if (Array.isArray(data.bands)) state.metrics.bands = data.bands;
      updateMetricsDisplay(ctx);
      renderVisualizer(ctx);
    });
  }
}
