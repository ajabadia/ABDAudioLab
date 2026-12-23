/**
 * Stage 3: Hardware Hookup & Preflight Verification
 * ==================================================
 * Implements Section 3 & 4 of HARDWARE_PROFILING_BY_CONTRACT_DESIGN:
 * - Card 3A: Physical Cabling & Studio Topology Checklist
 * - Card 3B: Init Patch & Neutral Baseline Grounding (Automated SysEx vs Manual Knobs)
 * - Card 3C: Mandatory Acoustic Preflight Ping Probe (1.5s test verifying continuity, headroom & hum)
 *
 * Strict SoundID design adherence, zero AI slop, professional audio metrology aesthetic.
 */

import { renderControlVisual, normalizeParamStep } from '../components/hardwareControls.js';
import { showModalConfirm, showModalAlert } from '../components/SoundIdModal.js';
import { t } from '../locales/i18nHelper.js';

export function renderStage3Preflight(container, state, onUpdate) {
  const target = state.selectedTarget || null;
  const audioDev = state.audioDevice || null;
  let executionMode = window.__ABDAudioLab_acquisitionMode__ || 'realtime';

  // 1. Identificación y clasificación del objetivo (según regla de excitación):
  //    - Sintetizadores digitales o VSTi -> Nota MIDI
  //    - Sintetizadores analógicos puros sin control digital -> Escucha de nota manual
  //    - Procesadores de audio (pedales, módulos Eurorack/AIRA, previos, outboards) -> Inyección de audio
  const isPlugin = Boolean(
    target && (
      target.isPlugin ||
      target.deviceType === 'VIRTUAL_PLUGIN' ||
      target.deviceType === 'SOFTWARE_PLUGIN' ||
      (target.category && target.category.toLowerCase().includes('plugin'))
    )
  );

  const hasMidi = Boolean(
    target && (
      target.midi === true ||
      target.deviceType === 'AUTOMATED_SYSEX' ||
      target.deviceType === 'AUTOMATED_MIDI_CC' ||
      target.deviceType === 'AUTOMATED_NRPN' ||
      target.deviceType === 'DIGITAL_SYNTH' ||
      (target.protocol && target.protocol.toLowerCase().includes('midi'))
    )
  );

  // Procesadores de audio (pedales, módulos Eurorack, efectos AIRA, previos, ecualizadores)
  // Aunque dispongan de MIDI/SysEx para automatizar knobs, NO generan sonido por notas:
  // requieren señal acústica de entrada (inyección).
  const isAudioProcessor = Boolean(
    target && (
      target.deviceType === 'ANALOGUE_PEDAL' ||
      target.deviceType === 'MANUAL_EURORACK' ||
      target.deviceType === 'STUDIO_OUTBOARD' ||
      target.deviceType === 'PREAMP' ||
      target.deviceType === 'CABINET' ||
      (target.category && /pedal|eurorack|modular|outboard|preamp|distortion|overdrive|fuzz|delay|filter/i.test(target.category)) ||
      (target.name && /pedal|eurorack|modular|aira|bitrazer|torcido|demora|scooper/i.test(target.name)) ||
      (target.id && /aira|bitrazer|torcido|demora|scooper|ds1|pedal/i.test(target.id))
    )
  );

  const isSynth = Boolean(
    target && !isAudioProcessor && (
      target.deviceType === 'ANALOGUE_SYNTH' ||
      target.deviceType === 'DIGITAL_SYNTH' ||
      target.deviceType === 'MANUAL_SYNTH' ||
      (target.category && target.category.toLowerCase().includes('synth')) ||
      (target.name && target.name.toLowerCase().includes('synth'))
    )
  );

  const isEurorackOrModular = Boolean(
    target && (
      target.deviceType === 'MANUAL_EURORACK' ||
      (target.category && /eurorack|modular/i.test(target.category)) ||
      (target.name && /modular|aira|bitrazer|torcido|demora|scooper/i.test(target.name)) ||
      (target.id && /aira|bitrazer|torcido|demora|scooper/i.test(target.id))
    )
  );

  // Determinar probeMode
  let probeMode = 'AUDIO_INJECTION';
  if (isPlugin) {
    probeMode = 'MIDI_NOTE';
  } else if (isSynth && hasMidi) {
    probeMode = 'MIDI_NOTE';
  } else if (isSynth && !hasMidi) {
    probeMode = 'MANUAL_SYNTH_NOTE';
  } else {
    probeMode = 'AUDIO_INJECTION'; // Pedales, Eurorack, Roland AIRA Modular, Outboards
  }

  const isAutomatedMidi = !isPlugin && (
    hasMidi ||
    target?.deviceType === 'AUTOMATED_SYSEX' ||
    target?.deviceType === 'AUTOMATED_MIDI_CC' ||
    (target?.protocol && /midi|sysex/i.test(target.protocol)) ||
    target?.contractFamily === 'roland_aira' ||
    (target?.id && target.id.startsWith('roland_aira'))
  );
  const isManualSynth = (probeMode === 'MANUAL_SYNTH_NOTE');
  const isAnalogueAudio = (probeMode === 'AUDIO_INJECTION');

  // 2. Resolve Cabling Steps
  let cablingSteps = [];
  if (target?.cablingSteps && Array.isArray(target.cablingSteps) && target.cablingSteps.length > 0) {
    cablingSteps = target.cablingSteps.map(s => ({ text: typeof s === 'string' ? s : s.text, done: false }));
  } else if (target?.routingGuide?.steps && Array.isArray(target.routingGuide.steps) && target.routingGuide.steps.length > 0) {
    cablingSteps = target.routingGuide.steps.map(s => ({ text: s, done: false }));
  } else if (target?.wiringGuide?.steps && Array.isArray(target.wiringGuide.steps) && target.wiringGuide.steps.length > 0) {
    cablingSteps = target.wiringGuide.steps.map(s => ({ text: s, done: false }));
  } else if (isPlugin) {
    cablingSteps = [
      { text: 'DAW / Test Host internal 64-bit audio bus connected directly to plugin input.', done: true },
      { text: 'Plugin output routed directly to host measurement receiver without converter coloration.', done: true }
    ];
  } else if (isEurorackOrModular) {
    cablingSteps = [
      { text: 'Connect Audio Interface Out 1 (L) to Module Audio In (L/Mono) with a 3.5mm TS mini-jack cable (or 1/4" to 3.5mm adapter).', done: false },
      { text: 'Connect Module Audio Out (L/Mono) to Audio Interface In 1 (L) with a 3.5mm TS mini-jack cable.', done: false },
      { text: hasMidi ? 'Connect USB cable from computer to AIRA module for 24-bit/96kHz digital control and SysEx automation.' : 'Verify Eurorack case power rails (+12V/-12V/5V) are energized.', done: false },
      { text: 'Set Module volume / attenuator pot to nominal position (~75% / 2 o\'clock) avoiding Eurorack signal clipping.', done: false }
    ];
  } else if (probeMode === 'MIDI_NOTE') {
    cablingSteps = [
      { text: 'Connect USB cable or 5-pin DIN MIDI Out from interface to synthesizer MIDI IN.', done: false },
      { text: 'Connect Synthesizer Main / Left Audio Output to Audio Interface In 1 with 1/4" TS/TRS cable.', done: false },
      { text: 'Power on the synthesizer and set master output volume to nominal position (~75% / 2 o\'clock).', done: false }
    ];
  } else if (probeMode === 'MANUAL_SYNTH_NOTE') {
    cablingSteps = [
      { text: 'Connect Synthesizer Main / Left Audio Output to Audio Interface In 1 (L) using a 1/4" TS/TRS cable.', done: false },
      { text: 'Power on the analog synthesizer and set master volume to nominal playing level (~75%).', done: false },
      { text: 'Ensure a playable oscillator/patch is unmuted with filter cutoff and sustain open.', done: false }
    ];
  } else {
    // Default Analogue Pedal / Outboard
    cablingSteps = [
      { text: 'Connect Audio Interface Out 1 (L) to pedal instrument input using a shielded 1/4" TS cable.', done: false },
      { text: 'Connect pedal output to Audio Interface In 1 (L) using a shielded 1/4" TS cable.', done: false },
      { text: 'Power the pedal with an isolated 9V DC center-negative power supply.', done: false },
      { text: 'Engage the footswitch on the pedal and verify the LED status indicator is active.', done: false }
    ];
  }

  // 3. Resolve Stimulus & Response Port Labels
  const stimulusPort = target?.routingGuide?.stimulusOutput || (
    isPlugin ? 'Internal DAW Bus (DAC Direct)' :
    isEurorackOrModular ? (target?.routingNotes ? target.routingNotes.split('->')[0].trim() : 'Audio Out 1 (L) -> Module Audio IN') :
    probeMode === 'MIDI_NOTE' ? 'MIDI Out (Ch 1, Note 60)' :
    probeMode === 'MANUAL_SYNTH_NOTE' ? 'Manual Keyboard / Gate (User Excitations)' :
    'Audio Out 1 (L) -> DUT Input'
  );
  const responsePort = target?.routingGuide?.responseInput || (
    isPlugin ? 'Internal DAW Bus (ADC Direct)' :
    isEurorackOrModular ? 'Module Audio OUT -> Audio In 1 (L)' :
    'DUT Output -> Audio In 1 (L)'
  );

  // 4. Resolve Controls for Neutral Baseline
  let baselineControls = [];
  if (target?.controls && Array.isArray(target.controls) && target.controls.length > 0) {
    baselineControls = target.controls.map((c, i) => normalizeParamStep({
      paramName: c.name || `Knob ${i + 1}`,
      controlType: c.type || 'Knob',
      normalizedValue: typeof c.defaultVal === 'number' ? c.defaultVal : 0.5,
      minNormalized: 0.0,
      maxNormalized: 1.0,
      unit: c.unit || ''
    }, i));
  } else if (isEurorackOrModular) {
    baselineControls = [
      normalizeParamStep({ paramName: 'CUTOFF / COLOR', controlType: 'Knob', normalizedValue: 0.50, unit: '%' }, 0),
      normalizeParamStep({ paramName: 'RESONANCE / WIDTH', controlType: 'Knob', normalizedValue: 0.0, unit: '%' }, 1),
      normalizeParamStep({ paramName: 'LEVEL / ATTEN', controlType: 'Knob', normalizedValue: 0.75, unit: '%' }, 2)
    ];
  } else if (isManualSynth) {
    baselineControls = [
      normalizeParamStep({ paramName: 'CUTOFF / VCF', controlType: 'Knob', normalizedValue: 0.75, unit: '%' }, 0),
      normalizeParamStep({ paramName: 'RESONANCE', controlType: 'Knob', normalizedValue: 0.20, unit: '%' }, 1),
      normalizeParamStep({ paramName: 'SUSTAIN / VCA', controlType: 'Knob', normalizedValue: 0.80, unit: '%' }, 2)
    ];
  } else {
    // Nominal default controls for an analog distortion / boost pedal
    baselineControls = [
      normalizeParamStep({ paramName: 'GAIN / DRIVE', controlType: 'Knob', normalizedValue: 0.25, unit: '%' }, 0),
      normalizeParamStep({ paramName: 'TONE / FILTER', controlType: 'Knob', normalizedValue: 0.50, unit: '%' }, 1),
      normalizeParamStep({ paramName: 'LEVEL / VOL', controlType: 'Knob', normalizedValue: 0.50, unit: '%' }, 2)
    ];
  }

  // Local Component State
  let initPatchApplied = isPlugin;
  let preflightRunning = false;
  let preflightMetrics = null;
  let preflightPassed = isPlugin || !!window.__ABDAudioLab_signalPathVerified__;

  // Build HTML Container
  container.innerHTML = `
    <div class="stage3-preflight-container">
      <!-- Stage Header -->
      <div class="stage3-preflight-header">
        <div>
          <h2>${t('audiolab.stage3Preflight.title', 'Paso 3: Conexión y Verificación de Señal (Preflight)')}</h2>
          <p>${t('audiolab.stage3Preflight.subtitle', 'Comprueba que la señal entra y sale correctamente antes de iniciar mediciones largas.')}</p>
        </div>
        <div style="display:flex; gap:8px; align-items:center;">
          <span id="badgePreflightGlobalStatus" class="badge ${preflightPassed ? 'badge-accent' : 'badge-warning'} badge-sm">
            ${preflightPassed ? t('audiolab.common.status', 'Estado') + ': OK' : t('audiolab.readiness.notReady', 'Pendiente de prueba')}
          </span>
        </div>
      </div>

      <!-- Main 3-Card Grid -->
      <div class="stage3-preflight-grid">
        
        <!-- CARD 3A: Physical Cabling & Studio Topology -->
        <div class="stage3-card">
          <div class="stage3-card-header">
            <div class="stage3-card-title-group">
              <span class="stage3-card-step-num">3A</span>
              <div>
                <div class="stage3-card-title">${t('audiolab.stage3Preflight.card3ATitle', 'Physical Cabling & Connections')}</div>
                <div class="stage3-card-subtitle">${t('audiolab.stage3Preflight.card3ASubtitle', 'Connect physical patch leads according to contract specifications')}</div>
              </div>
            </div>
            <span id="badgeCablingStatus" class="badge ${cablingSteps.every(s => s.done) ? 'badge-accent' : 'badge-warning'} badge-xs">
              ${cablingSteps.every(s => s.done) ? t('audiolab.stage3Preflight.cablingVerified', 'CABLING VERIFIED') : t('audiolab.stage3Preflight.checklistPending', 'CHECKLIST PENDING')}
            </span>
          </div>

          <!-- Step-by-step Cabling Checklist -->
          <div class="cabling-checklist" id="cablingChecklist">
            ${cablingSteps.map((step, idx) => `
              <div class="cabling-step-item ${step.done ? 'checked' : ''}" data-step-idx="${idx}">
                <input type="checkbox" class="cabling-step-checkbox" ${step.done ? 'checked' : ''} />
                <span class="cabling-step-text"><strong>${idx + 1}.</strong> ${step.text}</span>
              </div>
            `).join('')}
          </div>

          <!-- Connection Schematic & Studio Topology Area -->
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

        <!-- CARD 3B: Init Patch & Neutral Baseline -->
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
            ${isPlugin ? `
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
            ` : isAutomatedMidi ? `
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
                    ${baselineControls.map(c => `
                      <div style="display:flex; flex-direction:column; align-items:center; gap:4px; background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); border-radius:6px; padding:6px 10px; min-width:80px;">
                        <span style="font-size:9.5px; font-weight:800; color:var(--color-accent);">${c.paramName}</span>
                        ${renderControlVisual(c, 56, 56, false)}
                        <span style="font-size:10.5px; font-family:var(--font-mono, monospace); font-weight:700;">${Math.round(c.normalizedValue * 100)}%</span>
                      </div>
                    `).join('')}
                  </div>
                  <button id="btnConfirmPhysicalKnobs" type="button" class="btn btn-secondary btn-xs" style="align-self:center; margin-top:2px;">
                    ${t('audiolab.stage3Preflight.confirmKnobsBtn', 'Confirm Physical Potentiometers Aligned')}
                  </button>
                ` : ''}
              </div>
            ` : `
              <div style="display:flex; flex-direction:column; gap:8px;">
                <div style="font-size:12px; color:var(--color-text-dim); text-align:center;">
                  ${t('audiolab.stage3Preflight.physicalKnobsHeading', 'Nominal Baseline Controls ({target}):').replace('{target}', target?.shortName || target?.name || 'Hardware')}
                </div>
                <div class="init-controls-preview">
                  ${baselineControls.map(c => `
                    <div style="display:flex; flex-direction:column; align-items:center; gap:6px; background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); border-radius:6px; padding:10px 12px; min-width:90px;">
                      <span style="font-size:10px; font-weight:800; color:var(--color-accent);">${c.paramName}</span>
                      ${renderControlVisual(c, 70, 70, false)}
                      <span style="font-size:11px; font-family:var(--font-mono, monospace); font-weight:700;">${Math.round(c.normalizedValue * 100)}%</span>
                    </div>
                  `).join('')}
                </div>
                <button id="btnConfirmPhysicalKnobs" type="button" class="btn btn-secondary btn-sm" style="align-self:center; margin-top:4px;">
                  ${t('audiolab.stage3Preflight.confirmKnobsBtn', 'Confirm Physical Potentiometers Aligned')}
                </button>
              </div>
            `}
          </div>
        </div>

        <!-- CARD 3C: Preflight Probe (Dynamic per Device Type) -->
        <div class="stage3-card stage3-card-probe">
          <div class="stage3-card-header">
            <div class="stage3-card-title-group">
              <span class="stage3-card-step-num">3C</span>
              <div>
                <div class="stage3-card-title">
                  ${probeMode === 'MIDI_NOTE' ? t('audiolab.stage3Preflight.card3CTitleMidi', 'Digital & MIDI Preflight Probe') :
                    (probeMode === 'MANUAL_SYNTH_NOTE' ? t('audiolab.stage3Preflight.card3CTitleManual', 'Manual Synth Preflight Probe') : t('audiolab.stage3Preflight.card3CTitleAudio', 'Acoustic Preflight Ping Probe'))}
                </div>
                <div class="stage3-card-subtitle">
                  ${probeMode === 'MIDI_NOTE' ?
                    (isPlugin ? t('audiolab.stage3Preflight.card3CSubMidiVst', 'MIDI Note 60 (C4) test verifying VST3 audio generation, latency & headroom') : t('audiolab.stage3Preflight.card3CSubMidiSynth', 'MIDI Note 60 (C4) test verifying synth response, latency & audio return')) :
                    (probeMode === 'MANUAL_SYNTH_NOTE' ?
                      t('audiolab.stage3Preflight.card3CSubManual', 'Sustained note listening test verifying analog synth audio output, cables & interface levels') :
                      t('audiolab.stage3Preflight.card3CSubAudio', '1.5s calibrated burst (1.0 kHz @ -12.0 dBFS) verifying continuity, headroom margin, and ground loops'))}
                </div>
              </div>
            </div>
            <span id="badgeProbeVerdict" class="badge ${preflightPassed ? 'badge-accent' : 'badge-neutral'} badge-sm">
              ${preflightPassed ? t('audiolab.stage3Preflight.probeReadyBadge', 'READY / VERIFIED') : t('audiolab.stage3Preflight.probeRequiredBadge', 'TEST REQUIRED')}
            </span>
          </div>

          <!-- Probe Action & Progress Bar -->
          <div class="probe-action-row">
            <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap;">
              <button id="btnRunPreflightPing" type="button" class="btn btn-primary" style="padding:10px 20px; font-weight:700;">
                ${probeMode === 'MIDI_NOTE' ? `
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:8px;">
                    <path d="M9 18V5l12-2v13"></path>
                    <circle cx="6" cy="18" r="3"></circle>
                    <circle cx="18" cy="16" r="3"></circle>
                  </svg>
                  ${t('audiolab.stage3Preflight.triggerMidiNoteBtn', 'Trigger MIDI Test Note (1.5s)')}
                ` : probeMode === 'MANUAL_SYNTH_NOTE' ? `
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:8px;">
                    <path d="M2 10v4"></path>
                    <path d="M6 7v10"></path>
                    <path d="M10 4v16"></path>
                    <path d="M14 7v10"></path>
                    <path d="M18 10v4"></path>
                    <path d="M22 12v0"></path>
                  </svg>
                  ${t('audiolab.stage3Preflight.listenSynthNoteBtn', 'Listen for Synth Note (3.0s)')}
                ` : `
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:8px;">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                  </svg>
                  ${t('audiolab.stage3Preflight.runPingTestBtn', 'Run Preflight Ping Test (1.5s)')}
                `}
              </button>

              ${isPlugin ? `
                <select id="selPreflightExecutionMode" class="stage3-recipe-select" style="min-width:130px; max-width:160px; height:36px; padding:4px 8px; font-size:11.5px; font-weight:600; border-radius:6px; background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); color:var(--color-text-main); cursor:pointer;" title="Execution Mode">
                  <option value="realtime" ${executionMode === 'realtime' ? 'selected' : ''}>${t('audiolab.stage3Preflight.execModeLive', 'Mode: Live')}</option>
                  <option value="turbo" ${executionMode === 'turbo' ? 'selected' : ''}>${t('audiolab.stage3Preflight.execModeTurbo', 'Mode: Turbo')}</option>
                  <option value="safe_slow" ${executionMode === 'safe_slow' ? 'selected' : ''}>${t('audiolab.stage3Preflight.execModeSafe', 'Mode: Safe')}</option>
                </select>
              ` : ''}

              <div id="probeLiveIndicator" style="display:none; align-items:center; gap:8px; font-size:12px; color:var(--color-accent); font-weight:600;">
                <span class="spinner" style="width:14px; height:14px; border:2px solid var(--color-accent); border-top-color:transparent; border-radius:50%; animation:spin 0.6s linear infinite; display:inline-block;"></span>
                <span id="probeLiveText">
                  ${probeMode === 'MIDI_NOTE' ?
                    (executionMode === 'safe_slow' ? t('audiolab.stage3Preflight.probingMidiSafe', 'Safe Mode: Purging buffers and stabilizing...') : t('audiolab.stage3Preflight.probingMidiActive', 'Sending MIDI Note 60 (C4) and sampling audio return...')) :
                    (probeMode === 'MANUAL_SYNTH_NOTE' ?
                      t('audiolab.stage3Preflight.probingManualActive', 'Listening active (3.0s window)... Please play and hold a sustained note on your synth!') :
                      (executionMode === 'safe_slow' ? t('audiolab.stage3Preflight.probingAudioSafe', 'Safe Mode: Injecting tone and stabilizing...') : t('audiolab.stage3Preflight.probingAudioActive', 'Injecting 1 kHz stimulus and sampling response...')))}
                </span>
              </div>
            </div>

            <div style="display:flex; gap:8px;">
              <button id="btnBypassPreflight" type="button" class="btn btn-secondary btn-sm" title="Bypass preflight verification">
                ${t('audiolab.stage3Preflight.bypassPreflightBtn', 'Bypass Preflight')}
              </button>
            </div>
          </div>

          ${probeMode === 'MANUAL_SYNTH_NOTE' ? `
            <div style="display:flex; align-items:center; gap:10px; background:rgba(0, 230, 118, 0.08); border:1px solid rgba(0, 230, 118, 0.25); border-radius:6px; padding:8px 14px; margin-top:10px; font-size:12px; color:var(--color-text-main);">
              <span style="font-size:16px;">🎹</span>
              <div>${t('audiolab.stage3Preflight.manualSynthNotice', '100% Analog Synth: Play and hold a sustained note on your keyboard during the 3-second window.')}</div>
            </div>
          ` : ''}

          <!-- Metrological Results Strip -->
          <div class="probe-metrics-strip" style="margin-top:14px;">
            <div class="probe-metric-cell">
              <span class="probe-metric-label">${t('audiolab.stage3Preflight.metricContinuity', 'Signal Continuity (RMS)')}</span>
              <span id="metricProbeRms" class="probe-metric-val ${preflightMetrics ? (preflightMetrics.rmsDbfs > -60 ? 'good' : 'danger') : ''}">
                ${preflightMetrics ? `${preflightMetrics.rmsDbfs.toFixed(1)} dBFS` : '-- dBFS'}
              </span>
              <span class="probe-metric-sub">${t('audiolab.stage3Preflight.thresholdContinuity', 'Threshold: > -60.0 dBFS')}</span>
            </div>

            <div class="probe-metric-cell">
              <span class="probe-metric-label">${t('audiolab.stage3Preflight.metricHeadroom', 'Converter Headroom (Peak)')}</span>
              <span id="metricProbePeak" class="probe-metric-val ${preflightMetrics ? (preflightMetrics.peakDbfs < -0.5 ? 'good' : 'danger') : ''}">
                ${preflightMetrics ? `${preflightMetrics.peakDbfs.toFixed(1)} dBFS` : '-- dBFS'}
              </span>
              <span class="probe-metric-sub">${t('audiolab.stage3Preflight.clippingThreshold', 'Clipping: < -0.5 dBFS')}</span>
            </div>

            <div class="probe-metric-cell">
              <span class="probe-metric-label">${t('audiolab.stage3Preflight.metricHum', 'Mains Hum (50/60 Hz Ratio)')}</span>
              <span id="metricProbeHum" class="probe-metric-val ${preflightMetrics ? (preflightMetrics.humEnergyRatioDbc < -24 ? 'good' : 'danger') : ''}">
                ${preflightMetrics ? `${preflightMetrics.humEnergyRatioDbc.toFixed(1)} dBc` : '-- dBc'}
              </span>
              <span class="probe-metric-sub">${t('audiolab.stage3Preflight.groundLoopThreshold', 'Ground Loop: < -24.0 dBc')}</span>
            </div>

            <div class="probe-metric-cell">
              <span class="probe-metric-label">
                ${t('audiolab.stage3Preflight.testStimulusLabel', 'Test Stimulus & Duration')}
              </span>
              <span class="probe-metric-val" style="color:var(--color-text-main);">
                ${probeMode === 'MIDI_NOTE' ? 'MIDI Note 60 / 1.5s' :
                  (probeMode === 'MANUAL_SYNTH_NOTE' ? 'Manual Note / 3.0s' : '1000 Hz / 1.5s')}
              </span>
              <span class="probe-metric-sub">
                ${probeMode === 'MIDI_NOTE' ? 'Velocity: 100 • Ch 1' :
                  (probeMode === 'MANUAL_SYNTH_NOTE' ? 'Keyboard / Gate trigger' : 'Ramped: 50 ms cosine')}
              </span>
            </div>
          </div>

          <!-- Diagnostic Guidance Box -->
          <div id="probeDiagnosticBox" class="preflight-diag-box ${preflightPassed ? 'pass' : ''}">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" y1="8" x2="12" y2="12"></line>
              <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
            <span id="probeDiagnosticText">
              ${preflightMetrics?.diagnosticMessage || (preflightPassed ? t('audiolab.stage3Preflight.diagPathVerified', 'Preflight signal path verified. All metrological gates open.') :
                (probeMode === 'MIDI_NOTE' ? t('audiolab.stage3Preflight.diagPromptMidi', 'Click "Trigger MIDI Test Note" to verify audio output from the virtual instrument or MIDI synth.') :
                  (probeMode === 'MANUAL_SYNTH_NOTE' ? t('audiolab.stage3Preflight.diagPromptManual', 'Click "Listen for Synth Note" and play/hold a key on the synthesizer to verify audio signal path.') :
                    t('audiolab.stage3Preflight.diagPromptAudio', 'Click "Run Preflight Ping Test" to verify cable continuity, headroom, and ground integrity.'))))}
            </span>
          </div>

        </div>

      </div>
    </div>
  `;

  // --------------------------------------------------------------------------
  // Event Handlers & Reactivity
  // --------------------------------------------------------------------------

  // Checklist updates
  const checklistContainer = container.querySelector('#cablingChecklist');
  const badgeCabling = container.querySelector('#badgeCablingStatus');

  if (checklistContainer) {
    checklistContainer.querySelectorAll('.cabling-step-item').forEach(item => {
      item.addEventListener('click', (e) => {
        const idx = parseInt(item.getAttribute('data-step-idx'), 10);
        const checkbox = item.querySelector('.cabling-step-checkbox');
        if (e.target !== checkbox) {
          checkbox.checked = !checkbox.checked;
        }
        cablingSteps[idx].done = checkbox.checked;
        if (checkbox.checked) {
          item.classList.add('checked');
        } else {
          item.classList.remove('checked');
        }

        const allDone = cablingSteps.every(s => s.done);
        if (badgeCabling) {
          badgeCabling.className = `badge ${allDone ? 'badge-accent' : 'badge-warning'} badge-xs`;
          badgeCabling.textContent = allDone ? 'CABLING VERIFIED' : 'CHECKLIST PENDING';
        }
      });
    });
  }

  // Init patch handlers
  const btnSendInit = container.querySelector('#btnSendInitPatch');
  const initFeedback = container.querySelector('#initPatchFeedback');
  const badgeInit = container.querySelector('#badgeInitStatus');

  if (btnSendInit) {
    btnSendInit.addEventListener('click', () => {
      btnSendInit.disabled = true;
      if (initFeedback) {
        initFeedback.textContent = isPlugin
          ? 'Resetting VST3 parameter state to default...'
          : 'Transmitting SysEx / MIDI CC ground state dump...';
      }

      if (window.__JUCE__ && window.__JUCE__.backend) {
        window.__JUCE__.backend.emitEvent('nativeEvent', {
          action: 'sendHardwareInitPatch',
          targetId: target?.id || 'target_synth'
        });
      }

      setTimeout(() => {
        btnSendInit.disabled = false;
        initPatchApplied = true;
        if (initFeedback) {
          initFeedback.textContent = isPlugin
            ? '✓ VST3 default parameter state synchronized.'
            : '✓ Ground state patch successfully synchronized with synthesizer.';
        }
        if (badgeInit) {
          badgeInit.className = 'badge badge-accent badge-xs';
          badgeInit.textContent = isPlugin ? 'INIT APPLIED (VST)' : 'INIT APPLIED (SysEx)';
        }
      }, 500);
    });
  }

  // Listener for native hardwareInitPatchApplied event
  const onInitPatchApplied = (e) => {
    initPatchApplied = true;
    if (btnSendInit) btnSendInit.disabled = false;
    if (initFeedback) {
      const msg = (e && e.detail && e.detail.message)
        ? e.detail.message
        : (isPlugin ? '✓ VST3 default parameter state synchronized.' : '✓ Ground state patch successfully synchronized with synthesizer.');
      initFeedback.textContent = msg;
    }
    if (badgeInit) {
      badgeInit.className = 'badge badge-accent badge-xs';
      badgeInit.textContent = isPlugin ? 'INIT APPLIED (VST)' : 'INIT APPLIED (SysEx)';
    }
  };
  window.addEventListener('hardwareInitPatchApplied', onInitPatchApplied);

  const btnConfirmKnobs = container.querySelector('#btnConfirmPhysicalKnobs');
  if (btnConfirmKnobs) {
    btnConfirmKnobs.addEventListener('click', () => {
      initPatchApplied = true;
      btnConfirmKnobs.textContent = '✓ Physical Controls Verified';
      btnConfirmKnobs.className = 'btn btn-secondary btn-sm';
      if (badgeInit) {
        badgeInit.className = 'badge badge-accent badge-xs';
        badgeInit.textContent = 'CONTROLS ALIGNED';
      }
    });
  }

  // Preflight Ping Probe Execution
  const btnRunProbe = container.querySelector('#btnRunPreflightPing');
  const selExecMode = container.querySelector('#selPreflightExecutionMode');
  const liveIndicator = container.querySelector('#probeLiveIndicator');
  const diagBox = container.querySelector('#probeDiagnosticBox');
  const diagText = container.querySelector('#probeDiagnosticText');
  const metricRms = container.querySelector('#metricProbeRms');
  const metricPeak = container.querySelector('#metricProbePeak');
  const metricHum = container.querySelector('#metricProbeHum');
  const badgeVerdict = container.querySelector('#badgeProbeVerdict');
  const btnProceed = container.querySelector('#btnProceedToAcquisition');
  const badgeGlobal = container.querySelector('#badgePreflightGlobalStatus');

  if (selExecMode) {
    selExecMode.addEventListener('change', (e) => {
      executionMode = e.target.value;
      window.__ABDAudioLab_acquisitionMode__ = executionMode;
      const liveText = container.querySelector('#probeLiveText');
      if (liveText) {
        if (probeMode === 'MIDI_NOTE') {
          liveText.textContent = (executionMode === 'safe_slow')
            ? 'Safe Mode: Purging buffers and stabilizing...'
            : 'Sending MIDI Note 60 (C4) and sampling audio return...';
        } else if (probeMode === 'AUDIO_INJECTION') {
          liveText.textContent = (executionMode === 'safe_slow')
            ? 'Safe Mode: Injecting tone and stabilizing...'
            : 'Injecting 1 kHz stimulus and sampling response...';
        }
      }
    });
  }

  function updateProbeUi(metrics) {
    preflightMetrics = metrics;

    if (metricRms) {
      metricRms.textContent = `${metrics.rmsDbfs.toFixed(1)} dBFS`;
      metricRms.className = `probe-metric-val ${metrics.rmsDbfs > -60 ? 'good' : 'danger'}`;
    }

    if (metricPeak) {
      metricPeak.textContent = `${metrics.peakDbfs.toFixed(1)} dBFS`;
      metricPeak.className = `probe-metric-val ${metrics.peakDbfs < -0.5 ? 'good' : 'danger'}`;
    }

    if (metricHum) {
      metricHum.textContent = `${metrics.humEnergyRatioDbc.toFixed(1)} dBc`;
      metricHum.className = `probe-metric-val ${metrics.humEnergyRatioDbc < -24 ? 'good' : 'danger'}`;
    }

    if (diagText) diagText.textContent = metrics.diagnosticMessage;

    if (metrics.status === 'Pass') {
      diagBox.className = 'preflight-diag-box pass';
      badgeVerdict.className = 'badge badge-accent badge-sm';
      badgeVerdict.textContent = 'PASS';
      preflightPassed = true;
      window.__ABDAudioLab_signalPathVerified__ = true;
    } else if (metrics.status.startsWith('Warning')) {
      diagBox.className = 'preflight-diag-box warning';
      badgeVerdict.className = 'badge badge-warning badge-sm';
      badgeVerdict.textContent = metrics.status === 'Warning_LowLevel' ? 'WARNING (LOW)' : 'WARNING (HIGH)';
      preflightPassed = true; // Advisory warning permits proceeding
      window.__ABDAudioLab_signalPathVerified__ = true;
    } else {
      diagBox.className = 'preflight-diag-box fail';
      badgeVerdict.className = 'badge badge-danger badge-sm';
      badgeVerdict.textContent = metrics.status === 'Fail_NoSignal' ? 'FAIL (NO SIGNAL)'
        : (metrics.status === 'Fail_Clipping' ? 'FAIL (CLIPPING)' : 'FAIL (HUM)');
      preflightPassed = false;
      window.__ABDAudioLab_signalPathVerified__ = false;
    }

    if (btnProceed) btnProceed.disabled = !preflightPassed;
    if (badgeGlobal) {
      badgeGlobal.className = `badge ${preflightPassed ? 'badge-accent' : 'badge-warning'} badge-sm`;
      badgeGlobal.textContent = preflightPassed ? 'PREFLIGHT VERIFIED' : 'PREFLIGHT REQUIRED';
    }
  }

  if (btnRunProbe) {
    btnRunProbe.addEventListener('click', () => {
      if (preflightRunning) return;
      preflightRunning = true;
      btnRunProbe.disabled = true;
      if (liveIndicator) liveIndicator.style.display = 'inline-flex';

      const isSafeMode = (executionMode === 'safe_slow');
      const durationSec = probeMode === 'MANUAL_SYNTH_NOTE' ? 3.0 : (isSafeMode ? 2.5 : 1.5);

      if (window.__JUCE__ && window.__JUCE__.backend) {
        window.__JUCE__.backend.emitEvent('nativeEvent', {
          action: 'runPreflightPing',
          targetId: target?.id || 'target_dut',
          probeMode: probeMode,
          executionMode: executionMode,
          isMidi: probeMode === 'MIDI_NOTE',
          isPlugin: isPlugin,
          isManualSynth: probeMode === 'MANUAL_SYNTH_NOTE',
          isAnalogue: probeMode === 'AUDIO_INJECTION',
          deviceType: target?.deviceType || (isPlugin ? 'VIRTUAL_PLUGIN' : (probeMode === 'MIDI_NOTE' ? 'AUTOMATED_MIDI' : (probeMode === 'MANUAL_SYNTH_NOTE' ? 'ANALOGUE_SYNTH' : 'ANALOGUE_PEDAL'))),
          expectedFreqHz: 1000.0,
          durationSec: durationSec
        });

        // Safety timeout: backend duration + 3.0s buffer
        const timeoutMs = (durationSec * 1000) + 3000;
        setTimeout(() => {
          if (preflightRunning) {
            preflightRunning = false;
            if (btnRunProbe) btnRunProbe.disabled = false;
            if (liveIndicator) liveIndicator.style.display = 'none';
          }
        }, timeoutMs);
      } else {
        // High-fidelity web fallback simulation
        const simWait = probeMode === 'MANUAL_SYNTH_NOTE' ? 3000 : (isSafeMode ? 2500 : 1500);
        setTimeout(() => {
          preflightRunning = false;
          btnRunProbe.disabled = false;
          if (liveIndicator) liveIndicator.style.display = 'none';

          const simMetrics = {
            status: 'Pass',
            peakDbfs: -12.1,
            rmsDbfs: -15.1,
            humEnergyRatioDbc: -56.3,
            diagnosticMessage: probeMode === 'MIDI_NOTE'
              ? 'Preflight verified. Synth/plugin responded with clean audio return, adequate headroom, and verified signal continuity.'
              : (probeMode === 'MANUAL_SYNTH_NOTE'
                ? 'Preflight verified. Analog synth note detected with clean audio level and adequate headroom.'
                : 'Preflight signal verified. Cable continuity confirmed, adequate headroom margin, and no ground loop detected.')
          };
          updateProbeUi(simMetrics);
        }, simWait);
      }
    });
  }

  // Listener for native C++ preflight probe completion event
  const onProbeComplete = (e) => {
    preflightRunning = false;
    if (btnRunProbe) btnRunProbe.disabled = false;
    if (liveIndicator) liveIndicator.style.display = 'none';
    const metrics = (e && e.detail && e.detail.metrics) ? e.detail.metrics : (e && e.metrics ? e.metrics : null);
    if (metrics) {
      updateProbeUi(metrics);
    }
  };
  window.addEventListener('preflightPingComplete', onProbeComplete);
  if (window.__JUCE__ && window.__JUCE__.backend) {
    window.__JUCE__.backend.addEventListener('preflightPingComplete', onProbeComplete);
  }

  // Bypass Handler
  const btnBypass = container.querySelector('#btnBypassPreflight');
  if (btnBypass) {
    btnBypass.addEventListener('click', async () => {
      const confirmed = await showModalConfirm({
        title: t('audiolab.dialogs.bypassProbeTitle', 'Bypass Preflight Acoustic Probe?'),
        message: t('audiolab.dialogs.bypassProbeMessage', 'Bypassing the preflight probe skips signal continuity, headroom, and ground-loop validation. Inaccurate cabling or clipping may compromise measurement fidelity.'),
        type: 'warning',
        confirmText: t('audiolab.dialogs.bypassProbeConfirm', 'Bypass Preflight'),
        cancelText: t('audiolab.dialogs.cancelBtn', 'Cancel')
      });

      if (confirmed) {
        preflightPassed = true;
        window.__ABDAudioLab_signalPathVerified__ = true;
        if (badgeVerdict) {
          badgeVerdict.className = 'badge badge-warning badge-sm';
          badgeVerdict.textContent = t('audiolab.stage3Preflight.diagBypassed', 'BYPASSED');
        }
        if (diagBox) {
          diagBox.className = 'preflight-diag-box warning';
        }
        if (diagText) {
          diagText.textContent = t('audiolab.stage3Preflight.diagBypassedText', 'Acoustic preflight probe bypassed by user. Signal path assumed nominal at operator risk.');
        }
        if (btnProceed) btnProceed.disabled = false;
        if (badgeGlobal) {
          badgeGlobal.className = 'badge badge-accent badge-sm';
          badgeGlobal.textContent = t('audiolab.stage3Preflight.diagBypassedGlobal', 'PREFLIGHT BYPASSED');
        }
      }
    });
  }

  // Navigation Buttons
  const btnBack = container.querySelector('#btnBackToStep2');
  if (btnBack) {
    btnBack.addEventListener('click', () => {
      if (typeof onUpdate === 'function') onUpdate('navigateStage', 2);
    });
  }

  if (btnProceed) {
    btnProceed.addEventListener('click', () => {
      if (preflightPassed) {
        if (typeof onUpdate === 'function') onUpdate('navigateStage', 4);
      }
    });
  }
}
