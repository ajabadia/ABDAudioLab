export const FILTERS_AND_AIRA_PRESETS = [
  {
    typologyId: 'vcf_ladder_ota_svf',
    displayName: 'VCF Filter (Ladder, OTA, Sallen-Key, SVF, Diode)',
    badgeText: 'VCF',
    category: 'FiltersAndToneShapers',
    blockType: 'SpectrumFilter',
    compatibleDeviceTypes: ['AUTOMATED_MIDI_CC', 'AUTOMATED_NRPN', 'AUTOMATED_SYSEX', 'MANUAL_SYNTH', 'ANALOGUE_SYNTH', 'DIGITAL_SYNTH', 'MANUAL_EURORACK', 'DESKTOP_MODULE', 'VIRTUAL_PLUGIN'],
    stimulusType: 'LogFarinaSweep',
    burstDurationSec: 1.00,
    captureMode: 'FIXED_TIME',
    defaultControls: [
      { id: 'cutoff', name: 'VCF Cutoff Frequency', type: 'Knob', steps: 8, minPct: 0, maxPct: 100 },
      { id: 'resonance', name: 'VCF Resonance (Q)', type: 'Knob', steps: 4, minPct: 0, maxPct: 100 },
      { id: 'slope', name: 'VCF Slope (2-Pole / 4-Pole)', type: 'Switch', steps: 1, minPct: 0, maxPct: 100 },
      { id: 'boost', name: 'VCF Bass Boost', type: 'Switch', steps: 1, minPct: 0, maxPct: 100 }
    ]
  },
  {
    typologyId: 'filter_tpt_state_variable',
    displayName: 'TPT / ZDF Multi-Mode State Variable Filter (LP/BP/HP/Notch)',
    badgeText: 'SVF',
    category: 'FiltersAndToneShapers',
    blockType: 'SpectrumFilter',
    compatibleDeviceTypes: ['AUTOMATED_MIDI_CC', 'AUTOMATED_NRPN', 'AUTOMATED_SYSEX', 'MANUAL_SYNTH', 'ANALOGUE_SYNTH', 'DIGITAL_SYNTH', 'MANUAL_EURORACK', 'DESKTOP_MODULE', 'VIRTUAL_PLUGIN'],
    stimulusType: 'LogFarinaSweep',
    burstDurationSec: 1.00,
    captureMode: 'FIXED_TIME',
    defaultControls: [
      { id: 'cutoff', name: 'SVF Cutoff Freq', type: 'Knob', steps: 8, minPct: 0, maxPct: 100 },
      { id: 'q', name: 'SVF Resonance (Q)', type: 'Knob', steps: 4, minPct: 0, maxPct: 100 },
      { id: 'mode', name: 'Filter Mode (LP/BP/HP)', type: 'Switch', steps: 3, minPct: 0, maxPct: 100 }
    ]
  },
  {
    typologyId: 'filter_formant_vocal',
    displayName: 'Formant / Vocal Resonator Filter',
    badgeText: 'FRM',
    category: 'FiltersAndToneShapers',
    blockType: 'SpectrumFilter',
    compatibleDeviceTypes: ['AUTOMATED_MIDI_CC', 'AUTOMATED_NRPN', 'AUTOMATED_SYSEX', 'MANUAL_SYNTH', 'ANALOGUE_SYNTH', 'DIGITAL_SYNTH', 'MANUAL_EURORACK', 'DESKTOP_MODULE', 'STUDIO_OUTBOARD', 'VIRTUAL_PLUGIN'],
    stimulusType: 'LogFarinaSweep',
    burstDurationSec: 1.50,
    captureMode: 'FIXED_TIME',
    defaultControls: [
      { id: 'vowel', name: 'Formant Vowel Morph (A-E-I-O-U)', type: 'Knob', steps: 5, minPct: 0, maxPct: 100 },
      { id: 'intensity', name: 'Resonator Intensity', type: 'Knob', steps: 3, minPct: 0, maxPct: 100 }
    ]
  },
  {
    typologyId: 'eq_parametric_graphic',
    displayName: 'Parametric / Graphic Equalizer',
    badgeText: 'EQ',
    category: 'FiltersAndToneShapers',
    blockType: 'SpectrumFilter',
    compatibleDeviceTypes: ['ALL', 'ANALOGUE_PEDAL', 'STUDIO_OUTBOARD', 'PREAMP', 'AUTOMATED_MIDI_CC', 'AUTOMATED_NRPN', 'AUTOMATED_SYSEX', 'MANUAL_SYNTH', 'ANALOGUE_SYNTH', 'DIGITAL_SYNTH', 'MANUAL_EURORACK', 'DESKTOP_MODULE', 'VIRTUAL_PLUGIN', 'CABINET'],
    stimulusType: 'LogFarinaSweep',
    burstDurationSec: 1.00,
    captureMode: 'FIXED_TIME',
    defaultControls: [
      { id: 'freq', name: 'Bell Frequency', type: 'Knob', steps: 5, minPct: 0, maxPct: 100 },
      { id: 'gain', name: 'Band Gain (-12dB to +12dB)', type: 'Knob', steps: 5, minPct: 0, maxPct: 100 },
      { id: 'q', name: 'Q Bandwidth', type: 'Knob', steps: 3, minPct: 0, maxPct: 100 }
    ]
  },
  {
    typologyId: 'filter_comb',
    displayName: 'Comb Filter (Positive / Negative Feedback)',
    badgeText: 'CMB',
    category: 'FiltersAndToneShapers',
    blockType: 'SpectrumFilter',
    compatibleDeviceTypes: ['AUTOMATED_MIDI_CC', 'AUTOMATED_NRPN', 'AUTOMATED_SYSEX', 'MANUAL_SYNTH', 'ANALOGUE_SYNTH', 'DIGITAL_SYNTH', 'MANUAL_EURORACK', 'DESKTOP_MODULE', 'STUDIO_OUTBOARD', 'VIRTUAL_PLUGIN'],
    stimulusType: 'LogFarinaSweep',
    burstDurationSec: 1.50,
    captureMode: 'FIXED_TIME',
    defaultControls: [
      { id: 'frequency', name: 'Comb Frequency / Delay', type: 'Knob', steps: 8, minPct: 0, maxPct: 100 },
      { id: 'feedback', name: 'Feedback Ratio', type: 'Knob', steps: 4, minPct: 0, maxPct: 100 }
    ]
  },
  {
    typologyId: 'aira_01_ladder_lpf',
    displayName: 'Roland AIRA: 01. Ladder Low-Pass Filter (-24dB/Oct)',
    badgeText: 'AIRA',
    category: 'EurorackAiraSubmodules',
    contractFamily: 'roland_aira',
    blockType: 'SpectrumFilter',
    compatibleDeviceTypes: ['MANUAL_EURORACK', 'AUTOMATED_SYSEX'],
    stimulusType: 'LogFarinaSweep',
    burstDurationSec: 1.00,
    captureMode: 'FIXED_TIME',
    defaultControls: [
      { id: 'cutoff', name: 'Cutoff Freq', type: 'Slider', steps: 8, minPct: 0, maxPct: 100 },
      { id: 'resonance', name: 'Resonance', type: 'Slider', steps: 4, minPct: 0, maxPct: 100 }
    ]
  },
  {
    typologyId: 'aira_02_resonant_filter',
    displayName: 'Roland AIRA: 02. Resonant Filter (-18dB/Oct)',
    badgeText: 'AIRA',
    category: 'EurorackAiraSubmodules',
    contractFamily: 'roland_aira',
    blockType: 'SpectrumFilter',
    compatibleDeviceTypes: ['MANUAL_EURORACK', 'AUTOMATED_SYSEX'],
    stimulusType: 'LogFarinaSweep',
    burstDurationSec: 1.00,
    captureMode: 'FIXED_TIME',
    defaultControls: [
      { id: 'cutoff', name: 'Cutoff Freq', type: 'Slider', steps: 8, minPct: 0, maxPct: 100 },
      { id: 'resonance', name: 'Resonance', type: 'Slider', steps: 4, minPct: 0, maxPct: 100 }
    ]
  },
  {
    typologyId: 'aira_03_high_pass',
    displayName: 'Roland AIRA: 03. High-Pass Filter (-12dB/Oct)',
    badgeText: 'AIRA',
    category: 'EurorackAiraSubmodules',
    contractFamily: 'roland_aira',
    blockType: 'SpectrumFilter',
    compatibleDeviceTypes: ['MANUAL_EURORACK', 'AUTOMATED_SYSEX'],
    stimulusType: 'LogFarinaSweep',
    burstDurationSec: 1.00,
    captureMode: 'FIXED_TIME',
    defaultControls: [
      { id: 'cutoff', name: 'HPF Cutoff Freq', type: 'Slider', steps: 8, minPct: 0, maxPct: 100 }
    ]
  },
  {
    typologyId: 'aira_04_band_pass',
    displayName: 'Roland AIRA: 04. Band-Pass Filter (BPF)',
    badgeText: 'AIRA',
    category: 'EurorackAiraSubmodules',
    contractFamily: 'roland_aira',
    blockType: 'SpectrumFilter',
    compatibleDeviceTypes: ['MANUAL_EURORACK', 'AUTOMATED_SYSEX'],
    stimulusType: 'LogFarinaSweep',
    burstDurationSec: 1.00,
    captureMode: 'FIXED_TIME',
    defaultControls: [
      { id: 'center_freq', name: 'Center Freq', type: 'Slider', steps: 8, minPct: 0, maxPct: 100 },
      { id: 'bandwidth', name: 'Bandwidth (Q)', type: 'Slider', steps: 4, minPct: 0, maxPct: 100 }
    ]
  },
  {
    typologyId: 'aira_05_formant_filter',
    displayName: 'Roland AIRA: 05. Formant Vocal Filter',
    badgeText: 'AIRA',
    category: 'EurorackAiraSubmodules',
    contractFamily: 'roland_aira',
    blockType: 'SpectrumFilter',
    compatibleDeviceTypes: ['MANUAL_EURORACK', 'AUTOMATED_SYSEX'],
    stimulusType: 'LogFarinaSweep',
    burstDurationSec: 1.00,
    captureMode: 'FIXED_TIME',
    defaultControls: [
      { id: 'vowel', name: 'Vowel Frequency', type: 'Slider', steps: 5, minPct: 0, maxPct: 100 }
    ]
  },
  {
    typologyId: 'aira_06_svf_multimode',
    displayName: 'Roland AIRA: 06. State Variable Filter (SVF Multi-Mode)',
    badgeText: 'AIRA',
    category: 'EurorackAiraSubmodules',
    contractFamily: 'roland_aira',
    blockType: 'SpectrumFilter',
    compatibleDeviceTypes: ['MANUAL_EURORACK', 'AUTOMATED_SYSEX'],
    stimulusType: 'LogFarinaSweep',
    burstDurationSec: 1.00,
    captureMode: 'FIXED_TIME',
    defaultControls: [
      { id: 'cutoff', name: 'Cutoff Freq', type: 'Slider', steps: 8, minPct: 0, maxPct: 100 },
      { id: 'resonance', name: 'Resonance', type: 'Slider', steps: 4, minPct: 0, maxPct: 100 }
    ]
  }
];
