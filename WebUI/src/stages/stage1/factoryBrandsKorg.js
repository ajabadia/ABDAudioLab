export const BRAND_KORG = {
  id: 'Korg',
  name: 'Korg',
  logo: 'brands/korg-logo.svg',
  models: [
    {
      id: 'korg_ms2000',
      name: 'Korg MS2000 / MS2000R',
      shortName: 'Korg MS2000',
      category: 'Virtual Analog Synthesizer',
      deviceType: 'AUTOMATED_MIDI_CC',
      image: 'models/korg-ms2000.webp',
      midi: true,
      protocol: 'Automated MIDI CC & NRPN',
      routingNotes: 'DAC Out 1 -> MS2000 Audio In -> Audio Out -> ADC In 1',
      range: 'Stereo Line Level • DSP modelled filters: LPF, BPF, HPF',
      cablingSteps: [
        'Connect MIDI Out from interface to MS2000 MIDI IN using a 5-pin DIN cable.',
        'Connect MS2000 Output (L/MONO) to Audio Interface In 1 (L) using a 1/4" TS cable.',
        'Power on MS2000 and set Main Volume knob to nominal position (~75% / 2 o\'clock).',
        'Transmit Init Patch via MIDI to recall neutral single-timbre initialized voice.'
      ],
      controls: [
        { name: 'Filter Cutoff', type: 'Knob', defaultVal: 0.70, unit: '%' },
        { name: 'Resonance', type: 'Knob', defaultVal: 0.25, unit: '%' },
        { name: 'Filter EG Int', type: 'Knob', defaultVal: 0.50, unit: '%' }
      ]
    },
    {
      id: 'korg_microkorg',
      name: 'Korg microKORG',
      shortName: 'Korg microKORG',
      category: 'Virtual Analog Synthesizer',
      deviceType: 'AUTOMATED_MIDI_CC',
      image: 'models/korg-microkorg.webp',
      midi: true,
      protocol: 'Automated MIDI CC',
      routingNotes: 'DAC Out 1 -> microKORG Audio In -> Audio Out -> ADC In 1',
      range: 'MS2000 DSP Core • Full MIDI CC implementation',
      cablingSteps: [
        'Connect MIDI Out from interface to microKORG MIDI IN.',
        'Connect microKORG Line Out (L/MONO) to Audio Interface In 1 (L).',
        'Set Volume knob to nominal (~75%).',
        'Transmit Init Patch via MIDI CC to reset synth engine parameters.'
      ],
      controls: [
        { name: 'Filter Cutoff', type: 'Knob', defaultVal: 0.70, unit: '%' },
        { name: 'Resonance', type: 'Knob', defaultVal: 0.25, unit: '%' },
        { name: 'Filter EG Int', type: 'Knob', defaultVal: 0.50, unit: '%' }
      ]
    },
    {
      id: 'korg_prophecy',
      name: 'Korg Prophecy',
      shortName: 'Korg Prophecy',
      category: 'MOSS Monophonic Synthesizer',
      deviceType: 'AUTOMATED_MIDI_CC',
      image: 'models/korg-prophecy.webp',
      midi: true,
      protocol: 'Automated MIDI SysEx & CC',
      routingNotes: 'DAC Out 1 -> Audio In -> Audio Out -> ADC In 1',
      range: 'MOSS Physical Modeling Synthesis',
      cablingSteps: [
        'Connect MIDI Out from interface to Prophecy MIDI IN.',
        'Connect Prophecy Output (L/MONO) to Audio Interface In 1 (L).',
        'Set Output Level knob to nominal (~75%).',
        'Transmit Init Patch via MIDI to initialize MOSS DSP filter and oscillator model.'
      ],
      controls: [
        { name: 'Filter 1 Cutoff', type: 'Knob', defaultVal: 0.70, unit: '%' },
        { name: 'Filter 1 Res', type: 'Knob', defaultVal: 0.25, unit: '%' },
        { name: 'Waveform/Sub', type: 'Knob', defaultVal: 0.50, unit: '%' }
      ]
    }
  ]
};
