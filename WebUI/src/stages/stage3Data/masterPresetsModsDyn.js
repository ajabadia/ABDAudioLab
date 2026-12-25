export const CZ_MODS_DYN_PRESETS = [
  {
    typologyId: 'cz_dcw_waveshaping',
    displayName: 'Casio CZ: DCW Phase Distortion Waveshaper (Virtual VCF)',
    badgeText: 'DCW',
    category: 'CasioCZ',
    contractFamily: 'casio_cz',
    blockType: 'SpectrumFilter',
    compatibleDeviceTypes: ['AUTOMATED_SYSEX', 'AUTOMATED_MIDI_CC', 'DIGITAL_SYNTH', 'ANALOGUE_SYNTH'],
    stimulusType: 'LogFarinaSweep',
    burstDurationSec: 1.00,
    captureMode: 'FIXED_TIME',
    defaultControls: [
      { id: 'dcw_depth', name: 'DCW Envelope Depth', type: 'Slider', steps: 8, minPct: 0, maxPct: 100 },
      { id: 'wave_select', name: 'Waveform Select (Saw / Square / Resonant)', type: 'Switch', steps: 4, minPct: 0, maxPct: 100 }
    ]
  },
  {
    typologyId: 'env_generator_adsr',
    displayName: 'Envelope Generator (ADSR / AR / Function Gen)',
    badgeText: 'ENV',
    category: 'ModulatorsAndEnvelopes',
    blockType: 'TimeDynamic',
    compatibleDeviceTypes: ['AUTOMATED_MIDI_CC', 'AUTOMATED_NRPN', 'AUTOMATED_SYSEX', 'MANUAL_SYNTH', 'ANALOGUE_SYNTH', 'DIGITAL_SYNTH', 'MANUAL_EURORACK', 'DESKTOP_MODULE', 'VIRTUAL_PLUGIN'],
    stimulusType: 'SyncPulses3',
    burstDurationSec: 2.00,
    captureMode: 'ADAPTIVE_ENVELOPE',
    defaultControls: [
      { id: 'attack', name: 'Attack Time', type: 'Knob', steps: 4, minPct: 0, maxPct: 100 },
      { id: 'decay', name: 'Decay Time', type: 'Knob', steps: 4, minPct: 0, maxPct: 100 },
      { id: 'sustain', name: 'Sustain Level', type: 'Knob', steps: 3, minPct: 0, maxPct: 100 },
      { id: 'release', name: 'Release Time', type: 'Knob', steps: 4, minPct: 0, maxPct: 100 }
    ]
  },
  {
    typologyId: 'lfo_sample_hold',
    displayName: 'LFO & Sample / Hold Circuit',
    badgeText: 'LFO',
    category: 'ModulatorsAndEnvelopes',
    blockType: 'CyclicModulator',
    compatibleDeviceTypes: ['AUTOMATED_MIDI_CC', 'AUTOMATED_NRPN', 'AUTOMATED_SYSEX', 'MANUAL_SYNTH', 'ANALOGUE_SYNTH', 'DIGITAL_SYNTH', 'MANUAL_EURORACK', 'DESKTOP_MODULE', 'VIRTUAL_PLUGIN'],
    stimulusType: 'AmplitudeRamp',
    burstDurationSec: 3.00,
    captureMode: 'FIXED_TIME',
    defaultControls: [
      { id: 'rate', name: 'LFO Rate / Frequency', type: 'Knob', steps: 6, minPct: 0, maxPct: 100 }
    ]
  },
  {
    typologyId: 'vca_attenuverter',
    displayName: 'VCA & Attenuverter (Lin/Exp Response & Bleed)',
    badgeText: 'VCA',
    category: 'DynamicsAndNonLinear',
    blockType: 'AmplitudeGain',
    compatibleDeviceTypes: ['ANALOGUE_PEDAL', 'MANUAL_EURORACK', 'AUTOMATED_MIDI_CC', 'AUTOMATED_NRPN', 'AUTOMATED_SYSEX', 'MANUAL_SYNTH', 'ANALOGUE_SYNTH', 'DIGITAL_SYNTH', 'STUDIO_OUTBOARD', 'PREAMP', 'DESKTOP_MODULE', 'VIRTUAL_PLUGIN'],
    stimulusType: 'AmplitudeRamp',
    burstDurationSec: 1.00,
    captureMode: 'FIXED_TIME',
    defaultControls: [
      { id: 'cv_level', name: 'CV Bias / Gain Level', type: 'Knob', steps: 8, minPct: 0, maxPct: 100 },
      { id: 'response', name: 'Response Curve (Lin/Exp)', type: 'Switch', steps: 2, minPct: 0, maxPct: 100 }
    ]
  },
  {
    typologyId: 'saturator_fuzz_tube',
    displayName: 'Saturator / Fuzz / Tube Preamp / Wavefolder',
    badgeText: 'SAT',
    category: 'DynamicsAndNonLinear',
    blockType: 'WaveShaper',
    compatibleDeviceTypes: ['ANALOGUE_PEDAL', 'STUDIO_OUTBOARD', 'PREAMP', 'AUTOMATED_MIDI_CC', 'AUTOMATED_NRPN', 'AUTOMATED_SYSEX', 'MANUAL_SYNTH', 'ANALOGUE_SYNTH', 'DIGITAL_SYNTH', 'MANUAL_EURORACK', 'DESKTOP_MODULE', 'VIRTUAL_PLUGIN'],
    stimulusType: 'SineWave1kHz',
    burstDurationSec: 1.00,
    captureMode: 'FIXED_TIME',
    defaultControls: [
      { id: 'drive', name: 'Drive / Saturation Gain', type: 'Knob', steps: 8, minPct: 0, maxPct: 100 },
      { id: 'bias', name: 'Asymmetry / Tube Bias', type: 'Knob', steps: 4, minPct: 0, maxPct: 100 }
    ]
  },
  {
    typologyId: 'pedal_overdrive_distortion',
    displayName: 'Guitar Overdrive / Distortion Pedal (Drive & Tone Stack)',
    badgeText: 'PEDAL',
    category: 'DynamicsAndNonLinear',
    blockType: 'WaveShaper',
    compatibleDeviceTypes: ['ANALOGUE_PEDAL', 'STUDIO_OUTBOARD', 'PREAMP', 'VIRTUAL_PLUGIN', 'DESKTOP_MODULE'],
    stimulusType: 'LogFarinaSweep',
    burstDurationSec: 1.00,
    captureMode: 'FIXED_TIME',
    defaultControls: [
      { id: 'drive', name: 'Drive / Gain', type: 'Knob', steps: 5, minPct: 0, maxPct: 100 },
      { id: 'tone', name: 'Tone / EQ Filter', type: 'Knob', steps: 5, minPct: 0, maxPct: 100 },
      { id: 'level', name: 'Output Level', type: 'Knob', steps: 1, minPct: 0, maxPct: 100 }
    ]
  },
  {
    typologyId: 'analog_tape_saturation',
    displayName: 'Analog Tape Saturation & Magnetic Hysteresis',
    badgeText: 'TAPE',
    category: 'DynamicsAndNonLinear',
    blockType: 'WaveShaper',
    compatibleDeviceTypes: ['ANALOGUE_PEDAL', 'STUDIO_OUTBOARD', 'PREAMP', 'DESKTOP_MODULE', 'VIRTUAL_PLUGIN'],
    stimulusType: 'SineWave1kHz',
    burstDurationSec: 1.50,
    captureMode: 'FIXED_TIME',
    defaultControls: [
      { id: 'input_drive', name: 'Input Drive / Saturation', type: 'Knob', steps: 6, minPct: 0, maxPct: 100 },
      { id: 'tape_speed', name: 'Tape Speed (7.5 / 15 / 30 ips)', type: 'Switch', steps: 3, minPct: 0, maxPct: 100 }
    ]
  },
  {
    typologyId: 'compressor_limiter_gate',
    displayName: 'Compressor / Limiter / Gate Dynamics',
    badgeText: 'CMP',
    category: 'DynamicsAndNonLinear',
    blockType: 'TimeDynamic',
    compatibleDeviceTypes: ['ANALOGUE_PEDAL', 'STUDIO_OUTBOARD', 'PREAMP', 'AUTOMATED_MIDI_CC', 'MANUAL_SYNTH', 'ANALOGUE_SYNTH', 'DESKTOP_MODULE', 'VIRTUAL_PLUGIN'],
    stimulusType: 'AmplitudeRamp',
    burstDurationSec: 2.00,
    captureMode: 'ADAPTIVE_ENVELOPE',
    defaultControls: [
      { id: 'threshold', name: 'Compression Threshold', type: 'Knob', steps: 5, minPct: 0, maxPct: 100 },
      { id: 'ratio', name: 'Compression Ratio', type: 'Knob', steps: 4, minPct: 0, maxPct: 100 },
      { id: 'release', name: 'Release Recovery Time', type: 'Knob', steps: 3, minPct: 0, maxPct: 100 }
    ]
  }
];
