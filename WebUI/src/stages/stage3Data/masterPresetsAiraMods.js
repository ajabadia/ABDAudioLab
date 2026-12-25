export const AIRA_MODS_PRESETS = [
  {
    typologyId: 'aira_12_adsr_envelope',
    displayName: 'Roland AIRA: 12. ADSR Envelope Generator',
    badgeText: 'AIRA',
    category: 'EurorackAiraSubmodules',
    contractFamily: 'roland_aira',
    blockType: 'TimeDynamic',
    compatibleDeviceTypes: ['MANUAL_EURORACK', 'AUTOMATED_SYSEX'],
    stimulusType: 'SyncPulses3',
    burstDurationSec: 2.00,
    captureMode: 'ADAPTIVE_ENVELOPE',
    defaultControls: [
      { id: 'attack', name: 'Attack Time', type: 'Slider', steps: 4, minPct: 0, maxPct: 100 },
      { id: 'decay', name: 'Decay Time', type: 'Slider', steps: 4, minPct: 0, maxPct: 100 },
      { id: 'sustain', name: 'Sustain Level', type: 'Slider', steps: 3, minPct: 0, maxPct: 100 },
      { id: 'release', name: 'Release Time', type: 'Slider', steps: 4, minPct: 0, maxPct: 100 }
    ]
  },
  {
    typologyId: 'aira_13_ar_envelope',
    displayName: 'Roland AIRA: 13. AR Attack-Release Envelope',
    badgeText: 'AIRA',
    category: 'EurorackAiraSubmodules',
    contractFamily: 'roland_aira',
    blockType: 'TimeDynamic',
    compatibleDeviceTypes: ['MANUAL_EURORACK', 'AUTOMATED_SYSEX'],
    stimulusType: 'SyncPulses3',
    burstDurationSec: 1.50,
    captureMode: 'ADAPTIVE_ENVELOPE',
    defaultControls: [
      { id: 'attack', name: 'Attack Time', type: 'Slider', steps: 4, minPct: 0, maxPct: 100 },
      { id: 'release', name: 'Release Time', type: 'Slider', steps: 4, minPct: 0, maxPct: 100 }
    ]
  },
  {
    typologyId: 'aira_14_multiwave_lfo',
    displayName: 'Roland AIRA: 14. Multi-Wave LFO Modulator',
    badgeText: 'AIRA',
    category: 'EurorackAiraSubmodules',
    contractFamily: 'roland_aira',
    blockType: 'CyclicModulator',
    compatibleDeviceTypes: ['MANUAL_EURORACK', 'AUTOMATED_SYSEX'],
    stimulusType: 'AmplitudeRamp',
    burstDurationSec: 3.00,
    captureMode: 'FIXED_TIME',
    defaultControls: [
      { id: 'rate', name: 'LFO Rate / Freq', type: 'Slider', steps: 6, minPct: 0, maxPct: 100 },
      { id: 'waveform', name: 'LFO Waveform Shape', type: 'Slider', steps: 4, minPct: 0, maxPct: 100 }
    ]
  },
  {
    typologyId: 'aira_15_dual_lfo',
    displayName: 'Roland AIRA: 15. Dual Cross-Modulated LFO',
    badgeText: 'AIRA',
    category: 'EurorackAiraSubmodules',
    contractFamily: 'roland_aira',
    blockType: 'CyclicModulator',
    compatibleDeviceTypes: ['MANUAL_EURORACK', 'AUTOMATED_SYSEX'],
    stimulusType: 'AmplitudeRamp',
    burstDurationSec: 3.00,
    captureMode: 'FIXED_TIME',
    defaultControls: [
      { id: 'rate1', name: 'LFO 1 Rate', type: 'Slider', steps: 4, minPct: 0, maxPct: 100 },
      { id: 'rate2', name: 'LFO 2 Rate', type: 'Slider', steps: 4, minPct: 0, maxPct: 100 },
      { id: 'depth', name: 'Cross-Mod Depth', type: 'Slider', steps: 3, minPct: 0, maxPct: 100 }
    ]
  },
  {
    typologyId: 'aira_24_sample_hold',
    displayName: 'Roland AIRA: 24. Sample & Hold (S&H) Circuit',
    badgeText: 'AIRA',
    category: 'EurorackAiraSubmodules',
    contractFamily: 'roland_aira',
    blockType: 'CyclicModulator',
    compatibleDeviceTypes: ['MANUAL_EURORACK', 'AUTOMATED_SYSEX'],
    stimulusType: 'SyncPulses3',
    burstDurationSec: 2.00,
    captureMode: 'FIXED_TIME',
    defaultControls: [
      { id: 'rate', name: 'Clock Rate', type: 'Slider', steps: 5, minPct: 0, maxPct: 100 }
    ]
  },
  {
    typologyId: 'aira_25_slew_limiter',
    displayName: 'Roland AIRA: 25. Slew Limiter / Portamento Glide',
    badgeText: 'AIRA',
    category: 'EurorackAiraSubmodules',
    contractFamily: 'roland_aira',
    blockType: 'TimeDynamic',
    compatibleDeviceTypes: ['MANUAL_EURORACK', 'AUTOMATED_SYSEX'],
    stimulusType: 'DiracDelta',
    burstDurationSec: 1.50,
    captureMode: 'FIXED_TIME',
    defaultControls: [
      { id: 'rise', name: 'Rise Slew Rate', type: 'Slider', steps: 4, minPct: 0, maxPct: 100 },
      { id: 'fall', name: 'Fall Slew Rate', type: 'Slider', steps: 4, minPct: 0, maxPct: 100 }
    ]
  }
];
