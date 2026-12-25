export const TARGET_RECIPES_PART1 = {
  'boss_ds1': {
    targetId: 'boss_ds1',
    hardwareImage: 'models/boss-ds1.webp',
    hardwareName: 'BOSS DS-1 Distortion (Analogue Pedal)',
    recipeName: 'BOSS DS-1 Distortion (Analogue Pedal) (BOSS DS-1 Distortion (Analogue Pedal) Controls)',
    badgeText: 'DS1',
    stimulusType: 'SyncPulses3',
    burstDurationSec: 1.0,
    captureMode: 'FIXED_TIME',
    isManual: true,
    controls: [
      { name: 'TONE Potentiometer', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 8 },
      { name: 'LEVEL Potentiometer', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 4 },
      { name: 'DIST Potentiometer', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 1 }
    ]
  },
  'behringer_deepmind12': {
    targetId: 'behringer_deepmind12',
    hardwareImage: 'models/behringer-deepmind12.webp',
    hardwareName: 'Behringer DeepMind 12 / 12D',
    recipeName: 'Behringer DeepMind 12 / 12D (Analog 2-Pole / 4-Pole Resonant Low-Pass VCF)',
    badgeText: 'DM12',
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
  'behringer_deepmind6': {
    targetId: 'behringer_deepmind6',
    hardwareImage: 'models/behringer-deepmind6.webp',
    hardwareName: 'Behringer DeepMind 6',
    recipeName: 'Behringer DeepMind 6 (Analog Resonant Low-Pass VCF)',
    badgeText: 'DM6',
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
  'behringer_pro800': {
    targetId: 'behringer_pro800',
    hardwareImage: 'models/behringer-pro800.webp',
    hardwareName: 'Behringer PRO-800',
    recipeName: 'Behringer PRO-800 (Analog Polyphonic VCF)',
    badgeText: 'PRO',
    stimulusType: 'LogFarinaSweep',
    burstDurationSec: 1.0,
    captureMode: 'FIXED_TIME',
    isManual: false,
    controls: [
      { name: 'Filter Cutoff', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 8 },
      { name: 'Resonance', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 4 },
      { name: 'Filter Envelope Amount', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 1 }
    ]
  },
  'roland_juno106': {
    targetId: 'roland_juno106',
    hardwareImage: 'models/roland-juno-106.webp',
    hardwareName: 'Roland Juno-106',
    recipeName: 'Roland Juno-106 (IR3109 Resonant Low-Pass VCF)',
    badgeText: 'J106',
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
  'roland_juno60': {
    targetId: 'roland_juno60',
    hardwareImage: 'models/roland-juno-60.webp',
    hardwareName: 'Roland Juno-60',
    recipeName: 'Roland Juno-60 (Analogue Panel Sliders)',
    badgeText: 'J60',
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
  'yamaha_dx7': {
    targetId: 'yamaha_dx7',
    hardwareImage: 'models/yamaha-dx7.webp',
    hardwareName: 'Yamaha DX7',
    recipeName: 'Yamaha DX7 (FM Operator Matrix & Feedback)',
    badgeText: 'DX7',
    stimulusType: 'SineWave1kHz',
    burstDurationSec: 1.0,
    captureMode: 'FIXED_TIME',
    isManual: false,
    controls: [
      { name: 'Operator 1 Output Level', type: 'Slider', minPct: 0, maxPct: 100, defaultSteps: 8 },
      { name: 'Operator 2 Coarse Ratio', type: 'Slider', minPct: 0, maxPct: 100, defaultSteps: 4 },
      { name: 'Operator Feedback Level', type: 'Slider', minPct: 0, maxPct: 100, defaultSteps: 1 }
    ]
  },
  'korg_ms2000': {
    targetId: 'korg_ms2000',
    hardwareImage: 'models/korg-ms2000.webp',
    hardwareName: 'Korg MS2000 / MS2000R',
    recipeName: 'Korg MS2000 (DSP Modeled Multi-Mode Filter)',
    badgeText: 'MS2K',
    stimulusType: 'LogFarinaSweep',
    burstDurationSec: 1.0,
    captureMode: 'FIXED_TIME',
    isManual: false,
    controls: [
      { name: 'Filter Cutoff', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 8 },
      { name: 'Resonance', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 4 },
      { name: 'Filter EG Int', type: 'Knob', minPct: 0, maxPct: 100, defaultSteps: 1 }
    ]
  }
};
