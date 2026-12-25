export const TARGET_RECIPES_PART2 = {
  'roland_aira_modular': {
    targetId: 'roland_aira_modular',
    hardwareImage: 'models/roland-airamodular.webp',
    hardwareName: 'Roland AIRA Modular',
    recipeName: 'Roland AIRA Modular (Submodule CV Matrix)',
    badgeText: 'AIRA',
    stimulusType: 'LogFarinaSweep',
    burstDurationSec: 1.0,
    captureMode: 'FIXED_TIME',
    isManual: true,
    controls: [
      { name: 'Cutoff / Color Knob', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 8 },
      { name: 'Resonance / Width Knob', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 4 },
      { name: 'CV In Attenuator', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 1 }
    ]
  },
  'behringer_deepmind12d': {
    targetId: 'behringer_deepmind12d',
    hardwareImage: 'models/behringer-deepmind12.webp',
    hardwareName: 'Behringer DeepMind 12D',
    recipeName: 'Behringer DeepMind 12D (Analog 2-Pole / 4-Pole Resonant Low-Pass VCF)',
    badgeText: 'DM12D',
    stimulusType: 'LogFarinaSweep',
    burstDurationSec: 1.0,
    captureMode: 'FIXED_TIME',
    isManual: false,
    controls: [
      { name: 'VCF Cutoff Frequency', type: 'Slider', minPct: 0, maxPct: 100, defaultSteps: 8 },
      { name: 'VCF Resonance (Q)', type: 'Slider', minPct: 0, maxPct: 100, defaultSteps: 4 },
      { name: 'VCF Slope (2-Pole / 4-Pole)', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 1 },
      { name: 'VCF Bass Boost', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 1 }
    ]
  },
  'roland_hs60': {
    targetId: 'roland_hs60',
    hardwareImage: 'models/roland-hs60.webp',
    hardwareName: 'Roland HS-60 Synth Plus',
    recipeName: 'Roland HS-60 (IR3109 Resonant Low-Pass VCF & BBD Chorus)',
    badgeText: 'HS60',
    stimulusType: 'LogFarinaSweep',
    burstDurationSec: 1.0,
    captureMode: 'FIXED_TIME',
    isManual: false,
    controls: [
      { name: 'HPF Cutoff Frequency', type: 'Slider', minPct: 0, maxPct: 100, defaultSteps: 8 },
      { name: 'VCF Cutoff Frequency', type: 'Slider', minPct: 0, maxPct: 100, defaultSteps: 4 },
      { name: 'VCF Resonance', type: 'Slider', minPct: 0, maxPct: 100, defaultSteps: 1 },
      { name: 'VCF Envelope Modulation', type: 'Slider', minPct: 0, maxPct: 100, defaultSteps: 1 }
    ]
  },
  'roland_mc303': {
    targetId: 'roland_mc303',
    hardwareImage: '',
    hardwareName: 'Roland MC-303 Groovebox',
    recipeName: 'Roland MC-303 (TC6116AF TVF, TVA & NRPN Profile)',
    badgeText: 'MC303',
    stimulusType: 'MidiNoteSweep',
    burstDurationSec: 1.5,
    captureMode: 'FIXED_TIME',
    isManual: false,
    controls: [
      { name: 'TVF Cutoff Freq', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 8 },
      { name: 'TVF Resonance', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 4 },
      { name: 'Env Attack Time', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 4 },
      { name: 'Env Decay Time', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 4 }
    ]
  },
  'roland_juno6': {
    targetId: 'roland_juno6',
    hardwareImage: 'models/roland-juno-6.webp',
    hardwareName: 'Roland Juno-6',
    recipeName: 'Roland Juno-6 (Analogue Panel Sliders)',
    badgeText: 'J6',
    stimulusType: 'LogFarinaSweep',
    burstDurationSec: 1.0,
    captureMode: 'FIXED_TIME',
    isManual: true,
    controls: [
      { name: 'HPF Cutoff Frequency', type: 'Slider', minPct: 0, maxPct: 100, defaultSteps: 8 },
      { name: 'VCF Cutoff Frequency', type: 'Slider', minPct: 0, maxPct: 100, defaultSteps: 4 },
      { name: 'VCF Resonance', type: 'Slider', minPct: 0, maxPct: 100, defaultSteps: 1 }
    ]
  },
  'korg_microkorg': {
    targetId: 'korg_microkorg',
    hardwareImage: 'models/korg-microkorg.webp',
    hardwareName: 'Korg microKORG',
    recipeName: 'Korg microKORG (DSP Modeled Multi-Mode Filter)',
    badgeText: 'mKORG',
    stimulusType: 'LogFarinaSweep',
    burstDurationSec: 1.0,
    captureMode: 'FIXED_TIME',
    isManual: false,
    controls: [
      { name: 'Filter Cutoff', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 8 },
      { name: 'Resonance', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 4 },
      { name: 'Filter EG Int', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 1 }
    ]
  },
  'casio_cz101': {
    targetId: 'casio_cz101',
    hardwareImage: 'models/casio-cz101.webp',
    hardwareName: 'Casio CZ-101 (Phase Distortion)',
    recipeName: 'Casio CZ-101 (DCW Phase Distortion Filter & Wave Shaper)',
    badgeText: 'CZ101',
    stimulusType: 'LogFarinaSweep',
    burstDurationSec: 1.0,
    captureMode: 'FIXED_TIME',
    isManual: false,
    controls: [
      { name: 'DCW Envelope Depth', type: 'Slider', minPct: 0, maxPct: 100, defaultSteps: 8 },
      { name: 'Waveform Select', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 4 },
      { name: 'DCA Level', type: 'Slider', minPct: 0, maxPct: 100, defaultSteps: 1 }
    ]
  },
  'casio_cz1000': {
    targetId: 'casio_cz1000',
    hardwareImage: 'models/casio-cz1000.webp',
    hardwareName: 'Casio CZ-1000',
    recipeName: 'Casio CZ-1000 (DCW Phase Distortion Filter & Wave Shaper)',
    badgeText: 'CZ1K',
    stimulusType: 'LogFarinaSweep',
    burstDurationSec: 1.0,
    captureMode: 'FIXED_TIME',
    isManual: false,
    controls: [
      { name: 'DCW Envelope Depth', type: 'Slider', minPct: 0, maxPct: 100, defaultSteps: 8 },
      { name: 'Waveform Select', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 4 },
      { name: 'DCA Level', type: 'Slider', minPct: 0, maxPct: 100, defaultSteps: 1 }
    ]
  }
};
