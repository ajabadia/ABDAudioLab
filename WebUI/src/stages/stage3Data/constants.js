export const STIMULUS_TYPES = [
  { id: 'LogFarinaSweep', numId: 1, label: 'Exponential Log-Farina Sweep (Standard for Filters/EQ)', desc: 'Log Sweep: Best SNR, precise 20Hz-20kHz response, extracts THD' },
  { id: 'AmplitudeRamp', numId: 2, label: 'Amplitude Ramp (Saturation & Non-Linear Knees)', desc: 'Amplitude Ramp: Non-linear saturation and compression knees' },
  { id: 'SyncPulses3', numId: 3, label: 'Sync Pulses (ADSR Gate & Timing)', desc: 'Sync Pulses: Gate step pulses for ADSR envelope timings' },
  { id: 'DiracDelta', numId: 4, label: 'Step Impulse / Dirac Delta (Transient & Phase Calibration)', desc: 'Step Impulse (Dirac Delta): Single 0 dBfs sample for transient/phase IR' },
  { id: 'SineWave1kHz', numId: 5, label: '1kHz Sine Wave (Saturator & Harmonic Distortion THD)', desc: '1kHz Sine Wave: Pure tone for harmonic distortion (THD) and saturation' },
  { id: 'WhiteNoise', numId: 6, label: 'White Noise Burst (Statistical Noise Floor & Broad Band)', desc: 'White Noise: Uniform energy density across all frequencies' },
  { id: 'NamCalibration', numId: 7, label: 'NAM / RTNeural Calibration (Sync, Chirp, Noise, Multitone)', desc: 'NAM Calibration: Multi-stage neural stimulus with sample-accurate sync pulses' },
  { id: 'LevelLadderSweep', numId: 8, label: 'Level-Ladder Multi-Amplitude Sweep (-24 to +6 dBu)', desc: 'Level-Ladder: Staged multi-amplitude sweeps to characterize non-linear saturation vs. level' },
  { id: 'MultitoneIMD', numId: 9, label: '31-Tone Multitone IMD (Intermodulation Distortion)', desc: 'Multitone: Simultaneous non-harmonic 31-tone excitation to isolate IMD and dynamic noise floor' }
];

export const DURATION_PRESETS = [
  { val: 0.25, label: 'Ultra-Fast (0.25 sec per point)' },
  { val: 0.50, label: 'Fast Standard (0.50 sec per point)' },
  { val: 1.00, label: 'High Precision (1.00 sec per point)' },
  { val: 2.00, label: 'Ultra High Precision (2.00 sec per point)' },
  { val: 4.00, label: 'Long Tail (4.00 sec per point)' },
  { val: 'custom', label: 'Custom Duration (Manual)...' }
];

export const RESOLUTION_PRESETS = [
  { steps: 1, label: 'Fixed (1 point)' },
  { steps: 3, label: 'Coarse (3 points)' },
  { steps: 5, label: 'Standard (5 points)' },
  { steps: 8, label: 'Detailed (8 points)' },
  { steps: 16, label: 'Fine (16 points)' },
  { steps: 32, label: 'Ultra-Fine (32 points)' },
  { steps: 64, label: 'Extreme (64 points)' },
  { steps: 'custom', label: 'Custom...' }
];

export const CONTRACT_FAMILIES = {
  roland_aira: {
    id: 'roland_aira',
    contractId: 'roland_aira_submodules',
    label: 'Roland AIRA Modular Submodules',
    models: ['roland_aira_modular', 'roland_aira_bitrazer', 'roland_aira_demora', 'roland_aira_scooper', 'roland_aira_torcido', 'bitrazer', 'demora', 'scooper', 'torcido'],
    deviceTypes: ['MANUAL_EURORACK', 'AUTOMATED_SYSEX']
  },
  casio_cz: {
    id: 'casio_cz',
    contractId: 'casio_cz101',
    label: 'Casio Phase Distortion (CZ Series)',
    models: ['casio_cz101', 'casio_cz1000', 'casio_cz5000', 'casio_cz1', 'cz101', 'cz1000', 'cz5000', 'cz1'],
    deviceTypes: ['AUTOMATED_SYSEX', 'AUTOMATED_MIDI_CC', 'DIGITAL_SYNTH']
  },
  roland_juno: {
    id: 'roland_juno',
    contractId: 'roland_juno106',
    label: 'Roland Juno Series (IR3109 VCF & BBD Chorus)',
    models: ['roland_juno106', 'roland_juno60', 'roland_juno6', 'roland_hs60', 'juno106', 'juno60', 'juno6', 'hs60'],
    deviceTypes: ['AUTOMATED_SYSEX', 'AUTOMATED_MIDI_CC', 'MANUAL_SYNTH', 'ANALOGUE_SYNTH']
  },
  roland_mc303: {
    id: 'roland_mc303',
    contractId: 'roland_mc303',
    label: 'Roland MC-303 Groovebox (TC6116AF)',
    models: ['roland_mc303', 'mc303'],
    deviceTypes: ['AUTOMATED_MIDI_CC', 'AUTOMATED_NRPN', 'AUTOMATED_SYSEX']
  },
  behringer_deepmind: {
    id: 'behringer_deepmind',
    contractId: 'behringer_deepmind12',
    label: 'Behringer DeepMind Series',
    models: ['behringer_deepmind12', 'behringer_deepmind12d', 'behringer_deepmind6', 'deepmind12', 'deepmind12d', 'deepmind6'],
    deviceTypes: ['AUTOMATED_MIDI_CC', 'ANALOGUE_SYNTH']
  },
  korg_ms2000: {
    id: 'korg_ms2000',
    contractId: 'korg_ms2000',
    label: 'Korg MS2000 & microKORG Family',
    models: ['korg_ms2000', 'korg_microkorg', 'ms2000', 'microkorg'],
    deviceTypes: ['AUTOMATED_MIDI_CC', 'DIGITAL_SYNTH']
  },
  behringer_pro800: {
    id: 'behringer_pro800',
    contractId: 'behringer_pro800',
    label: 'Behringer PRO-800 Polyphonic Analog',
    models: ['behringer_pro800', 'pro800'],
    deviceTypes: ['AUTOMATED_MIDI_CC', 'ANALOGUE_SYNTH']
  },
  yamaha_dx7: {
    id: 'yamaha_dx7',
    contractId: 'yamaha_dx7',
    label: 'Yamaha DX7 FM Synthesis Family',
    models: ['yamaha_dx7', 'yamaha_dx7ii', 'dx7', 'dx7ii'],
    deviceTypes: ['AUTOMATED_SYSEX', 'DIGITAL_SYNTH']
  },
  boss_ds1: {
    id: 'boss_ds1',
    contractId: 'hw-boss-ds1-canonical',
    label: 'BOSS Analogue Distortion & Overdrive',
    models: ['boss_ds1', 'hw-boss-ds1', 'boss-ds1-distortion', 'ds1'],
    deviceTypes: ['ANALOGUE_PEDAL']
  }
};

export const PRESET_CATEGORIES = [
  { id: 'UserRecipes', label: 'User & Workspace Recipes' },
  { id: 'FiltersAndToneShapers', label: 'Filters & Tone Shapers' },
  { id: 'DynamicsAndNonLinear', label: 'Distortion, Saturation & Dynamics' },
  { id: 'EurorackAiraSubmodules', label: 'Modular & Submodules (Roland AIRA)', contractFamily: 'roland_aira' },
  { id: 'ModulatorsAndEnvelopes', label: 'Envelopes & Modulators' },
  { id: 'CasioCZ', label: 'Phase Distortion & Digital (Casio CZ)', contractFamily: 'casio_cz' }
];

export const STORAGE_KEY_USER_RECIPES = '__ABDAudioLab_user_recipes__';
export const MAX_MATRIX_POINTS = 64;
