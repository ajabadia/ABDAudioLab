export const BRAND_CASIO = {
  id: 'Casio',
  name: 'Casio',
  logo: 'brands/casio-logo.svg',
  models: [
    {
      id: 'casio_cz101',
      name: 'Casio CZ-101',
      shortName: 'Casio CZ-101',
      category: 'Phase Distortion Synthesizer',
      deviceType: 'AUTOMATED_SYSEX',
      image: 'models/casio-cz101.webp',
      midi: true,
      protocol: 'Automated MIDI SysEx Parameter Spec',
      routingNotes: 'Line Out -> ADC In 1 • MIDI Out -> CZ-101 MIDI In',
      range: 'Phase Distortion (DCW) non-linear waveform shaper',
      cablingSteps: [
        'Connect MIDI Out from interface to Casio CZ MIDI IN using a 5-pin DIN cable.',
        'Connect CZ Line Out (1/4" TS) to Audio Interface In 1 (L).',
        'Ensure MIDI Channel is set to Channel 1 (Poly Mode).',
        'Transmit Init Patch via SysEx to recall unmodulated basic Phase Distortion waveform.'
      ],
      controls: [
        { name: 'DCW Depth', type: 'Slider', defaultVal: 0.80, unit: '%' },
        { name: 'Waveform', type: 'Knob', defaultVal: 0.0, unit: '%' },
        { name: 'DCA Level', type: 'Slider', defaultVal: 0.80, unit: '%' }
      ]
    },
    {
      id: 'casio_cz1000',
      name: 'Casio CZ-1000',
      shortName: 'Casio CZ-1000',
      category: 'Phase Distortion Synthesizer',
      deviceType: 'AUTOMATED_SYSEX',
      image: 'models/casio-cz1000.webp',
      midi: true,
      protocol: 'Automated MIDI SysEx Parameter Spec',
      routingNotes: 'Line Out -> ADC In 1 • MIDI Out -> CZ-1000 MIDI In',
      range: 'Full-size Phase Distortion synthesizer engine',
      cablingSteps: [
        'Connect MIDI Out from interface to CZ-1000 MIDI IN using a 5-pin DIN cable.',
        'Connect CZ Line Out to Audio Interface In 1 (L).',
        'Ensure MIDI Mode is set to Poly (Channel 1).',
        'Transmit Init Patch via SysEx to reset DCW/DCA 8-stage envelopes.'
      ],
      controls: [
        { name: 'DCW Depth', type: 'Slider', defaultVal: 0.80, unit: '%' },
        { name: 'Waveform', type: 'Knob', defaultVal: 0.0, unit: '%' },
        { name: 'DCA Level', type: 'Slider', defaultVal: 0.80, unit: '%' }
      ]
    },
    {
      id: 'casio_cz5000',
      name: 'Casio CZ-5000',
      shortName: 'Casio CZ-5000',
      category: 'Phase Distortion Synthesizer',
      deviceType: 'AUTOMATED_SYSEX',
      image: 'models/casio-cz5000.webp',
      midi: true,
      protocol: 'Automated MIDI SysEx & Built-in Sequencer',
      routingNotes: 'Stereo Line Out -> ADC In 1/2 • MIDI Out -> CZ-5000 MIDI In',
      range: 'Dual DCO Phase Distortion with onboard chorus',
      cablingSteps: [
        'Connect MIDI Out from interface to CZ-5000 MIDI IN.',
        'Connect Stereo Line Outputs to Audio Interface Inputs 1 & 2.',
        'Set Master Volume to nominal level (~75%).',
        'Transmit Init Patch via SysEx to reset dual DCO/DCW parameters.'
      ],
      controls: [
        { name: 'DCW Depth', type: 'Slider', defaultVal: 0.80, unit: '%' },
        { name: 'Waveform', type: 'Knob', defaultVal: 0.0, unit: '%' },
        { name: 'DCA Level', type: 'Slider', defaultVal: 0.80, unit: '%' }
      ]
    },
    {
      id: 'casio_cz1',
      name: 'Casio CZ-1',
      shortName: 'Casio CZ-1',
      category: 'Phase Distortion Synthesizer',
      deviceType: 'AUTOMATED_SYSEX',
      image: 'models/casio-cz1.webp',
      midi: true,
      protocol: 'Automated MIDI SysEx (Velocity & Aftertouch)',
      routingNotes: 'Stereo Line Out -> ADC In 1/2 • MIDI Out -> CZ-1 MIDI In',
      range: 'Flagship Phase Distortion synthesizer',
      cablingSteps: [
        'Connect MIDI Out from interface to CZ-1 MIDI IN.',
        'Connect Stereo Line Outputs to Audio Interface Inputs 1 & 2.',
        'Set Master Volume to nominal level (~75%).',
        'Transmit Init Patch via SysEx to recall unmodulated initialized voice.'
      ],
      controls: [
        { name: 'DCW Depth', type: 'Slider', defaultVal: 0.80, unit: '%' },
        { name: 'Waveform', type: 'Knob', defaultVal: 0.0, unit: '%' },
        { name: 'DCA Level', type: 'Slider', defaultVal: 0.80, unit: '%' }
      ]
    }
  ]
};

export const BRAND_YAMAHA = {
  id: 'Yamaha',
  name: 'Yamaha',
  logo: 'brands/yamaha-logo.svg',
  models: [
    {
      id: 'yamaha_dx7',
      name: 'Yamaha DX7 / DX7II',
      shortName: 'Yamaha DX7',
      category: 'FM Digital Synthesizer',
      deviceType: 'AUTOMATED_SYSEX',
      image: 'models/yamaha-dx7.webp',
      midi: true,
      protocol: 'Automated MIDI SysEx Bulk Dump & Parameter Change',
      routingNotes: 'DAC Out 1 -> Audio In (optional) • Line Out -> ADC In 1 • MIDI Out -> DX7 In',
      range: '6-Operator FM Synthesis • 32 Algorithms • 12-bit DAC non-linearities',
      cablingSteps: [
        'Connect MIDI Out from interface to DX7 MIDI IN using a 5-pin DIN cable.',
        'Connect DX7 Audio Out to Audio Interface In 1 (L).',
        'Ensure Memory Protect (Internal Memory) is switched OFF in Function Menu.',
        'Transmit Init Patch via SysEx (Algorithm 1, single sine carrier on Operator 1).'
      ],
      controls: [
        { name: 'Operator 1 Level', type: 'Slider', defaultVal: 0.80, unit: '%' },
        { name: 'Operator 2 Ratio', type: 'Slider', defaultVal: 0.50, unit: '%' },
        { name: 'Feedback Level', type: 'Slider', defaultVal: 0.0, unit: '%' }
      ]
    }
  ]
};
