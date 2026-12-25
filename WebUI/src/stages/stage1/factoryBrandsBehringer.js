export const BRAND_BEHRINGER = {
  id: 'Behringer',
  name: 'Behringer',
  logo: 'brands/behringer-logo.svg',
  models: [
    {
      id: 'behringer_deepmind12',
      name: 'Behringer DeepMind 12 / 6',
      shortName: 'Behringer DeepMind 12',
      category: 'Analog Polyphonic Synthesizer',
      deviceType: 'AUTOMATED_MIDI_CC',
      image: 'models/behringer-deepmind12.webp',
      midi: true,
      protocol: 'Automated MIDI CC Matrix',
      routingNotes: 'Balanced +4 dBu Line In -> Synth -> Audio Out -> ADC In 1/2',
      range: 'Balanced +4 dBu Line Level • Complete Mod Matrix CC Mapping',
      cablingSteps: [
        'Connect USB cable from computer to DeepMind for automated CC and SysEx control.',
        'Connect DeepMind Main Outputs (L/MONO & R) to Audio Interface Inputs 1 & 2.',
        'Set Master Volume slider to nominal position (~75%).',
        'Transmit Init Patch to bypass internal FX processors (Dry Mode) and isolate analogue VCF.'
      ],
      controls: [
        { name: 'VCF Cutoff', type: 'Slider', defaultVal: 0.75, unit: '%' },
        { name: 'VCF Resonance', type: 'Slider', defaultVal: 0.25, unit: '%' },
        { name: 'VCF Bass Boost', type: 'Knob', defaultVal: 0.0, unit: '%' }
      ]
    },
    {
      id: 'behringer_pro800',
      name: 'Behringer PRO-800',
      shortName: 'Behringer PRO-800',
      category: 'Desktop Analog Module',
      deviceType: 'AUTOMATED_MIDI_CC',
      image: 'models/behringer-pro800.webp',
      midi: true,
      protocol: 'Automated MIDI CC & SysEx',
      routingNotes: 'Audio Out -> ADC In 1/2 • MIDI Out -> PRO-800 MIDI In',
      range: 'Curtis CEM3320 Clone Analogue VCF • Prophet-600 architecture',
      cablingSteps: [
        'Connect USB cable (or 5-pin DIN MIDI Out) from computer to PRO-800 MIDI IN.',
        'Connect PRO-800 Audio Output to Audio Interface In 1 (L).',
        'Set Master Volume to nominal level (~75%).',
        'Transmit Init Patch via MIDI CC to reset Curtis CEM3320 clone filter and envelopes.'
      ],
      controls: [
        { name: 'Filter Cutoff', type: 'Knob', defaultVal: 0.70, unit: '%' },
        { name: 'Resonance', type: 'Knob', defaultVal: 0.20, unit: '%' },
        { name: 'Filter Env', type: 'Knob', defaultVal: 0.50, unit: '%' }
      ]
    },
    {
      id: 'behringer_provs_mini',
      name: 'Behringer PRO-VS Mini',
      shortName: 'Behringer PRO-VS Mini',
      category: 'Hybrid Vector Synthesizer',
      deviceType: 'AUTOMATED_MIDI_CC',
      image: 'models/behringer-provs-mini.webp',
      midi: true,
      protocol: 'Automated MIDI CC (Joystick & Filter)',
      routingNotes: 'Headphone/Line Out -> ADC In 1',
      range: 'Vector synthesis with analogue low-pass filter',
      cablingSteps: [
        'Connect USB cable from computer to PRO-VS Mini for USB MIDI and power.',
        'Connect Headphone/Line Out (3.5mm TRS) to Audio Interface In 1 (L).',
        'Set Master Volume to nominal playing level (~75%).',
        'Transmit Init Patch via MIDI CC (disables chorus and centers vector joystick).'
      ],
      controls: [
        { name: 'Filter Cutoff', type: 'Knob', defaultVal: 0.65, unit: '%' },
        { name: 'Resonance', type: 'Knob', defaultVal: 0.30, unit: '%' },
        { name: 'Vector Joy X', type: 'Slider', defaultVal: 0.50, unit: '%' }
      ]
    },
    {
      id: 'behringer_jt4000',
      name: 'Behringer JT-4000 Micro',
      shortName: 'Behringer JT-4000',
      category: 'Portable Micro Synth',
      deviceType: 'AUTOMATED_MIDI_CC',
      image: 'models/behringer-jt4000.webp',
      midi: true,
      protocol: 'USB MIDI CC Automation',
      routingNotes: 'Headphone Out -> ADC In 1',
      range: 'Virtual analog supersaw engine with analogue VCF',
      cablingSteps: [
        'Connect USB-C cable from computer to JT-4000 for power and USB MIDI.',
        'Connect 3.5mm Headphone/Audio Out to Audio Interface In 1 (L).',
        'Set Output Volume to nominal level (~75%).',
        'Transmit Init Patch via MIDI CC to reset filter cutoff and supersaw oscillators.'
      ],
      controls: [
        { name: 'Filter Cutoff', type: 'Knob', defaultVal: 0.65, unit: '%' },
        { name: 'Resonance', type: 'Knob', defaultVal: 0.30, unit: '%' }
      ]
    },
    {
      id: 'behringer_modular_140',
      name: 'Behringer System 100 Modular 140',
      shortName: 'Behringer System 100 140',
      category: 'Eurorack Dual Envelope/LFO',
      deviceType: 'MANUAL_EURORACK',
      image: 'models/behringer-modular-140.webp',
      midi: false,
      protocol: 'Manual Potentiometers & Gate In (±10V)',
      routingNotes: 'Gate Pulse Out -> Gate In -> Env Out -> ADC In 1',
      range: 'Eurorack ±10V Modular Levels',
      cablingSteps: [
        'Connect Audio Interface Out 1 to GATE IN on Envelope 1 using a 3.5mm TS mini-jack cable.',
        'Connect ENV 1 OUT to Audio Interface In 1 (L) using a 3.5mm TS mini-jack cable.',
        'Verify Eurorack case power rails (+12V/-12V/5V) are energized.',
        'Set physical sliders to nominal baseline: Attack (20%), Decay (50%), Sustain (70%), Release (40%).'
      ],
      controls: [
        { name: 'Attack (A)', type: 'Slider', defaultVal: 0.20, unit: '%' },
        { name: 'Decay (D)', type: 'Slider', defaultVal: 0.50, unit: '%' },
        { name: 'Sustain (S)', type: 'Slider', defaultVal: 0.70, unit: '%' },
        { name: 'Release (R)', type: 'Slider', defaultVal: 0.40, unit: '%' }
      ]
    }
  ]
};
