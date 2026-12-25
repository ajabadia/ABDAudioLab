export const BRAND_BOSS = {
  id: 'Boss',
  name: 'BOSS',
  logo: 'brands/boss-logo.svg',
  models: [
    {
      id: 'boss_ds1',
      name: 'BOSS DS-1 Distortion',
      shortName: 'BOSS DS-1',
      category: 'Analogue Distortion Pedal',
      deviceType: 'ANALOGUE_PEDAL',
      image: 'models/boss-ds1.webp',
      midi: false,
      protocol: 'Manual Knobs (Tone / Level / Distortion)',
      routingNotes: 'DAC Out 1 -> DS-1 Input -> DS-1 Output -> ADC In 1',
      range: 'Instrument Line Level • Anti-parallel clipping diodes',
      cablingSteps: [
        'Connect Audio Interface DAC Out 1 (L) to DS-1 INPUT using a shielded 1/4" TS cable.',
        'Connect DS-1 OUTPUT to Audio Interface ADC In 1 (L) using a shielded 1/4" TS cable.',
        'Ensure 9V DC isolated power supply is connected or 9V battery is fresh.',
        'Step on footswitch to engage effect and verify red CHECK LED is illuminated.',
        'Align physical TONE and DIST pots to 12 o\'clock (50%), LEVEL to unity gain (50%).'
      ],
      controls: [
        { name: 'TONE', type: 'Knob', defaultVal: 0.50, unit: '%' },
        { name: 'DIST', type: 'Knob', defaultVal: 0.50, unit: '%' },
        { name: 'LEVEL', type: 'Knob', defaultVal: 0.50, unit: '%' }
      ]
    }
  ]
};

export const BRAND_ROLAND = {
  id: 'Roland',
  name: 'Roland',
  logo: 'brands/roland-logo.svg',
  models: [
    {
      id: 'roland_juno106',
      name: 'Roland Juno-106',
      shortName: 'Roland Juno-106',
      category: 'Analog Polyphonic Synthesizer',
      deviceType: 'AUTOMATED_SYSEX',
      image: 'models/roland-juno-106.webp',
      midi: true,
      protocol: 'Automated MIDI SysEx & CC (DCO, VCF, VCA, Chorus)',
      routingNotes: 'DAC Out 1 (L/R) -> Juno Stereo In/Out -> ADC In 1 (L/R)',
      range: 'IR3109 / 80017A VCF/VCA modules • Full MIDI CC implementation',
      cablingSteps: [
        'Connect MIDI Out from interface to Juno-106 MIDI IN using a 5-pin DIN cable.',
        'Connect Juno-106 Stereo Outputs (L/MONO & R) to Audio Interface Inputs 1 & 2 using 1/4" TS cables.',
        'Set Rear Function Switch to Position III (Omni/Poly CC & SysEx enabled).',
        'Set Master Volume slider to nominal position (~75% / 2 o\'clock).'
      ],
      controls: [
        { name: 'VCF Cutoff', type: 'Slider', defaultVal: 0.75, unit: '%' },
        { name: 'VCF Resonance', type: 'Slider', defaultVal: 0.20, unit: '%' },
        { name: 'VCA Level', type: 'Slider', defaultVal: 0.80, unit: '%' }
      ]
    },
    {
      id: 'roland_juno60',
      name: 'Roland Juno-60',
      shortName: 'Roland Juno-60',
      category: 'Analog Polyphonic Synthesizer',
      deviceType: 'MANUAL_SYNTH',
      image: 'models/roland-juno-60.webp',
      midi: false,
      protocol: 'Manual DCB / Panel Sliders',
      routingNotes: 'Mono/Stereo Audio Out -> ADC In 1/2',
      range: 'Discrete IR3109 VCF filters',
      cablingSteps: [
        'Connect Juno-60 Mono/Stereo Output to Audio Interface In 1 (L) using a 1/4" TS cable.',
        'Power on synthesizer and set Master Volume slider to nominal playing level (~75%).',
        'Disengage Chorus buttons (or select Chorus I) for clean filter characterization.',
        'When clicking "Listen for Synth Note", play and hold a sustained key on the keyboard.'
      ],
      controls: [
        { name: 'HPF Cutoff', type: 'Slider', defaultVal: 0.0, unit: '%' },
        { name: 'VCF Cutoff', type: 'Slider', defaultVal: 0.75, unit: '%' },
        { name: 'VCF Resonance', type: 'Slider', defaultVal: 0.20, unit: '%' }
      ]
    },
    {
      id: 'roland_juno6',
      name: 'Roland Juno-6',
      shortName: 'Roland Juno-6',
      category: 'Analog Polyphonic Synthesizer',
      deviceType: 'MANUAL_SYNTH',
      image: 'models/roland-juno-6.webp',
      midi: false,
      protocol: 'Pure Analogue Panel Sliders',
      routingNotes: 'Mono/Stereo Audio Out -> ADC In 1/2',
      range: 'Discrete IR3109 VCF filters',
      cablingSteps: [
        'Connect Juno-6 Mono/Stereo Output to Audio Interface In 1 (L) using a 1/4" TS cable.',
        'Power on synthesizer and set Master Volume slider to nominal level (~75%).',
        'Disengage Chorus buttons (clean bypass) and verify VCF Cutoff slider is open.',
        'When clicking "Listen for Synth Note", play and hold a sustained key on the keyboard.'
      ],
      controls: [
        { name: 'HPF Cutoff', type: 'Slider', defaultVal: 0.0, unit: '%' },
        { name: 'VCF Cutoff', type: 'Slider', defaultVal: 0.75, unit: '%' },
        { name: 'VCF Resonance', type: 'Slider', defaultVal: 0.20, unit: '%' }
      ]
    },
    {
      id: 'roland_hs60',
      name: 'Roland HS-60 Synth Plus',
      shortName: 'Roland HS-60',
      category: 'Analog Polyphonic Synthesizer',
      deviceType: 'AUTOMATED_SYSEX',
      image: 'models/roland-hs60.webp',
      midi: true,
      protocol: 'Automated MIDI SysEx & CC',
      routingNotes: 'DAC Out 1 (L/R) -> HS-60 In/Out -> ADC In 1/2',
      range: 'Juno-106 internal engine with internal speakers',
      cablingSteps: [
        'Connect MIDI Out from interface to HS-60 MIDI IN using a 5-pin DIN cable.',
        'Connect HS-60 Stereo Outputs (L/R) to Audio Interface Inputs 1 & 2.',
        'Set Rear Function Switch to Position III (SysEx & CC enabled).',
        'Set Master Volume slider to nominal position (~75%).'
      ],
      controls: [
        { name: 'VCF Cutoff', type: 'Slider', defaultVal: 0.75, unit: '%' },
        { name: 'VCF Resonance', type: 'Slider', defaultVal: 0.20, unit: '%' },
        { name: 'VCA Level', type: 'Slider', defaultVal: 0.80, unit: '%' }
      ]
    },
    {
      id: 'roland_aira_modular',
      name: 'Roland AIRA Modular (Torcido / Bitrazer / Demora / Scooper)',
      shortName: 'Roland AIRA Modular',
      category: 'Eurorack DSP Module',
      deviceType: 'AUTOMATED_SYSEX',
      image: 'models/roland-airamodular.webp',
      midi: true,
      protocol: 'Automated SysEx / Eurorack ±10V CV / USB Audio 24-bit 96kHz',
      routingNotes: 'DAC Out 1 -> Modular Audio In -> Module Out -> ADC In 1',
      range: 'Eurorack ±10V CV / 96kHz Audio • Reconfigurable DSP submodules',
      cablingSteps: [
        'Connect Audio Interface Out 1 (L) to Module Audio In (L/Mono) with a 3.5mm TS mini-jack cable.',
        'Connect Module Audio Out (L/Mono) to Audio Interface In 1 (L) with a 3.5mm TS mini-jack cable.',
        'Connect USB cable from computer to AIRA module for 24-bit/96kHz digital control and SysEx automation.',
        'Set Module volume / attenuator pot to nominal position (~75% / 2 o\'clock).'
      ],
      controls: [
        { name: 'Cutoff / Color', type: 'Knob', defaultVal: 0.50, unit: '%' },
        { name: 'Resonance / Width', type: 'Knob', defaultVal: 0.0, unit: '%' },
        { name: 'Level / Atten', type: 'Knob', defaultVal: 0.75, unit: '%' }
      ]
    },
    {
      id: 'roland_mc303',
      name: 'Roland MC-303 Groovebox',
      shortName: 'Roland MC-303',
      category: 'Groovebox / Rompler',
      deviceType: 'AUTOMATED_MIDI_CC',
      image: '',
      midi: true,
      protocol: 'Automated MIDI NRPN & DT1 SysEx (Sound Module Mode)',
      routingNotes: 'MIDI Out -> MC-303 MIDI In | Mix Out L/R -> ADC In 1/2',
      range: 'TC6116AF 28-voice • 448 Tones & 12 Rhythm Sets',
      cablingSteps: [
        'Power on MC-303 while holding [PLAY MODE] to enter 16-part Sound Module mode.',
        'Connect MIDI Out from interface to MC-303 MIDI IN (5-pin DIN).',
        'Connect MC-303 Mix Out L/MONO & R to Audio Interface Inputs 1 & 2.',
        'Set Master Volume knob to ~75% and disable Reverb/Chorus sends (CC91/CC93 = 0) for dry captures.'
      ],
      controls: [
        { name: 'TVF Cutoff Freq', type: 'Knob', defaultVal: 0.50, unit: 'step' },
        { name: 'TVF Resonance', type: 'Knob', defaultVal: 0.50, unit: 'step' },
        { name: 'Env Attack Time', type: 'Knob', defaultVal: 0.50, unit: 'step' },
        { name: 'Env Decay Time', type: 'Knob', defaultVal: 0.50, unit: 'step' },
        { name: 'Env Release Time', type: 'Knob', defaultVal: 0.50, unit: 'step' }
      ]
    }
  ]
};
