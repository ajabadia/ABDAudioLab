import { normalizeParamStep } from '../../components/hardwareControls.js';

/**
 * Resolves device excitation mode, cabling steps, routing ports, and baseline controls.
 */
export function resolvePreflightContext(target, audioDev) {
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

  let probeMode = 'AUDIO_INJECTION';
  if (isPlugin || (isSynth && hasMidi)) {
    probeMode = 'MIDI_NOTE';
  } else if (isSynth && !hasMidi) {
    probeMode = 'MANUAL_SYNTH_NOTE';
  }

  const isAutomatedMidi = !isPlugin && (
    hasMidi ||
    target?.deviceType === 'AUTOMATED_SYSEX' ||
    target?.deviceType === 'AUTOMATED_MIDI_CC' ||
    (target?.protocol && /midi|sysex/i.test(target.protocol)) ||
    target?.contractFamily === 'roland_aira' ||
    (target?.id && target.id.startsWith('roland_aira'))
  );

  const cablingSteps = resolveCablingSteps(target, { isPlugin, isEurorackOrModular, hasMidi, probeMode });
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
  const baselineControls = resolveBaselineControls(target, isEurorackOrModular, probeMode === 'MANUAL_SYNTH_NOTE');

  return {
    target,
    audioDev,
    isPlugin,
    hasMidi,
    isEurorackOrModular,
    probeMode,
    isAutomatedMidi,
    isManualSynth: probeMode === 'MANUAL_SYNTH_NOTE',
    cablingSteps,
    stimulusPort,
    responsePort,
    baselineControls
  };
}

function resolveCablingSteps(target, flags) {
  if (target?.cablingSteps && Array.isArray(target.cablingSteps) && target.cablingSteps.length > 0) {
    return target.cablingSteps.map(s => ({ text: typeof s === 'string' ? s : s.text, done: false }));
  }
  if (target?.routingGuide?.steps && Array.isArray(target.routingGuide.steps) && target.routingGuide.steps.length > 0) {
    return target.routingGuide.steps.map(s => ({ text: s, done: false }));
  }
  if (target?.wiringGuide?.steps && Array.isArray(target.wiringGuide.steps) && target.wiringGuide.steps.length > 0) {
    return target.wiringGuide.steps.map(s => ({ text: s, done: false }));
  }
  if (flags.isPlugin) {
    return [
      { text: 'DAW / Test Host internal 64-bit audio bus connected directly to plugin input.', done: true },
      { text: 'Plugin output routed directly to host measurement receiver without converter coloration.', done: true }
    ];
  }
  if (flags.isEurorackOrModular) {
    return [
      { text: 'Connect Audio Interface Out 1 (L) to Module Audio In (L/Mono) with a 3.5mm TS mini-jack cable (or 1/4" to 3.5mm adapter).', done: false },
      { text: 'Connect Module Audio Out (L/Mono) to Audio Interface In 1 (L) with a 3.5mm TS mini-jack cable.', done: false },
      { text: flags.hasMidi ? 'Connect USB cable from computer to AIRA module for 24-bit/96kHz digital control and SysEx automation.' : 'Verify Eurorack case power rails (+12V/-12V/5V) are energized.', done: false },
      { text: 'Set Module volume / attenuator pot to nominal position (~75% / 2 o\'clock) avoiding Eurorack signal clipping.', done: false }
    ];
  }
  if (flags.probeMode === 'MIDI_NOTE') {
    return [
      { text: 'Connect USB cable or 5-pin DIN MIDI Out from interface to synthesizer MIDI IN.', done: false },
      { text: 'Connect Synthesizer Main / Left Audio Output to Audio Interface In 1 with 1/4" TS/TRS cable.', done: false },
      { text: 'Power on the synthesizer and set master output volume to nominal position (~75% / 2 o\'clock).', done: false }
    ];
  }
  if (flags.probeMode === 'MANUAL_SYNTH_NOTE') {
    return [
      { text: 'Connect Synthesizer Main / Left Audio Output to Audio Interface In 1 (L) using a 1/4" TS/TRS cable.', done: false },
      { text: 'Power on the analog synthesizer and set master volume to nominal playing level (~75%).', done: false },
      { text: 'Ensure a playable oscillator/patch is unmuted with filter cutoff and sustain open.', done: false }
    ];
  }
  return [
    { text: 'Connect Audio Interface Out 1 (L) to pedal instrument input using a shielded 1/4" TS cable.', done: false },
    { text: 'Connect pedal output to Audio Interface In 1 (L) using a shielded 1/4" TS cable.', done: false },
    { text: 'Power the pedal with an isolated 9V DC center-negative power supply.', done: false },
    { text: 'Engage the footswitch on the pedal and verify the LED status indicator is active.', done: false }
  ];
}

function resolveBaselineControls(target, isEurorackOrModular, isManualSynth) {
  if (target?.controls && Array.isArray(target.controls) && target.controls.length > 0) {
    return target.controls.map((c, i) => normalizeParamStep({
      paramName: c.name || `Knob ${i + 1}`,
      controlType: c.type || 'Knob',
      normalizedValue: typeof c.defaultVal === 'number' ? c.defaultVal : 0.5,
      minNormalized: 0.0,
      maxNormalized: 1.0,
      unit: c.unit || ''
    }, i));
  }
  if (isEurorackOrModular) {
    return [
      normalizeParamStep({ paramName: 'CUTOFF / COLOR', controlType: 'Knob', normalizedValue: 0.50, unit: '%' }, 0),
      normalizeParamStep({ paramName: 'RESONANCE / WIDTH', controlType: 'Knob', normalizedValue: 0.0, unit: '%' }, 1),
      normalizeParamStep({ paramName: 'LEVEL / ATTEN', controlType: 'Knob', normalizedValue: 0.75, unit: '%' }, 2)
    ];
  }
  if (isManualSynth) {
    return [
      normalizeParamStep({ paramName: 'CUTOFF / VCF', controlType: 'Knob', normalizedValue: 0.75, unit: '%' }, 0),
      normalizeParamStep({ paramName: 'RESONANCE', controlType: 'Knob', normalizedValue: 0.20, unit: '%' }, 1),
      normalizeParamStep({ paramName: 'SUSTAIN / VCA', controlType: 'Knob', normalizedValue: 0.80, unit: '%' }, 2)
    ];
  }
  return [
    normalizeParamStep({ paramName: 'GAIN / DRIVE', controlType: 'Knob', normalizedValue: 0.25, unit: '%' }, 0),
    normalizeParamStep({ paramName: 'TONE / FILTER', controlType: 'Knob', normalizedValue: 0.50, unit: '%' }, 1),
    normalizeParamStep({ paramName: 'LEVEL / VOL', controlType: 'Knob', normalizedValue: 0.50, unit: '%' }, 2)
  ];
}
