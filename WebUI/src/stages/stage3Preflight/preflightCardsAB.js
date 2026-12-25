import { renderControlVisual } from '../../components/hardwareControls.js';
import { t } from '../../locales/i18nHelper.js';

/**
 * Renders Card 3A (Physical Cabling & Connections) and Card 3B (Init Patch & Neutral Baseline).
 */
export function renderPreflightCardsAB(ctx, preflightState) {
  return `${renderCard3ACabling(ctx)}${renderCard3BInit(ctx, preflightState.initPatchApplied)}`;
}

function renderCard3ACabling(ctx) {
  const { cablingSteps, stimulusPort, responsePort, target, audioDev } = ctx;
  const allDone = cablingSteps.every(s => s.done);
  return `
    <div class="stage3-card">
      <div class="stage3-card-header">
        <div class="stage3-card-title-group">
          <span class="stage3-card-step-num">3A</span>
          <div>
            <div class="stage3-card-title">${t('audiolab.stage3Preflight.card3ATitle', 'Physical Cabling & Connections')}</div>
            <div class="stage3-card-subtitle">${t('audiolab.stage3Preflight.card3ASubtitle', 'Connect physical patch leads according to contract specifications')}</div>
          </div>
        </div>
        <span id="badgeCablingStatus" class="badge ${allDone ? 'badge-accent' : 'badge-warning'} badge-xs">
          ${allDone ? t('audiolab.stage3Preflight.cablingVerified', 'CABLING VERIFIED') : t('audiolab.stage3Preflight.checklistPending', 'CHECKLIST PENDING')}
        </span>
      </div>
      <div class="cabling-checklist" id="cablingChecklist">
        ${cablingSteps.map((step, idx) => `
          <div class="cabling-step-item ${step.done ? 'checked' : ''}" data-step-idx="${idx}">
            <input type="checkbox" class="cabling-step-checkbox" ${step.done ? 'checked' : ''} />
            <span class="cabling-step-text"><strong>${idx + 1}.</strong> ${step.text}</span>
          </div>
        `).join('')}
      </div>
      <div class="topology-preview-mount">
        <div style="font-size:10px; font-weight:700; color:var(--color-text-dim); text-transform:uppercase; letter-spacing:0.5px;">
          ${t('audiolab.stage3Preflight.activeRoutingTopology', 'Active Routing Topology')}
        </div>
        <div class="topology-port-badges">
          <div class="topology-port-chip">OUT: <strong>${stimulusPort}</strong></div>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="9 18 15 12 9 6"></polyline>
          </svg>
          <div class="topology-port-chip">IN: <strong>${responsePort}</strong></div>
        </div>
        ${target?.routingNotes ? `
          <div style="display:flex; align-items:center; gap:6px; background:rgba(0, 230, 118, 0.07); border:1px solid rgba(0, 230, 118, 0.2); border-radius:4px; padding:5px 8px; margin-top:8px; font-size:10.5px; color:var(--color-text-main);">
            <span style="color:var(--color-accent); font-weight:700;">${t('audiolab.stage3Preflight.wiringGuide', 'Wiring Guide:')}</span>
            <span style="font-family:monospace; font-size:10px;">${target.routingNotes}</span>
          </div>
        ` : ''}
        <div style="font-size:10px; color:var(--color-text-dim); margin-top:4px;">
          ${t('audiolab.stage3Preflight.interfaceLabel', 'Interface:')} <strong style="color:var(--color-text-main);">${audioDev?.deviceName || 'Active Audio Interface'}</strong>
        </div>
      </div>
    </div>
  `;
}

function renderCard3BInit(ctx, initPatchApplied) {
  const { isPlugin, isAutomatedMidi, baselineControls, target } = ctx;
  return `
    <div class="stage3-card">
      <div class="stage3-card-header">
        <div class="stage3-card-title-group">
          <span class="stage3-card-step-num">3B</span>
          <div>
            <div class="stage3-card-title">${t('audiolab.stage3Preflight.card3BTitle', 'Init Patch & Neutral Baseline')}</div>
            <div class="stage3-card-subtitle">
              ${isPlugin ? t('audiolab.stage3Preflight.card3BSubVst', 'Virtual VST state initialization') : (isAutomatedMidi ? t('audiolab.stage3Preflight.card3BSubMidi', 'Automated SysEx / MIDI CC ground state') : t('audiolab.stage3Preflight.card3BSubManual', 'Manual potentiometer physical alignment'))}
            </div>
          </div>
        </div>
        <span id="badgeInitStatus" class="badge ${initPatchApplied ? 'badge-accent' : 'badge-warning'} badge-xs">
          ${initPatchApplied ? t('audiolab.stage3Preflight.initAppliedBadge', 'INIT APPLIED') : t('audiolab.stage3Preflight.initPendingBadge', 'PENDING')}
        </span>
      </div>
      <div class="init-patch-container">
        ${isPlugin ? renderInitVstBody(initPatchApplied) : (isAutomatedMidi ? renderInitMidiBody(initPatchApplied, baselineControls, target) : renderInitManualBody(baselineControls, target))}
      </div>
    </div>
  `;
}

function renderInitVstBody(initPatchApplied) {
  return `
    <div style="display:flex; flex-direction:column; gap:12px; align-items:center; text-align:center; padding:10px 0;">
      <div class="init-patch-status-banner" style="margin-bottom:2px; max-width:480px;">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--color-accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
          <polyline points="22 4 12 14.01 9 11.01"></polyline>
        </svg>
        <div style="font-size:12.5px; line-height:1.4; text-align:left;">
          <strong>${t('audiolab.stage3Preflight.vstBusNoticeTitle', 'VST3 Digital Bus:')}</strong> ${t('audiolab.stage3Preflight.vstBusNoticeDesc', 'Zero-latency digital stream active. Default state and parameter maps loaded automatically from host engine.')}
        </div>
      </div>
      <button id="btnSendInitPatch" type="button" class="btn btn-secondary btn-sm" style="padding:7px 20px; font-weight:700;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:6px;">
          <path d="M23 4v6h-6"></path>
          <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
        </svg>
        ${t('audiolab.stage3Preflight.resetVstBtn', 'Reset VST to Default / Init State')}
      </button>
      <div id="initPatchFeedback" style="font-size:11px; font-family:var(--font-mono, monospace); color:var(--color-accent); min-height:16px;">
        ${initPatchApplied ? t('audiolab.stage3Preflight.vstSyncedFeedback', '✓ VST3 default parameter state synchronized.') : ''}
      </div>
    </div>
  `;
}

function renderInitMidiBody(initPatchApplied, baselineControls, target) {
  return `
    <div style="display:flex; flex-direction:column; gap:10px; align-items:center; text-align:center; padding:8px 0;">
      <div style="font-size:12px; color:var(--color-text-dim); max-width:440px; line-height:1.4;">
        ${t('audiolab.stage3Preflight.sendMidiInitDesc', 'Transmit automated initialization patch to reset internal DSP algorithms to neutral ground state.')}
      </div>
      <button id="btnSendInitPatch" type="button" class="btn btn-primary" style="padding:8px 22px; font-weight:700;">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:6px;">
          <polygon points="5 3 19 12 5 21 5 3"></polygon>
        </svg>
        ${t('audiolab.stage3Preflight.sendMidiInitBtn', 'Send Init Patch via MIDI / SysEx')}
      </button>
      <div id="initPatchFeedback" style="font-size:11px; font-family:var(--font-mono, monospace); color:var(--color-accent); min-height:16px;">
        ${initPatchApplied ? t('audiolab.stage3Preflight.midiSyncedFeedback', '✓ Ground state patch successfully synchronized with device.') : ''}
      </div>
      ${baselineControls.length > 0 ? `
        <div style="width:100%; border-top:1px dashed var(--color-panel-border); margin:4px 0;"></div>
        <div style="font-size:11px; color:var(--color-text-dim); text-align:center; line-height:1.4;">
          <strong>${t('audiolab.stage3Preflight.physicalKnobsHeading', 'Nominal Baseline Controls ({target}):').replace('{target}', target?.shortName || target?.name || 'Hardware')}</strong>
        </div>
        <div class="init-controls-preview" style="margin-top:2px;">
          ${baselineControls.map(c => renderControlChip(c, 56, '9.5px', '10.5px', '6px 10px', '80px')).join('')}
        </div>
        <button id="btnConfirmPhysicalKnobs" type="button" class="btn btn-secondary btn-xs" style="align-self:center; margin-top:2px;">
          ${t('audiolab.stage3Preflight.confirmKnobsBtn', 'Confirm Physical Potentiometers Aligned')}
        </button>
      ` : ''}
    </div>
  `;
}

function renderInitManualBody(baselineControls, target) {
  return `
    <div style="display:flex; flex-direction:column; gap:8px;">
      <div style="font-size:12px; color:var(--color-text-dim); text-align:center;">
        ${t('audiolab.stage3Preflight.physicalKnobsHeading', 'Nominal Baseline Controls ({target}):').replace('{target}', target?.shortName || target?.name || 'Hardware')}
      </div>
      <div class="init-controls-preview">
        ${baselineControls.map(c => renderControlChip(c, 70, '10px', '11px', '10px 12px', '90px')).join('')}
      </div>
      <button id="btnConfirmPhysicalKnobs" type="button" class="btn btn-secondary btn-sm" style="align-self:center; margin-top:4px;">
        ${t('audiolab.stage3Preflight.confirmKnobsBtn', 'Confirm Physical Potentiometers Aligned')}
      </button>
    </div>
  `;
}

function renderControlChip(c, size, labelSize, valSize, padding, minWidth) {
  return `
    <div style="display:flex; flex-direction:column; align-items:center; gap:5px; background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); border-radius:6px; padding:${padding}; min-width:${minWidth};">
      <span style="font-size:${labelSize}; font-weight:800; color:var(--color-accent);">${c.paramName}</span>
      ${renderControlVisual(c, size, size, false)}
      <span style="font-size:${valSize}; font-family:var(--font-mono, monospace); font-weight:700;">${Math.round(c.normalizedValue * 100)}%</span>
    </div>
  `;
}
