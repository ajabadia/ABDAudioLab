/**
 * Stage 3: Hardware Hookup & Preflight Verification
 * Implements Section 3 & 4 of HARDWARE_PROFILING_BY_CONTRACT_DESIGN:
 * - Card 3A: Physical Cabling & Studio Topology Checklist
 * - Card 3B: Init Patch & Neutral Baseline Grounding
 * - Card 3C: Mandatory Acoustic Preflight Ping Probe
 */

import { t } from '../locales/i18nHelper.js';
import { resolvePreflightContext } from './stage3Preflight/preflightContext.js';
import { renderPreflightCardsAB } from './stage3Preflight/preflightCardsAB.js';
import { renderCard3CProbe } from './stage3Preflight/preflightCardProbe.js';
import { bindCablingAndInitEvents } from './stage3Preflight/preflightCablingInitHandlers.js';
import { bindProbeAndNavEvents } from './stage3Preflight/preflightProbeHandlers.js';

export function renderStage3Preflight(container, state, onUpdate) {
  const ctx = resolvePreflightContext(state.selectedTarget || null, state.audioDevice || null);

  const preflightState = {
    executionMode: window.__ABDAudioLab_acquisitionMode__ || 'realtime',
    initPatchApplied: ctx.isPlugin,
    preflightRunning: false,
    preflightMetrics: null,
    preflightPassed: ctx.isPlugin || !!window.__ABDAudioLab_signalPathVerified__
  };

  container.innerHTML = `
    <div class="stage3-preflight-container">
      <div class="stage3-preflight-header">
        <div>
          <h2>${t('audiolab.stage3Preflight.title', 'Paso 3: Conexión y Verificación de Señal (Preflight)')}</h2>
          <p>${t('audiolab.stage3Preflight.subtitle', 'Comprueba que la señal entra y sale correctamente antes de iniciar mediciones largas.')}</p>
        </div>
        <div style="display:flex; gap:8px; align-items:center;">
          <span id="badgePreflightGlobalStatus" class="badge ${preflightState.preflightPassed ? 'badge-accent' : 'badge-warning'} badge-sm">
            ${preflightState.preflightPassed ? t('audiolab.common.status', 'Estado') + ': OK' : t('audiolab.readiness.notReady', 'Pendiente de prueba')}
          </span>
        </div>
      </div>
      <div class="stage3-preflight-grid">
        ${renderPreflightCardsAB(ctx, preflightState)}
        ${renderCard3CProbe(ctx, preflightState)}
      </div>
    </div>
  `;

  bindCablingAndInitEvents(container, ctx, preflightState);
  bindProbeAndNavEvents(container, ctx, preflightState, onUpdate);
}
