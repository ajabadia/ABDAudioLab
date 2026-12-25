/**
 * Initial state factory for UniversalABComparatorModal.
 */

export function createInitialAbState() {
  const emptyFile = () => ({
    name: '',
    sampleRate: 0,
    channels: 0,
    peakDbfs: -120.0,
    rmsDbfs: -120.0,
    durationSec: 0,
    loaded: false,
    pcm: null,
    detectedMidiNote: null,
    detectedF0Hz: 0
  });

  return {
    sourceA: 'wav_file',
    sourceB: 'vst_plugin',
    fileA: emptyFile(),
    fileB: emptyFile(),
    samplerA: { instrument: null, filename: '', lastInspection: null },
    samplerB: { instrument: null, filename: '', lastInspection: null },
    alignedClientAudio: null,
    isLoudnessMatched: false,
    clientAudioCtx: null,
    clientSourceNode: null,
    vstConfigA: {
      pluginId: 'ref_synth',
      pluginName: 'ReferenceSynth VST3 (Internal Analog Model)',
      mode: 'fast_bounce',
      sampleRate: 48000,
      limiterActive: true,
      safeAlloc: true
    },
    vstConfigB: {
      pluginId: 'dexed',
      pluginName: 'Dexed VST3 (Yamaha DX7 Clone)',
      mode: 'fast_bounce',
      sampleRate: 48000,
      limiterActive: true,
      safeAlloc: true
    },
    inputChannelA: '1_2',
    inputChannelB: '3_4',
    stimulus: {
      pattern: 'sustained_c3',
      note: 60,
      velocity: 100,
      durationMs: 1500,
      autoSyncFromWav: true
    },
    audition: {
      channel: 'a',
      deltaBoostDb: 0,
      isPlaying: false,
      isLooping: true,
      playbackProgress: 0.0
    },
    visTab: 'fft_continuous',
    metrics: {
      esrDb: null,
      correlationRho: null,
      spectralCorrelation: null,
      timeOffsetMs: 0.0,
      subSampleOffset: 0.0,
      rmsDeltaDb: null,
      envelopeSlopeDeltaDb: null,
      stereoWidthDeltaPct: null,
      bands5Db: null,
      stereoMetrics: null,
      stereoBands: null,
      verdictCode: 'DIAG_AWAITING_INPUTS',
      verdictStatus: 'IDLE',
      calculated: false
    }
  };
}
