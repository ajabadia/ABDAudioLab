#include "cli/AudioLabCliRunner.h"

#if !defined(ABDAUDIOLAB_NO_JUCE)
#include "AudioComparator/AudioABComparator.h"
#include "AudioComparator/AudioABVerdictEngine.h"
#include "hardware/AudioMidiInterfaceDetector.h"
#include "math/PreScanSpectrumAnalyzer.h"
#include "synth/ExternalPluginFixture.h"
#include <juce_audio_devices/juce_audio_devices.h>
#include <juce_audio_formats/juce_audio_formats.h>
#include <juce_audio_processors/juce_audio_processors.h>
#include <juce_core/juce_core.h>
#include <juce_dsp/juce_dsp.h>
#else
#define MINIAUDIO_IMPLEMENTATION
#include "audio/PureWavIo.h"
#include "cli/PureVst3Host.h"
#include "math/PureFft.h"
#include <libremidi/libremidi.hpp>
#endif
#include <nlohmann/json.hpp>

#include "AudioAnalytics/DspMetrologicalProbes.h"
#include "BuildVersion.h"
#include "audio/LabStimulusGenerator.h"
#include "cli/CliExtendedHelpers.h"
#include "math/FarinaDeconvolver.h"
#include "math/IntermodulationAnalyzer.h"
#include "math/LabEnvelopeCurveAnalyzer.h"
#include "math/PreflightPingProbe.h"
#include "math/PureFft.h"
#include "math/SplineInterpolator2D.h"
#include "math/WienerHammersteinFitter.h"
#include "math/analytics/DynamicsAnalytics.h"
#include "math/analytics/EnvelopeAnalytics.h"
#include "math/analytics/FilterAnalytics.h"
#include "math/analytics/GlideTrackingAnalyzer.h"
#include "math/analytics/ModulationAnalytics.h"
#include "math/analytics/SpectralEnvelopeAnalyzer.h"
#include "math/analytics/StereoBandAnalyzer.h"
#include "measurement/ComplexEnvelopeAnalyzer.h"
#include "measurement/MeasurementContracts.h"
#include "synth/SynthEnvelopeAnalyzer.h"
#include "synth/SynthObservation.h"
#include "synth/SynthPitchEstimator.h"

#include <algorithm>
#include <cctype>
#include <cerrno>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <limits>
#include <mutex>
#include <set>
#include <sstream>
#include <string>
#include <thread>
#include <vector>

namespace abdaudiolab::cli
{
namespace
{
using json = nlohmann::json;

struct CliModeDescriptor
{
    const char* name;
    const char* summary;
    const char* requiredFlags;
    const char* optionalFlags;
    const char* manifestKeys;
    const char* outputFields;
    const char* example;
};

static constexpr CliModeDescriptor kModeDescriptors[] = {
    {"self_osc",
     "Measure filter self-oscillation fundamental, deviation in cents, RMS/peak levels, harmonic parity (even/odd, H2..H8), duty cycle, and stereo metrics.",
     "--wav <audio.wav>",
     "--channel <mono|left|right|mid|side> --start-sec S --dur-sec D --nominal-hz HZ --midi-note N",
     "wav, channel, startSec, durSec, nominalHz, midiNote|note",
     "isOscillating, oscillationFreqHz, zeroCrossFreqHz, nsdfFreqHz, centsFromNominal, rmsDbfs, peakDbfs, thdPercent, evenThdPercent, oddThdPercent, evenToOddDb, dcOffset, dutyCyclePercent, h2Db..h8Db, stereoMetrics",
     "ABDAudioLab_Cli --mode self_osc --wav osc.wav --channel left --nominal-hz 440 --start-sec 0.2 --dur-sec 1.0"},
    {"pitch",
     "Estimate pitched fundamental frequency (FFT, NSDF, zero-crossing), tuning offset in cents, harmonic parity (even/odd, H2..H8), and duty cycle.",
     "--wav <audio.wav>",
     "--channel <mono|left|right|mid|side> --start-sec S --dur-sec D --nominal-hz HZ --midi-note N",
     "wav, channel, startSec, durSec, nominalHz, midiNote|note",
     "oscillationFreqHz, zeroCrossFreqHz, nsdfFreqHz, voicedConfidence, pitchStatus, centsFromNominal, nsdfCentsFromNominal, rmsDbfs, peakDbfs, thdPercent, evenThdPercent, oddThdPercent, evenToOddDb, dcOffset, dutyCyclePercent, h2Db..h8Db, stereoMetrics",
     "ABDAudioLab_Cli --mode pitch --wav note_a4.wav --midi-note 69 --channel left"},
    {"keytrack",
     "Compute linear OLS V/Oct tracking slope, R^2, base cutoff, semitone error, and per-note stereo metrics across MIDI notes.",
     "--notes-json <json-array> (or manifest notes[])",
     "--pivot-note N --channel <mono|left|right|mid|side>",
     "pivotNote, channel, notes[{midiNote|note, wav, compareWav, channel, startSec, durSec}]",
     "valid, pivotNote, keyTrackRatio, keyTrackPercent, rSquared, baseCutoffHz, maxAbsErrorSemitones, rmsErrorSemitones, notes[].stereoMetrics",
     "ABDAudioLab_Cli --mode keytrack --pivot-note 60 --notes-json \"[{\\\"midiNote\\\":48,\\\"wav\\\":\\\"c3.wav\\\"},{\\\"midiNote\\\":72,\\\"wav\\\":\\\"c5.wav\\\"}]\""},
    {"filter",
     "Analyze transfer function (PSD Welch or Farina Kirkeby), -3 dB cutoff, resonance, Q, slope, and stereo metrics.",
     "--wav <audio.wav> --ref-wav <ref.wav>",
     "--submode <psd|kirkeby> --topology <lowPass|highPass|bandPass|bandStop|allPass|comb> --channel <...> --start-sec S --dur-sec D --min-f HZ --max-f HZ --include-curves --export-ir <ir.wav>",
     "wav, refWav, submode, topology, channel, startSec, durSec, minFreqHz|minF, maxFreqHz|maxF, includeCurves, exportIrWav",
     "cutoffFrequencyHz, lowerCutoffHz, upperCutoffHz, bandwidthHz, resonancePeakHz, resonanceGainDb, qFactor, rollOffSlopeDbPerOct, slopeFit, curves, stereoMetrics",
     "ABDAudioLab_Cli --mode filter --wav dut_sweep.wav --ref-wav ref_sweep.wav --submode kirkeby --topology lowPass --include-curves --export-ir filter_ir.wav"},
    {"envelope",
     "Measure 10%-90% ADSR timings (attack, decay, release), sustain level, and stereo metrics around note boundaries.",
     "--wav <audio.wav>",
     "--channel <mono|left|right|mid|side> --note-on-sec S --note-off-sec S",
     "wav, channel, noteOnSec, noteOffSec",
     "detectedOnsetSec, attackMs, decayMs, sustainDb, releaseMs, peakAmplitudeDbfs, rmsTotalDbfs, analyticsAdsr, stereoMetrics",
     "ABDAudioLab_Cli --mode envelope --wav adsr.wav --note-on-sec 0.05 --note-off-sec 1.50"},
    {"spectral_envelope",
     "Track time-varying STFT spectral centroid, 85% rolloff, and 5-band energy envelope relative to onset (with optional --ref-wav trajectory diff).",
     "--wav <audio.wav>",
     "--ref-wav <ref.wav> --channel <mono|left|right|mid|side> --start-sec S --dur-sec D --hop-ms MS --include-curves",
     "wav, refWav, channel, startSec, durSec, hopMs, includeCurves",
     "detectedOnsetSec, hopMs, fftSize, frameCount, initialCentroidHz, peakCentroidHz, peakCentroidTimeMs, sustainCentroidHz, endCentroidHz, centroidSpanHz, initialRolloff85Hz, peakRolloff85Hz, sustainRolloff85Hz, bandSpanDb, refDiff, frames, stereoMetrics",
     "ABDAudioLab_Cli --mode spectral_envelope --wav fenv.wav --ref-wav ref_fenv.wav --hop-ms 25"},
    {"glide_tracking",
     "Track monophonic pitch f0(t) in Hz and cents over time to measure portamento glide 10%-90% time, linear/exp curve fit, and vibrato rate/depth.",
     "--wav <audio.wav>",
     "--channel <mono|left|right|mid|side> --start-sec S --dur-sec D --hop-ms MS --nominal-hz HZ --midi-note N --include-curves",
     "wav, channel, startSec, durSec, hopMs, nominalHz, midiNote, includeCurves",
     "detectedOnsetSec, hopMs, voicedFrames, referenceHz, startFreqHz, endFreqHz, totalShiftSemitones, totalShiftCents, glideDetected, glideTime10to90Ms, curveShape, linearHzR2, expCentsR2, vibratoDetected, vibratoRateHz, vibratoDepthPeakToPeakCents, pitchStdDevCents, frames, stereoMetrics",
     "ABDAudioLab_Cli --mode glide_tracking --wav portamento.wav --hop-ms 10"},
    {"complex_envelope",
     "Lockstep multi-domain Pitch (cents), Timbre (spectral centroid Hz), and Amplitude (dBFS) trajectory analyzer with autonomous onset/decay detection.",
     "--wav <audio.wav>",
     "--channel <mono|left|right|mid|side> --note-on-sec S --note-off-sec S --hop-ms MS --nominal-hz HZ --midi-note N --include-curves",
     "wav, channel, noteOnSec, noteOffSec, hopMs, nominalHz, midiNote, includeCurves",
     "detectedNoteOnMs, detectedNoteOffMs, hopMs, frameCount, pitchInitialCents, pitchPeakCents, pitchMinCents, pitchSustainCents, timbreInitialHz, timbrePeakHz, timbreSustainHz, ampPeakDbfs, ampSustainDbfs, frames, stereoMetrics",
     "ABDAudioLab_Cli --mode complex_envelope --wav note.wav --midi-note 60 --hop-ms 10 --include-curves"},
    {"osc_character",
     "High-resolution oscillator & shaper analyzer: H1..H32 harmonics, PWM duty, harmonic centroid, FM/Cross-Mod sideband ratio, SuperSaw detune cluster, formants, and Crusher aliasing.",
     "--wav <audio.wav>",
     "--channel <mono|left|right|mid|side> --start-sec S --dur-sec D --nominal-hz HZ --midi-note N --mod-hz HZ --include-curves",
     "wav, channel, startSec, durSec, nominalHz, midiNote, modHz, includeCurves",
     "fundamentalHz, dutyCyclePercent, harmonicCentroidHz, fmSidebandToCarrierRatio, highestHarmonicAboveMinus60Db, harmonicsRelDb, subVoiceCount, detuneSpreadCents, subPeaks, formants, dominantInharmonicHz, inharmonicRelH1Db, sumClockCandidateHz, stereoMetrics",
     "ABDAudioLab_Cli --mode osc_character --wav supersaw_c3.wav --midi-note 60 --start-sec 0.08 --dur-sec 0.7"},
    {"lut_2d",
     "Evaluate 2D parameter grid (e.g. Cutoff x Resonance) with Bicubic Catmull-Rom or Bilinear SplineInterpolator2D and export 128x128 surface / C++ LUT header.",
     "--points-json <grid.json>",
     "--include-curves --export-cpp-lut <header.h> --table-name <ident>",
     "xValues, yValues, matrix, interp, includeCurves, exportCppLut, tableName",
     "valid, interp, rows, cols, minValue, maxValue, grid128x128, exportedCppLut",
     "ABDAudioLab_Cli --mode lut_2d --points-json grid.json --include-curves"},
    {"delay",
     "Detect multi-tap echo delays (ms), per-tap decay and centroid damping, echo-to-direct level ratio (dB), and stereo metrics.",
     "--wav <audio.wav>",
     "--channel <mono|left|right|mid|side> --hold-sec S",
     "wav, channel, holdSec|hold",
     "directPeakSec, firstEchoDelayMs, directPeakDbfs, echoPeakDbfs, echoToDirectDb, tailStereoCrossCorrelation, tapCount, meanDecayPerTapDb, dampingCentroidSlopeHzPerTap, taps, stereoMetrics",
     "ABDAudioLab_Cli --mode delay --wav delay_ir.wav --hold-sec 0.04"},
    {"reverb",
     "Compute Schroeder EDC decay (T30/T20/T10), RT60, tail-to-direct dB, modal comb ringing, L/R tail skew, and stereo metrics.",
     "--wav <audio.wav>",
     "--channel <mono|left|right|mid|side> --start-sec S --dur-sec D --trim-start-sec S --trim-end-sec S",
     "wav, channel, startSec, durSec, trimStartSec, trimEndSec",
     "valid, modeUsed, rt60Seconds, slopeDbPerSec, interceptDb, rSquared, noiseFloorDbfs, kneeMs, directRmsDbfs, tailRmsDbfs, tailToDirectDb, tailLeftRmsDbfs, tailRightRmsDbfs, tailStereoRmsDbfs, lrTailBalanceDb, tailStereoCrossCorrelation, spectralCrestDb, dominantMode1Hz, dominantMode1ProminenceDb, dominantModesHz, stereoMetrics",
     "ABDAudioLab_Cli --mode reverb --wav hall_tail.wav --trim-start-sec 0.08 --trim-end-sec 1.50"},
    {"wiener_hammerstein",
     "Fit nonlinear grey-box H1 -> (u + a*u^3) -> H2 model from aligned output/reference audio pairs plus stereo metrics.",
     "--wav <audio.wav> --ref-wav <ref.wav>",
     "--channel <mono|left|right|mid|side> --start-sec S --dur-sec D --include-curves",
     "wav, refWav, channel, startSec, durSec, includeCurves",
     "alignLagSamples, nonLinearCoeffA, preFilterCentroidHz, postFilterCentroidHz, goodnessOfFitR2, residualErrorRms, iterationsRun, h1Taps, h2Taps, stereoMetrics",
     "ABDAudioLab_Cli --mode wiener_hammerstein --wav drive_out.wav --ref-wav dry_in.wav --include-curves"},
    {"gain_snr",
     "Measure stereo/channel RMS & peak levels, L/R balance, phase cancellation, crest factor, SNR, clipping, and optional gain vs reference.",
     "--wav <audio.wav>",
     "--ref-wav <ref.wav> --channel <mono|left|right|mid|side> --start-sec S --dur-sec D --noise-floor-db DB",
     "wav, refWav, channel, startSec, durSec, noiseFloorDbfs",
     "rmsDbfs, peakDbfs, crestFactorDb, rmsStereoDbfs, rmsLeftDbfs, rmsRightDbfs, rmsMonoSumDbfs, phaseCancellationDb, lrBalanceDb, stereoCorrelation, peakStereoDbfs, dcOffset, noiseFloorDbfs, snrDb, isClipping, clippedSamples, overallGainDb, stereoGainDb, stereoMetrics, stereoBands",
     "ABDAudioLab_Cli --mode gain_snr --wav stage_out.wav --ref-wav stage_in.wav"},
    {"compare",
     "Compare candidate vs reference WAV/VST3 with AudioABComparator (alignment, time residual, ESR, 5D verdict, 5 signed spectral bands, and per-band stereo coherence).",
     "--ref <ref.wav> --cand <cand.wav> (or --ref-vst3 <r.vst3> --cand-vst3 <c.vst3>)",
     "--align --no-align --normalize-gain --fail-on <none|warn|fail> --export-null-wav <res.wav> --channel <...> --start-sec S --dur-sec D --note-off-sec S --velocity <1..127> --warmup-sec S --ref-warmup-sec S --cand-warmup-sec S --sysex <f.syx> --ref-sysex <f.syx> --sysex-bank <b.syx> --sysex-index N --ref-sysex-bank <b.syx> --ref-sysex-index N --sysex-patch <off=val,...> --sysex-checksum <s:e:p[:sum7|twos7|xor7]> --midi-seq <t:n:v:d,...> --midi-cc <[sec:]cc=val> --pitch-bend <[sec:]val> --aftertouch <[sec:]val>",
     "wav|candWav, refWav, channel, startSec, durSec, align, normalizeGain, exportNullWav",
     "status, verdict, verdictReasonCode, triggeredRules, alignment, time, esrDb, spectral, dominantBandIssue, refStereoMetrics, stereoMetrics, refStereoBands, stereoBands, stereoBandsDelta",
     "ABDAudioLab_Cli compare --ref hw.wav --cand sw.wav --align --fail-on fail"},
    {"stage_diff",
     "Isolate pure wet residual w(t) = y(t) - alpha * x(t - lag) between effect output and dry/prior stage (alias: wet_extract).",
     "--wav <effect_out.wav> --ref-wav <prior_stage.wav>",
     "--max-lag-ms MS --export-wet <wet.wav> --start-sec S --dur-sec D",
     "wav, refWav, maxLagMs, exportWet, startSec, durSec",
     "alignmentLagSamples, alignmentLagMs, dryFeedthroughGain, dryFeedthroughDb, dryReferenceRmsDbfs, wetIsolatedRmsDbfs, wetLeftRmsDbfs, wetRightRmsDbfs, lrWetBalanceDb, wetToDryDb, dryWetPhaseCorrelation, phaseCancellationWarning, exportedWetWav, stereoMetrics",
     "ABDAudioLab_Cli --mode stage_diff --wav s4_reverb.wav --ref-wav s3_chorus.wav --export-wet wet_only.wav"},
    {"knob_law",
     "Fit deterministic hardware potentiometer/CV curves (linear, poly2..4 Horner, exponential a*b^t+c, audio taper A/C/W, piecewise) from (knob, value|wav) pairs (alias: sweep_fit).",
     "--points-json <json-array> (or manifest points[])",
     "--channel <mono|left|right|mid|side>",
     "points[{knob, value|wav, mode, metric, ...}]",
     "valid, pointCount, xMin, xMax, bestFamily, bestR2, bestMaxAbsError, bestCppExpression, families, piecewiseKnots",
     "ABDAudioLab_Cli --mode knob_law --points-json \"[{\\\"knob\\\":0,\\\"value\\\":5},{\\\"knob\\\":50,\\\"value\\\":100},{\\\"knob\\\":100,\\\"value\\\":1000}]\""},
    {"waveshaper",
     "Extract static I/O transfer curve, THD% and harmonic parity (even/odd, H2..H8, DC offset) from nonlinear saturation/waveshaper recordings.",
     "--wav <audio.wav>",
     "--channel <mono|left|right|mid|side> --start-sec S --dur-sec D --nominal-hz HZ --include-curves",
     "wav, channel, startSec, durSec, nominalHz, includeCurves",
     "thdPercent, evenThdPercent, oddThdPercent, evenToOddDb, dcOffset, h2Db..h8Db, curvePointsCount, transferCurveInput, transferCurveOutput, stereoMetrics",
     "ABDAudioLab_Cli --mode waveshaper --wav crunch.wav --nominal-hz 200 --include-curves"},
    {"modulation",
     "Measure cyclic LFO/Chorus/Flanger/Phaser modulation rate (Hz), depth (%) and asymmetry.",
     "--wav <audio.wav>",
     "--channel <mono|left|right|mid|side> --start-sec S --dur-sec D",
     "wav, channel, startSec, durSec",
     "rateHz, depthPercent, asymmetry, stereoMetrics",
     "ABDAudioLab_Cli --mode modulation --wav chorus_sweep.wav --dur-sec 4.0"},
    {"imd",
     "Analyze SMPTE (60 Hz + 7 kHz) or CCIF (19 kHz + 20 kHz) intermodulation distortion (totalImdPercent, d2Percent, d3Percent).",
     "--wav <audio.wav>",
     "--submode <smpte|ccif> --channel <mono|left|right|mid|side> --start-sec S --dur-sec D",
     "wav, submode, channel, startSec, durSec",
     "submode, totalImdPercent, d2Percent, d3Percent, stereoMetrics",
     "ABDAudioLab_Cli --mode imd --submode smpte --wav imd_dut.wav"},
    {"linear_check",
     "Verify linear bypass vs saturation/compression by comparing output against stimulus with residual and plateau diagnostics.",
     "--wav <audio.wav> --ref-wav <stimulus.wav>",
     "--channel <mono|left|right|mid|side> --start-sec S --dur-sec D --noise-floor-db DB",
     "wav, refWav, channel, startSec, durSec, noiseFloorDbfs",
     "isLinearBypass, correlation, gainDb, thdPercent, noiseFloorDb, snrDb, stereoMetrics",
     "ABDAudioLab_Cli --mode linear_check --wav bypass.wav --ref-wav stim.wav"},
    {"stimulus",
     "Generate deterministic calibration stimulus WAVs (farina_sweep, white_noise, pink_noise, sine, amp_ramp, smpte_imd, ccif_imd, sync_pulses, nam_calibration, dirac).",
     "--type <stimulus_type> --out <stim.wav>",
     "--sr HZ --dur-sec S --min-f HZ --max-f HZ --freq-hz HZ --amp A --bits <24|32f>",
     "(subcommand only)",
     "type, outWav, sampleRate, durationSec, bitsPerSample, numSamples, peakDbfs",
     "ABDAudioLab_Cli stimulus --type farina_sweep --out sweep.wav --sr 48000 --dur-sec 4.0 --bits 32f"},
    {"contract",
     "Validate hardware JSON profile/contract structure without launching GUI.",
     "validate --contract <hardware.json>",
     "--out <report.json> --format <pretty|json|summary|markdown>",
     "(subcommand only)",
     "valid, contractPath, hardwareId, name, protocol, controlCount, warnings, errors",
     "ABDAudioLab_Cli contract validate --contract my_synth.json"},
    {"devices",
     "Discover system audio I/O drivers, MIDI ports, and paired audio/MIDI hardware interfaces.",
     "list",
     "--out <devices.json> --format <pretty|json|summary|markdown>",
     "(subcommand only)",
     "audioDeviceTypes, midiInputs, midiOutputs, pairedInterfaces",
     "ABDAudioLab_Cli devices list --format json"},
    {"vst3",
     "Headless VST3 inspection, deterministic audit, and offline rendering. Run `vst3 inspect` to list parameter `index`, `id`, and `title`; pass `--param <id|title>=<0..1>` (repeatable) in render/audit/compare. A number is always an id; write `--param #<index>=<0..1>` for an index. An unknown key is an error.",
     "inspect --plugin <plugin.vst3> | audit --plugin <plugin.vst3> | render --plugin <plugin.vst3> --out <render.wav>",
     "--uid <uid> --stimulus <stim.wav> --midi-note <N> --velocity <1..127> --note-off-sec S --dur-sec S --warmup-sec S --sysex <file.syx> --sysex-bank <bank.syx> --sysex-index N --sysex-patch <off=val,...> --sysex-checksum <s:e:p[:sum7|twos7|xor7]> --midi-seq <t:n:v:d,...> --midi-cc <[sec:]cc=val> --pitch-bend <[sec:]val> --aftertouch <[sec:]val> --sr HZ --block-size N --param <id|title=0..1> --param #<index>=0..1 --bits <24|32f>",
     "(subcommand only)",
     "canonicalPath, binarySha256, parameters, deterministic, resetClean, stateRoundtripOk, outWav, sampleRate, numSamples, peakDbfs, rmsDbfs, hasNanOrInf",
     "ABDAudioLab_Cli vst3 audit --plugin MySynth.vst3"},
    {"calibrate",
     "Headless hardware noise floor and closed-loop latency calibration.",
     "noise [--device <sel>] [--in-ch 1] [--dur-sec 1.5] | loopback [--device <sel>] [--out-device <sel>] [--profile <id>]",
     "--driver <type> --in-ch <1..64> --out-ch <1..64> --dur-sec S --sr HZ --profile <id> --profile-out <path.json>",
     "(subcommand only)",
     "valid, deviceName, driverType, sampleRate, rmsDbfs, peakDbfs, passesNoiseThreshold, latencySamples, latencyMs, directMonitoringSuspected",
     "ABDAudioLab_Cli calibrate loopback --device 0 --out-device 0 --profile my_rig"},
    {"record",
     "Headless physical hardware recording with optional MIDI note/PC/CC/NRPN trigger, audio threshold trigger (--wait-for-signal), stimulus playback, preflight ping, and latency compensation.",
     "--out <capture.wav> [--device <sel>] [--midi-out <sel>] [--midi-note N]",
     "--out-device <sel> --driver <type> --in-ch <1..64> --out-ch <1..64> --midi-ch <1..16> --midi-pc N --midi-cc <cc=val> --midi-nrpn <msb:lsb=val> --contract <hw.json> --velocity <1..127> --note-off-sec S --stimulus <type|wav:path|silence> --dur-sec S --sr HZ --latency-samples N --profile <id> --bits <24|32f> --skip-preflight --wait-for-signal --trigger-threshold-db DB --trigger-timeout-sec S",
     "(subcommand only)",
     "valid, outWav, metaJson, deviceName, midiOutName, sampleRate, latencyCompensatedSamples, peakDbfs, rmsDbfs, hasClipping, isSilent, detectedF0Hz, detectedMidiNote",
     "ABDAudioLab_Cli record --device 0 --stimulus silence --wait-for-signal --trigger-threshold-db -45 --dur-sec 2.5 --out take.wav"},
    {"capture-campaign",
     "Automated or interactive multi-take hardware capture campaign from a campaign JSON or abd.measurement-recipe JSON, producing aligned WAVs, sidecars, and a ready-to-analyze manifest.json.",
     "--recipe <campaign.json> --out-dir <dir>",
     "--contract <hw.json> --device <sel> --out-device <sel> --in-ch <1..64> --out-ch <1..64> --profile <id> --interactive --wait-for-signal --trigger-threshold-db DB --trigger-timeout-sec S --format <pretty|json|summary|markdown> --out <campaign_report.json>",
     "(subcommand only)",
     "valid, outDir, manifestPath, takeCount, errorCount, takes",
     "ABDAudioLab_Cli capture-campaign --recipe presets/profiling/manual_analogue_basic.json --contract contracts/hardware/boss_ds1_distortion.json --interactive --out-dir captures/"}};

const CliModeDescriptor* findModeDescriptor(const std::string& modeName)
{
    std::string canonical = modeName;
    if (modeName == "wet_extract")
        canonical = "stage_diff";
    else if (modeName == "sweep_fit")
        canonical = "knob_law";
    for (const auto& desc : kModeDescriptors)
    {
        if (canonical == desc.name)
            return &desc;
    }
    return nullptr;
}

bool isValidChannelMode(const std::string& channelMode)
{
    return channelMode == "mono" || channelMode == "left" || channelMode == "right" || channelMode == "mid" || channelMode == "side";
}

bool isValidFormatMode(const std::string& formatMode)
{
    return formatMode == "pretty" || formatMode == "json" || formatMode == "summary" || formatMode == "markdown";
}

bool isValidSubmode(const std::string& submode)
{
    return submode == "psd" || submode == "kirkeby";
}

bool parseDoubleStrict(const std::string& raw, const std::string& flagName, double& outVal, std::ostream& errStream)
{
    if (raw.empty())
    {
        errStream << "Empty numeric value for " << flagName << "\n";
        return false;
    }
    errno               = 0;
    char* endPtr        = nullptr;
    const double parsed = std::strtod(raw.c_str(), &endPtr);
    if (errno == ERANGE || endPtr == raw.c_str() || *endPtr != '\0' || !std::isfinite(parsed))
    {
        errStream << "Invalid floating-point value for " << flagName << ": '" << raw << "'\n";
        return false;
    }
    outVal = parsed;
    return true;
}

bool parseIntStrict(const std::string& raw, const std::string& flagName, int minVal, int maxVal, int& outVal, std::ostream& errStream)
{
    if (raw.empty())
    {
        errStream << "Empty integer value for " << flagName << "\n";
        return false;
    }
    errno             = 0;
    char* endPtr      = nullptr;
    const long parsed = std::strtol(raw.c_str(), &endPtr, 10);
    if (errno == ERANGE || endPtr == raw.c_str() || *endPtr != '\0' || parsed < static_cast<long>(minVal) || parsed > static_cast<long>(maxVal))
    {
        errStream << "Invalid integer value for " << flagName << ": '" << raw
                  << "' (expected range " << minVal << ".." << maxVal << ")\n";
        return false;
    }
    outVal = static_cast<int>(parsed);
    return true;
}

struct WavBuffer
{
    double sampleRate = 44100.0;
    int numChannels   = 0;
    std::vector<float> mono;
    std::vector<float> left;
    std::vector<float> right;
    bool valid = false;
    std::string error;
};

WavBuffer loadWavFile(const std::string& pathStr)
{
    WavBuffer out;
#if defined(ABDAUDIOLAB_NO_JUCE)
    abdaudiolab::audio::PureAudioBuffer buf;
    std::string err;
    if (!abdaudiolab::audio::readWavFile(std::filesystem::u8path(pathStr), buf, &err))
    {
        out.error = err;
        return out;
    }
    const int nSamples  = buf.getNumSamples();
    const int nChannels = buf.getNumChannels();
    out.sampleRate      = buf.sampleRate > 0.0 ? buf.sampleRate : 44100.0;
#else
    juce::File file(juce::String::fromUTF8(pathStr.c_str()));
    if (!file.existsAsFile())
    {
        out.error = "File not found: " + pathStr;
        return out;
    }

    juce::AudioFormatManager fm;
    fm.registerBasicFormats();
    std::unique_ptr<juce::AudioFormatReader> reader(fm.createReaderFor(file));
    if (!reader)
    {
        out.error = "Failed to open WAV reader: " + pathStr;
        return out;
    }

    const int nSamples  = static_cast<int>(reader->lengthInSamples);
    const int nChannels = static_cast<int>(reader->numChannels);
    if (nSamples <= 0 || nChannels <= 0)
    {
        out.error = "Empty WAV file: " + pathStr;
        return out;
    }

    juce::AudioBuffer<float> buf(nChannels, nSamples);
    if (!reader->read(&buf, 0, nSamples, 0, true, true))
    {
        out.error = "Failed to read samples: " + pathStr;
        return out;
    }

    out.sampleRate = reader->sampleRate > 0.0 ? reader->sampleRate : 44100.0;
#endif
    out.numChannels = nChannels;
    out.left.resize(static_cast<size_t>(nSamples));
    out.right.resize(static_cast<size_t>(nSamples));
    out.mono.resize(static_cast<size_t>(nSamples));

    const float* ch0 = buf.getReadPointer(0);
    const float* ch1 = (nChannels > 1) ? buf.getReadPointer(1) : ch0;

    for (int i = 0; i < nSamples; ++i)
    {
        const size_t idx = static_cast<size_t>(i);
        out.left[idx]    = ch0[i];
        out.right[idx]   = ch1[i];
        out.mono[idx]    = (nChannels > 1) ? 0.5f * (ch0[i] + ch1[i]) : ch0[i];
    }

    out.valid = true;
    return out;
}

bool selectSignalChannel(const WavBuffer& wav,
                         const std::string& channelMode,
                         std::vector<float>& outSamples,
                         std::string& outError)
{
    if (!wav.valid)
    {
        outError = wav.error.empty() ? "Invalid WAV buffer" : wav.error;
        return false;
    }
    if (!isValidChannelMode(channelMode))
    {
        outError = "Unsupported channel mode: '" + channelMode + "' (expected mono|left|right|mid|side)";
        return false;
    }

    if (channelMode == "mono" || channelMode == "mid")
    {
        outSamples = wav.mono;
        return true;
    }
    if (channelMode == "left")
    {
        outSamples = wav.left;
        return true;
    }
    if (channelMode == "right")
    {
        outSamples = wav.right;
        return true;
    }

    // side channel: 0.5 * (L - R), or zero if input is strictly mono.
    outSamples.resize(wav.left.size(), 0.0f);
    if (wav.numChannels > 1)
    {
        for (size_t i = 0; i < wav.left.size(); ++i)
            outSamples[i] = 0.5f * (wav.left[i] - wav.right[i]);
    }
    return true;
}

bool writeMonoWav24(const std::string& pathStr,
                    const std::vector<float>& samples,
                    double sampleRate,
                    double& outGainScaleApplied,
                    std::string& outError)
{
    outGainScaleApplied = 1.0;
    if (pathStr.empty())
    {
        outError = "Output IR WAV path is empty";
        return false;
    }
    if (samples.empty())
    {
        outError = "Impulse response buffer is empty";
        return false;
    }

    float peakAbs = 0.0f;
    for (float s : samples)
    {
        if (!std::isfinite(s))
        {
            outError = "Impulse response contains non-finite samples";
            return false;
        }
        peakAbs = std::max(peakAbs, std::abs(s));
    }

    float gainScale = 1.0f;
    if (peakAbs > 1.0f)
    {
        gainScale           = 0.99f / peakAbs;
        outGainScaleApplied = static_cast<double>(gainScale);
    }

    const std::filesystem::path fsPath(pathStr);
    if (fsPath.has_parent_path())
    {
        std::error_code ec;
        std::filesystem::create_directories(fsPath.parent_path(), ec);
        if (ec)
        {
            outError = "Failed to create directory for IR WAV: " + ec.message();
            return false;
        }
    }

#if defined(ABDAUDIOLAB_NO_JUCE)
    abdaudiolab::audio::PureAudioBuffer buf;
    buf.sampleRate = sampleRate > 0.0 ? sampleRate : 44100.0;
    buf.setSize(1, static_cast<int>(samples.size()));
    float* dst = buf.getWritePointer(0);
    for (size_t i = 0; i < samples.size(); ++i)
        dst[i] = samples[i] * gainScale;
    if (!abdaudiolab::audio::writeWavFile(fsPath, buf, 24, &outError))
        return false;
    return true;
#else
    juce::File outFile(juce::String::fromUTF8(pathStr.c_str()));
    outFile.deleteFile();
    std::unique_ptr<juce::FileOutputStream> stream(outFile.createOutputStream());
    if (!stream || !stream->openedOk())
    {
        outError = "Failed to open IR WAV for writing: " + pathStr;
        return false;
    }

    juce::WavAudioFormat wavFormat;
    juce::StringPairArray metadata;
    std::unique_ptr<juce::AudioFormatWriter> writer(
        wavFormat.createWriterFor(stream.get(), sampleRate > 0.0 ? sampleRate : 44100.0, 1, 24, metadata, 0));
    if (!writer)
    {
        outError = "Failed to create 24-bit WAV writer for: " + pathStr;
        return false;
    }
    stream.release(); // writer owns stream on success

    juce::AudioBuffer<float> buf(1, static_cast<int>(samples.size()));
    float* dst = buf.getWritePointer(0);
    for (size_t i = 0; i < samples.size(); ++i)
        dst[i] = samples[i] * gainScale;

    if (!writer->writeFromAudioSampleBuffer(buf, 0, static_cast<int>(samples.size())))
    {
        outError = "Failed while writing IR WAV samples to: " + pathStr;
        return false;
    }
    writer.reset();
    return true;
#endif
}

bool writeWav32f(const std::string& pathStr,
                 const std::vector<float>& left,
                 const std::vector<float>* right,
                 double sampleRate,
                 std::string& outError)
{
    if (pathStr.empty())
    {
        outError = "Output WAV path is empty";
        return false;
    }
    if (left.empty() || sampleRate <= 0.0)
    {
        outError = "Output WAV buffer is empty or sample rate is invalid";
        return false;
    }

    const int numSamples  = static_cast<int>(left.size());
    const int numChannels = (right != nullptr && right->size() == left.size()) ? 2 : 1;

    const std::filesystem::path fsPath(pathStr);
    if (fsPath.has_parent_path())
    {
        std::error_code ec;
        std::filesystem::create_directories(fsPath.parent_path(), ec);
        if (ec)
        {
            outError = "Failed to create directory for WAV: " + ec.message();
            return false;
        }
    }

#if defined(ABDAUDIOLAB_NO_JUCE)
    abdaudiolab::audio::PureAudioBuffer buf;
    buf.sampleRate = sampleRate;
    buf.setSize(numChannels, numSamples);
    std::memcpy(buf.getWritePointer(0), left.data(), static_cast<size_t>(numSamples) * sizeof(float));
    if (numChannels == 2 && right != nullptr)
        std::memcpy(buf.getWritePointer(1), right->data(), static_cast<size_t>(numSamples) * sizeof(float));
    if (!abdaudiolab::audio::writeWavFile(fsPath, buf, 32, &outError))
        return false;
    return true;
#else
    juce::File outFile(juce::String::fromUTF8(pathStr.c_str()));
    if (outFile.existsAsFile())
        outFile.deleteFile();

    std::unique_ptr<juce::FileOutputStream> fos(outFile.createOutputStream());
    if (!fos || !fos->openedOk())
    {
        outError = "Failed to open WAV output stream: " + pathStr;
        return false;
    }

    juce::WavAudioFormat wavFormat;
    std::unique_ptr<juce::AudioFormatWriter> writer(
        wavFormat.createWriterFor(fos.get(), sampleRate, static_cast<unsigned int>(numChannels), 32, {}, 0));
    if (!writer)
    {
        outError = "Failed to initialize 32-bit float WAV writer: " + pathStr;
        return false;
    }
    fos.release();

    juce::AudioBuffer<float> buf(numChannels, numSamples);
    std::memcpy(buf.getWritePointer(0), left.data(), static_cast<size_t>(numSamples) * sizeof(float));
    if (numChannels == 2 && right != nullptr)
        std::memcpy(buf.getWritePointer(1), right->data(), static_cast<size_t>(numSamples) * sizeof(float));

    if (!writer->writeFromAudioSampleBuffer(buf, 0, numSamples))
    {
        outError = "Failed while writing 32-bit float WAV samples to: " + pathStr;
        return false;
    }
    writer.reset();
    return true;
#endif
}

std::vector<float> sliceSignal(const std::vector<float>& src,
                               double sampleRate,
                               double startSec,
                               double durSec)
{
    if (src.empty())
        return {};

    const size_t startIdx = (startSec > 0.0)
                                ? std::min(src.size() - 1, static_cast<size_t>(std::llround(startSec * sampleRate)))
                                : size_t(0);

    size_t endIdx = src.size();
    if (durSec > 0.0)
    {
        const size_t len = static_cast<size_t>(std::llround(durSec * sampleRate));
        endIdx           = std::min(src.size(), startIdx + std::max<size_t>(1, len));
    }

    if (endIdx <= startIdx)
        return {};

    return std::vector<float>(src.begin() + static_cast<ptrdiff_t>(startIdx),
                              src.begin() + static_cast<ptrdiff_t>(endIdx));
}

double computeRmsDbfs(const float* samples, size_t n)
{
    if (!samples || n == 0)
        return -120.0;
    double sqSum = 0.0;
    for (size_t i = 0; i < n; ++i)
    {
        const double v = static_cast<double>(samples[i]);
        sqSum += v * v;
    }
    const double rms = std::sqrt(sqSum / static_cast<double>(n));
    return 20.0 * std::log10(std::max(1e-6, rms));
}

double computePeakDbfs(const float* samples, size_t n)
{
    if (!samples || n == 0)
        return -120.0;
    double pk = 0.0;
    for (size_t i = 0; i < n; ++i)
        pk = std::max(pk, std::abs(static_cast<double>(samples[i])));
    return 20.0 * std::log10(std::max(1e-6, pk));
}

size_t findPeakIndex(const std::vector<float>& x, size_t startIdx, size_t endIdx)
{
    if (x.empty())
        return 0;
    const size_t lo = std::min(startIdx, x.size() - 1);
    const size_t hi = std::min(endIdx, x.size());
    size_t bestIdx  = lo;
    float bestAbs   = -1.0f;
    for (size_t i = lo; i < hi; ++i)
    {
        const float a = std::abs(x[i]);
        if (a > bestAbs)
        {
            bestAbs = a;
            bestIdx = i;
        }
    }
    return bestIdx;
}

size_t detectOnsetNear(const std::vector<float>& x, size_t nominalOnset, double sampleRate)
{
    if (x.empty())
        return 0;
    const size_t lookBack = static_cast<size_t>(std::llround(0.03 * sampleRate));
    const size_t lo       = (nominalOnset > lookBack) ? (nominalOnset - lookBack) : size_t(0);
    const size_t hi       = std::min(x.size(), nominalOnset + static_cast<size_t>(std::llround(0.25 * sampleRate)));

    float localPeak = 0.0f;
    for (size_t i = lo; i < hi; ++i)
        localPeak = std::max(localPeak, std::abs(x[i]));

    const float thresh = std::max(1e-4f, localPeak * 0.02f);
    for (size_t i = lo; i < hi; ++i)
    {
        if (std::abs(x[i]) >= thresh)
            return i;
    }
    return std::min(nominalOnset, x.size() - 1);
}

abdaudiolab::measurement::FilterTopology parseTopology(const std::string& raw)
{
    using T = abdaudiolab::measurement::FilterTopology;
    if (raw == "lowPass" || raw == "lowpass" || raw == "lpf")
        return T::lowPass;
    if (raw == "highPass" || raw == "highpass" || raw == "hpf")
        return T::highPass;
    if (raw == "bandPass" || raw == "bandpass" || raw == "bpf")
        return T::bandPass;
    if (raw == "bandStop" || raw == "bandstop" || raw == "notch")
        return T::bandStop;
    if (raw == "allPass" || raw == "allpass" || raw == "apf")
        return T::allPass;
    if (raw == "comb")
        return T::comb;
    return T::unknown;
}

std::string reverbModeToString(abdaudiolab::math::ReverbEstimatorMode mode)
{
    using M = abdaudiolab::math::ReverbEstimatorMode;
    switch (mode)
    {
        case M::T30:
            return "T30";
        case M::T20:
            return "T20";
        case M::T10:
            return "T10";
        case M::None:
        default:
            return "None";
    }
}

json metricToJson(const abdaudiolab::measurement::MeasurementMetric& m)
{
    return json{
        {"value", m.value},
#if defined(ABDAUDIOLAB_NO_JUCE)
        {"unit", m.unit},
        {"status", m.status},
        {"reason", m.reason}
#else
        {"unit", m.unit.toStdString()},
        {"status", m.status.toStdString()},
        {"reason", m.reason.toStdString()}
#endif
    };
}

json stereoEnergyMetricsToJson(const abd::analytics::StereoEnergyMetrics& m)
{
    return json{
        {"rmsStereoDbfs", m.rmsStereoDbfs},
        {"rmsLeftDbfs", m.rmsLeftDbfs},
        {"rmsRightDbfs", m.rmsRightDbfs},
        {"rmsMonoSumDbfs", m.rmsMonoSumDbfs},
        {"rmsSideDbfs", m.rmsSideDbfs},
        {"phaseCancellationDb", m.phaseCancellationDb},
        {"lrBalanceDb", m.lrBalanceDb},
        {"stereoCorrelation", m.stereoCorrelation},
        {"peakStereoDbfs", m.peakStereoDbfs},
        {"peakLeftDbfs", m.peakLeftDbfs},
        {"peakRightDbfs", m.peakRightDbfs}};
}

json computeSlicedStereoMetricsJson(const WavBuffer& wav, double startSec, double durSec)
{
    const auto leftSlice  = sliceSignal(wav.left, wav.sampleRate, startSec, durSec);
    const auto rightSlice = sliceSignal(wav.right, wav.sampleRate, startSec, durSec);
    const size_t n        = std::min(leftSlice.size(), rightSlice.size());
    if (n == 0)
        return stereoEnergyMetricsToJson(abd::analytics::StereoEnergyMetrics{});

    const auto sm = abd::analytics::computeStereoEnergyMetrics(
        leftSlice.data(), rightSlice.data(), n, wav.numChannels);
    return stereoEnergyMetricsToJson(sm);
}

double estimateSignalFundamentalFromSlice(const std::vector<float>& slice,
                                          double sampleRate,
                                          double nominalHz,
                                          bool& outIsOsc,
                                          double& outPeakDbfs,
                                          double& outRmsDbfs,
                                          double& outThdPercent,
                                          double& outZeroCrossHz,
                                          double& outNsdfHz,
                                          double& outVoicedConf,
                                          std::string& outPitchStatus)
{
    outPeakDbfs = computePeakDbfs(slice.data(), slice.size());
    outRmsDbfs  = computeRmsDbfs(slice.data(), slice.size());

    const auto osc = abd::analytics::FilterDynamicModulationAnalytics::analyzeSelfOscillation(
        slice.data(), static_cast<int>(slice.size()), sampleRate, -60.0);
    outIsOsc      = osc.isOscillating;
    outThdPercent = osc.thdPercent;

    outZeroCrossHz = abd::analytics::measureFundamentalFreqHz(
        slice.data(), static_cast<int>(slice.size()), sampleRate, 128);

    const double pitchHint = (nominalHz > 15.0)
                                 ? nominalHz
                                 : ((osc.oscillationFreqHz > 15.0) ? osc.oscillationFreqHz : 100.0);
    const auto pitch       = abdaudiolab::synth::SynthPitchEstimator::estimatePitch(
        slice, sampleRate, pitchHint, 0, slice.size());
    outNsdfHz      = pitch.frequencyHz;
    outVoicedConf  = pitch.voicedConfidence;
    outPitchStatus = abdaudiolab::synth::metricStatusToString(pitch.status);

    if (osc.oscillationFreqHz > 10.0)
        return osc.oscillationFreqHz;
    if (pitch.frequencyHz > 10.0 && pitch.voicedConfidence >= 0.45)
        return pitch.frequencyHz;
    if (outZeroCrossHz > 10.0)
        return outZeroCrossHz;
    return 0.0;
}

json runSelfOscOrPitch(const WavBuffer& wav,
                       const std::vector<float>& signal,
                       const std::string& channelName,
                       double startSec,
                       double durSec,
                       double nominalHz,
                       int midiNote)
{
    const auto slice = sliceSignal(signal, wav.sampleRate, startSec, durSec);
    if (slice.size() < 256)
        return json{{"error", "Slice too short for pitch/self_osc analysis"}};

    double effNominal = nominalHz;
    if (effNominal <= 0.0 && midiNote >= 0)
        effNominal = abdaudiolab::synth::SynthPitchEstimator::midiNoteToFrequencyHz(midiNote);

    bool isOsc  = false;
    double pkDb = -120.0, rmsDb = -120.0, thdPct = 0.0;
    double zcHz = 0.0, nsdfHz = 0.0, voicedConf = 0.0;
    std::string pitchStatus;
    const double bestFreqHz = estimateSignalFundamentalFromSlice(
        slice, wav.sampleRate, effNominal, isOsc, pkDb, rmsDb, thdPct, zcHz, nsdfHz, voicedConf, pitchStatus);

    const auto parity = abd::analytics::analyzeHarmonicParity(
        slice.data(), static_cast<int>(slice.size()), bestFreqHz, wav.sampleRate, 0);
    if (parity.valid)
        thdPct = parity.thdPercent;

    double centsFromNominal = 0.0;
    if (effNominal > 0.0 && bestFreqHz > 0.0)
        centsFromNominal = abd::analytics::freqRatioToCents(bestFreqHz, effNominal);

    double nsdfCentsFromNominal = 0.0;
    if (effNominal > 0.0 && nsdfHz > 0.0)
        nsdfCentsFromNominal = abd::analytics::freqRatioToCents(nsdfHz, effNominal);

    json result = {
        {"sampleRate", wav.sampleRate},
        {"inputChannels", wav.numChannels},
        {"channel", channelName},
        {"numSamples", slice.size()},
        {"isOscillating", isOsc},
        {"oscillationFreqHz", bestFreqHz},
        {"zeroCrossFreqHz", zcHz},
        {"nsdfFreqHz", nsdfHz},
        {"voicedConfidence", voicedConf},
        {"pitchStatus", pitchStatus},
        {"midiNote", midiNote},
        {"nominalHz", effNominal},
        {"centsFromNominal", centsFromNominal},
        {"nsdfCentsFromNominal", nsdfCentsFromNominal},
        {"rmsDbfs", rmsDb},
        {"peakDbfs", pkDb},
        {"thdPercent", thdPct},
        {"evenThdPercent", parity.evenThdPercent},
        {"oddThdPercent", parity.oddThdPercent},
        {"evenToOddDb", parity.evenToOddDb},
        {"dcOffset", parity.dcOffset},
        {"dutyCyclePercent", parity.dutyCyclePercent}};

    for (int h = 2; h <= 8; ++h)
        result["h" + std::to_string(h) + "Db"] = parity.harmonicsRelDb[static_cast<size_t>(h - 2)];

    return result;
}

json runKeytrack(const json& notesArray,
                 int pivotNote,
                 bool useCompare,
                 const std::string& defaultChannel)
{
    if (!notesArray.is_array() || notesArray.empty())
        return json{{"error", "Empty notes array for keytrack analysis"}};

    std::vector<int> midiNotes;
    std::vector<double> measuredHz;
    json perNote = json::array();

    for (const auto& entry : notesArray)
    {
        const int note       = entry.contains("midiNote")
                                   ? entry.value("midiNote", 60)
                                   : entry.value("note", 60);
        const std::string p  = useCompare ? entry.value("compareWav", std::string())
                                          : entry.value("wav", std::string());
        const double startS  = entry.value("startSec", 0.0);
        const double durS    = entry.value("durSec", 0.0);
        const std::string ch = entry.value("channel", defaultChannel);
        if (p.empty())
            return json{{"error", "Missing WAV path for keytrack note " + std::to_string(note)}};

        const auto wav = loadWavFile(p);
        if (!wav.valid)
            return json{{"error", wav.error}};

        std::vector<float> sig;
        std::string chErr;
        if (!selectSignalChannel(wav, ch, sig, chErr))
            return json{{"error", chErr}};

        const auto slice = sliceSignal(sig, wav.sampleRate, startS, durS);
        if (slice.size() < 256)
            return json{{"error", "Slice too short for keytrack note " + std::to_string(note)}};

        bool isOsc  = false;
        double pkDb = -120.0, rmsDb = -120.0, thdPct = 0.0;
        double zcHz = 0.0, nsdfHz = 0.0, voicedConf = 0.0;
        std::string pitchStatus;
        const double f = estimateSignalFundamentalFromSlice(
            slice, wav.sampleRate, 0.0, isOsc, pkDb, rmsDb, thdPct, zcHz, nsdfHz, voicedConf, pitchStatus);

        perNote.push_back(json{
            {"midiNote", note},
            {"channel", ch},
            {"freqHz", f},
            {"zeroCrossFreqHz", zcHz},
            {"nsdfFreqHz", nsdfHz},
            {"isOscillating", isOsc},
            {"rmsDbfs", rmsDb},
            {"peakDbfs", pkDb},
            {"stereoMetrics", computeSlicedStereoMetricsJson(wav, startS, durS)}});

        if (f > 5.0)
        {
            midiNotes.push_back(note);
            measuredHz.push_back(f);
        }
    }

    const auto kt = abd::analytics::FilterDynamicModulationAnalytics::estimateKeyTrackSlope(
        midiNotes, measuredHz, pivotNote);

    return json{
        {"valid", kt.valid},
        {"channel", defaultChannel},
        {"pivotNote", pivotNote},
        {"keyTrackRatio", kt.keyTrackRatio},
        {"keyTrackPercent", kt.keyTrackPercent},
        {"rSquared", kt.rSquared},
        {"baseCutoffHz", kt.baseCutoffHz},
        {"maxAbsErrorSemitones", kt.maxAbsErrorSemitones},
        {"rmsErrorSemitones", kt.rmsErrorSemitones},
        {"notesUsed", midiNotes.size()},
        {"notes", perNote}};
}

abdaudiolab::math::DeconvolutionResult buildWelchPsdDeconvolution(const std::vector<float>& outSlice,
                                                                  const std::vector<float>& refSlice,
                                                                  double sampleRate)
{
    constexpr int fftOrder = 12;
    constexpr int fftSize  = 1 << fftOrder; // 4096
    constexpr int hop      = fftSize / 2;
    constexpr int numBins  = fftSize / 2;

    abdaudiolab::math::DeconvolutionResult deco;
    const size_t n = std::min(outSlice.size(), refSlice.size());
    if (n < static_cast<size_t>(fftSize))
        return deco;

#if defined(ABDAUDIOLAB_NO_JUCE)
    abdaudiolab::math::PureFFT fft(fftOrder);
#else
    juce::dsp::FFT fft(fftOrder);
#endif
    std::vector<float> hann(static_cast<size_t>(fftSize));
    constexpr double twoPi = 6.28318530717958647692;
    for (int i = 0; i < fftSize; ++i)
    {
        hann[static_cast<size_t>(i)] = static_cast<float>(
            0.5 * (1.0 - std::cos(twoPi * static_cast<double>(i) / static_cast<double>(fftSize - 1))));
    }

    std::vector<double> psdOut(static_cast<size_t>(numBins + 1), 0.0);
    std::vector<double> psdRef(static_cast<size_t>(numBins + 1), 0.0);
    std::vector<float> bufOut(static_cast<size_t>(fftSize * 2), 0.0f);
    std::vector<float> bufRef(static_cast<size_t>(fftSize * 2), 0.0f);

    int frames = 0;
    for (size_t pos = 0; pos + static_cast<size_t>(fftSize) <= n; pos += static_cast<size_t>(hop))
    {
        std::fill(bufOut.begin(), bufOut.end(), 0.0f);
        std::fill(bufRef.begin(), bufRef.end(), 0.0f);

        for (int i = 0; i < fftSize; ++i)
        {
            const float w                  = hann[static_cast<size_t>(i)];
            bufOut[static_cast<size_t>(i)] = outSlice[pos + static_cast<size_t>(i)] * w;
            bufRef[static_cast<size_t>(i)] = refSlice[pos + static_cast<size_t>(i)] * w;
        }

        fft.performFrequencyOnlyForwardTransform(bufOut.data());
        fft.performFrequencyOnlyForwardTransform(bufRef.data());

        for (int k = 1; k <= numBins; ++k)
        {
            const double mOut = static_cast<double>(bufOut[static_cast<size_t>(k)]);
            const double mRef = static_cast<double>(bufRef[static_cast<size_t>(k)]);
            psdOut[static_cast<size_t>(k)] += mOut * mOut;
            psdRef[static_cast<size_t>(k)] += mRef * mRef;
        }
        ++frames;
    }

    if (frames <= 0)
        return deco;

    std::vector<double> rawDb(static_cast<size_t>(numBins + 1), -120.0);
    std::vector<double> binFreq(static_cast<size_t>(numBins + 1), 0.0);
    for (int k = 1; k <= numBins; ++k)
    {
        const double idx                = static_cast<double>(k);
        binFreq[static_cast<size_t>(k)] = (idx * sampleRate) / static_cast<double>(fftSize);
        const double num                = std::max(1e-18, psdOut[static_cast<size_t>(k)]);
        const double den                = std::max(1e-18, psdRef[static_cast<size_t>(k)]);
        rawDb[static_cast<size_t>(k)]   = 10.0 * std::log10(num / den);
    }

    // Smooth transfer function over +/- 1/12 octave (1/6-oct total) to damp white-noise variance.
    const double octaveFactorLo = std::pow(2.0, -1.0 / 12.0);
    const double octaveFactorHi = std::pow(2.0, +1.0 / 12.0);

    deco.frequenciesHz.reserve(static_cast<size_t>(numBins));
    deco.frequencyResponseMagnitudeDb.reserve(static_cast<size_t>(numBins));

    for (int k = 1; k < numBins; ++k)
    {
        const double fc = binFreq[static_cast<size_t>(k)];
        const int kLo   = std::max(1, std::min(k - 1, static_cast<int>(std::floor((fc * octaveFactorLo) * fftSize / sampleRate))));
        const int kHi   = std::min(numBins - 1, std::max(k + 1, static_cast<int>(std::ceil((fc * octaveFactorHi) * fftSize / sampleRate))));

        double sumDb = 0.0;
        int cnt      = 0;
        for (int j = kLo; j <= kHi; ++j)
        {
            sumDb += rawDb[static_cast<size_t>(j)];
            ++cnt;
        }

        const float smoothDb = static_cast<float>(sumDb / std::max(1, cnt));
        deco.frequenciesHz.push_back(static_cast<float>(fc));
        deco.frequencyResponseMagnitudeDb.push_back(smoothDb);
    }

    return deco;
}

json runFilter(const WavBuffer& outWav,
               const std::vector<float>& outSignal,
               const std::vector<float>& refSignal,
               const std::string& channelName,
               const std::string& submode,
               const std::string& topologyStr,
               double startSec,
               double durSec,
               double minFreqHz,
               double maxFreqHz,
               bool includeCurves,
               const std::string& exportIrWav)
{
    if (!isValidSubmode(submode))
        return json{{"error", "Unsupported filter submode: '" + submode + "' (expected psd|kirkeby)"}};

    if (!exportIrWav.empty() && submode != "kirkeby")
        return json{{"error", "--export-ir is only supported with --mode filter --submode kirkeby"}};

    const auto outSlice = sliceSignal(outSignal, outWav.sampleRate, startSec, durSec);
    const auto refSlice = sliceSignal(refSignal, outWav.sampleRate, startSec, durSec);
    if (outSlice.size() < 4096 || refSlice.size() < 4096)
        return json{{"error", "Filter analysis slices require >= 4096 samples"}};

    const double sr        = outWav.sampleRate;
    const auto topology    = parseTopology(topologyStr);
    const double outRmsDb  = computeRmsDbfs(outSlice.data(), outSlice.size());
    const double refRmsDb  = computeRmsDbfs(refSlice.data(), refSlice.size());
    const double outPeakDb = computePeakDbfs(outSlice.data(), outSlice.size());

    abdaudiolab::math::DeconvolutionResult deco;
    if (submode == "kirkeby")
    {
        deco = abdaudiolab::math::FarinaDeconvolver::deconvolveKirkeby(
            outSlice, refSlice, sr, static_cast<float>(minFreqHz), static_cast<float>(maxFreqHz));
    }
    else
    {
        deco = buildWelchPsdDeconvolution(outSlice, refSlice, sr);
    }

    if (deco.frequenciesHz.empty())
        return json{{"error", "Failed to compute filter transfer function"}};

    const auto analysis = abdaudiolab::math::analytics::FilterAnalytics::analyzeDeconvolvedFilter(
        deco, sr, topology, abdaudiolab::measurement::MeasurementDomain::directTransferFunction);

    json result = {
        {"sampleRate", sr},
        {"inputChannels", outWav.numChannels},
        {"channel", channelName},
        {"submode", submode},
        {"topology", abdaudiolab::measurement::filterTopologyToString(analysis.topology)},
        {"rmsOutDbfs", outRmsDb},
        {"rmsRefDbfs", refRmsDb},
        {"overallGainDb", outRmsDb - refRmsDb},
        {"peakOutDbfs", outPeakDb},
        {"passbandGainDbfs", analysis.passbandGainDbfs},
        {"passbandObservable", analysis.passbandObservable},
        {"cutoffFrequencyHz", metricToJson(analysis.cutoffFrequencyHz)},
        {"lowerCutoffHz", metricToJson(analysis.cutoff.lowerCutoffHz)},
        {"upperCutoffHz", metricToJson(analysis.cutoff.upperCutoffHz)},
        {"bandwidthHz", metricToJson(analysis.cutoff.bandwidthHz)},
        {"resonancePeakHz", metricToJson(analysis.resonancePeakHz)},
        {"resonanceGainDb", metricToJson(analysis.resonanceGainDb)},
        {"qFactor", metricToJson(analysis.qFactor)},
        {"rollOffSlopeDbPerOct", metricToJson(analysis.rollOffSlopeDbPerOct)},
        {"slopeFit", json{
                         {"frequencyStartHz", analysis.slopeFit.frequencyStartHz},
                         {"frequencyEndHz", analysis.slopeFit.frequencyEndHz},
                         {"rSquared", analysis.slopeFit.rSquared},
                         {"sampleCount", analysis.slopeFit.sampleCount},
                         {"selectionReason", analysis.slopeFit.selectionReason}}},
        {"thdPercent", analysis.thdPercent.value}};

    if (includeCurves)
    {
        json curves = {
            {"frequenciesHz", deco.frequenciesHz},
            {"magnitudeDb", deco.frequencyResponseMagnitudeDb}};
        if (!deco.phaseResponseRad.empty())
            curves["phaseRad"] = deco.phaseResponseRad;
        result["curves"] = std::move(curves);
    }

    if (!exportIrWav.empty())
    {
        const auto& ir          = !deco.linearIR.empty() ? deco.linearIR : deco.fullDeconvolvedIR;
        double gainScaleApplied = 1.0;
        std::string irErr;
        if (!writeMonoWav24(exportIrWav, ir, sr, gainScaleApplied, irErr))
            return json{{"error", irErr}};

        result["exportedIrWav"]      = exportIrWav;
        result["irSamples"]          = ir.size();
        result["irGainScaleApplied"] = gainScaleApplied;
    }

    return result;
}

json runEnvelope(const WavBuffer& wav,
                 const std::vector<float>& signal,
                 const std::string& channelName,
                 double noteOnSec,
                 double noteOffSec)
{
    if (signal.size() < 64)
        return json{{"error", "Buffer too short for envelope analysis"}};

    const double sr           = wav.sampleRate;
    const size_t nomOnSample  = static_cast<size_t>(std::llround(std::max(0.0, noteOnSec) * sr));
    const size_t detOnSample  = detectOnsetNear(signal, nomOnSample, sr);
    const size_t detOffSample = std::min(
        signal.size() - 1,
        detOnSample + static_cast<size_t>(std::llround(std::max(0.05, noteOffSec - noteOnSec) * sr)));

    const auto envMetrics = abdaudiolab::synth::SynthEnvelopeAnalyzer::analyzeEnvelope(
        signal, sr, nomOnSample, detOffSample, detOnSample);

    const std::vector<std::vector<float>> passes{signal};
    const auto analyticsEnv = abdaudiolab::math::analytics::EnvelopeAnalytics::analyzeAdsrEnvelopes(passes, sr);

    return json{
        {"sampleRate", sr},
        {"inputChannels", wav.numChannels},
        {"channel", channelName},
        {"detectedOnsetSec", static_cast<double>(detOnSample) / sr},
        {"attackMs", envMetrics.attackTimeMs.value},
        {"attackStatus", abdaudiolab::synth::metricStatusToString(envMetrics.attackTimeMs.status)},
        {"decayMs", envMetrics.decayTimeMs.value},
        {"decayStatus", abdaudiolab::synth::metricStatusToString(envMetrics.decayTimeMs.status)},
        {"sustainDb", envMetrics.sustainLevelDb.value},
        {"sustainStatus", abdaudiolab::synth::metricStatusToString(envMetrics.sustainLevelDb.status)},
        {"releaseMs", envMetrics.releaseTimeMs.value},
        {"releaseStatus", abdaudiolab::synth::metricStatusToString(envMetrics.releaseTimeMs.status)},
        {"peakAmplitudeDbfs", envMetrics.peakAmplitudeDbfs},
        {"rmsTotalDbfs", computeRmsDbfs(signal.data(), signal.size())},
        {"analyticsAdsr", json{
                              {"attackTimeMs", analyticsEnv.attackTimeMs.mean},
                              {"decayTimeMs", analyticsEnv.decayTimeMs.mean},
                              {"sustainLevel", analyticsEnv.sustainLevel.mean},
                              {"releaseTimeMs", analyticsEnv.releaseTimeMs.mean}}}};
}

json runDelay(const WavBuffer& wav,
              const std::vector<float>& signal,
              const std::string& channelName,
              double holdSec)
{
    const double sr            = wav.sampleRate;
    const size_t initSearchEnd = std::min(
        signal.size(),
        static_cast<size_t>(std::llround((std::max(0.02, holdSec) + 0.35) * sr)));
    const size_t p0 = findPeakIndex(signal, 0, initSearchEnd);
    if (p0 + 512 >= signal.size())
        return json{{"error", "Buffer too short after direct pulse p0 for delay analysis"}};

    std::vector<float> irFromP0(signal.begin() + static_cast<ptrdiff_t>(p0), signal.end());
    const int minSearchSample = std::max(
        240,
        static_cast<int>(std::llround((std::max(0.0, holdSec) + 0.012) * sr)));

    const double tapDelayMs = abd::analytics::DelayEchoAnalytics::detectFirstEchoTapDelayMs(
        irFromP0, sr, minSearchSample);
    const auto detectedTaps = abd::analytics::DelayEchoAnalytics::detectEchoTaps(
        irFromP0, sr, minSearchSample, 5);

    const size_t echoSearchStart = std::min(irFromP0.size(), static_cast<size_t>(minSearchSample));
    const double directPeakDbfs  = computePeakDbfs(irFromP0.data(), std::min<size_t>(irFromP0.size(), echoSearchStart));
    const double echoPeakDbfs    = (echoSearchStart < irFromP0.size())
                                       ? computePeakDbfs(irFromP0.data() + echoSearchStart, irFromP0.size() - echoSearchStart)
                                       : -120.0;

    const int stereoLen = static_cast<int>(wav.mono.size() - p0);
    const double xcorr  = abd::analytics::DelayEchoAnalytics::computeStereoCrossCorrelation(
        wav.left.data() + p0, wav.right.data() + p0, stereoLen, minSearchSample);

    double decaySum = 0.0;
    json tapsJson   = json::array();
    for (const auto& t : detectedTaps)
    {
        decaySum += t.decayFromPrevDb;
        tapsJson.push_back(json{
            {"tap", t.tapNumber},
            {"delayMs", t.delayMs},
            {"levelDbfs", t.levelDbfs},
            {"relToDirectDb", t.relToDirectDb},
            {"decayFromPrevDb", t.decayFromPrevDb},
            {"spectralCentroidHz", t.spectralCentroidHz}});
    }
    const double meanDecayPerTapDb = detectedTaps.empty()
                                         ? 0.0
                                         : (decaySum / static_cast<double>(detectedTaps.size()));
    const double dampingSlope      = (detectedTaps.size() >= 2)
                                         ? ((detectedTaps.back().spectralCentroidHz - detectedTaps.front().spectralCentroidHz) / static_cast<double>(detectedTaps.size() - 1))
                                         : 0.0;

    return json{
        {"sampleRate", sr},
        {"inputChannels", wav.numChannels},
        {"channel", channelName},
        {"directPeakSec", static_cast<double>(p0) / sr},
        {"firstEchoDelayMs", tapDelayMs},
        {"directPeakDbfs", directPeakDbfs},
        {"echoPeakDbfs", echoPeakDbfs},
        {"echoToDirectDb", echoPeakDbfs - directPeakDbfs},
        {"tailStereoCrossCorrelation", xcorr},
        {"tapCount", detectedTaps.size()},
        {"meanDecayPerTapDb", meanDecayPerTapDb},
        {"dampingCentroidSlopeHzPerTap", dampingSlope},
        {"taps", std::move(tapsJson)}};
}

struct ReverbModalPeak
{
    double freqHz       = 0.0;
    double levelDb      = -120.0;
    double prominenceDb = 0.0;
};

struct ReverbModalAnalysis
{
    double spectralCrestDb           = 0.0;
    double dominantMode1Hz           = 0.0;
    double dominantMode1ProminenceDb = 0.0;
    std::vector<ReverbModalPeak> dominantModes;
};

ReverbModalAnalysis analyzeReverbTailModes(const std::vector<float>& tail,
                                           const float* leftTail,
                                           const float* rightTail,
                                           double sampleRate,
                                           int inputChannels,
                                           const std::string& channelName)
{
    ReverbModalAnalysis res{};
    const size_t tailLen = tail.size();
    if (tailLen < 1024 || sampleRate <= 0.0)
        return res;

    const int fftOrder     = (tailLen >= 8192) ? 13
                                               : ((tailLen >= 4096) ? 12
                                                                    : ((tailLen >= 2048) ? 11 : 10));
    const int fftSize      = 1 << fftOrder;
    const size_t fftSizeSz = static_cast<size_t>(fftSize);
    const size_t hopSz     = fftSizeSz / 2;
    const int numBins      = fftSize / 2;
    const double twoPi     = 6.28318530717958647692;

#if defined(ABDAUDIOLAB_NO_JUCE)
    abdaudiolab::math::PureFFT fft(fftOrder);
#else
    juce::dsp::FFT fft(fftOrder);
#endif
    std::vector<float> hann(fftSizeSz);
    for (int i = 0; i < fftSize; ++i)
    {
        hann[static_cast<size_t>(i)] = static_cast<float>(
            0.5 * (1.0 - std::cos(twoPi * static_cast<double>(i) / static_cast<double>(fftSize - 1))));
    }

    const bool useIncoherentStereo = (channelName == "mono" && inputChannels > 1 && leftTail != nullptr && rightTail != nullptr);
    std::vector<float> fftBufL(static_cast<size_t>(fftSize * 2), 0.0f);
    std::vector<float> fftBufR(static_cast<size_t>(fftSize * 2), 0.0f);
    std::vector<double> meanPower(static_cast<size_t>(numBins + 1), 0.0);

    int frames = 0;
    for (size_t pos = 0; pos + fftSizeSz <= tailLen; pos += hopSz)
    {
        std::fill(fftBufL.begin(), fftBufL.end(), 0.0f);
        if (useIncoherentStereo)
        {
            std::fill(fftBufR.begin(), fftBufR.end(), 0.0f);
            for (int i = 0; i < fftSize; ++i)
            {
                const float w                   = hann[static_cast<size_t>(i)];
                fftBufL[static_cast<size_t>(i)] = leftTail[pos + static_cast<size_t>(i)] * w;
                fftBufR[static_cast<size_t>(i)] = rightTail[pos + static_cast<size_t>(i)] * w;
            }
            fft.performFrequencyOnlyForwardTransform(fftBufL.data());
            fft.performFrequencyOnlyForwardTransform(fftBufR.data());
            for (int k = 1; k <= numBins; ++k)
            {
                const double mL = static_cast<double>(fftBufL[static_cast<size_t>(k)]);
                const double mR = static_cast<double>(fftBufR[static_cast<size_t>(k)]);
                meanPower[static_cast<size_t>(k)] += 0.5 * (mL * mL + mR * mR);
            }
        }
        else
        {
            for (int i = 0; i < fftSize; ++i)
            {
                fftBufL[static_cast<size_t>(i)] = tail[pos + static_cast<size_t>(i)] * hann[static_cast<size_t>(i)];
            }
            fft.performFrequencyOnlyForwardTransform(fftBufL.data());
            for (int k = 1; k <= numBins; ++k)
            {
                const double m = static_cast<double>(fftBufL[static_cast<size_t>(k)]);
                meanPower[static_cast<size_t>(k)] += m * m;
            }
        }
        ++frames;
    }

    if (frames <= 0)
        return res;

    const double powerScale = 16.0 / (static_cast<double>(fftSize) * static_cast<double>(fftSize) * static_cast<double>(frames));
    const int kMin          = std::max(2, static_cast<int>(std::ceil((50.0 * static_cast<double>(fftSize)) / sampleRate)));
    const double maxEvalHz  = std::min(12000.0, sampleRate * 0.45);
    const int kMax          = std::min(numBins - 2, static_cast<int>(std::floor((maxEvalHz * static_cast<double>(fftSize)) / sampleRate)));
    if (kMax <= kMin + 2)
        return res;

    std::vector<double> binDb(static_cast<size_t>(numBins + 1), -160.0);
    double maxPower = 0.0;
    double sumPower = 0.0;
    int binCount    = 0;

    for (int k = kMin; k <= kMax; ++k)
    {
        const double p                = meanPower[static_cast<size_t>(k)] * powerScale;
        binDb[static_cast<size_t>(k)] = 10.0 * std::log10(std::max(1e-20, p));
        maxPower                      = std::max(maxPower, p);
        sumPower += p;
        ++binCount;
    }

    const double meanBandPower = sumPower / static_cast<double>(std::max(1, binCount));
    const double meanBandDb    = 10.0 * std::log10(std::max(1e-20, meanBandPower));
    res.spectralCrestDb        = (meanBandPower > 1e-20 && maxPower > 0.0)
                                     ? std::max(0.0, 10.0 * std::log10(maxPower / meanBandPower))
                                     : 0.0;

    std::vector<ReverbModalPeak> candidates;
    const double octLo = std::pow(2.0, -1.0 / 3.0);
    const double octHi = std::pow(2.0, +1.0 / 3.0);

    for (int k = kMin + 1; k <= kMax - 1; ++k)
    {
        const double a = binDb[static_cast<size_t>(k - 1)];
        const double b = binDb[static_cast<size_t>(k)];
        const double c = binDb[static_cast<size_t>(k + 1)];
        if (b < a || b <= c)
            continue;

        const double denom  = a - 2.0 * b + c;
        const double delta  = (denom < -1e-9) ? std::clamp(0.5 * (a - c) / denom, -0.5, 0.5) : 0.0;
        const double modeHz = ((static_cast<double>(k) + delta) * sampleRate) / static_cast<double>(fftSize);
        const double pkDb   = (denom < -1e-9) ? (b - 0.125 * (a - c) * (a - c) / denom) : b;

        const int bgLo = std::max(kMin, static_cast<int>(std::floor(static_cast<double>(k) * octLo)));
        const int bgHi = std::min(kMax, static_cast<int>(std::ceil(static_cast<double>(k) * octHi)));
        double bgSum   = 0.0;
        int bgCnt      = 0;
        for (int j = bgLo; j <= bgHi; ++j)
        {
            if (std::abs(j - k) <= 2)
                continue;
            bgSum += binDb[static_cast<size_t>(j)];
            ++bgCnt;
        }
        const double bgDb       = (bgCnt >= 4) ? (bgSum / static_cast<double>(bgCnt)) : meanBandDb;
        const double prominence = std::max(0.0, pkDb - bgDb);

        candidates.push_back(ReverbModalPeak{modeHz, pkDb, prominence});
    }

    std::sort(candidates.begin(), candidates.end(), [](const ReverbModalPeak& lhs, const ReverbModalPeak& rhs) {
        return lhs.levelDb > rhs.levelDb;
    });

    for (const auto& cand : candidates)
    {
        bool tooClose = false;
        for (const auto& chosen : res.dominantModes)
        {
            const double minSepHz = std::max(25.0, 0.04 * std::min(cand.freqHz, chosen.freqHz));
            if (std::abs(cand.freqHz - chosen.freqHz) < minSepHz)
            {
                tooClose = true;
                break;
            }
        }
        if (!tooClose)
        {
            res.dominantModes.push_back(cand);
            if (res.dominantModes.size() >= 3)
                break;
        }
    }

    if (!res.dominantModes.empty())
    {
        res.dominantMode1Hz           = res.dominantModes[0].freqHz;
        res.dominantMode1ProminenceDb = res.dominantModes[0].prominenceDb;
    }

    return res;
}

json runReverb(const WavBuffer& wav,
               const std::vector<float>& signal,
               const std::string& channelName,
               double startSec,
               double durSec,
               double trimStartSec,
               double trimEndSec)
{
    const double sr       = wav.sampleRate;
    const auto sigSlice   = sliceSignal(signal, sr, startSec, durSec);
    const auto leftSlice  = sliceSignal(wav.left, sr, startSec, durSec);
    const auto rightSlice = sliceSignal(wav.right, sr, startSec, durSec);
    if (sigSlice.size() < 1024 || leftSlice.size() < sigSlice.size() || rightSlice.size() < sigSlice.size())
        return json{{"error", "Buffer too short for reverb analysis"}};

    const size_t peakSearchN = std::min(sigSlice.size(), static_cast<size_t>(std::llround(0.45 * sr)));
    const size_t p0          = findPeakIndex(sigSlice, 0, peakSearchN);
    const size_t tailStart   = std::min(
        sigSlice.size(),
        p0 + static_cast<size_t>(std::llround(std::max(0.0, trimStartSec) * sr)));
    const size_t tailEnd = (trimEndSec > trimStartSec)
                               ? std::min(sigSlice.size(), p0 + static_cast<size_t>(std::llround(trimEndSec * sr)))
                               : sigSlice.size();

    if (tailEnd <= tailStart || (tailEnd - tailStart) < 1024)
        return json{{"error", "Reverb tail too short after trimStartSec/trimEndSec"}};

    std::vector<float> tail(sigSlice.begin() + static_cast<ptrdiff_t>(tailStart),
                            sigSlice.begin() + static_cast<ptrdiff_t>(tailEnd));
    const auto schroeder = abdaudiolab::math::LabEnvelopeCurveAnalyzer::analyzeSchroederDecay(tail, sr, 0.90f);

    const size_t directEnd     = (tailStart > p0)
                                     ? tailStart
                                     : std::min(sigSlice.size(), p0 + std::max<size_t>(1, static_cast<size_t>(std::llround(0.020 * sr))));
    const double directRmsDbfs = computeRmsDbfs(sigSlice.data() + p0, directEnd - p0);
    const double tailRmsDbfs   = computeRmsDbfs(tail.data(), tail.size());

    const size_t tailLen  = tailEnd - tailStart;
    const auto tailStereo = abd::analytics::computeStereoEnergyMetrics(
        leftSlice.data() + tailStart, rightSlice.data() + tailStart, tailLen, wav.numChannels);

    const auto modal = analyzeReverbTailModes(
        tail, leftSlice.data() + tailStart, rightSlice.data() + tailStart, sr, wav.numChannels, channelName);

    json modesJson = json::array();
    for (const auto& m : modal.dominantModes)
    {
        modesJson.push_back(json{
            {"freqHz", m.freqHz},
            {"levelDb", m.levelDb},
            {"prominenceDb", m.prominenceDb}});
    }

    return json{
        {"sampleRate", sr},
        {"inputChannels", wav.numChannels},
        {"channel", channelName},
        {"valid", schroeder.valid},
        {"modeUsed", reverbModeToString(schroeder.modeUsed)},
        {"rt60Seconds", schroeder.rt60Seconds},
        {"slopeDbPerSec", schroeder.slopeDbPerSec},
        {"interceptDb", schroeder.interceptDb},
        {"rSquared", schroeder.rSquared},
        {"noiseFloorDbfs", schroeder.noiseFloorDbfs},
        {"kneeMs", (static_cast<double>(schroeder.kneeSampleIndex) / sr) * 1000.0},
        {"directRmsDbfs", directRmsDbfs},
        {"tailRmsDbfs", tailRmsDbfs},
        {"tailToDirectDb", tailRmsDbfs - directRmsDbfs},
        {"tailLeftRmsDbfs", tailStereo.rmsLeftDbfs},
        {"tailRightRmsDbfs", tailStereo.rmsRightDbfs},
        {"tailStereoRmsDbfs", tailStereo.rmsStereoDbfs},
        {"lrTailBalanceDb", tailStereo.lrBalanceDb},
        {"tailStereoCrossCorrelation", tailStereo.stereoCorrelation},
        {"spectralCrestDb", modal.spectralCrestDb},
        {"dominantMode1Hz", modal.dominantMode1Hz},
        {"dominantMode1ProminenceDb", modal.dominantMode1ProminenceDb},
        {"dominantModesHz", std::move(modesJson)}};
}

json runGainSnr(const WavBuffer& wav,
                const std::vector<float>& signal,
                const std::string& channelName,
                double startSec,
                double durSec,
                bool hasExplicitNoiseFloorDb,
                double explicitNoiseFloorDb,
                const WavBuffer* refWavOpt,
                const std::vector<float>* refSignalOpt)
{
    const auto slice      = sliceSignal(signal, wav.sampleRate, startSec, durSec);
    const auto leftSlice  = sliceSignal(wav.left, wav.sampleRate, startSec, durSec);
    const auto rightSlice = sliceSignal(wav.right, wav.sampleRate, startSec, durSec);
    const size_t n        = std::min({slice.size(), leftSlice.size(), rightSlice.size()});
    if (n < 64)
        return json{{"error", "Slice too short for gain_snr analysis (< 64 samples)"}};

    const double sr      = wav.sampleRate;
    const auto stereo    = abd::analytics::computeStereoEnergyMetrics(leftSlice.data(), rightSlice.data(), n, wav.numChannels);
    const double rmsDb   = computeRmsDbfs(slice.data(), n);
    const double pkDb    = computePeakDbfs(slice.data(), n);
    const double crestDb = pkDb - rmsDb;

    double dcSum        = 0.0;
    size_t clippedCount = 0;
    for (size_t i = 0; i < n; ++i)
    {
        dcSum += static_cast<double>(slice[i]);
        if (wav.numChannels > 1)
        {
            if (std::abs(leftSlice[i]) >= 0.999f || std::abs(rightSlice[i]) >= 0.999f)
                ++clippedCount;
        }
        else if (std::abs(slice[i]) >= 0.999f)
        {
            ++clippedCount;
        }
    }
    const double dcOffset = dcSum / static_cast<double>(n);
    const bool isClipping = (stereo.peakStereoDbfs >= -0.1 || clippedCount > 0);

    double noiseFloorDb = hasExplicitNoiseFloorDb ? explicitNoiseFloorDb : -85.0;
    if (!hasExplicitNoiseFloorDb)
    {
        const size_t blockLen = std::max<size_t>(64, static_cast<size_t>(std::llround(0.020 * sr)));
        if (n >= blockLen * 10)
        {
            std::vector<double> blockDb;
            blockDb.reserve(n / blockLen);
            for (size_t pos = 0; pos + blockLen <= n; pos += blockLen)
            {
                const auto blk = abd::analytics::computeStereoEnergyMetrics(
                    leftSlice.data() + pos, rightSlice.data() + pos, blockLen, wav.numChannels);
                blockDb.push_back(blk.rmsStereoDbfs);
            }
            if (!blockDb.empty())
            {
                std::sort(blockDb.begin(), blockDb.end());
                const size_t p5Idx = blockDb.size() / 20;
                const double p5Db  = blockDb[p5Idx];
                if (p5Db < stereo.rmsStereoDbfs - 6.0)
                    noiseFloorDb = p5Db;
            }
        }
    }

    const double snrDb       = std::max(0.0, stereo.rmsStereoDbfs - noiseFloorDb);
    const auto dynamicsStats = abdaudiolab::math::analytics::DynamicsAnalytics::analyzeGainTones({slice}, sr);

    json result = {
        {"sampleRate", sr},
        {"inputChannels", wav.numChannels},
        {"channel", channelName},
        {"numSamples", n},
        {"rmsDbfs", rmsDb},
        {"peakDbfs", pkDb},
        {"crestFactorDb", crestDb},
        {"rmsStereoDbfs", stereo.rmsStereoDbfs},
        {"rmsLeftDbfs", stereo.rmsLeftDbfs},
        {"rmsRightDbfs", stereo.rmsRightDbfs},
        {"rmsMonoSumDbfs", stereo.rmsMonoSumDbfs},
        {"rmsSideDbfs", stereo.rmsSideDbfs},
        {"phaseCancellationDb", stereo.phaseCancellationDb},
        {"lrBalanceDb", stereo.lrBalanceDb},
        {"stereoCorrelation", stereo.stereoCorrelation},
        {"peakStereoDbfs", stereo.peakStereoDbfs},
        {"dcOffset", dcOffset},
        {"noiseFloorDbfs", noiseFloorDb},
        {"snrDb", snrDb},
        {"analyticsSnrDb", static_cast<double>(dynamicsStats.snrDb.mean)},
        {"isClipping", isClipping},
        {"clippedSamples", clippedCount},
        {"stereoBands", abdaudiolab::math::analytics::stereoBandsToJson(
                            abdaudiolab::math::analytics::computeStereoBands(
                                leftSlice.data(), rightSlice.data(), n, sr, wav.numChannels))}};

    if (refWavOpt != nullptr && refWavOpt->valid && refSignalOpt != nullptr)
    {
        const auto refSlice      = sliceSignal(*refSignalOpt, refWavOpt->sampleRate, startSec, durSec);
        const auto refLeftSlice  = sliceSignal(refWavOpt->left, refWavOpt->sampleRate, startSec, durSec);
        const auto refRightSlice = sliceSignal(refWavOpt->right, refWavOpt->sampleRate, startSec, durSec);
        const size_t refN        = std::min({refSlice.size(), refLeftSlice.size(), refRightSlice.size()});
        if (refN == 0)
            return json{{"error", "Reference slice too short for gain_snr comparison"}};

        const double refRmsDb = computeRmsDbfs(refSlice.data(), refN);
        const auto refStereo  = abd::analytics::computeStereoEnergyMetrics(
            refLeftSlice.data(), refRightSlice.data(), refN, refWavOpt->numChannels);
        result["rmsRefDbfs"]       = refRmsDb;
        result["rmsRefStereoDbfs"] = refStereo.rmsStereoDbfs;
        result["overallGainDb"]    = rmsDb - refRmsDb;
        result["stereoGainDb"]     = stereo.rmsStereoDbfs - refStereo.rmsStereoDbfs;
    }

    return result;
}

int findBestLagCrossCorr(const std::vector<float>& ref,
                         const std::vector<float>& out,
                         int maxLagSamples)
{
    const int n = static_cast<int>(std::min<size_t>({ref.size(), out.size(), 8192}));
    if (n <= maxLagSamples * 2 + 128)
        return 0;

    int bestLag      = 0;
    double bestScore = -1.0;
    const int start  = maxLagSamples;
    const int end    = n - maxLagSamples;

    for (int lag = -maxLagSamples; lag <= maxLagSamples; ++lag)
    {
        double dot = 0.0;
        for (int i = start; i < end; ++i)
            dot += static_cast<double>(ref[static_cast<size_t>(i)]) * static_cast<double>(out[static_cast<size_t>(i + lag)]);

        if (std::abs(dot) > bestScore)
        {
            bestScore = std::abs(dot);
            bestLag   = lag;
        }
    }
    return bestLag;
}

json runWienerHammerstein(const WavBuffer& outWav,
                          const std::vector<float>& outSignal,
                          const std::vector<float>& refSignal,
                          const std::string& channelName,
                          double startSec,
                          double durSec,
                          bool includeCurves)
{
    auto outSlice     = sliceSignal(outSignal, outWav.sampleRate, startSec, durSec);
    auto refSlice     = sliceSignal(refSignal, outWav.sampleRate, startSec, durSec);
    const size_t minN = std::min(outSlice.size(), refSlice.size());
    if (minN < 2048)
        return json{{"error", "Wiener-Hammerstein slices too short (< 2048 samples)"}};

    outSlice.resize(minN);
    refSlice.resize(minN);

    const double sr        = outWav.sampleRate;
    const double rmsOutDb  = computeRmsDbfs(outSlice.data(), outSlice.size());
    const double rmsRefDb  = computeRmsDbfs(refSlice.data(), refSlice.size());
    const double peakOutDb = computePeakDbfs(outSlice.data(), outSlice.size());
    const double peakRefDb = computePeakDbfs(refSlice.data(), refSlice.size());

    const auto oscRef = abd::analytics::FilterDynamicModulationAnalytics::analyzeSelfOscillation(
        refSlice.data(), static_cast<int>(refSlice.size()), sr, -80.0);
    const double f0Hint = (oscRef.oscillationFreqHz > 15.0) ? oscRef.oscillationFreqHz : 100.0;

    const double centroidRefHz = abd::analytics::OscillatorShapingAnalytics::computeHarmonicCentroidHz(
        refSlice.data(), static_cast<int>(refSlice.size()), f0Hint, sr, 24);
    const double centroidOutHz = abd::analytics::OscillatorShapingAnalytics::computeHarmonicCentroidHz(
        outSlice.data(), static_cast<int>(outSlice.size()), f0Hint, sr, 24);

    constexpr int maxLag = 512;
    const int lag        = findBestLagCrossCorr(refSlice, outSlice, maxLag);

    const size_t fitStart = static_cast<size_t>(maxLag);
    const size_t maxFitN  = std::min<size_t>(16384, minN - static_cast<size_t>(maxLag * 2));
    if (maxFitN < 512)
        return json{{"error", "Insufficient aligned samples for Wiener-Hammerstein fit"}};

    std::vector<float> inAligned(maxFitN);
    std::vector<float> outAligned(maxFitN);
    for (size_t i = 0; i < maxFitN; ++i)
    {
        inAligned[i]  = refSlice[fitStart + i];
        outAligned[i] = outSlice[static_cast<size_t>(static_cast<ptrdiff_t>(fitStart + i) + lag)];
    }

    abdaudiolab::math::WienerHammersteinConfig cfg;
    cfg.numTapsH1    = 11;
    cfg.numTapsH2    = 11;
    cfg.maxEpochs    = 120;
    cfg.learningRate = 0.03f;

    abdaudiolab::math::WienerHammersteinFitter fitter(cfg);
    const auto model = fitter.fit(inAligned, outAligned, sr);

    json result = {
        {"sampleRate", sr},
        {"inputChannels", outWav.numChannels},
        {"channel", channelName},
        {"rmsRefDbfs", rmsRefDb},
        {"rmsOutDbfs", rmsOutDb},
        {"overallGainDb", rmsOutDb - rmsRefDb},
        {"peakRefDbfs", peakRefDb},
        {"peakOutDbfs", peakOutDb},
        {"harmonicCentroidRefHz", centroidRefHz},
        {"harmonicCentroidOutHz", centroidOutHz},
        {"centroidShiftHz", centroidOutHz - centroidRefHz},
        {"alignLagSamples", lag},
        {"nonLinearCoeffA", model.nonLinearCoeffA},
        {"preFilterCentroidHz", model.preFilterCentroidHz},
        {"postFilterCentroidHz", model.postFilterCentroidHz},
        {"goodnessOfFitR2", model.goodnessOfFitR2},
        {"residualErrorRms", model.residualErrorRms},
        {"iterationsRun", model.iterationsRun}};

    if (includeCurves)
    {
        result["h1Taps"] = model.h1Taps;
        result["h2Taps"] = model.h2Taps;
    }

    return result;
}

#if !defined(ABDAUDIOLAB_NO_JUCE)
json runCompare(const WavBuffer& candWav,
                const WavBuffer& refWav,
                const std::string& channelName,
                double startSec,
                double durSec,
                bool align,
                bool normalizeGain,
                const std::string& exportNullWav)
{
    if (std::abs(candWav.sampleRate - refWav.sampleRate) > 1.0)
    {
        return json{{"error", "Sample rate mismatch in compare: candidate=" + std::to_string(candWav.sampleRate) + " Hz, reference=" + std::to_string(refWav.sampleRate) + " Hz"}};
    }

    std::vector<float> candFull;
    std::vector<float> refFull;
    std::string chErr;
    if (!selectSignalChannel(candWav, channelName, candFull, chErr))
        return json{{"error", chErr}};
    if (!selectSignalChannel(refWav, channelName, refFull, chErr))
        return json{{"error", chErr}};

    const double sr             = candWav.sampleRate;
    const std::vector<float> cS = sliceSignal(candFull, sr, startSec, durSec);
    const std::vector<float> rS = sliceSignal(refFull, sr, startSec, durSec);
    if (cS.size() < 16 || rS.size() < 16)
        return json{{"error", "Signal slice too short for compare (< 16 samples)"}};

    abd::audio::AudioABSignal refSig;
    refSig.sourceId           = "reference";
    refSig.sampleRate         = sr;
    refSig.numChannels        = 1;
    refSig.originalNumSamples = static_cast<int64_t>(rS.size());
    refSig.buffer.setSize(1, static_cast<int>(rS.size()));
    std::memcpy(refSig.buffer.getWritePointer(0), rS.data(), rS.size() * sizeof(float));

    abd::audio::AudioABSignal candSig;
    candSig.sourceId           = "capture";
    candSig.sampleRate         = sr;
    candSig.numChannels        = 1;
    candSig.originalNumSamples = static_cast<int64_t>(cS.size());
    candSig.buffer.setSize(1, static_cast<int>(cS.size()));
    std::memcpy(candSig.buffer.getWritePointer(0), cS.data(), cS.size() * sizeof(float));

    abd::audio::AudioABComparatorConfig cfg;
    cfg.trimLeadingSilence     = false;
    cfg.trimTrailingSilence    = false;
    cfg.normalizeGain          = normalizeGain;
    cfg.forceMonoForAnalysis   = true;
    cfg.enableCrossCorrelation = align;
    cfg.fftSize                = 4096;

    abd::audio::AudioABComparator comparator;
    const auto compRes = comparator.compare(refSig, candSig, {}, cfg);
    if (compRes.status != "ok")
    {
        std::string errMsg = "AudioABComparator failed (" + compRes.reasonCode.toStdString() + ")";
        if (!compRes.errors.isEmpty())
            errMsg += ": " + compRes.errors[0].toStdString();
        return json{{"error", errMsg}};
    }

    abd::audio::AudioABVerdictEngine verdictEngine;
    const auto verdict = verdictEngine.evaluate(compRes, {});

    json triggeredRules = json::array();
    for (const auto& rule : verdict.triggeredRules)
        triggeredRules.push_back(rule.toStdString());

    json warningsArr = json::array();
    for (const auto& w : compRes.warnings)
        warningsArr.push_back(w.toStdString());

    const double refRmsLin = std::pow(10.0, compRes.time.rmsRefDbfs / 20.0);
    const double esrDb     = 20.0 * std::log10(std::max(1e-9, compRes.time.rmse) / std::max(1e-9, refRmsLin));

    struct BandItem
    {
        const char* name;
        const char* range;
        double deltaDb;
    };
    const BandItem bands[5] = {
        {"sub", "20-120 Hz", compRes.spectral.subSignedDeltaDb},
        {"low", "120-400 Hz", compRes.spectral.lowSignedDeltaDb},
        {"mid", "400-2500 Hz", compRes.spectral.midSignedDeltaDb},
        {"high", "2500-8000 Hz", compRes.spectral.highSignedDeltaDb},
        {"air", "8000-20000 Hz", compRes.spectral.airSignedDeltaDb}};
    const BandItem* worstBand = &bands[0];
    for (int b = 1; b < 5; ++b)
    {
        if (std::abs(bands[b].deltaDb) > std::abs(worstBand->deltaDb))
            worstBand = &bands[b];
    }
    std::string dominantBandIssue = "balanced";
    if (std::abs(worstBand->deltaDb) >= 1.5)
    {
        std::ostringstream oss;
        oss << worstBand->name << " (" << (worstBand->deltaDb >= 0.0 ? "+" : "")
            << std::fixed << std::setprecision(2) << worstBand->deltaDb
            << " dB, " << worstBand->range << ")";
        dominantBandIssue = oss.str();
    }

    json result = {
        {"sampleRate", sr},
        {"channel", channelName},
        {"analyzedSamples", compRes.input.analyzedSamples},
        {"status", compRes.status.toStdString()},
        {"reasonCode", compRes.reasonCode.toStdString()},
        {"verdict", verdict.level.toStdString()},
        {"verdictReasonCode", verdict.reasonCode.toStdString()},
        {"triggeredRules", std::move(triggeredRules)},
        {"esrDb", esrDb},
        {"dominantBandIssue", dominantBandIssue},
        {"alignment", json{
                          {"applied", compRes.alignment.applied},
                          {"sampleOffset", compRes.alignment.sampleOffset},
                          {"timeOffsetMs", compRes.alignment.timeOffsetMs},
                          {"correlationPeak", compRes.alignment.correlationPeak},
                          {"overlapRatio", compRes.alignment.overlapRatio}}},
        {"time", json{{"peakRefDbfs", compRes.time.peakRefDbfs}, {"peakCapDbfs", compRes.time.peakCapDbfs}, {"peakDeltaDb", compRes.time.peakDeltaDb}, {"rmsRefDbfs", compRes.time.rmsRefDbfs}, {"rmsCapDbfs", compRes.time.rmsCapDbfs}, {"rmsDeltaDb", compRes.time.rmsDeltaDb}, {"residualRmsDbfs", compRes.time.residualRmsDbfs}, {"residualPeakDbfs", compRes.time.residualPeakDbfs}, {"mae", compRes.time.mae}, {"rmse", compRes.time.rmse}}},
        {"spectral", json{{"logMagMeanAbsDiffDb", compRes.spectral.logMagMeanAbsDiffDb}, {"spectralCentroidDeltaHz", compRes.spectral.spectralCentroidDeltaHz}, {"spectralFlatnessDelta", compRes.spectral.spectralFlatnessDelta}, {"spectralCorrelation", compRes.spectral.spectralCorrelation}, {"lowBandDeltaDb", compRes.spectral.lowBandDeltaDb}, {"midBandDeltaDb", compRes.spectral.midBandDeltaDb}, {"highBandDeltaDb", compRes.spectral.highBandDeltaDb}, {"bands5Db", json{{"sub", compRes.spectral.subSignedDeltaDb}, {"low", compRes.spectral.lowSignedDeltaDb}, {"mid", compRes.spectral.midSignedDeltaDb}, {"high", compRes.spectral.highSignedDeltaDb}, {"air", compRes.spectral.airSignedDeltaDb}}}}},
        {"refStereoMetrics", computeSlicedStereoMetricsJson(refWav, startSec, durSec)}};
    {
        const auto cL     = sliceSignal(candWav.left, sr, startSec, durSec);
        const auto cR     = sliceSignal(candWav.right, sr, startSec, durSec);
        const auto rL     = sliceSignal(refWav.left, sr, startSec, durSec);
        const auto rR     = sliceSignal(refWav.right, sr, startSec, durSec);
        const auto candSb = abdaudiolab::math::analytics::computeStereoBands(
            cL.data(), cR.data(), std::min(cL.size(), cR.size()), sr, candWav.numChannels);
        const auto refSb = abdaudiolab::math::analytics::computeStereoBands(
            rL.data(), rR.data(), std::min(rL.size(), rR.size()), sr, refWav.numChannels);
        result["stereoBands"]      = abdaudiolab::math::analytics::stereoBandsToJson(candSb);
        result["refStereoBands"]   = abdaudiolab::math::analytics::stereoBandsToJson(refSb);
        result["stereoBandsDelta"] = abdaudiolab::math::analytics::stereoBandsDeltaToJson(candSb, refSb);
    }

    if (!warningsArr.empty())
        result["warnings"] = std::move(warningsArr);

    if (!exportNullWav.empty())
    {
        const int offset   = compRes.alignment.applied ? compRes.alignment.sampleOffset : 0;
        const int rLen     = static_cast<int>(rS.size());
        const int cLen     = static_cast<int>(cS.size());
        const int startRef = std::max(0, -offset);
        const int endRef   = std::min(rLen, cLen - offset);
        const double scale = normalizeGain
                                 ? std::pow(10.0, (compRes.time.rmsRefDbfs - compRes.time.rmsCapDbfs) / 20.0)
                                 : 1.0;

        if (endRef <= startRef)
            return json{{"error", "No overlap samples available to export null residual WAV"}};

        std::vector<float> nullBuf(static_cast<size_t>(endRef - startRef), 0.0f);
        for (int i = startRef; i < endRef; ++i)
            nullBuf[static_cast<size_t>(i - startRef)] =
                static_cast<float>(static_cast<double>(cS[static_cast<size_t>(i + offset)]) * scale - static_cast<double>(rS[static_cast<size_t>(i)]));

        std::string wavErr;
        if (!writeWav32f(exportNullWav, nullBuf, nullptr, sr, wavErr))
            return json{{"error", wavErr}};
        result["exportedNullWav"] = exportNullWav;
    }

    return result;
}
#else
json runCompare(const WavBuffer& candWav,
                const WavBuffer& refWav,
                const std::string& channelMode,
                double startSec,
                double durSec,
                bool align,
                bool normalizeGain,
                const std::string& exportNullWav)
{
    if (!candWav.valid || !refWav.valid)
        return json{{"error", "Invalid candidate or reference WAV buffer"}};

    std::vector<float> candFull, refFull;
    std::string chErr;
    if (!selectSignalChannel(candWav, channelMode, candFull, chErr))
        return json{{"error", chErr}};
    if (!selectSignalChannel(refWav, channelMode, refFull, chErr))
        return json{{"error", chErr}};

    const double sr             = candWav.sampleRate;
    const std::vector<float> cS = sliceSignal(candFull, sr, startSec, durSec);
    const std::vector<float> rS = sliceSignal(refFull, sr, startSec, durSec);
    if (cS.size() < 16 || rS.size() < 16)
        return json{{"error", "Signal slice too short for compare (< 16 samples)"}};

    const int n = static_cast<int>(std::min(cS.size(), rS.size()));
    int bestLag = 0;
    if (align)
    {
        const int maxLag = std::min(n / 4, static_cast<int>(std::llround(0.05 * sr)));
        double bestCorr  = -2.0;
        for (int lag = -maxLag; lag <= maxLag; ++lag)
        {
            double dot = 0.0, cSq = 0.0, rSq = 0.0;
            const int iStart = std::max(0, -lag);
            const int iEnd   = std::min(n, n - lag);
            for (int i = iStart; i < iEnd; ++i)
            {
                const double c = static_cast<double>(cS[static_cast<size_t>(i + lag)]);
                const double r = static_cast<double>(rS[static_cast<size_t>(i)]);
                dot += c * r;
                cSq += c * c;
                rSq += r * r;
            }
            const double denom = std::sqrt(cSq * rSq);
            const double corr  = (denom > 1e-12) ? (dot / denom) : 0.0;
            if (corr > bestCorr)
            {
                bestCorr = corr;
                bestLag  = lag;
            }
        }
    }

    const int iStart = std::max(0, -bestLag);
    const int iEnd   = std::min(n, n - bestLag);
    const int effN   = std::max(1, iEnd - iStart);

    double cSq = 0.0, rSq = 0.0, cPeak = 0.0, rPeak = 0.0;
    for (int i = iStart; i < iEnd; ++i)
    {
        const double c = static_cast<double>(cS[static_cast<size_t>(i + bestLag)]);
        const double r = static_cast<double>(rS[static_cast<size_t>(i)]);
        cSq += c * c;
        rSq += r * r;
        cPeak = std::max(cPeak, std::abs(c));
        rPeak = std::max(rPeak, std::abs(r));
    }
    const double cRms      = std::sqrt(cSq / effN);
    const double rRms      = std::sqrt(rSq / effN);
    const double gainScale = (normalizeGain && cRms > 1e-12) ? (rRms / cRms) : 1.0;

    double dot = 0.0, nullSq = 0.0, maeSum = 0.0;
    std::vector<float> cAligned(static_cast<size_t>(effN));
    std::vector<float> rAligned(static_cast<size_t>(effN));
    for (int i = 0; i < effN; ++i)
    {
        const int srcIdx                 = iStart + i;
        const double c                   = static_cast<double>(cS[static_cast<size_t>(srcIdx + bestLag)]) * gainScale;
        const double r                   = static_cast<double>(rS[static_cast<size_t>(srcIdx)]);
        const double diff                = c - r;
        cAligned[static_cast<size_t>(i)] = static_cast<float>(c);
        rAligned[static_cast<size_t>(i)] = static_cast<float>(r);
        dot += c * r;
        nullSq += diff * diff;
        maeSum += std::abs(diff);
    }
    const double denom       = std::sqrt((cSq * gainScale * gainScale) * rSq);
    const double correlation = (denom > 1e-12) ? (dot / denom) : 0.0;
    const double nullRms     = std::sqrt(nullSq / effN);
    const double nullDbfs    = (nullRms > 1e-12) ? (20.0 * std::log10(nullRms)) : -144.0;
    const double rmsRefDb    = (rRms > 1e-12) ? (20.0 * std::log10(rRms)) : -120.0;
    const double rmsCapDb    = (cRms * gainScale > 1e-12) ? (20.0 * std::log10(cRms * gainScale)) : -120.0;
    const double peakRefDb   = (rPeak > 1e-12) ? (20.0 * std::log10(rPeak)) : -120.0;
    const double peakCapDb   = (cPeak * gainScale > 1e-12) ? (20.0 * std::log10(cPeak * gainScale)) : -120.0;
    const double rmsDeltaDb  = (cRms > 1e-12 && rRms > 1e-12) ? (20.0 * std::log10((cRms * gainScale) / rRms)) : 0.0;
    const double peakDeltaDb = (cPeak > 1e-12 && rPeak > 1e-12) ? (20.0 * std::log10((cPeak * gainScale) / rPeak)) : 0.0;
    const double esrDb       = 20.0 * std::log10(std::max(1e-9, nullRms) / std::max(1e-9, rRms));

    const auto specCmp = abdaudiolab::math::analytics::computeSpectralCompareMetrics(
        cAligned.data(), rAligned.data(), static_cast<size_t>(effN), sr);
    struct BandItem
    {
        const char* name;
        const char* range;
        double deltaDb;
    };
    const BandItem bands5[5] = {
        {"sub", "20-120 Hz", specCmp.subSignedDeltaDb},
        {"low", "120-400 Hz", specCmp.lowSignedDeltaDb},
        {"mid", "400-2500 Hz", specCmp.midSignedDeltaDb},
        {"high", "2500-8000 Hz", specCmp.highSignedDeltaDb},
        {"air", "8000-20000 Hz", specCmp.airSignedDeltaDb}};
    const BandItem* worstBand = &bands5[0];
    for (int b = 1; b < 5; ++b)
    {
        if (std::abs(bands5[b].deltaDb) > std::abs(worstBand->deltaDb))
            worstBand = &bands5[b];
    }
    std::string dominantBandIssue = "balanced";
    if (std::abs(worstBand->deltaDb) >= 1.5)
    {
        std::ostringstream oss;
        oss << worstBand->name << " (" << (worstBand->deltaDb >= 0.0 ? "+" : "")
            << std::fixed << std::setprecision(2) << worstBand->deltaDb
            << " dB, " << worstBand->range << ")";
        dominantBandIssue = oss.str();
    }

    const auto cL     = sliceSignal(candWav.left, sr, startSec, durSec);
    const auto cR     = sliceSignal(candWav.right, sr, startSec, durSec);
    const auto rL     = sliceSignal(refWav.left, sr, startSec, durSec);
    const auto rR     = sliceSignal(refWav.right, sr, startSec, durSec);
    const auto candSb = abdaudiolab::math::analytics::computeStereoBands(
        cL.data(), cR.data(), std::min(cL.size(), cR.size()), sr, candWav.numChannels);
    const auto refSb = abdaudiolab::math::analytics::computeStereoBands(
        rL.data(), rR.data(), std::min(rL.size(), rR.size()), sr, refWav.numChannels);

    std::string verdict = "PASS";
    if (correlation < 0.90 || nullDbfs > -24.0)
        verdict = "FAIL";
    else if (correlation < 0.98 || nullDbfs > -40.0)
        verdict = "WARN";

    json result = {
        {"valid", true},
        {"status", "ok"},
        {"verdict", verdict},
        {"sampleRate", sr},
        {"channel", channelMode},
        {"analyzedSamples", effN},
        {"samplesCompared", effN},
        {"lagSamples", bestLag},
        {"gainScaleApplied", gainScale},
        {"correlation", correlation},
        {"nullRmsDbfs", nullDbfs},
        {"rmsDeltaDb", rmsDeltaDb},
        {"peakDeltaDb", peakDeltaDb},
        {"esrDb", esrDb},
        {"dominantBandIssue", dominantBandIssue},
        {"alignment", json{
                          {"applied", align},
                          {"sampleOffset", bestLag},
                          {"timeOffsetMs", (static_cast<double>(bestLag) / std::max(1.0, sr)) * 1000.0},
                          {"correlationPeak", correlation}}},
        {"time", json{{"peakRefDbfs", peakRefDb}, {"peakCapDbfs", peakCapDb}, {"peakDeltaDb", peakDeltaDb}, {"rmsRefDbfs", rmsRefDb}, {"rmsCapDbfs", rmsCapDb}, {"rmsDeltaDb", rmsDeltaDb}, {"residualRmsDbfs", nullDbfs}, {"mae", maeSum / effN}, {"rmse", nullRms}}},
        {"spectral", json{{"logMagMeanAbsDiffDb", specCmp.logMagMeanAbsDiffDb}, {"spectralCentroidDeltaHz", specCmp.spectralCentroidDeltaHz}, {"spectralCorrelation", specCmp.spectralCorrelation}, {"lowBandDeltaDb", specCmp.lowBandDeltaDb}, {"midBandDeltaDb", specCmp.midBandDeltaDb}, {"highBandDeltaDb", specCmp.highBandDeltaDb}, {"bands5Db", json{{"sub", specCmp.subSignedDeltaDb}, {"low", specCmp.lowSignedDeltaDb}, {"mid", specCmp.midSignedDeltaDb}, {"high", specCmp.highSignedDeltaDb}, {"air", specCmp.airSignedDeltaDb}}}}},
        {"refStereoMetrics", computeSlicedStereoMetricsJson(refWav, startSec, durSec)},
        {"stereoMetrics", computeSlicedStereoMetricsJson(candWav, startSec, durSec)},
        {"refStereoBands", abdaudiolab::math::analytics::stereoBandsToJson(refSb)},
        {"stereoBands", abdaudiolab::math::analytics::stereoBandsToJson(candSb)},
        {"stereoBandsDelta", abdaudiolab::math::analytics::stereoBandsDeltaToJson(candSb, refSb)}};

    if (!exportNullWav.empty())
    {
        std::vector<float> nullBuf(static_cast<size_t>(effN), 0.0f);
        for (int i = 0; i < effN; ++i)
        {
            const int idx                   = iStart + i;
            nullBuf[static_cast<size_t>(i)] = static_cast<float>(
                static_cast<double>(cS[static_cast<size_t>(idx + bestLag)]) * gainScale - static_cast<double>(rS[static_cast<size_t>(idx)]));
        }
        std::string wavErr;
        if (!writeWav32f(exportNullWav, nullBuf, nullptr, sr, wavErr))
            return json{{"error", wavErr}};
        result["exportedNullWav"] = exportNullWav;
    }

    return result;
}
#endif

json runStageDiff(const WavBuffer& wetOutWav,
                  const WavBuffer& dryRefWav,
                  double startSec,
                  double durSec,
                  double maxLagMs,
                  const std::string& exportWetWav)
{
    if (std::abs(wetOutWav.sampleRate - dryRefWav.sampleRate) > 1.0)
    {
        return json{{"error", "Sample rate mismatch in stage_diff: wav=" + std::to_string(wetOutWav.sampleRate) + " Hz, refWav=" + std::to_string(dryRefWav.sampleRate) + " Hz"}};
    }

    const double sr = wetOutWav.sampleRate;
    const auto yL   = sliceSignal(wetOutWav.left, sr, startSec, durSec);
    const auto yR   = sliceSignal(wetOutWav.right, sr, startSec, durSec);
    const auto xL   = sliceSignal(dryRefWav.left, sr, startSec, durSec);
    const auto xR   = sliceSignal(dryRefWav.right, sr, startSec, durSec);

    const int n = static_cast<int>(std::min({yL.size(), yR.size(), xL.size(), xR.size()}));
    if (n < 16)
        return json{{"error", "Signal slice too short for stage_diff (< 16 samples)"}};

    std::vector<float> wL;
    std::vector<float> wR;
    const auto iso = abd::analytics::isolateWetStageResidual(
        yL.data(),
        yR.data(),
        xL.data(),
        xR.data(),
        static_cast<size_t>(n),
        sr,
        maxLagMs,
        wetOutWav.numChannels,
        dryRefWav.numChannels,
        exportWetWav.empty() ? nullptr : &wL,
        exportWetWav.empty() ? nullptr : &wR);

    if (!iso.valid)
        return json{{"error", "Insufficient aligned overlap for stage_diff"}};

    json result = {
        {"sampleRate", sr},
        {"analyzedSamples", iso.analyzedSamples},
        {"alignmentLagSamples", iso.alignmentLagSamples},
        {"alignmentLagMs", iso.alignmentLagMs},
        {"dryFeedthroughGain", iso.dryFeedthroughGain},
        {"dryFeedthroughDb", iso.dryFeedthroughDb},
        {"dryReferenceRmsDbfs", iso.dryReferenceRmsDbfs},
        {"wetIsolatedRmsDbfs", iso.wetIsolatedRmsDbfs},
        {"wetLeftRmsDbfs", iso.wetLeftRmsDbfs},
        {"wetRightRmsDbfs", iso.wetRightRmsDbfs},
        {"lrWetBalanceDb", iso.lrWetBalanceDb},
        {"wetToDryDb", iso.wetToDryDb},
        {"dryWetPhaseCorrelation", iso.dryWetPhaseCorrelation},
        {"phaseCancellationWarning", iso.phaseCancellationWarning}};

    if (!exportWetWav.empty())
    {
        const bool stereoOut = (wetOutWav.numChannels > 1 || dryRefWav.numChannels > 1);
        std::string wavErr;
        if (!writeWav32f(exportWetWav, wL, stereoOut ? &wR : nullptr, sr, wavErr))
            return json{{"error", wavErr}};
        result["exportedWetWav"] = exportWetWav;
    }

    return result;
}

std::string sanitizeCppIdent(const std::string& raw)
{
    std::string safe;
    for (char c : raw)
        safe.push_back((std::isalnum(static_cast<unsigned char>(c)) || c == '_') ? c : '_');
    if (safe.empty() || std::isdigit(static_cast<unsigned char>(safe[0])))
        safe = "lut_" + safe;
    return safe;
}

bool exportKnobLawCppHeader(const std::string& path,
                            const std::string& tableName,
                            const std::vector<std::pair<double, double>>& sortedPts,
                            const abd::analytics::KnobLawFitResult& fit,
                            std::string& outErr)
{
    const std::filesystem::path p(path);
    if (p.has_parent_path())
    {
        std::error_code ec;
        std::filesystem::create_directories(p.parent_path(), ec);
    }
    std::ofstream out(path, std::ios::out | std::ios::trunc);
    if (!out.is_open())
    {
        outErr = "Failed to open --export-cpp-lut for writing: " + path;
        return false;
    }
    const std::string safeName = sanitizeCppIdent(tableName.empty() ? p.stem().string() : tableName);
    const double span          = std::max(1e-12, fit.xMax - fit.xMin);
    out << "// ==============================================================================\n"
        << "// ABDAudioLab_Cli - Auto-Generated Hardware Look-Up Table\n"
        << "// Best Fit Family : " << fit.bestFamily << " (R^2 = " << std::fixed << std::setprecision(6) << fit.bestR2 << ")\n"
        << "// C++ Expression  : " << fit.bestCppExpression << "\n"
        << "// ==============================================================================\n\n"
        << "#pragma once\n#include <cstddef>\n\n"
        << "namespace abd::lutdsp::models\n{\n"
        << "#ifndef ABD_BATCHED_POINT_DEFINED\n"
        << "#define ABD_BATCHED_POINT_DEFINED\n"
        << "struct alignas(16) AbdBatchedPoint\n{\n"
        << "    float p1; float p2; float mu; float sigma;\n"
        << "    float sec_mu; float sec_sigma; float thd_percent; float reserved;\n"
        << "};\n"
        << "#endif\n\n"
        << "inline constexpr size_t " << safeName << "_SIZE = " << sortedPts.size() << ";\n"
        << "inline const alignas(16) AbdBatchedPoint " << safeName << "[" << safeName << "_SIZE] = {\n";
    for (size_t i = 0; i < sortedPts.size(); ++i)
    {
        const float norm = static_cast<float>((sortedPts[i].first - fit.xMin) / span);
        out << "    { " << std::fixed << std::setprecision(6) << norm << "f, 0.0f, "
            << static_cast<float>(sortedPts[i].second) << "f, 0.0f, 0.0f, 0.0f, 0.0f, 0.0f }"
            << ((i + 1 < sortedPts.size()) ? "," : "") << " // x=" << sortedPts[i].first << "\n";
    }
    out << "};\n} // namespace abd::lutdsp::models\n";
    return out.good();
}

json runKnobLaw(const json& pointsArr,
                const std::string& exportCppPath = {},
                const std::string& tableName     = {})
{
    if (!pointsArr.is_array() || pointsArr.size() < 2)
        return json{{"error", "knob_law requires at least 2 points in points[] / --points-json"}};

    std::vector<double> xs;
    std::vector<double> ys;
    std::vector<std::pair<double, double>> sortedPts;
    xs.reserve(pointsArr.size());
    ys.reserve(pointsArr.size());
    sortedPts.reserve(pointsArr.size());

    json knotsJson = json::array();
    for (const auto& pt : pointsArr)
    {
        if (!pt.is_object() || !pt.contains("knob") || !pt.at("knob").is_number())
            return json{{"error", "Each knob_law point must be an object with numeric 'knob'"}};
        if (!pt.contains("value") || !pt.at("value").is_number())
            return json{{"error", "Each knob_law point must contain numeric 'value'"}};

        const double k = pt.at("knob").get<double>();
        const double v = pt.at("value").get<double>();
        xs.push_back(k);
        ys.push_back(v);
        sortedPts.emplace_back(k, v);
        knotsJson.push_back(json{{"knob", k}, {"value", v}});
    }
    std::sort(sortedPts.begin(), sortedPts.end(), [](const auto& a, const auto& b) { return a.first < b.first; });

    const auto fit = abd::analytics::fitKnobLaw(xs, ys);
    if (!fit.valid)
        return json{{"error", "knob_law fit failed (degenerate or identical knob positions)"}};

    json famsJson = json::array();
    for (const auto& fam : fit.families)
    {
        famsJson.push_back(json{
            {"family", fam.family},
            {"r2", fam.r2},
            {"rmse", fam.rmse},
            {"maxAbsError", fam.maxAbsError},
            {"coefficients", fam.coefficients},
            {"cppExpression", fam.cppExpression}});
    }

    // Adaptive roadmap & breakpoint detection (LabAnalyticEngine + LabEnvelopeCurveAnalyzer)
    abdaudiolab::math::PreScanResult preScan;
    std::vector<abdaudiolab::math::EnvelopePoint> envPts;
    const double span = std::max(1e-12, fit.xMax - fit.xMin);
    for (size_t i = 0; i < sortedPts.size(); ++i)
    {
        abdaudiolab::math::PreScanPoint p;
        p.controlValue  = static_cast<float>(sortedPts[i].first);
        p.timeSec       = static_cast<float>((sortedPts[i].first - fit.xMin) / span);
        p.primaryMetric = static_cast<float>(sortedPts[i].second);
        preScan.trajectory.push_back(p);
        envPts.emplace_back(p.timeSec, p.primaryMetric);
    }
    abdaudiolab::math::analytics::DynamicsAnalytics::computeAdaptiveRoadmap(preScan, 0.05f);
    const auto envReg = abdaudiolab::math::LabEnvelopeCurveAnalyzer::analyzeTrajectory(envPts);
    const auto envBp  = abdaudiolab::math::LabEnvelopeCurveAnalyzer::detectBreakpoint(envPts, envReg);

    json recKnobs = json::array();
    for (int step : preScan.recommendedSteps)
        recKnobs.push_back(step);

    // Piecewise-linear 128-point LUT across [xMin..xMax]
    json lut128 = json::array();
    for (int i = 0; i < 128; ++i)
    {
        const double x = fit.xMin + (static_cast<double>(i) / 127.0) * span;
        double val     = sortedPts.back().second;
        if (x <= sortedPts.front().first)
        {
            val = sortedPts.front().second;
        }
        else
        {
            for (size_t k = 1; k < sortedPts.size(); ++k)
            {
                if (x <= sortedPts[k].first)
                {
                    const double dx = std::max(1e-12, sortedPts[k].first - sortedPts[k - 1].first);
                    const double u  = (x - sortedPts[k - 1].first) / dx;
                    val             = sortedPts[k - 1].second + u * (sortedPts[k].second - sortedPts[k - 1].second);
                    break;
                }
            }
        }
        lut128.push_back(val);
    }

    json result = {
        {"valid", fit.valid},
        {"pointCount", fit.pointCount},
        {"xMin", fit.xMin},
        {"xMax", fit.xMax},
        {"bestFamily", fit.bestFamily},
        {"bestR2", fit.bestR2},
        {"bestMaxAbsError", fit.bestMaxAbsError},
        {"bestCppExpression", fit.bestCppExpression},
        {"families", std::move(famsJson)},
        {"piecewiseKnots", std::move(knotsJson)},
        {"recommendedAdaptiveKnobs", std::move(recKnobs)},
        {"breakpoint", json{
                           {"detected", envBp.detected},
                           {"normalizedPos", envBp.breakpointTimeSec},
                           {"localSlope", envBp.localSlopeHzPerSec},
                           {"reason", envBp.reason}}},
        {"lut128", std::move(lut128)}};

    if (!exportCppPath.empty())
    {
        std::string cppErr;
        if (!exportKnobLawCppHeader(exportCppPath, tableName, sortedPts, fit, cppErr))
            return json{{"error", cppErr}};
        result["exportedCppLut"] = exportCppPath;
    }

    return result;
}

json runLut2D(const json& gridObj,
              bool includeCurves,
              const std::string& exportCppPath = {},
              const std::string& tableName     = {})
{
    if (!gridObj.is_object() || !gridObj.contains("xValues") || !gridObj.contains("yValues") || !gridObj.contains("matrix"))
        return json{{"error", "lut_2d requires --points-json object with xValues[], yValues[], matrix[][]"}};

    const auto& xv  = gridObj.at("xValues");
    const auto& yv  = gridObj.at("yValues");
    const auto& mat = gridObj.at("matrix");
    if (!xv.is_array() || !yv.is_array() || !mat.is_array() || xv.size() < 2 || yv.size() < 2 || mat.size() != yv.size())
        return json{{"error", "lut_2d invalid grid dimensions (need >=2 xValues, >=2 yValues, matrix.size == yValues.size)"}};

    const int rows = static_cast<int>(yv.size());
    const int cols = static_cast<int>(xv.size());
    std::vector<float> flat;
    flat.reserve(static_cast<size_t>(rows * cols));
    float minV = std::numeric_limits<float>::max();
    float maxV = std::numeric_limits<float>::lowest();
    for (int r = 0; r < rows; ++r)
    {
        if (!mat[static_cast<size_t>(r)].is_array() || static_cast<int>(mat[static_cast<size_t>(r)].size()) != cols)
            return json{{"error", "lut_2d matrix row length mismatch"}};
        for (int c = 0; c < cols; ++c)
        {
            const float v = mat[static_cast<size_t>(r)][static_cast<size_t>(c)].get<float>();
            flat.push_back(v);
            minV = std::min(minV, v);
            maxV = std::max(maxV, v);
        }
    }

    const std::string interp = gridObj.value("interp", std::string("bicubic"));
    const auto expanded      = (interp == "bilinear")
                                   ? abdaudiolab::math::SplineInterpolator2D::expandGridTo128x128(flat, rows, cols)
                                   : abdaudiolab::math::SplineInterpolator2D::expandGridTo128x128Bicubic(flat, rows, cols);

    json out = {
        {"valid", true},
        {"interp", interp},
        {"rows", rows},
        {"cols", cols},
        {"minValue", minV},
        {"maxValue", maxV},
        {"grid128Count", expanded.size()}};

    if (includeCurves)
        out["grid128x128"] = expanded;

    if (!exportCppPath.empty())
    {
        const std::filesystem::path p(exportCppPath);
        if (p.has_parent_path())
        {
            std::error_code ec;
            std::filesystem::create_directories(p.parent_path(), ec);
        }
        std::ofstream ofs(exportCppPath, std::ios::out | std::ios::trunc);
        if (!ofs.is_open())
            return json{{"error", "Failed to write 2D C++ LUT: " + exportCppPath}};
        const std::string safeName = sanitizeCppIdent(tableName.empty() ? p.stem().string() : tableName);
        ofs << "// ABDAudioLab_Cli 2D Spline LUT (" << interp << ", " << rows << "x" << cols << " -> 128x128)\n"
            << "#pragma once\n#include <array>\n\nnamespace abd::lutdsp::models\n{\n"
            << "inline constexpr int " << safeName << "_ROWS = 128;\n"
            << "inline constexpr int " << safeName << "_COLS = 128;\n"
            << "inline constexpr std::array<float, 16384> " << safeName << " = {\n";
        for (size_t i = 0; i < expanded.size(); ++i)
        {
            ofs << std::fixed << std::setprecision(6) << expanded[i] << "f" << ((i + 1 < expanded.size()) ? ", " : "");
            if ((i + 1) % 8 == 0)
                ofs << "\n";
        }
        ofs << "};\n} // namespace abd::lutdsp::models\n";
        out["exportedCppLut"] = exportCppPath;
    }

    return out;
}

json runOscCharacter(const WavBuffer& wav,
                     const std::vector<float>& signal,
                     const std::string& channelName,
                     double startSec,
                     double durSec,
                     double nominalHz,
                     int midiNote,
                     double modHz,
                     bool includeCurves)
{
    const double sr            = wav.sampleRate;
    const std::vector<float> s = sliceSignal(signal, sr, startSec, durSec);
    if (s.size() < 256)
        return json{{"error", "Signal slice too short for osc_character (< 256 samples)"}};

    const auto sL  = sliceSignal(wav.left, sr, startSec, durSec);
    const auto sR  = sliceSignal(wav.right, sr, startSec, durSec);
    const size_t n = std::min({s.size(), sL.size(), sR.size()});

    bool isOscTmp = false;
    double pkTmp = 0.0, rmsTmp = 0.0, thdTmp = 0.0, zcTmp = 0.0, nsdfTmp = 0.0, confTmp = 0.0;
    std::string statusTmp;
    double f0 = estimateSignalFundamentalFromSlice(s, sr, nominalHz, isOscTmp, pkTmp, rmsTmp, thdTmp, zcTmp, nsdfTmp, confTmp, statusTmp);
    if (nominalHz > 15.0)
    {
        if (nsdfTmp > 0.45 * nominalHz && nsdfTmp < 2.2 * nominalHz && confTmp >= 0.35)
            f0 = nsdfTmp;
        else
            f0 = nominalHz;
    }
    else if (nsdfTmp > 15.0 && confTmp >= 0.50)
    {
        f0 = nsdfTmp;
    }
    if (f0 <= 15.0)
        f0 = abd::analytics::measureFundamentalFreqHz(s.data(), static_cast<int>(n), sr, 64);
    if (f0 <= 15.0 && midiNote >= 0)
        f0 = abdaudiolab::synth::SynthPitchEstimator::midiNoteToFrequencyHz(midiNote);

    const double rmsDbfs    = computeRmsDbfs(s.data(), n);
    const double peakDbfs   = computePeakDbfs(s.data(), n);
    const double dutyPct    = 100.0 * abd::analytics::OscillatorShapingAnalytics::estimatePulseDutyCycle(s.data(), static_cast<int>(n), 0);
    const double harmCentHz = (f0 > 15.0) ? abd::analytics::OscillatorShapingAnalytics::computeHarmonicCentroidHz(s.data(), static_cast<int>(n), f0, sr, 24) : 0.0;
    const double fmRatio    = (f0 > 15.0 && modHz > 1.0) ? abd::analytics::OscillatorShapingAnalytics::estimateFmSidebandToCarrierRatio(s.data(), static_cast<int>(n), f0, modHz, sr) : 0.0;
    const auto parity       = (f0 > 15.0) ? abd::analytics::analyzeHarmonicParity(s.data(), static_cast<int>(n), f0, sr, 0) : abd::analytics::HarmonicParityResult{};

    // High-resolution FFT (up to 65536 pts) on Mid, Side, Left, Right
    const int fftOrder  = 16;
    const int fftSize   = 1 << fftOrder;
    const size_t winLen = std::min(n, static_cast<size_t>(fftSize));
    auto computeMagSpec = [&](const std::vector<float>& buf) {
        std::vector<float> fftBuf(static_cast<size_t>(fftSize) * 2, 0.0f);
        for (size_t i = 0; i < winLen; ++i)
        {
            const double w = 0.5 * (1.0 - std::cos(2.0 * 3.14159265358979323846 * static_cast<double>(i) / static_cast<double>(std::max<size_t>(1, winLen - 1))));
            fftBuf[i]      = static_cast<float>(buf[i] * w);
        }
        abdaudiolab::math::PureFFT fft(fftOrder);
        fft.performFrequencyOnlyForwardTransform(fftBuf.data(), true);
        const double norm = 2.0 / std::max(1.0, static_cast<double>(winLen) * 0.5);
        std::vector<double> mag(static_cast<size_t>(fftSize / 2), 0.0);
        for (size_t k = 0; k < mag.size(); ++k)
            mag[k] = static_cast<double>(fftBuf[k]) * norm;
        return mag;
    };

    std::vector<float> sMid(n), sSide(n);
    for (size_t i = 0; i < n; ++i)
    {
        sMid[i]  = 0.5f * (sL[i] + sR[i]);
        sSide[i] = 0.5f * (sL[i] - sR[i]);
    }
    const auto magSpec = computeMagSpec(s);
    const auto magMid  = computeMagSpec(sMid);
    const auto magSide = computeMagSpec(sSide);
    const double binHz = sr / static_cast<double>(fftSize);

    // Extended harmonics H1..H32
    json harmonicsRelDb = json::array();
    int highestHarm     = 0;
    double h1Mag        = 1e-9;
    if (f0 > 15.0)
    {
        const int h1Center = std::clamp(static_cast<int>(std::llround(f0 / binHz)), 1, fftSize / 2 - 2);
        for (int dk = -2; dk <= 2; ++dk)
            h1Mag = std::max(h1Mag, magSpec[static_cast<size_t>(std::clamp(h1Center + dk, 1, fftSize / 2 - 1))]);
        for (int h = 1; h <= 32; ++h)
        {
            const double fh = f0 * static_cast<double>(h);
            if (fh >= sr * 0.485)
            {
                harmonicsRelDb.push_back(-120.0);
                continue;
            }
            const int kc = std::clamp(static_cast<int>(std::llround(fh / binHz)), 1, fftSize / 2 - 2);
            double pk    = 1e-12;
            for (int dk = -2; dk <= 2; ++dk)
                pk = std::max(pk, magSpec[static_cast<size_t>(std::clamp(kc + dk, 1, fftSize / 2 - 1))]);
            const double relDb = std::clamp(20.0 * std::log10(pk / h1Mag), -120.0, 40.0);
            harmonicsRelDb.push_back(relDb);
            if (relDb > -60.0)
                highestHarm = h;
        }
    }

    // SuperSaw / Unison sub-voice cluster detection within +-150 cents of f0
    json subPeaksJson        = json::array();
    double detuneSpreadCents = 0.0;
    if (f0 > 15.0)
    {
        const double fLo = f0 * std::pow(2.0, -150.0 / 1200.0);
        const double fHi = f0 * std::pow(2.0, 150.0 / 1200.0);
        const int kLo    = std::max(2, static_cast<int>(std::floor(fLo / binHz)));
        const int kHi    = std::min(fftSize / 2 - 3, static_cast<int>(std::ceil(fHi / binHz)));
        double maxSubMag = 1e-12;
        for (int k = kLo; k <= kHi; ++k)
            maxSubMag = std::max(maxSubMag, magSpec[static_cast<size_t>(k)]);

        struct SubPk
        {
            int bin;
            double mag;
            double freqHz;
            double cents;
            double relDb;
            double sideToMidDb;
        };
        std::vector<SubPk> subPks;
        for (int k = kLo + 1; k < kHi; ++k)
        {
            const double m = magSpec[static_cast<size_t>(k)];
            if (m > magSpec[static_cast<size_t>(k - 1)] && m >= magSpec[static_cast<size_t>(k + 1)])
            {
                const double relDb = 20.0 * std::log10(std::max(1e-12, m) / std::max(1e-12, maxSubMag));
                if (relDb >= -26.0)
                {
                    double minLeft = m, minRight = m;
                    for (int j = std::max(kLo, k - 3); j < k; ++j)
                        minLeft = std::min(minLeft, magSpec[static_cast<size_t>(j)]);
                    for (int j = k + 1; j <= std::min(kHi, k + 3); ++j)
                        minRight = std::min(minRight, magSpec[static_cast<size_t>(j)]);
                    const double promLeftDb  = 20.0 * std::log10(std::max(1e-12, m) / std::max(1e-12, minLeft));
                    const double promRightDb = 20.0 * std::log10(std::max(1e-12, m) / std::max(1e-12, minRight));
                    if (promLeftDb < 1.5 || promRightDb < 1.5)
                        continue;

                    const double y1    = magSpec[static_cast<size_t>(k - 1)];
                    const double y2    = m;
                    const double y3    = magSpec[static_cast<size_t>(k + 1)];
                    const double denom = y1 - 2.0 * y2 + y3;
                    const double delta = (std::abs(denom) > 1e-15) ? std::clamp(0.5 * (y1 - y3) / denom, -0.5, 0.5) : 0.0;
                    const double fk    = (static_cast<double>(k) + delta) * binHz;
                    const double cts   = 1200.0 * std::log2(fk / f0);
                    const double s2m   = 20.0 * std::log10(std::max(1e-9, magSide[static_cast<size_t>(k)]) / std::max(1e-9, magMid[static_cast<size_t>(k)]));
                    SubPk cand{k, m, fk, cts, relDb, s2m};
                    if (!subPks.empty() && (k - subPks.back().bin) < 3)
                    {
                        if (m > subPks.back().mag)
                            subPks.back() = cand;
                    }
                    else
                    {
                        subPks.push_back(cand);
                    }
                }
            }
        }
        if (subPks.size() >= 2)
        {
            double minC = subPks.front().cents, maxC = subPks.front().cents;
            for (const auto& p : subPks)
            {
                minC = std::min(minC, p.cents);
                maxC = std::max(maxC, p.cents);
            }
            detuneSpreadCents = maxC - minC;
        }
        for (const auto& p : subPks)
        {
            subPeaksJson.push_back(json{
                {"freqHz", p.freqHz},
                {"offsetCents", p.cents},
                {"relToMainDb", p.relDb},
                {"sideToMidDb", p.sideToMidDb}});
        }
    }

    // Formant peaks (150..6000 Hz smoothed log spectrum)
    json formantsJson = json::array();
    {
        const int fStart = std::max(2, static_cast<int>(std::floor(150.0 / binHz)));
        const int fEnd   = std::min(fftSize / 2 - 2, static_cast<int>(std::ceil(6000.0 / binHz)));
        if (fEnd > fStart + 20)
        {
            std::vector<double> envDb(static_cast<size_t>(fEnd + 1), -120.0);
            for (int k = fStart; k <= fEnd; ++k)
            {
                const int hw = std::max(4, static_cast<int>(std::llround(0.12 * k)));
                const int lo = std::max(1, k - hw);
                const int hi = std::min(fftSize / 2 - 1, k + hw);
                double sumSq = 0.0;
                for (int j = lo; j <= hi; ++j)
                    sumSq += magSpec[static_cast<size_t>(j)] * magSpec[static_cast<size_t>(j)];
                envDb[static_cast<size_t>(k)] = 10.0 * std::log10(std::max(1e-18, sumSq / static_cast<double>(hi - lo + 1)));
            }
            std::vector<std::pair<double, double>> fPeaks;
            for (int k = fStart + 2; k < fEnd - 2; ++k)
            {
                if (envDb[static_cast<size_t>(k)] > envDb[static_cast<size_t>(k - 1)] &&
                    envDb[static_cast<size_t>(k)] >= envDb[static_cast<size_t>(k + 1)] &&
                    envDb[static_cast<size_t>(k)] > -70.0)
                {
                    if (fPeaks.empty() || (static_cast<double>(k) * binHz - fPeaks.back().first) > 120.0)
                        fPeaks.emplace_back(static_cast<double>(k) * binHz, envDb[static_cast<size_t>(k)]);
                }
            }
            std::sort(fPeaks.begin(), fPeaks.end(), [](const auto& a, const auto& b) { return a.second > b.second; });
            for (size_t i = 0; i < std::min<size_t>(4, fPeaks.size()); ++i)
                formantsJson.push_back(json{{"freqHz", fPeaks[i].first}, {"levelDb", fPeaks[i].second}});
        }
    }

    // Inharmonic / Crusher decimation alias detector
    double domInharmHz    = 0.0;
    double domInharmRelDb = -120.0;
    if (f0 > 15.0)
    {
        const int maxK = std::min(fftSize / 2 - 2, static_cast<int>(std::floor((sr * 0.46) / f0 * f0 / binHz)));
        double bestMag = 0.0;
        int bestK      = 0;
        for (int k = 4; k < maxK; ++k)
        {
            const double fk      = static_cast<double>(k) * binHz;
            const double nearest = std::round(fk / f0) * f0;
            if (std::abs(fk - nearest) <= std::max(3.5 * binHz, 0.03 * f0))
                continue;
            if (magSpec[static_cast<size_t>(k)] > bestMag)
            {
                bestMag = magSpec[static_cast<size_t>(k)];
                bestK   = k;
            }
        }
        if (bestK > 0 && bestMag > 1e-6)
        {
            domInharmHz    = static_cast<double>(bestK) * binHz;
            domInharmRelDb = 20.0 * std::log10(bestMag / h1Mag);
        }
    }

    json res = {
        {"sampleRate", sr},
        {"channel", channelName},
        {"fundamentalHz", f0},
        {"rmsDbfs", rmsDbfs},
        {"peakDbfs", peakDbfs},
        {"dcOffset", parity.dcOffset},
        {"dutyCyclePercent", parity.valid ? parity.dutyCyclePercent : dutyPct},
        {"harmonicCentroidHz", harmCentHz},
        {"fmSidebandToCarrierRatio", fmRatio},
        {"thdPercent", parity.thdPercent},
        {"evenThdPercent", parity.evenThdPercent},
        {"oddThdPercent", parity.oddThdPercent},
        {"evenToOddDb", parity.evenToOddDb},
        {"highestHarmonicAboveMinus60Db", highestHarm},
        {"subVoiceCount", subPeaksJson.size()},
        {"detuneSpreadCents", detuneSpreadCents},
        {"subPeaks", std::move(subPeaksJson)},
        {"formants", std::move(formantsJson)},
        {"dominantInharmonicHz", domInharmHz},
        {"inharmonicRelH1Db", domInharmRelDb},
        {"sumClockCandidateHz", (domInharmHz > 0.0) ? (f0 + domInharmHz) : 0.0},
        {"diffClockCandidateHz", (domInharmHz > 0.0) ? std::abs(domInharmHz - f0) : 0.0}};

    if (includeCurves)
        res["harmonicsRelDb"] = std::move(harmonicsRelDb);

    return res;
}

json runComplexEnvelope(const WavBuffer& wav,
                        const std::vector<float>& signal,
                        const std::string& channelName,
                        double startSec,
                        double durSec,
                        double hopMs,
                        double noteOnSec,
                        double noteOffSec,
                        double nominalHz,
                        int midiNote,
                        bool includeCurves)
{
    const double sr            = wav.sampleRate;
    const std::vector<float> s = sliceSignal(signal, sr, startSec, durSec);
    if (s.size() < 512)
        return json{{"error", "Signal slice too short for complex_envelope (< 512 samples)"}};

    double effNom = nominalHz;
    if (effNom <= 0.0 && midiNote >= 0)
        effNom = abdaudiolab::synth::SynthPitchEstimator::midiNoteToFrequencyHz(midiNote);
    if (effNom <= 0.0)
        effNom = 261.6256;

    abdaudiolab::measurement::ComplexEnvelopeAnalysisInput inp;
    inp.audioBuffer        = s;
    inp.numChannels        = 1;
    inp.sampleRate         = sr;
    inp.nominalFrequencyHz = effNom;
    if (noteOnSec > startSec)
        inp.noteOnSample = static_cast<size_t>(std::llround((noteOnSec - startSec) * sr));
    if (noteOffSec > noteOnSec)
        inp.noteOffSample = static_cast<size_t>(std::llround((noteOffSec - startSec) * sr));

    abdaudiolab::measurement::ComplexEnvelopeAnalyzerConfig cfg;
    cfg.sampleRateHz   = sr;
    cfg.hopSizeSamples = std::max(64, static_cast<int>(std::llround((hopMs > 0.0 ? hopMs : 10.0) * 0.001 * sr)));
    const auto rec     = abdaudiolab::measurement::ComplexEnvelopeAnalyzer::analyze(inp, cfg);

    const size_t nFrames = rec.amplitudeTrajectory.points.size();
    double pitchInit = 0.0, pitchPeak = -1e9, pitchMin = 1e9, pitchSust = 0.0;
    double timbInit = 0.0, timbPeak = 0.0, timbSust = 0.0;
    double ampPeak = -120.0, ampSust = -120.0;
    int voicedCount = 0, sustCount = 0;

    json framesJson = json::array();
    for (size_t i = 0; i < nFrames; ++i)
    {
        const double tMs  = rec.amplitudeTrajectory.points[i].timeMs;
        const auto& pOpt  = (i < rec.pitchTrajectory.points.size()) ? rec.pitchTrajectory.points[i].value : std::optional<double>{};
        const auto& tOpt  = (i < rec.timbreTrajectory.points.size()) ? rec.timbreTrajectory.points[i].value : std::optional<double>{};
        const auto& aOpt  = rec.amplitudeTrajectory.points[i].value;
        const double ampV = aOpt.has_value() ? *aOpt : -120.0;
        ampPeak           = std::max(ampPeak, ampV);

        if (pOpt.has_value())
        {
            if (voicedCount == 0)
                pitchInit = *pOpt;
            pitchPeak = std::max(pitchPeak, *pOpt);
            pitchMin  = std::min(pitchMin, *pOpt);
            ++voicedCount;
        }
        if (tOpt.has_value())
        {
            if (timbInit <= 0.0)
                timbInit = *tOpt;
            timbPeak = std::max(timbPeak, *tOpt);
        }
        if (i >= nFrames / 3 && i <= (2 * nFrames) / 3)
        {
            if (pOpt.has_value())
                pitchSust += *pOpt;
            if (tOpt.has_value())
                timbSust += *tOpt;
            ampSust = (sustCount == 0) ? ampV : ((ampSust * sustCount + ampV) / (sustCount + 1));
            ++sustCount;
        }
        if (includeCurves)
        {
            framesJson.push_back(json{
                {"timeMs", tMs},
                {"pitchCents", pOpt.has_value() ? json(*pOpt) : json(nullptr)},
                {"timbreHz", tOpt.has_value() ? json(*tOpt) : json(nullptr)},
                {"amplitudeDbfs", aOpt.has_value() ? json(*aOpt) : json(nullptr)}});
        }
    }
    if (sustCount > 0)
    {
        pitchSust /= static_cast<double>(sustCount);
        timbSust /= static_cast<double>(sustCount);
    }

    json res = {
        {"valid", nFrames > 0},
        {"sampleRate", sr},
        {"channel", channelName},
        {"originMs", rec.temporalGrid.originMs},
        {"noteDurationMs", rec.noteDurationMs},
        {"hopMs", rec.temporalGrid.hopMs},
        {"frameCount", nFrames},
        {"voicedFrameCount", voicedCount},
        {"pitchInitialCents", pitchInit},
        {"pitchPeakCents", (voicedCount > 0) ? pitchPeak : 0.0},
        {"pitchMinCents", (voicedCount > 0) ? pitchMin : 0.0},
        {"pitchSustainCents", pitchSust},
        {"timbreInitialHz", timbInit},
        {"timbrePeakHz", timbPeak},
        {"timbreSustainHz", timbSust},
        {"ampPeakDbfs", ampPeak},
        {"ampSustainDbfs", ampSust}};
    if (includeCurves)
        res["frames"] = std::move(framesJson);
    return res;
}

json runWaveshaper(const WavBuffer& wav,
                   const std::vector<float>& signal,
                   const std::string& channelName,
                   double startSec,
                   double durSec,
                   double nominalHz,
                   bool includeCurves)
{
    const double sr            = wav.sampleRate;
    const std::vector<float> s = sliceSignal(signal, sr, startSec, durSec);
    if (s.size() < 64)
        return json{{"error", "Signal slice too short for waveshaper analysis (< 64 samples)"}};

    const auto ws = abdaudiolab::math::analytics::DynamicsAnalytics::analyzeWaveShaperRamps({s}, sr);

    double f0 = nominalHz;
    if (f0 <= 0.0)
        f0 = abd::analytics::measureFundamentalFreqHz(s.data(), static_cast<int>(s.size()), sr, 64);

    abd::analytics::HarmonicParityResult hp{};
    if (f0 >= 20.0 && f0 < sr * 0.45)
        hp = abd::analytics::analyzeHarmonicParity(s.data(), static_cast<int>(s.size()), f0, sr);

    const double rmsDbfs = computeRmsDbfs(s.data(), s.size());
    const double pkDbfs  = computePeakDbfs(s.data(), s.size());

    json result = {
        {"sampleRate", sr},
        {"channel", channelName},
        {"analyzedSamples", s.size()},
        {"fundamentalHz", f0},
        {"rmsDbfs", rmsDbfs},
        {"peakDbfs", pkDbfs},
        {"thdPercent", hp.valid ? hp.thdPercent : static_cast<double>(ws.thdPercent.mean)},
        {"waveshaperThdPercent", static_cast<double>(ws.thdPercent.mean)},
        {"evenThdPercent", hp.evenThdPercent},
        {"oddThdPercent", hp.oddThdPercent},
        {"evenToOddDb", hp.evenToOddDb},
        {"dcOffset", hp.dcOffset},
        {"h2Db", hp.harmonicsRelDb[0]},
        {"h3Db", hp.harmonicsRelDb[1]},
        {"h4Db", hp.harmonicsRelDb[2]},
        {"h5Db", hp.harmonicsRelDb[3]},
        {"h6Db", hp.harmonicsRelDb[4]},
        {"h7Db", hp.harmonicsRelDb[5]},
        {"h8Db", hp.harmonicsRelDb[6]},
        {"curvePointsCount", ws.transferCurveInput.size()}};

    if (includeCurves)
    {
        result["transferCurveInput"]  = ws.transferCurveInput;
        result["transferCurveOutput"] = ws.transferCurveOutput;
    }

    return result;
}

json runModulation(const WavBuffer& wav,
                   const std::vector<float>& signal,
                   const std::string& channelName,
                   double startSec,
                   double durSec)
{
    const double sr            = wav.sampleRate;
    const std::vector<float> s = sliceSignal(signal, sr, startSec, durSec);
    if (s.size() < 256)
        return json{{"error", "Signal slice too short for modulation analysis (< 256 samples)"}};

    const auto mod = abdaudiolab::math::analytics::ModulationAnalytics::analyzeCyclicModulator({s}, sr);

    return json{
        {"sampleRate", sr},
        {"channel", channelName},
        {"analyzedSamples", s.size()},
        {"rateHz", static_cast<double>(mod.rateHz.mean)},
        {"depthPercent", static_cast<double>(mod.depthPercent.mean)},
        {"asymmetry", static_cast<double>(mod.asymmetry.mean)}};
}

json runImd(const WavBuffer& wav,
            const std::vector<float>& signal,
            const std::string& channelName,
            const std::string& submode,
            double startSec,
            double durSec)
{
    const double sr            = wav.sampleRate;
    const std::vector<float> s = sliceSignal(signal, sr, startSec, durSec);
    if (s.size() < 1024)
        return json{{"error", "Signal slice too short for IMD analysis (< 1024 samples)"}};

    const std::string modeLower = (submode == "ccif" || submode == "CCIF") ? "ccif" : "smpte";
    const auto res              = (modeLower == "ccif")
                                      ? abdaudiolab::math::IntermodulationAnalyzer::analyzeCcif(s, sr)
                                      : abdaudiolab::math::IntermodulationAnalyzer::analyzeSmpte(s, sr);

    return json{
        {"sampleRate", sr},
        {"channel", channelName},
        {"submode", modeLower},
        {"analyzedSamples", s.size()},
        {"totalImdPercent", static_cast<double>(res.totalImdPercent)},
        {"d2Percent", static_cast<double>(res.d2Percent)},
        {"d3Percent", static_cast<double>(res.d3Percent)}};
}

json runLinearCheck(const WavBuffer& wav,
                    const std::vector<float>& signal,
                    const WavBuffer& refWav,
                    const std::vector<float>& refSignal,
                    const std::string& channelName,
                    double startSec,
                    double durSec,
                    double noiseFloorDb)
{
    if (std::abs(wav.sampleRate - refWav.sampleRate) > 1.0)
        return json{{"error", "Sample rate mismatch in linear_check"}};

    const double sr            = wav.sampleRate;
    const std::vector<float> s = sliceSignal(signal, sr, startSec, durSec);
    const std::vector<float> r = sliceSignal(refSignal, sr, startSec, durSec);
    const size_t n             = std::min(s.size(), r.size());
    if (n < 64)
        return json{{"error", "Signal slice too short for linear_check (< 64 samples)"}};

    std::vector<float> sCut(s.begin(), s.begin() + static_cast<ptrdiff_t>(n));
    std::vector<float> rCut(r.begin(), r.begin() + static_cast<ptrdiff_t>(n));
    const auto pre = abdaudiolab::math::analytics::DynamicsAnalytics::evaluateLinearBypass(
        sCut, rCut, static_cast<float>(noiseFloorDb));

    const double rmsOut = computeRmsDbfs(sCut.data(), n);
    const double rmsIn  = computeRmsDbfs(rCut.data(), n);

    return json{
        {"sampleRate", sr},
        {"channel", channelName},
        {"analyzedSamples", n},
        {"isLinearBypass", pre.isLinear},
        {"residualRmsDb", static_cast<double>(pre.residualRmsDb)},
        {"maxDerivative", static_cast<double>(pre.maxDerivative)},
        {"rmsOutDbfs", rmsOut},
        {"rmsInDbfs", rmsIn},
        {"gainDb", rmsOut - rmsIn}};
}

bool writeMonoWavWithBits(const std::string& pathStr,
                          const std::vector<float>& samples,
                          double sampleRate,
                          int bitsPerSample,
                          std::string& outError)
{
    if (bitsPerSample == 32)
        return writeWav32f(pathStr, samples, nullptr, sampleRate, outError);

    if (pathStr.empty() || samples.empty() || sampleRate <= 0.0)
    {
        outError = "Invalid output WAV path, buffer, or sample rate";
        return false;
    }

    const std::filesystem::path fsPath(pathStr);
    if (fsPath.has_parent_path())
    {
        std::error_code ec;
        std::filesystem::create_directories(fsPath.parent_path(), ec);
        if (ec)
        {
            outError = "Failed to create directory for WAV: " + ec.message();
            return false;
        }
    }

#if defined(ABDAUDIOLAB_NO_JUCE)
    abdaudiolab::audio::PureAudioBuffer buf;
    buf.sampleRate = sampleRate;
    buf.setSize(1, static_cast<int>(samples.size()));
    std::memcpy(buf.getWritePointer(0), samples.data(), samples.size() * sizeof(float));
    if (!abdaudiolab::audio::writeWavFile(fsPath, buf, bitsPerSample, &outError))
        return false;
    return true;
#else
    juce::File outFile(juce::String::fromUTF8(pathStr.c_str()));
    if (outFile.existsAsFile())
        outFile.deleteFile();

    std::unique_ptr<juce::FileOutputStream> fos(outFile.createOutputStream());
    if (!fos || !fos->openedOk())
    {
        outError = "Failed to open WAV output stream: " + pathStr;
        return false;
    }

    juce::WavAudioFormat wavFormat;
    std::unique_ptr<juce::AudioFormatWriter> writer(
        wavFormat.createWriterFor(fos.get(), sampleRate, 1u, static_cast<unsigned int>(bitsPerSample), {}, 0));
    if (!writer)
    {
        outError = "Failed to initialize WAV writer: " + pathStr;
        return false;
    }
    fos.release();

    juce::AudioBuffer<float> buf(1, static_cast<int>(samples.size()));
    std::memcpy(buf.getWritePointer(0), samples.data(), samples.size() * sizeof(float));
    if (!writer->writeFromAudioSampleBuffer(buf, 0, static_cast<int>(samples.size())))
    {
        outError = "Failed while writing WAV samples to: " + pathStr;
        return false;
    }
    writer.reset();
    return true;
#endif
}

json runStimulus(const std::string& stimType,
                 const std::string& outWavPath,
                 double sampleRate,
                 double durationSec,
                 double minFreqHz,
                 double maxFreqHz,
                 double freqHz,
                 double amp,
                 int bitsPerSample)
{
    if (outWavPath.empty())
        return json{{"error", "Subcommand 'stimulus' requires --out <stim.wav>"}};
    if (sampleRate < 8000.0 || sampleRate > 384000.0)
        return json{{"error", "Invalid --sr for stimulus (must be in [8000, 384000])"}};
    if (durationSec <= 0.0 || durationSec > 120.0)
        return json{{"error", "Invalid --dur-sec for stimulus (must be in (0, 120])"}};
    if (amp <= 0.0 || amp > 1.0)
        return json{{"error", "Invalid --amp for stimulus (must be in (0, 1.0])"}};

    std::vector<float> buf;
    const size_t totalSamples = static_cast<size_t>(std::llround(durationSec * sampleRate));

    if (stimType == "smpte_imd")
    {
        buf = abdaudiolab::math::IntermodulationAnalyzer::generateSmpteStimulus(sampleRate, durationSec);
    }
    else if (stimType == "ccif_imd")
    {
        buf = abdaudiolab::math::IntermodulationAnalyzer::generateCcifStimulus(sampleRate, durationSec);
    }
    else if (stimType == "sine")
    {
        buf.resize(totalSamples, 0.0f);
        constexpr double kTwoPi = 6.28318530717958647692;
        for (size_t i = 0; i < totalSamples; ++i)
            buf[i] = static_cast<float>(amp * std::sin(kTwoPi * freqHz * (static_cast<double>(i) / sampleRate)));
    }
    else if (stimType == "sync_pulses")
    {
        buf = abdaudiolab::audio::LabStimulusGenerator::generateSyncPulses3Pattern(sampleRate);
    }
    else if (stimType == "nam_calibration")
    {
#if defined(ABDAUDIOLAB_NO_JUCE)
        abdaudiolab::audio::LabStimulusGenerator gen;
        gen.prepare(sampleRate);
        gen.setStimulus(abdaudiolab::audio::StimulusType::NamCalibration, durationSec);
        const int totalSamples = static_cast<int>(sampleRate * durationSec);
        buf.resize(static_cast<size_t>(std::max(0, totalSamples)), 0.0f);
        int pos = 0;
        while (pos < totalSamples)
        {
            const int toGen = std::min(512, totalSamples - pos);
            gen.processBlock(buf.data() + pos, toGen);
            pos += toGen;
        }
#else
        auto jBuf       = abdaudiolab::audio::LabStimulusGenerator::generateNamCalibrationBuffer(sampleRate, durationSec);
        const float* rp = jBuf.getReadPointer(0);
        buf.assign(rp, rp + jBuf.getNumSamples());
#endif
    }
    else
    {
        using ST = abdaudiolab::audio::StimulusType;
        ST st    = ST::LogFarinaSweep;
        if (stimType == "farina_sweep" || stimType == "pilot_sweep")
            st = ST::LogFarinaSweep;
        else if (stimType == "white_noise")
            st = ST::WhiteNoise;
        else if (stimType == "pink_noise")
            st = ST::PinkNoise;
        else if (stimType == "amp_ramp")
            st = ST::AmplitudeRamp;
        else if (stimType == "dirac")
            st = ST::DiracDelta;
        else
            return json{{"error", "Unknown --type for stimulus: '" + stimType + "'"}};

        abdaudiolab::audio::LabStimulusGenerator gen;
        gen.prepare(sampleRate);
        gen.setStimulus(st, durationSec, static_cast<float>(minFreqHz), static_cast<float>(maxFreqHz));
        buf.resize(totalSamples, 0.0f);
        gen.processBlock(buf.data(), static_cast<int>(totalSamples));
    }

    if (stimType != "sine" && std::abs(amp - 1.0) > 1e-6)
    {
        float maxPk = 0.0f;
        for (float v : buf)
            maxPk = std::max(maxPk, std::abs(v));
        if (maxPk > 1e-6f)
        {
            const float sc = static_cast<float>(amp) / maxPk;
            for (float& v : buf)
                v *= sc;
        }
    }

    std::string wavErr;
    if (!writeMonoWavWithBits(outWavPath, buf, sampleRate, bitsPerSample, wavErr))
        return json{{"error", wavErr}};

    return json{
        {"type", stimType},
        {"outWav", outWavPath},
        {"sampleRate", sampleRate},
        {"durationSec", static_cast<double>(buf.size()) / sampleRate},
        {"bitsPerSample", bitsPerSample},
        {"numSamples", buf.size()},
        {"peakDbfs", computePeakDbfs(buf.data(), buf.size())},
        {"rmsDbfs", computeRmsDbfs(buf.data(), buf.size())}};
}

json runContractValidate(const std::string& contractPath)
{
    if (contractPath.empty())
        return json{{"error", "Subcommand 'contract validate' requires --contract <hardware.json>"}};

    std::ifstream ifs(contractPath);
    if (!ifs.is_open())
        return json{{"error", "Unable to open contract JSON: " + contractPath}};

    json doc;
    try
    {
        ifs >> doc;
    }
    catch (const std::exception& e)
    {
        return json{{"error", std::string("Invalid contract JSON: ") + e.what()}};
    }

    if (!doc.is_object())
        return json{{"error", "Hardware contract root must be a JSON object"}};

    json errors   = json::array();
    json warnings = json::array();

    const std::string hwId = doc.contains("hardwareId") ? doc.value("hardwareId", std::string())
                                                        : doc.value("id", std::string());
    const std::string name = doc.value("name", std::string());
    if (hwId.empty())
        errors.push_back("Missing required identifier ('hardwareId' or 'id')");
    if (name.empty())
        warnings.push_back("Missing human-readable 'name' field");

    size_t controlCount = 0;
    if (doc.contains("controls"))
    {
        if (!doc["controls"].is_array())
            errors.push_back("'controls' must be an array");
        else
            controlCount = doc["controls"].size();
    }
    else if (doc.contains("parameters"))
    {
        if (!doc["parameters"].is_array())
            errors.push_back("'parameters' must be an array");
        else
            controlCount = doc["parameters"].size();
    }
    else
    {
        warnings.push_back("No 'controls' or 'parameters' array defined");
    }

    const std::string protocol = doc.value("protocol", doc.value("midiProtocol", std::string("unspecified")));
    const bool valid           = errors.empty();

    return json{
        {"valid", valid},
        {"contractPath", contractPath},
        {"hardwareId", hwId},
        {"name", name},
        {"protocol", protocol},
        {"controlCount", controlCount},
        {"warnings", std::move(warnings)},
        {"errors", std::move(errors)}};
}

#if !defined(ABDAUDIOLAB_NO_JUCE)
namespace
{
struct MidiIdentityCollector final : public juce::MidiInputCallback
{
    struct Packet
    {
        std::string portName;
        std::vector<uint8_t> bytes;
    };

    std::mutex mutex;
    std::vector<Packet> packets;

    void handleIncomingMidiMessage(juce::MidiInput* source, const juce::MidiMessage& message) override
    {
        if (!message.isSysEx())
            return;
        const uint8_t* raw = message.getRawData();
        const int sz       = message.getRawDataSize();
        if (raw == nullptr || sz < 6)
            return;
        std::lock_guard<std::mutex> lock(mutex);
        packets.push_back({source != nullptr ? source->getName().toStdString() : std::string(),
                           std::vector<uint8_t>(raw, raw + sz)});
    }
};

std::string bytesToHexSpaced(const std::vector<uint8_t>& bytes, size_t start, size_t len)
{
    static constexpr char kHex[] = "0123456789ABCDEF";
    std::string out;
    const size_t end = std::min(bytes.size(), start + len);
    for (size_t i = start; i < end; ++i)
    {
        if (!out.empty())
            out.push_back(' ');
        out.push_back(kHex[(bytes[i] >> 4) & 0x0F]);
        out.push_back(kHex[bytes[i] & 0x0F]);
    }
    return out;
}
} // namespace

json runDevicesList(bool probeMidiIdentity = false)
{
    juce::AudioDeviceManager deviceManager;

    json audioDeviceTypes = json::array();
    const auto& types     = deviceManager.getAvailableDeviceTypes();
    for (auto* type : types)
    {
        if (type == nullptr)
            continue;
        type->scanForDevices();
        const auto inNames  = type->getDeviceNames(true);
        const auto outNames = type->getDeviceNames(false);

        json inputs  = json::array();
        json outputs = json::array();
        for (const auto& name : inNames)
            inputs.push_back(name.toStdString());
        for (const auto& name : outNames)
            outputs.push_back(name.toStdString());

        audioDeviceTypes.push_back(json{
            {"typeName", type->getTypeName().toStdString()},
            {"defaultInputIndex", type->getDefaultDeviceIndex(true)},
            {"defaultOutputIndex", type->getDefaultDeviceIndex(false)},
            {"inputDevices", std::move(inputs)},
            {"outputDevices", std::move(outputs)}});
    }

    json midiInputs  = json::array();
    json midiOutputs = json::array();
    for (const auto& dev : juce::MidiInput::getAvailableDevices())
    {
        midiInputs.push_back(json{
            {"name", dev.name.toStdString()},
            {"identifier", dev.identifier.toStdString()}});
    }
    for (const auto& dev : juce::MidiOutput::getAvailableDevices())
    {
        midiOutputs.push_back(json{
            {"name", dev.name.toStdString()},
            {"identifier", dev.identifier.toStdString()}});
    }

    json pairedInterfaces = json::array();
    const auto detected   = abdaudiolab::hardware::AudioMidiInterfaceDetector::detectInterfaces(deviceManager);
    for (const auto& iface : detected)
    {
        json ports = json::array();
        for (const auto& p : iface.ports)
        {
            ports.push_back(json{
                {"portId", p.portId.toStdString()},
                {"name", p.name.toStdString()},
                {"type", p.type.toStdString()},
                {"isConnected", p.isConnected}});
        }
        pairedInterfaces.push_back(json{
            {"id", iface.id.toStdString()},
            {"displayName", iface.displayName.toStdString()},
            {"brand", iface.brand.toStdString()},
            {"isPresentInSystem", iface.isPresentInSystem},
            {"hasAudioHardware", iface.hasAudioHardware},
            {"hasMidiHardware", iface.hasMidiHardware},
            {"matchedAudioDeviceName", iface.matchedAudioDeviceName.toStdString()},
            {"matchedMidiDeviceName", iface.matchedMidiDeviceName.toStdString()},
            {"ports", std::move(ports)}});
    }

    json result = {
        {"valid", true},
        {"audioDeviceTypes", std::move(audioDeviceTypes)},
        {"midiInputs", std::move(midiInputs)},
        {"midiOutputs", std::move(midiOutputs)},
        {"pairedInterfaces", std::move(pairedInterfaces)}};

    if (probeMidiIdentity)
    {
        MidiIdentityCollector collector;
        std::vector<std::unique_ptr<juce::MidiInput>> openInputs;
        for (const auto& dev : juce::MidiInput::getAvailableDevices())
        {
            if (auto in = juce::MidiInput::openDevice(dev.identifier, &collector))
            {
                in->start();
                openInputs.push_back(std::move(in));
            }
        }

        const uint8_t reqBroadcast[] = {0xF0, 0x7E, 0x7F, 0x06, 0x01, 0xF7};
        const uint8_t reqDev10[]     = {0xF0, 0x7E, 0x10, 0x06, 0x01, 0xF7};
        for (const auto& dev : juce::MidiOutput::getAvailableDevices())
        {
            if (dev.name.containsIgnoreCase("Microsoft GS Wavetable"))
                continue;
            if (auto out = juce::MidiOutput::openDevice(dev.identifier))
            {
                out->sendMessageNow(juce::MidiMessage(reqBroadcast, static_cast<int>(sizeof(reqBroadcast))));
                out->sendMessageNow(juce::MidiMessage(reqDev10, static_cast<int>(sizeof(reqDev10))));
            }
        }

        std::this_thread::sleep_for(std::chrono::milliseconds(250));
        for (auto& in : openInputs)
            in->stop();
        openInputs.clear();

        json identities = json::array();
        std::set<std::string> seenHex;
        std::lock_guard<std::mutex> lock(collector.mutex);
        for (const auto& pkt : collector.packets)
        {
            const auto& b = pkt.bytes;
            if (b.size() < 12 || b[0] != 0xF0 || b[1] != 0x7E || b[3] != 0x06 || b[4] != 0x02 || b.back() != 0xF7)
                continue;
            const std::string rawHex = bytesToHexSpaced(b, 0, b.size());
            if (!seenHex.insert(pkt.portName + "|" + rawHex).second)
                continue;

            const size_t mfgLen = (b[5] == 0x00 && b.size() >= 14) ? 3u : 1u;
            const size_t famOff = 5u + mfgLen;
            const size_t modOff = famOff + 2u;
            const size_t revOff = modOff + 2u;
            json entry          = {
                {"midiInName", pkt.portName},
                {"rawSysExHex", rawHex},
                {"deviceIdHex", bytesToHexSpaced(b, 2, 1)},
                {"manufacturerIdHex", bytesToHexSpaced(b, 5, mfgLen)},
                {"familyIdHex", (famOff + 2u <= b.size() - 1u) ? bytesToHexSpaced(b, famOff, 2) : std::string()},
                {"modelIdHex", (modOff + 2u <= b.size() - 1u) ? bytesToHexSpaced(b, modOff, 2) : std::string()},
                {"softwareRevisionHex", (revOff < b.size() - 1u) ? bytesToHexSpaced(b, revOff, (b.size() - 1u) - revOff) : std::string()}};
            if (mfgLen == 1u && b[5] == 0x41 && b.size() >= revOff + 4u)
            {
                const int v0             = b[revOff];
                const int v1             = b[revOff + 1];
                const int v2             = b[revOff + 2];
                entry["firmwareVersion"] = std::to_string(v2) + "." + std::to_string(v1) + std::to_string(v0);
            }
            identities.push_back(std::move(entry));
        }
        result["midiIdentities"] = std::move(identities);
    }

    return result;
}

json runVst3Inspect(const std::string& pluginPath, const std::string& targetUid)
{
    if (pluginPath.empty())
        return json{{"valid", false}, {"error", "Missing required --plugin <ruta.vst3>"}};

    const juce::File pluginFile(pluginPath);
    if (!pluginFile.exists())
        return json{{"valid", false}, {"error", "VST3 plugin not found: " + pluginPath}};

    juce::AudioPluginFormatManager formatManager;
    formatManager.addDefaultFormats();

    abdaudiolab::synth::InspectedPluginModule mod;
    std::string errorMsg;
    if (!abdaudiolab::synth::ExternalPluginFixture::inspectPluginModule(
            formatManager, pluginFile, targetUid, mod, errorMsg))
    {
        return json{
            {"valid", false},
            {"pluginPath", pluginPath},
            {"error", errorMsg.empty() ? "Failed to inspect VST3 module" : errorMsg}};
    }

    json busesJson = json::array();
    for (const auto& bus : mod.buses)
    {
        busesJson.push_back(json{
            {"name", bus.name},
            {"isInput", bus.isInput},
            {"defaultChannelCount", bus.defaultChannelCount}});
    }

    json paramsJson = json::array();
    for (size_t idx = 0; idx < mod.parameters.size(); ++idx)
    {
        const auto& p = mod.parameters[idx];
        paramsJson.push_back(json{
            {"index", idx},
            {"id", p.id},
            {"title", p.title},
            {"unit", p.unit},
            {"normalizedValue", p.normalizedValue},
            {"plainValue", p.plainValue},
            {"stepCount", p.stepCount},
            {"isDiscrete", p.isDiscrete},
            {"isAutomatable", p.isAutomatable},
            {"isMetaParameter", p.isMetaParameter}});
    }

    return json{
        {"valid", true},
        {"pluginPath", pluginPath},
        {"canonicalPath", mod.canonicalPath},
        {"binarySha256", mod.binarySha256},
        {"vendor", mod.vendor},
        {"version", mod.version},
        {"architecture", mod.architecture},
        {"componentUids", mod.componentUids},
        {"componentNames", mod.componentNames},
        {"selectedUid", mod.selectedUid},
        {"buses", std::move(busesJson)},
        {"parameterCount", mod.parameterCount},
        {"parameters", std::move(paramsJson)}};
}

struct Vst3RenderOutput
{
    bool valid{false};
    std::string error;
    std::string pluginName;
    double sampleRate{48000.0};
    int blockSize{256};
    int totalSamples{0};
    int numChannels{0};
    double peakDbfs{-144.0};
    double rmsDbfs{-144.0};
    bool hasNanOrInf{false};
    bool supportsBinaryState{false};
    bool stateRoundtripOk{false};
    juce::AudioBuffer<float> audio;
    json appliedParams = json::array();
};

Vst3RenderOutput renderVst3ToAudioBuffer(const std::string& pluginPath,
                                         const std::string& stimulusPath,
                                         double sampleRate,
                                         bool sampleRateExplicit,
                                         int blockSize,
                                         double durSec,
                                         int midiNote,
                                         int velocity,
                                         double noteOffSec,
                                         const std::vector<std::pair<std::string, float>>& paramOverrides,
                                         bool testStateRoundtrip      = false,
                                         const std::string& statePath = {})
{
    Vst3RenderOutput out;
    if (pluginPath.empty())
    {
        out.error = "Missing required VST3 plugin path";
        return out;
    }

    const juce::File pluginFile(pluginPath);
    if (!pluginFile.exists())
    {
        out.error = "VST3 plugin not found: " + pluginPath;
        return out;
    }

    juce::AudioBuffer<float> inputAudio;
    double effectiveSr = sampleRate;
    int totalSamples   = std::max(1, static_cast<int>(std::llround(durSec * effectiveSr)));

    if (!stimulusPath.empty())
    {
        const juce::File stimFile(stimulusPath);
        if (!stimFile.existsAsFile())
        {
            out.error = "Stimulus WAV not found: " + stimulusPath;
            return out;
        }

        juce::AudioFormatManager afm;
        afm.registerBasicFormats();
        std::unique_ptr<juce::AudioFormatReader> reader(afm.createReaderFor(stimFile));
        if (!reader)
        {
            out.error = "Unable to decode stimulus WAV: " + stimulusPath;
            return out;
        }

        if (!sampleRateExplicit && reader->sampleRate > 0.0)
            effectiveSr = reader->sampleRate;

        const int stimSamples = static_cast<int>(reader->lengthInSamples);
        const int stimCh      = static_cast<int>(reader->numChannels);
        totalSamples          = std::max(1, stimSamples);
        inputAudio.setSize(std::max(1, stimCh), totalSamples);
        inputAudio.clear();
        reader->read(&inputAudio, 0, stimSamples, 0, true, stimCh > 1);
    }

    juce::AudioPluginFormatManager formatManager;
    formatManager.addDefaultFormats();
    abdaudiolab::synth::ExternalPluginFixture fixture(formatManager);
    std::string loadError;
    if (!fixture.loadPluginFromDisk(pluginFile, effectiveSr, blockSize, loadError))
    {
        out.error = loadError.empty() ? "Failed to load VST3 plugin" : loadError;
        return out;
    }

    auto* instance = fixture.getPluginInstance();
    if (instance == nullptr)
    {
        out.error = "Loaded VST3 instance is null";
        return out;
    }
    if (!statePath.empty())
    {
        const juce::File stateFile(statePath);
        juce::MemoryBlock mb;
        if (!stateFile.existsAsFile() || !stateFile.loadFileAsData(mb))
        {
            out.error = "Unable to read --state file: " + statePath;
            return out;
        }
        instance->setStateInformation(mb.getData(), static_cast<int>(mb.getSize()));
    }

    const auto& params = instance->getParameters();
    for (const auto& [key, val] : paramOverrides)
    {
        const float clamped = std::clamp(val, 0.0f, 1.0f);
        bool matched        = false;
        char* endPtr        = nullptr;
        const long idxLong  = std::strtol(key.c_str(), &endPtr, 10);
        if (endPtr != key.c_str() && *endPtr == '\0' && idxLong >= 0 && idxLong < params.size())
        {
            params[static_cast<int>(idxLong)]->setValueNotifyingHost(clamped);
            out.appliedParams.push_back(json{{"key", key}, {"matchedName", params[static_cast<int>(idxLong)]->getName(128).toStdString()}, {"value", clamped}});
            matched = true;
        }
        if (!matched)
        {
            for (int p = 0; p < params.size(); ++p)
            {
                auto* param = params[p];
                if (auto* withId = dynamic_cast<juce::AudioProcessorParameterWithID*>(param))
                {
                    if (withId->paramID.equalsIgnoreCase(juce::String(key)))
                    {
                        param->setValueNotifyingHost(clamped);
                        out.appliedParams.push_back(json{{"key", key}, {"matchedName", param->getName(128).toStdString()}, {"value", clamped}});
                        matched = true;
                        break;
                    }
                }
                if (param->getName(128).equalsIgnoreCase(juce::String(key)))
                {
                    param->setValueNotifyingHost(clamped);
                    out.appliedParams.push_back(json{{"key", key}, {"matchedName", param->getName(128).toStdString()}, {"value", clamped}});
                    matched = true;
                    break;
                }
            }
        }
        if (!matched)
        {
            out.error = "VST3 parameter not found: " + key;
            return out;
        }
    }

    out.supportsBinaryState = fixture.supportsBinaryState();
    if (testStateRoundtrip && out.supportsBinaryState)
    {
        std::vector<uint8_t> stateBytes;
        const auto getRes = fixture.getState(stateBytes);
        if (getRes.succeeded && !stateBytes.empty())
        {
            const auto setRes    = fixture.setState(stateBytes);
            out.stateRoundtripOk = setRes.succeeded;
        }
    }

    const int inCh  = instance->getTotalNumInputChannels();
    const int outCh = std::max(1, instance->getTotalNumOutputChannels());
    const int bufCh = std::max(inCh, outCh);

    out.audio.setSize(outCh, totalSamples);
    out.audio.clear();
    juce::AudioBuffer<float> blockBuf(bufCh, blockSize);

    const int noteOffSample = (noteOffSec > 0.0)
                                  ? std::min(totalSamples - 1, std::max(1, static_cast<int>(std::llround(noteOffSec * effectiveSr))))
                                  : (totalSamples - 1);
    const uint8_t velByte   = static_cast<uint8_t>(std::clamp(velocity, 1, 127));

    for (int offset = 0; offset < totalSamples; offset += blockSize)
    {
        const int nThis = std::min(blockSize, totalSamples - offset);
        blockBuf.clear();
        if (inputAudio.getNumSamples() > 0 && inCh > 0)
        {
            for (int c = 0; c < inCh; ++c)
            {
                const int srcCh = std::min(c, inputAudio.getNumChannels() - 1);
                blockBuf.copyFrom(c, 0, inputAudio, srcCh, offset, nThis);
            }
        }

        juce::MidiBuffer midiBuf;
        if (midiNote >= 0 && midiNote <= 127)
        {
            if (offset == 0)
                midiBuf.addEvent(juce::MidiMessage::noteOn(1, midiNote, velByte), 0);
            if (noteOffSample >= offset && noteOffSample < offset + nThis)
                midiBuf.addEvent(juce::MidiMessage::noteOff(1, midiNote), noteOffSample - offset);
        }

        juce::AudioBuffer<float> sliceView(blockBuf.getArrayOfWritePointers(), bufCh, nThis);
        instance->processBlock(sliceView, midiBuf);

        for (int c = 0; c < outCh; ++c)
            out.audio.copyFrom(c, offset, blockBuf, c, 0, nThis);
    }

    double peakAbs   = 0.0;
    double sumSq     = 0.0;
    bool hasNanOrInf = false;
    for (int c = 0; c < outCh; ++c)
    {
        const float* ptr = out.audio.getReadPointer(c);
        for (int i = 0; i < totalSamples; ++i)
        {
            const float v = ptr[i];
            if (!std::isfinite(v))
            {
                hasNanOrInf = true;
                continue;
            }
            const double av = std::abs(static_cast<double>(v));
            peakAbs         = std::max(peakAbs, av);
            sumSq += static_cast<double>(v) * static_cast<double>(v);
        }
    }
    const double rms = std::sqrt(sumSq / static_cast<double>(std::max(1, totalSamples * outCh)));
    out.peakDbfs     = (peakAbs > 1e-12) ? (20.0 * std::log10(peakAbs)) : -144.0;
    out.rmsDbfs      = (rms > 1e-12) ? (20.0 * std::log10(rms)) : -144.0;
    out.hasNanOrInf  = hasNanOrInf;
    out.pluginName   = fixture.getIdentity().pluginName;
    out.sampleRate   = effectiveSr;
    out.blockSize    = blockSize;
    out.totalSamples = totalSamples;
    out.numChannels  = outCh;
    out.valid        = !hasNanOrInf;
    return out;
}

WavBuffer wavBufferFromAudioBuffer(const juce::AudioBuffer<float>& buf, double sr)
{
    WavBuffer wav;
    wav.sampleRate  = sr;
    wav.numChannels = buf.getNumChannels();
    const int n     = buf.getNumSamples();
    if (n <= 0 || wav.numChannels <= 0)
    {
        wav.error = "Rendered buffer is empty";
        return wav;
    }

    wav.left.assign(buf.getReadPointer(0), buf.getReadPointer(0) + n);
    if (wav.numChannels > 1)
    {
        wav.right.assign(buf.getReadPointer(1), buf.getReadPointer(1) + n);
        wav.mono.resize(static_cast<size_t>(n));
        for (int i = 0; i < n; ++i)
            wav.mono[static_cast<size_t>(i)] = 0.5f * (wav.left[static_cast<size_t>(i)] + wav.right[static_cast<size_t>(i)]);
    }
    else
    {
        wav.right = wav.left;
        wav.mono  = wav.left;
    }
    wav.valid = true;
    return wav;
}

json runVst3Render(const std::string& pluginPath,
                   const std::string& stimulusPath,
                   const std::string& outWavPath,
                   double sampleRate,
                   bool sampleRateExplicit,
                   int blockSize,
                   double durSec,
                   int midiNote,
                   int velocity,
                   double noteOffSec,
                   const std::vector<std::pair<std::string, float>>& paramOverrides,
                   int bits,
                   const std::string& statePath = {})
{
    if (outWavPath.empty())
        return json{{"valid", false}, {"error", "Missing required --out <render.wav>"}};

    const auto rendered = renderVst3ToAudioBuffer(
        pluginPath, stimulusPath, sampleRate, sampleRateExplicit,
        blockSize, durSec, midiNote, velocity, noteOffSec, paramOverrides, false, statePath);
    if (!rendered.error.empty())
        return json{{"valid", false}, {"pluginPath", pluginPath}, {"error", rendered.error}};

    const juce::File outFile(outWavPath);
    if (outFile.getParentDirectory() != juce::File())
        outFile.getParentDirectory().createDirectory();

    juce::WavAudioFormat wavFormat;
    std::unique_ptr<juce::FileOutputStream> fos(outFile.createOutputStream());
    if (!fos || !fos->openedOk())
        return json{{"valid", false}, {"error", "Unable to create output WAV: " + outWavPath}};
    fos->setPosition(0);
    fos->truncate();

    const int bitDepth = (bits == 24) ? 24 : 32;
    std::unique_ptr<juce::AudioFormatWriter> writer(
        wavFormat.createWriterFor(fos.get(), rendered.sampleRate, static_cast<unsigned int>(rendered.numChannels), bitDepth, {}, 0));
    if (!writer)
        return json{{"valid", false}, {"error", "Failed to initialize WAV writer for: " + outWavPath}};
    fos.release();

    if (!writer->writeFromAudioSampleBuffer(rendered.audio, 0, rendered.totalSamples))
        return json{{"valid", false}, {"error", "Failed writing rendered audio samples to: " + outWavPath}};

    return json{
        {"valid", rendered.valid},
        {"pluginPath", pluginPath},
        {"pluginName", rendered.pluginName},
        {"outWav", outWavPath},
        {"sampleRate", rendered.sampleRate},
        {"blockSize", rendered.blockSize},
        {"numSamples", rendered.totalSamples},
        {"channels", rendered.numChannels},
        {"bitsPerSample", bitDepth},
        {"peakDbfs", rendered.peakDbfs},
        {"rmsDbfs", rendered.rmsDbfs},
        {"hasNanOrInf", rendered.hasNanOrInf},
        {"appliedParams", rendered.appliedParams}};
}

json runVst3Audit(const std::string& pluginPath,
                  const std::string& stimulusPath,
                  double sampleRate,
                  bool sampleRateExplicit,
                  int blockSize,
                  double durSec,
                  int midiNote,
                  int velocity,
                  double noteOffSec,
                  const std::vector<std::pair<std::string, float>>& paramOverrides)
{
    const auto r1 = renderVst3ToAudioBuffer(
        pluginPath, stimulusPath, sampleRate, sampleRateExplicit,
        blockSize, durSec, midiNote, velocity, noteOffSec, paramOverrides, true);
    if (!r1.error.empty())
        return json{{"valid", false}, {"pluginPath", pluginPath}, {"error", r1.error}};

    const auto r2 = renderVst3ToAudioBuffer(
        pluginPath, stimulusPath, sampleRate, sampleRateExplicit,
        blockSize, durSec, midiNote, velocity, noteOffSec, paramOverrides, false);
    if (!r2.error.empty())
        return json{{"valid", false}, {"pluginPath", pluginPath}, {"error", r2.error}};

    double maxAbsDiff = 0.0;
    const int chCount = std::min(r1.audio.getNumChannels(), r2.audio.getNumChannels());
    const int nSamp   = std::min(r1.audio.getNumSamples(), r2.audio.getNumSamples());
    for (int c = 0; c < chCount; ++c)
    {
        const float* p1 = r1.audio.getReadPointer(c);
        const float* p2 = r2.audio.getReadPointer(c);
        for (int i = 0; i < nSamp; ++i)
            maxAbsDiff = std::max(maxAbsDiff, std::abs(static_cast<double>(p1[i] - p2[i])));
    }

    const bool hasNanOrInf   = r1.hasNanOrInf || r2.hasNanOrInf;
    const bool deterministic = (maxAbsDiff <= 1e-6);
    const double maxDiffDb   = (maxAbsDiff > 1e-12) ? (20.0 * std::log10(maxAbsDiff)) : -144.0;
    const bool stateOk       = !r1.supportsBinaryState || r1.stateRoundtripOk;
    const bool valid         = !hasNanOrInf && deterministic && stateOk;

    return json{
        {"valid", valid},
        {"pluginPath", pluginPath},
        {"pluginName", r1.pluginName},
        {"sampleRate", r1.sampleRate},
        {"blockSize", blockSize},
        {"numSamples", nSamp},
        {"deterministic", deterministic},
        {"resetClean", deterministic},
        {"hasNanOrInf", hasNanOrInf},
        {"supportsBinaryState", r1.supportsBinaryState},
        {"stateRoundtripOk", stateOk},
        {"maxAbsDiff", maxAbsDiff},
        {"maxDiffDb", maxDiffDb},
        {"peakDbfs", r1.peakDbfs},
        {"rmsDbfs", r1.rmsDbfs}};
}

class NoiseFloorCaptureCallback final : public juce::AudioIODeviceCallback
{
public:
    NoiseFloorCaptureCallback(int targetSamples, int inputChannelIndex)
        : targetSamples_(std::max(1, targetSamples)),
          inputChannelIndex_(std::max(0, inputChannelIndex)),
          captured_(static_cast<size_t>(std::max(1, targetSamples)), 0.0f)
    {
    }

    void audioDeviceIOCallbackWithContext(const float* const* inputChannelData,
                                          int numInputChannels,
                                          float* const* outputChannelData,
                                          int numOutputChannels,
                                          int numSamples,
                                          const juce::AudioIODeviceCallbackContext&) override
    {
        for (int oc = 0; oc < numOutputChannels; ++oc)
        {
            if (outputChannelData[oc] != nullptr)
                std::fill_n(outputChannelData[oc], numSamples, 0.0f);
        }

        const int already = writePos_.load(std::memory_order_acquire);
        if (already >= targetSamples_)
        {
            doneEvent_.signal();
            return;
        }

        const int toCopy = std::min(numSamples, targetSamples_ - already);
        if (inputChannelData != nullptr && inputChannelIndex_ < numInputChannels && inputChannelData[inputChannelIndex_] != nullptr)
        {
            std::copy_n(inputChannelData[inputChannelIndex_], toCopy, captured_.data() + already);
        }
        else
        {
            std::fill_n(captured_.data() + already, toCopy, 0.0f);
        }

        const int nextPos = already + toCopy;
        writePos_.store(nextPos, std::memory_order_release);
        if (nextPos >= targetSamples_)
            doneEvent_.signal();
    }

    void audioDeviceAboutToStart(juce::AudioIODevice*) override {}
    void audioDeviceStopped() override {}

    bool waitUntilDone(int timeoutMs) { return doneEvent_.wait(timeoutMs); }
    int getCapturedCount() const noexcept { return std::min(writePos_.load(std::memory_order_acquire), targetSamples_); }
    const std::vector<float>& getSamples() const noexcept { return captured_; }

private:
    int targetSamples_;
    int inputChannelIndex_;
    std::vector<float> captured_;
    std::atomic<int> writePos_{0};
    juce::WaitableEvent doneEvent_;
};

json runCalibrateNoise(const std::string& deviceName,
                       const std::string& driverType,
                       int inputChannelOneBased,
                       double durSec,
                       double sampleRate)
{
    juce::AudioDeviceManager deviceManager;
    if (!driverType.empty())
        deviceManager.setCurrentAudioDeviceType(juce::String(driverType), true);

    juce::String initErr;
    if (deviceName.empty())
    {
        initErr = deviceManager.initialiseWithDefaultDevices(std::max(1, inputChannelOneBased), 0);
    }
    else
    {
        // Support numeric index (from `devices list`), exact name, or case-insensitive substring
        std::string resolvedDriver = driverType;
        std::string resolvedName   = deviceName;
        {
            struct Cand
            {
                std::string drv;
                std::string name;
            };
            std::vector<Cand> cands;
            for (auto* t : deviceManager.getAvailableDeviceTypes())
            {
                if (t == nullptr) continue;
                if (!driverType.empty() && !t->getTypeName().equalsIgnoreCase(juce::String(driverType)))
                    continue;
                t->scanForDevices();
                for (const auto& n : t->getDeviceNames(true))
                    cands.push_back({t->getTypeName().toStdString(), n.toStdString()});
            }

            char* endPtr   = nullptr;
            const long idx = std::strtol(deviceName.c_str(), &endPtr, 10);
            if (endPtr != deviceName.c_str() && *endPtr == '\0' && idx >= 0 && static_cast<size_t>(idx) < cands.size())
            {
                resolvedDriver = cands[static_cast<size_t>(idx)].drv;
                resolvedName   = cands[static_cast<size_t>(idx)].name;
            }
            else
            {
                const juce::String needle(deviceName);
                bool exact = false;
                for (const auto& c : cands)
                {
                    if (juce::String(c.name).equalsIgnoreCase(needle))
                    {
                        resolvedDriver = c.drv;
                        resolvedName   = c.name;
                        exact          = true;
                        break;
                    }
                }
                if (!exact)
                {
                    for (const auto& c : cands)
                    {
                        if (juce::String(c.name).containsIgnoreCase(needle))
                        {
                            resolvedDriver = c.drv;
                            resolvedName   = c.name;
                            break;
                        }
                    }
                }
            }
        }

        if (!resolvedDriver.empty())
            deviceManager.setCurrentAudioDeviceType(juce::String(resolvedDriver), true);

        initErr = deviceManager.initialise(std::max(1, inputChannelOneBased), 0, nullptr, true);
        if (initErr.isEmpty())
        {
            auto setup            = deviceManager.getAudioDeviceSetup();
            setup.inputDeviceName = juce::String(resolvedName);
            setup.sampleRate      = sampleRate;
            setup.inputChannels.setRange(0, std::max(1, inputChannelOneBased), true);
            initErr = deviceManager.setAudioDeviceSetup(setup, true);
        }
    }

    auto* dev = deviceManager.getCurrentAudioDevice();
    if (initErr.isNotEmpty() || dev == nullptr)
    {
        return json{
            {"valid", false},
            {"error", initErr.isNotEmpty() ? initErr.toStdString() : "No active audio input device available"}};
    }

    const double actualSr     = dev->getCurrentSampleRate() > 0.0 ? dev->getCurrentSampleRate() : sampleRate;
    const int targetSamples   = std::max(256, static_cast<int>(std::llround(durSec * actualSr)));
    const int chIdx           = std::max(0, inputChannelOneBased - 1);
    const std::string devName = dev->getName().toStdString();
    const std::string drvName = dev->getTypeName().toStdString();

    NoiseFloorCaptureCallback cb(targetSamples, chIdx);
    deviceManager.addAudioCallback(&cb);
    const int timeoutMs = static_cast<int>(durSec * 1000.0) + 3000;
    const bool finished = cb.waitUntilDone(timeoutMs);
    deviceManager.removeAudioCallback(&cb);
    deviceManager.closeAudioDevice();

    const int n = cb.getCapturedCount();
    if (!finished || n < 64)
    {
        return json{
            {"valid", false},
            {"deviceName", devName},
            {"driverType", drvName},
            {"error", "Timed out capturing audio samples from input device"}};
    }

    const auto& samples = cb.getSamples();
    double sum          = 0.0;
    double sumSq        = 0.0;
    double peakAbs      = 0.0;
    for (int i = 0; i < n; ++i)
    {
        const double v = static_cast<double>(samples[static_cast<size_t>(i)]);
        sum += v;
        sumSq += v * v;
        peakAbs = std::max(peakAbs, std::abs(v));
    }
    const double dcOffset  = sum / static_cast<double>(n);
    const double rms       = std::sqrt(sumSq / static_cast<double>(n));
    const double rmsDbfs   = (rms > 1e-12) ? (20.0 * std::log10(rms)) : -144.0;
    const double peakDbfs  = (peakAbs > 1e-12) ? (20.0 * std::log10(peakAbs)) : -144.0;
    const bool passesFloor = (rmsDbfs <= -55.0);

    return json{
        {"valid", true},
        {"deviceName", devName},
        {"driverType", drvName},
        {"sampleRate", actualSr},
        {"inputChannel", inputChannelOneBased},
        {"durationSec", static_cast<double>(n) / actualSr},
        {"rmsDbfs", rmsDbfs},
        {"peakDbfs", peakDbfs},
        {"dcOffset", dcOffset},
        {"passesNoiseThreshold", passesFloor},
        {"recommendedMaxNoiseDbfs", -55.0}};
}

bool resolveAudioDeviceSelector(juce::AudioDeviceManager& dm,
                                const std::string& selector,
                                const std::string& driverFilter,
                                bool isInput,
                                std::string& outDriver,
                                std::string& outName)
{
    if (selector.empty())
        return true;

    struct Cand
    {
        std::string drv;
        std::string name;
    };
    std::vector<Cand> cands;
    for (auto* t : dm.getAvailableDeviceTypes())
    {
        if (t == nullptr) continue;
        if (!driverFilter.empty() && !t->getTypeName().equalsIgnoreCase(juce::String(driverFilter)))
            continue;
        t->scanForDevices();
        for (const auto& n : t->getDeviceNames(isInput))
            cands.push_back({t->getTypeName().toStdString(), n.toStdString()});
    }

    char* endPtr   = nullptr;
    const long idx = std::strtol(selector.c_str(), &endPtr, 10);
    if (endPtr != selector.c_str() && *endPtr == '\0' && idx >= 0 && static_cast<size_t>(idx) < cands.size())
    {
        outDriver = cands[static_cast<size_t>(idx)].drv;
        outName   = cands[static_cast<size_t>(idx)].name;
        return true;
    }

    const juce::String needle(selector);
    for (const auto& c : cands)
    {
        if (juce::String(c.name).equalsIgnoreCase(needle))
        {
            outDriver = c.drv;
            outName   = c.name;
            return true;
        }
    }
    for (const auto& c : cands)
    {
        if (juce::String(c.name).containsIgnoreCase(needle))
        {
            outDriver = c.drv;
            outName   = c.name;
            return true;
        }
    }
    return false;
}

bool resolveMidiOutputSelector(const std::string& selector, juce::MidiDeviceInfo& outInfo)
{
    if (selector.empty())
        return false;
    const auto devs = juce::MidiOutput::getAvailableDevices();
    char* endPtr    = nullptr;
    const long idx  = std::strtol(selector.c_str(), &endPtr, 10);
    if (endPtr != selector.c_str() && *endPtr == '\0' && idx >= 0 && static_cast<int>(idx) < devs.size())
    {
        outInfo = devs[static_cast<int>(idx)];
        return true;
    }
    const juce::String needle(selector);
    for (const auto& d : devs)
    {
        if (d.name.equalsIgnoreCase(needle) || d.identifier.equalsIgnoreCase(needle))
        {
            outInfo = d;
            return true;
        }
    }
    for (const auto& d : devs)
    {
        if (d.name.containsIgnoreCase(needle))
        {
            outInfo = d;
            return true;
        }
    }
    return false;
}

class DuplexAudioCallback final : public juce::AudioIODeviceCallback
{
public:
    DuplexAudioCallback(const std::vector<float>& playback,
                        int outChannelIndex,
                        int targetCaptureSamples,
                        int inChannelIndex,
                        bool waitForSignal           = false,
                        float triggerLinearThreshold = 0.0f,
                        int preRollSamples           = 0,
                        int captureChannels          = 1)
        : playback_(playback),
          outChannelIndex_(std::max(0, outChannelIndex)),
          targetCaptureSamples_(std::max(1, targetCaptureSamples)),
          inChannelIndex_(std::max(0, inChannelIndex)),
          captureChannels_(std::clamp(captureChannels, 1, 2)),
          waitForSignal_(waitForSignal),
          triggerLinearThreshold_(std::max(1e-6f, triggerLinearThreshold)),
          preRollCapacity_(waitForSignal ? std::max(1, preRollSamples) : 1),
          captured_(static_cast<size_t>(std::max(1, targetCaptureSamples)), 0.0f),
          capturedRight_(captureChannels_ == 2 ? static_cast<size_t>(std::max(1, targetCaptureSamples)) : 0u, 0.0f),
          preRollRing_(static_cast<size_t>(preRollCapacity_), 0.0f),
          preRollRingRight_(captureChannels_ == 2 ? static_cast<size_t>(preRollCapacity_) : 0u, 0.0f),
          triggered_(!waitForSignal)
    {
    }

    void audioDeviceIOCallbackWithContext(const float* const* inputChannelData,
                                          int numInputChannels,
                                          float* const* outputChannelData,
                                          int numOutputChannels,
                                          int numSamples,
                                          const juce::AudioIODeviceCallbackContext&) override
    {
        for (int oc = 0; oc < numOutputChannels; ++oc)
        {
            if (outputChannelData[oc] != nullptr)
                std::fill_n(outputChannelData[oc], numSamples, 0.0f);
        }

        const float* inPtr      = (inputChannelData != nullptr && inChannelIndex_ < numInputChannels)
                                      ? inputChannelData[inChannelIndex_]
                                      : nullptr;
        const float* inRightPtr = (captureChannels_ == 2 && inputChannelData != nullptr)
                                      ? ((inChannelIndex_ + 1 < numInputChannels) ? inputChannelData[inChannelIndex_ + 1] : inPtr)
                                      : nullptr;

        if (!triggered_.load(std::memory_order_acquire))
        {
            if (inPtr == nullptr)
                return;

            for (int s = 0; s < numSamples; ++s)
            {
                const float sample  = inPtr[s];
                const float sampleR = (inRightPtr != nullptr) ? inRightPtr[s] : sample;
                if (std::max(std::abs(sample), (captureChannels_ == 2) ? std::abs(sampleR) : 0.0f) >= triggerLinearThreshold_)
                {
                    int writePos    = 0;
                    const int toPre = std::min(preRollCapacity_, ringFilled_);
                    const int start = (ringWriteIdx_ - toPre + preRollCapacity_) % preRollCapacity_;
                    for (int p = 0; p < toPre && writePos < targetCaptureSamples_; ++p)
                    {
                        const size_t ringIdx = static_cast<size_t>((start + p) % preRollCapacity_);
                        if (captureChannels_ == 2)
                            capturedRight_[static_cast<size_t>(writePos)] = preRollRingRight_[ringIdx];
                        captured_[static_cast<size_t>(writePos++)] = preRollRing_[ringIdx];
                    }
                    preRollCopied_.store(writePos, std::memory_order_release);

                    for (int k = s; k < numSamples && writePos < targetCaptureSamples_; ++k)
                    {
                        if (captureChannels_ == 2)
                            capturedRight_[static_cast<size_t>(writePos)] = (inRightPtr != nullptr) ? inRightPtr[k] : inPtr[k];
                        captured_[static_cast<size_t>(writePos++)] = inPtr[k];
                    }
                    pos_.store(writePos, std::memory_order_release);
                    triggered_.store(true, std::memory_order_release);
                    if (writePos >= targetCaptureSamples_)
                        doneEvent_.signal();
                    return;
                }

                preRollRing_[static_cast<size_t>(ringWriteIdx_)] = sample;
                if (captureChannels_ == 2)
                    preRollRingRight_[static_cast<size_t>(ringWriteIdx_)] = sampleR;
                ringWriteIdx_ = (ringWriteIdx_ + 1) % preRollCapacity_;
                if (ringFilled_ < preRollCapacity_)
                    ++ringFilled_;
            }
            return;
        }

        const int pos      = pos_.load(std::memory_order_acquire);
        const int playBase = pos - preRollCopied_.load(std::memory_order_acquire);
        if (playBase >= 0 && playBase < static_cast<int>(playback_.size()) && outputChannelData != nullptr && outChannelIndex_ < numOutputChannels && outputChannelData[outChannelIndex_] != nullptr)
        {
            const int toPlay = std::min(numSamples, static_cast<int>(playback_.size()) - playBase);
            std::copy_n(playback_.data() + playBase, toPlay, outputChannelData[outChannelIndex_]);
        }

        if (pos < targetCaptureSamples_)
        {
            const int toRec = std::min(numSamples, targetCaptureSamples_ - pos);
            if (inPtr != nullptr)
            {
                std::copy_n(inPtr, toRec, captured_.data() + pos);
                if (captureChannels_ == 2 && inRightPtr != nullptr)
                    std::copy_n(inRightPtr, toRec, capturedRight_.data() + pos);
            }
            const int nextPos = pos + toRec;
            pos_.store(nextPos, std::memory_order_release);
            if (nextPos >= targetCaptureSamples_)
                doneEvent_.signal();
        }
        else
        {
            doneEvent_.signal();
        }
    }

    void audioDeviceAboutToStart(juce::AudioIODevice*) override {}
    void audioDeviceStopped() override {}

    bool waitUntilDone(int timeoutMs) { return doneEvent_.wait(timeoutMs); }
    bool isTriggered() const noexcept { return triggered_.load(std::memory_order_acquire); }
    int getPreRollCopied() const noexcept { return preRollCopied_.load(std::memory_order_acquire); }
    int getCapturedCount() const noexcept { return std::min(pos_.load(std::memory_order_acquire), targetCaptureSamples_); }
    const std::vector<float>& getCaptured() const noexcept { return captured_; }
    const std::vector<float>& getCapturedRight() const noexcept { return capturedRight_; }

private:
    std::vector<float> playback_;
    int outChannelIndex_;
    int targetCaptureSamples_;
    int inChannelIndex_;
    int captureChannels_{1};
    bool waitForSignal_{false};
    float triggerLinearThreshold_{0.0f};
    int preRollCapacity_{1};
    int ringWriteIdx_{0};
    int ringFilled_{0};
    std::vector<float> captured_;
    std::vector<float> capturedRight_;
    std::vector<float> preRollRing_;
    std::vector<float> preRollRingRight_;
    std::atomic<bool> triggered_{true};
    std::atomic<int> preRollCopied_{0};
    std::atomic<int> pos_{0};
    juce::WaitableEvent doneEvent_;
};

std::filesystem::path resolveLoopbackProfilePath(const std::string& profileId, const std::string& profileOut)
{
    if (!profileOut.empty())
        return std::filesystem::path(profileOut);
    if (!profileId.empty())
        return std::filesystem::path(".abdaudiolab_profiles") / ("loopback_" + profileId + ".json");
    return {};
}

json openDuplexDeviceForCli(juce::AudioDeviceManager& dm,
                            const std::string& inSel,
                            const std::string& outSel,
                            const std::string& driverType,
                            int inChOneBased,
                            int outChOneBased,
                            double sampleRate,
                            std::string& outError,
                            int captureChannels = 1)
{
    std::string inDrv  = driverType, inName;
    std::string outDrv = driverType, outName;
    if (!inSel.empty() && !resolveAudioDeviceSelector(dm, inSel, driverType, true, inDrv, inName))
    {
        outError = "Input audio device not found: " + inSel;
        return {};
    }
    if (!outSel.empty() && !resolveAudioDeviceSelector(dm, outSel, driverType, false, outDrv, outName))
    {
        outError = "Output audio device not found: " + outSel;
        return {};
    }

    const std::string effDrv = !inDrv.empty() ? inDrv : outDrv;
    if (!effDrv.empty())
        dm.setCurrentAudioDeviceType(juce::String(effDrv), true);

    juce::String initErr;
    const int reqIn  = std::max(1, inChOneBased + (std::clamp(captureChannels, 1, 2) - 1));
    const int reqOut = std::max(1, outChOneBased);
    if (inSel.empty() && outSel.empty())
    {
        initErr = dm.initialiseWithDefaultDevices(reqIn, reqOut);
    }
    else
    {
        initErr = dm.initialise(reqIn, reqOut, nullptr, true);
        if (initErr.isEmpty())
        {
            auto setup = dm.getAudioDeviceSetup();
            if (!inName.empty())
                setup.inputDeviceName = juce::String(inName);
            if (!outName.empty())
                setup.outputDeviceName = juce::String(outName);
            setup.sampleRate = sampleRate;
            setup.inputChannels.setRange(0, reqIn, true);
            setup.outputChannels.setRange(0, reqOut, true);
            initErr = dm.setAudioDeviceSetup(setup, true);
        }
    }

    auto* dev = dm.getCurrentAudioDevice();
    if (initErr.isNotEmpty() || dev == nullptr)
    {
        outError = initErr.isNotEmpty() ? initErr.toStdString() : "Failed to open duplex audio device";
        return {};
    }
    return json{
        {"deviceName", dev->getName().toStdString()},
        {"driverType", dev->getTypeName().toStdString()},
        {"sampleRate", dev->getCurrentSampleRate() > 0.0 ? dev->getCurrentSampleRate() : sampleRate}};
}

json runCalibrateLoopback(const std::string& inSel,
                          const std::string& outSel,
                          const std::string& driverType,
                          int inChOneBased,
                          int outChOneBased,
                          double sampleRate,
                          const std::string& profileId,
                          const std::string& profileOut)
{
    juce::AudioDeviceManager dm;
    std::string openErr;
    const json devInfo = openDuplexDeviceForCli(dm, inSel, outSel, driverType, inChOneBased, outChOneBased, sampleRate, openErr);
    if (!openErr.empty())
        return json{{"valid", false}, {"error", openErr}};

    const double actualSr  = devInfo.at("sampleRate").get<double>();
    const int leadSilence  = static_cast<int>(std::llround(0.10 * actualSr));
    const int sweepSamples = static_cast<int>(std::llround(0.30 * actualSr));
    const int tailSilence  = static_cast<int>(std::llround(0.25 * actualSr));
    const int totalSamples = leadSilence + sweepSamples + tailSilence;

    std::vector<float> stim(static_cast<size_t>(totalSamples), 0.0f);
    const double f0 = 100.0;
    const double f1 = 8000.0;
    const double T  = static_cast<double>(sweepSamples) / actualSr;
    const double k  = std::log(f1 / f0);
    for (int i = 0; i < sweepSamples; ++i)
    {
        const double t                             = static_cast<double>(i) / actualSr;
        const double phase                         = 2.0 * juce::MathConstants<double>::pi * f0 * T / k * (std::exp(k * t / T) - 1.0);
        const double win                           = 0.5 * (1.0 - std::cos(2.0 * juce::MathConstants<double>::pi * i / std::max(1, sweepSamples - 1)));
        stim[static_cast<size_t>(leadSilence + i)] = static_cast<float>(0.25 * win * std::sin(phase));
    }

    DuplexAudioCallback cb(stim, outChOneBased - 1, totalSamples, inChOneBased - 1);
    dm.addAudioCallback(&cb);
    const bool finished = cb.waitUntilDone(4000);
    dm.removeAudioCallback(&cb);
    dm.closeAudioDevice();

    const int n = cb.getCapturedCount();
    if (!finished || n < leadSilence + sweepSamples)
        return json{{"valid", false}, {"deviceName", devInfo.at("deviceName")}, {"error", "Loopback capture timed out"}};

    const auto& cap = cb.getCaptured();
    double nfSumSq  = 0.0;
    for (int i = 0; i < leadSilence; ++i)
        nfSumSq += static_cast<double>(cap[static_cast<size_t>(i)]) * cap[static_cast<size_t>(i)];
    const double noiseRms  = std::sqrt(nfSumSq / std::max(1, leadSilence));
    const double noiseDbfs = (noiseRms > 1e-12) ? (20.0 * std::log10(noiseRms)) : -144.0;

    double peakAbs = 0.0, sumSq = 0.0;
    for (int i = 0; i < n; ++i)
    {
        const double v = static_cast<double>(cap[static_cast<size_t>(i)]);
        peakAbs        = std::max(peakAbs, std::abs(v));
        sumSq += v * v;
    }
    const double peakDbfs = (peakAbs > 1e-12) ? (20.0 * std::log10(peakAbs)) : -144.0;
    const double rmsDbfs  = (std::sqrt(sumSq / n) > 1e-12) ? (20.0 * std::log10(std::sqrt(sumSq / n))) : -144.0;

    // Cross-correlation lag estimation (0 .. 150 ms)
    const int maxLag  = std::min(tailSilence - 1, static_cast<int>(std::llround(0.15 * actualSr)));
    double bestCorr   = -1.0;
    int bestLag       = 0;
    double stimNormSq = 0.0;
    for (int i = leadSilence; i < leadSilence + sweepSamples; ++i)
        stimNormSq += static_cast<double>(stim[static_cast<size_t>(i)]) * stim[static_cast<size_t>(i)];

    for (int lag = 0; lag <= maxLag; ++lag)
    {
        double dot = 0.0, capNormSq = 0.0;
        for (int i = leadSilence; i < leadSilence + sweepSamples; ++i)
        {
            const double s = stim[static_cast<size_t>(i)];
            const double c = cap[static_cast<size_t>(i + lag)];
            dot += s * c;
            capNormSq += c * c;
        }
        const double denom = std::sqrt(stimNormSq * capNormSq);
        const double corr  = (denom > 1e-12) ? (dot / denom) : 0.0;
        if (corr > bestCorr)
        {
            bestCorr = corr;
            bestLag  = lag;
        }
    }

    const double latencyMs            = (static_cast<double>(bestLag) / actualSr) * 1000.0;
    const bool directMonitoring       = (bestCorr > 0.70 && latencyMs < 0.75);
    const bool loopbackSignalDetected = (bestCorr > 0.35 && peakDbfs > -55.0);

    json result = {
        {"valid", loopbackSignalDetected},
        {"deviceName", devInfo.at("deviceName")},
        {"driverType", devInfo.at("driverType")},
        {"sampleRate", actualSr},
        {"inputChannel", inChOneBased},
        {"outputChannel", outChOneBased},
        {"latencySamples", bestLag},
        {"latencyMs", latencyMs},
        {"correlation", bestCorr},
        {"noiseFloorDbfs", noiseDbfs},
        {"peakDbfs", peakDbfs},
        {"rmsDbfs", rmsDbfs},
        {"directMonitoringSuspected", directMonitoring}};

    const auto profPath = resolveLoopbackProfilePath(profileId, profileOut);
    if (!profPath.empty() && loopbackSignalDetected)
    {
        std::error_code ec;
        if (profPath.has_parent_path())
            std::filesystem::create_directories(profPath.parent_path(), ec);
        std::ofstream ofs(profPath, std::ios::out | std::ios::trunc);
        if (ofs.is_open())
        {
            ofs << result.dump(2) << "\n";
            result["profilePath"] = profPath.string();
        }
    }
    return result;
}

struct MidiNrpnSpec
{
    int msb{0};
    int lsb{0};
    int value{0};
};

struct MidiTimedEventSpec
{
    double tSec{0.0};
    std::string type;
    int a{0};
    int b{0};
};

struct MidiSetupSpec
{
    int programChange{-1};
    std::vector<std::pair<int, int>> ccValues;
    std::vector<MidiNrpnSpec> nrpnValues;
    std::vector<MidiTimedEventSpec> timedEvents;
    int settleMs{20};
    std::string contractPath;
};

void sendMidiSetupToDevice(juce::MidiOutput& midiOut, int ch, const MidiSetupSpec& spec)
{
    const int effCh = std::clamp(ch, 1, 16);
    if (spec.programChange >= 0 && spec.programChange <= 127)
    {
        midiOut.sendMessageNow(juce::MidiMessage::programChange(effCh, spec.programChange));
        if (!spec.ccValues.empty() || !spec.nrpnValues.empty())
            std::this_thread::sleep_for(std::chrono::milliseconds(std::clamp(std::max(120, spec.settleMs), 0, 5000)));
    }
    size_t sent = 0;
    for (const auto& [cc, val] : spec.ccValues)
    {
        midiOut.sendMessageNow(juce::MidiMessage::controllerEvent(effCh, std::clamp(cc, 0, 127), std::clamp(val, 0, 127)));
        ++sent;
        if (spec.ccValues.size() > 8 && (sent % 4 == 0))
            std::this_thread::sleep_for(std::chrono::milliseconds(1));
    }
    for (const auto& n : spec.nrpnValues)
    {
        const int v14 = std::clamp(n.value, 0, 16383);
        midiOut.sendMessageNow(juce::MidiMessage::controllerEvent(effCh, 99, std::clamp(n.msb, 0, 127)));
        midiOut.sendMessageNow(juce::MidiMessage::controllerEvent(effCh, 98, std::clamp(n.lsb, 0, 127)));
        midiOut.sendMessageNow(juce::MidiMessage::controllerEvent(effCh, 6, (v14 >> 7) & 0x7F));
        midiOut.sendMessageNow(juce::MidiMessage::controllerEvent(effCh, 38, v14 & 0x7F));
    }
    if (spec.programChange >= 0 || !spec.ccValues.empty() || !spec.nrpnValues.empty())
    {
        const int settle = std::clamp(spec.settleMs, 0, 5000);
        if (settle > 0)
            std::this_thread::sleep_for(std::chrono::milliseconds(settle));
    }
}

json runRecordCapture(const std::string& inSel,
                      const std::string& outSel,
                      const std::string& driverType,
                      int inChOneBased,
                      int outChOneBased,
                      const std::string& midiOutSel,
                      int midiChannel,
                      int midiNote,
                      int velocity,
                      double noteOffSec,
                      const std::string& stimulusSpec,
                      double durSec,
                      double sampleRate,
                      int latencySamplesOverride,
                      const std::string& profileId,
                      const std::string& profileOut,
                      int bits,
                      bool skipPreflight,
                      bool forcePreflight,
                      const MidiSetupSpec& midiSetup,
                      const std::string& outWavPath,
                      bool waitForSignal        = false,
                      double triggerThresholdDb = -45.0,
                      double triggerTimeoutSec  = 15.0,
                      int captureChannels       = 1)
{
    if (outWavPath.empty())
        return json{{"valid", false}, {"error", "Missing required --out <capture.wav>"}};

    const int effChannels = std::clamp(captureChannels, 1, 2);

    int latencySamples = std::max(0, latencySamplesOverride);
    if (latencySamplesOverride < 0 && (!profileId.empty() || !profileOut.empty()))
    {
        const auto profPath = resolveLoopbackProfilePath(profileId, profileOut);
        std::ifstream ifs(profPath);
        if (ifs.is_open())
        {
            try
            {
                json prof;
                ifs >> prof;
                latencySamples = std::max(0, prof.value("latencySamples", 0));
            }
            catch (...)
            {}
        }
    }

    juce::AudioDeviceManager dm;
    std::string openErr;
    const json devInfo = openDuplexDeviceForCli(dm, inSel, outSel, driverType, inChOneBased, outChOneBased, sampleRate, openErr, effChannels);
    if (!openErr.empty())
        return json{{"valid", false}, {"error", openErr}};

    const double actualSr = devInfo.at("sampleRate").get<double>();

    // Optional MIDI Out resolution
    std::unique_ptr<juce::MidiOutput> midiOut;
    std::string midiOutName;
    if (!midiOutSel.empty())
    {
        juce::MidiDeviceInfo midiInfo;
        if (!resolveMidiOutputSelector(midiOutSel, midiInfo))
        {
            dm.closeAudioDevice();
            return json{{"valid", false}, {"error", "MIDI output port not found: " + midiOutSel}};
        }
        midiOut = juce::MidiOutput::openDevice(midiInfo.identifier);
        if (!midiOut)
        {
            dm.closeAudioDevice();
            return json{{"valid", false}, {"error", "Failed to open MIDI output port: " + midiInfo.name.toStdString()}};
        }
        midiOutName = midiInfo.name.toStdString();
    }

    // Build playback stimulus if requested
    std::vector<float> playback;
    const bool hasAudioStim = (!stimulusSpec.empty() && stimulusSpec != "silence" && stimulusSpec != "none");
    if (hasAudioStim)
    {
        if (stimulusSpec.rfind("wav:", 0) == 0)
        {
            const auto wav = loadWavFile(stimulusSpec.substr(4));
            if (!wav.valid)
            {
                dm.closeAudioDevice();
                return json{{"valid", false}, {"error", wav.error}};
            }
            playback = wav.mono;
        }
        else
        {
            const int nStim = std::max(64, static_cast<int>(std::llround(durSec * actualSr)));
            if (stimulusSpec == "sine")
            {
                playback.resize(static_cast<size_t>(nStim));
                for (int i = 0; i < nStim; ++i)
                    playback[static_cast<size_t>(i)] = static_cast<float>(0.5 * std::sin(2.0 * juce::MathConstants<double>::pi * 1000.0 * i / actualSr));
            }
            else
            {
                using ST = abdaudiolab::audio::StimulusType;
                ST st    = ST::LogFarinaSweep;
                if (stimulusSpec == "white_noise")
                    st = ST::WhiteNoise;
                else if (stimulusSpec == "pink_noise")
                    st = ST::PinkNoise;
                abdaudiolab::audio::LabStimulusGenerator gen;
                gen.prepare(actualSr);
                gen.setStimulus(st, durSec, 20.0f, static_cast<float>(std::min(20000.0, actualSr * 0.45)));
                playback.resize(static_cast<size_t>(nStim), 0.0f);
                gen.processBlock(playback.data(), nStim);
                for (float& s : playback)
                    s *= 0.5f;
            }
        }
    }

    // Preflight Ping Probe when audio stimulus loop is active (or explicitly requested)
    json preflightJson;
    if ((hasAudioStim && !skipPreflight) || forcePreflight)
    {
        const auto pingStim = abdaudiolab::math::PreflightPingProbe::generateStimulus(actualSr, 0.6f, 1000.0f, -12.0f);
        DuplexAudioCallback pingCb(pingStim, outChOneBased - 1, static_cast<int>(pingStim.size()), inChOneBased - 1);
        dm.addAudioCallback(&pingCb);
        pingCb.waitUntilDone(2500);
        dm.removeAudioCallback(&pingCb);
        const auto pm = abdaudiolab::math::PreflightPingProbe::analyzeResponse(
            pingCb.getCaptured().data(), pingCb.getCapturedCount(), actualSr, 1000.0f);
        preflightJson = json{
            {"peakDbfs", pm.peakDbfs},
            {"rmsDbfs", pm.rmsDbfs},
            {"humEnergyRatioDbc", pm.humEnergyRatioDbc},
            {"diagnosticMessage", pm.diagnosticMessage}};
        if (pm.status == abdaudiolab::math::PreflightStatus::Fail_NoSignal || pm.status == abdaudiolab::math::PreflightStatus::Fail_Clipping)
        {
            dm.closeAudioDevice();
            return json{
                {"valid", false},
                {"error", "PreflightPingProbe aborted capture: " + pm.diagnosticMessage},
                {"preflight", preflightJson}};
        }
    }

    // Send MIDI setup BEFORE arming audio callback so settleMs elapses before t=0 of WAV
    int effMidiCh = midiChannel;
    if (midiOut)
    {
        MidiSetupSpec effSetup = midiSetup;
        if (!effSetup.contractPath.empty())
        {
            std::ifstream cIfs(effSetup.contractPath);
            if (cIfs.is_open())
            {
                try
                {
                    json cDoc;
                    cIfs >> cDoc;
                    if (cDoc.contains("midiChannel") && cDoc["midiChannel"].is_number_integer())
                        effMidiCh = std::clamp(cDoc["midiChannel"].get<int>(), 1, 16);
                    if (effSetup.programChange < 0 && cDoc.contains("initProgram") && cDoc["initProgram"].is_number_integer())
                        effSetup.programChange = cDoc["initProgram"].get<int>();
                }
                catch (...)
                {}
            }
        }
        sendMidiSetupToDevice(*midiOut, effMidiCh, effSetup);
    }

    const int desiredSamples = std::max(64, static_cast<int>(std::llround(durSec * actualSr)));
    const int preRollSamples = waitForSignal ? std::clamp(static_cast<int>(std::llround(0.030 * actualSr)), 64, 4096) : 0;
    const float triggerLin   = waitForSignal
                                   ? static_cast<float>(std::pow(10.0, std::clamp(triggerThresholdDb, -90.0, -1.0) / 20.0))
                                   : 0.0f;
    const int startSkip      = waitForSignal ? 0 : latencySamples;
    const int totalCapture   = desiredSamples + startSkip + preRollSamples;
    DuplexAudioCallback recCb(playback, outChOneBased - 1, totalCapture, inChOneBased - 1, waitForSignal, triggerLin, preRollSamples, effChannels);
    dm.addAudioCallback(&recCb);

    std::vector<MidiTimedEventSpec> sortedTimed = midiSetup.timedEvents;
    std::sort(sortedTimed.begin(), sortedTimed.end(), [](const MidiTimedEventSpec& x, const MidiTimedEventSpec& y) {
        return x.tSec < y.tSec;
    });
    std::vector<int> activeNotes;
    const auto captureStart = std::chrono::steady_clock::now();

    if (midiOut && midiNote >= 0 && midiNote <= 127 && sortedTimed.empty())
    {
        const int ch = std::clamp(effMidiCh, 1, 16);
        midiOut->sendMessageNow(juce::MidiMessage::noteOn(ch, midiNote, static_cast<uint8_t>(std::clamp(velocity, 1, 127))));
        activeNotes.push_back(midiNote);
        if (noteOffSec > 0.0 && noteOffSec < durSec)
        {
            sortedTimed.push_back({noteOffSec, "noteOff", midiNote, 0});
        }
    }

    const int waitBudgetMs = waitForSignal
                                 ? static_cast<int>(std::llround(std::clamp(triggerTimeoutSec, 0.5, 300.0) * 1000.0))
                                 : 0;
    const int timeoutMs    = waitBudgetMs + static_cast<int>(std::llround((static_cast<double>(totalCapture) / actualSr) * 1000.0)) + 4000;
    bool finished          = false;
    if (midiOut && !sortedTimed.empty())
    {
        size_t nextEvIdx    = 0;
        const auto deadline = captureStart + std::chrono::milliseconds(timeoutMs);
        const int ch        = std::clamp(effMidiCh, 1, 16);
        while (!finished && std::chrono::steady_clock::now() < deadline)
        {
            const double elapsed = std::chrono::duration<double>(std::chrono::steady_clock::now() - captureStart).count();
            while (nextEvIdx < sortedTimed.size() && elapsed >= sortedTimed[nextEvIdx].tSec)
            {
                const auto& ev = sortedTimed[nextEvIdx++];
                if (ev.type == "noteOn")
                {
                    const int n = std::clamp(ev.a, 0, 127);
                    const int v = std::clamp(ev.b > 0 ? ev.b : 100, 1, 127);
                    midiOut->sendMessageNow(juce::MidiMessage::noteOn(ch, n, static_cast<uint8_t>(v)));
                    activeNotes.push_back(n);
                }
                else if (ev.type == "noteOff")
                {
                    const int n = std::clamp(ev.a, 0, 127);
                    midiOut->sendMessageNow(juce::MidiMessage::noteOff(ch, n));
                }
                else if (ev.type == "cc")
                {
                    midiOut->sendMessageNow(juce::MidiMessage::controllerEvent(ch, std::clamp(ev.a, 0, 127), std::clamp(ev.b, 0, 127)));
                }
                else if (ev.type == "pitchBend")
                {
                    midiOut->sendMessageNow(juce::MidiMessage::pitchWheel(ch, std::clamp(ev.a, 0, 16383)));
                }
                else if (ev.type == "programChange")
                {
                    midiOut->sendMessageNow(juce::MidiMessage::programChange(ch, std::clamp(ev.a, 0, 127)));
                }
            }
            finished = recCb.waitUntilDone(5);
        }
    }
    else
    {
        finished = recCb.waitUntilDone(timeoutMs);
    }

    if (midiOut && (!activeNotes.empty() || (midiNote >= 0 && midiNote <= 127)))
    {
        const int ch = std::clamp(effMidiCh, 1, 16);
        for (int n : activeNotes)
            midiOut->sendMessageNow(juce::MidiMessage::noteOff(ch, n));
        if (midiNote >= 0 && midiNote <= 127)
            midiOut->sendMessageNow(juce::MidiMessage::noteOff(ch, midiNote));
        midiOut->sendMessageNow(juce::MidiMessage::allNotesOff(ch));
    }
    dm.removeAudioCallback(&recCb);
    dm.closeAudioDevice();

    if (waitForSignal && !recCb.isTriggered())
        return json{{"valid", false}, {"error", "Audio signal trigger timed out before threshold was reached"}, {"triggerTimedOut", true}};

    const int capturedN    = recCb.getCapturedCount();
    const int effectivePre = waitForSignal ? recCb.getPreRollCopied() : 0;
    if (!finished || capturedN <= startSkip + 32)
        return json{{"valid", false}, {"error", "Hardware audio capture timed out or returned insufficient samples"}};

    const int finalSamples = std::min(desiredSamples + effectivePre, capturedN - startSkip);
    juce::AudioBuffer<float> outBuf(effChannels, finalSamples);
    std::copy_n(recCb.getCaptured().data() + startSkip, finalSamples, outBuf.getWritePointer(0));
    if (effChannels == 2)
        std::copy_n(recCb.getCapturedRight().data() + startSkip, finalSamples, outBuf.getWritePointer(1));

    double peakLeft = 0.0, sumSqLeft = 0.0;
    double peakRight = 0.0, sumSqRight = 0.0;
    const float* ptrL = outBuf.getReadPointer(0);
    const float* ptrR = (effChannels == 2) ? outBuf.getReadPointer(1) : ptrL;
    for (int i = 0; i < finalSamples; ++i)
    {
        const double l = static_cast<double>(ptrL[i]);
        const double r = static_cast<double>(ptrR[i]);
        peakLeft       = std::max(peakLeft, std::abs(l));
        peakRight      = std::max(peakRight, std::abs(r));
        sumSqLeft += l * l;
        sumSqRight += r * r;
    }
    const double peakAbs       = std::max(peakLeft, peakRight);
    const double peakLeftDbfs  = (peakLeft > 1e-12) ? (20.0 * std::log10(peakLeft)) : -144.0;
    const double peakRightDbfs = (peakRight > 1e-12) ? (20.0 * std::log10(peakRight)) : -144.0;
    const double rmsLeftDbfs   = (std::sqrt(sumSqLeft / finalSamples) > 1e-12) ? (20.0 * std::log10(std::sqrt(sumSqLeft / finalSamples))) : -144.0;
    const double rmsRightDbfs  = (std::sqrt(sumSqRight / finalSamples) > 1e-12) ? (20.0 * std::log10(std::sqrt(sumSqRight / finalSamples))) : -144.0;
    const double meanSq        = 0.5 * (sumSqLeft + sumSqRight) / finalSamples;
    const double peakDbfs      = (peakAbs > 1e-12) ? (20.0 * std::log10(peakAbs)) : -144.0;
    const double rmsDbfs       = (std::sqrt(meanSq) > 1e-12) ? (20.0 * std::log10(std::sqrt(meanSq))) : -144.0;
    const bool hasClip         = (peakDbfs >= -0.5);
    const bool isSilent        = (rmsDbfs <= -90.0);

    const juce::File outFile(outWavPath);
    if (outFile.getParentDirectory() != juce::File())
        outFile.getParentDirectory().createDirectory();

    juce::WavAudioFormat wavFormat;
    std::unique_ptr<juce::FileOutputStream> fos(outFile.createOutputStream());
    if (!fos || !fos->openedOk())
        return json{{"valid", false}, {"error", "Unable to create capture WAV: " + outWavPath}};
    fos->setPosition(0);
    fos->truncate();

    const int bitDepth = (bits == 24) ? 24 : 32;
    std::unique_ptr<juce::AudioFormatWriter> writer(
        wavFormat.createWriterFor(fos.get(), actualSr, static_cast<unsigned int>(effChannels), bitDepth, {}, 0));
    if (!writer)
        return json{{"valid", false}, {"error", "Failed to initialize WAV writer: " + outWavPath}};
    fos.release();
    if (!writer->writeFromAudioSampleBuffer(outBuf, 0, finalSamples))
        return json{{"valid", false}, {"error", "Failed writing captured audio samples: " + outWavPath}};

    double detectedF0Hz  = 0.0;
    int detectedMidiNote = -1;
    if (midiNote < 0 && !isSilent && finalSamples >= 256)
    {
        const int pitchSamples = std::min(finalSamples, static_cast<int>(actualSr * 2.0));
        std::vector<float> pitchSlice(static_cast<size_t>(pitchSamples));
        for (int i = 0; i < pitchSamples; ++i)
            pitchSlice[static_cast<size_t>(i)] = 0.5f * (ptrL[i] + ptrR[i]);
        bool isOscTmp = false;
        double pkTmp = 0.0, rmsTmp = 0.0, thdTmp = 0.0, zcTmp = 0.0, nsdfTmp = 0.0, confTmp = 0.0;
        std::string statusTmp;
        const double estHz = estimateSignalFundamentalFromSlice(
            pitchSlice, actualSr, 0.0, isOscTmp, pkTmp, rmsTmp, thdTmp, zcTmp, nsdfTmp, confTmp, statusTmp);
        if (estHz > 15.0)
        {
            detectedF0Hz     = estHz;
            detectedMidiNote = std::clamp(static_cast<int>(std::llround(69.0 + 12.0 * std::log2(estHz / 440.0))), 0, 127);
        }
    }

    const std::string metaPath = outWavPath + ".meta.json";
    json res                   = {
        {"valid", !hasClip},
        {"outWav", outWavPath},
        {"metaJson", metaPath},
        {"deviceName", devInfo.at("deviceName")},
        {"driverType", devInfo.at("driverType")},
        {"sampleRate", actualSr},
        {"bitsPerSample", bitDepth},
        {"channels", effChannels},
        {"inputChannel", inChOneBased},
        {"outputChannel", outChOneBased},
        {"midiOutName", midiOutName},
        {"midiChannel", effMidiCh},
        {"midiNote", midiNote},
        {"stimulus", stimulusSpec.empty() ? "silence" : stimulusSpec},
        {"latencyCompensatedSamples", startSkip},
        {"numSamples", finalSamples},
        {"durationSec", static_cast<double>(finalSamples) / actualSr},
        {"peakDbfs", peakDbfs},
        {"rmsDbfs", rmsDbfs},
        {"peakLeftDbfs", peakLeftDbfs},
        {"peakRightDbfs", peakRightDbfs},
        {"rmsLeftDbfs", rmsLeftDbfs},
        {"rmsRightDbfs", rmsRightDbfs},
        {"hasClipping", hasClip},
        {"isSilent", isSilent},
        {"detectedF0Hz", detectedF0Hz},
        {"detectedMidiNote", detectedMidiNote}};
    if (waitForSignal)
    {
        res["waitForSignal"]      = true;
        res["triggered"]          = recCb.isTriggered();
        res["preRollSamples"]     = effectivePre;
        res["triggerThresholdDb"] = triggerThresholdDb;
    }
    if (!preflightJson.is_null())
        res["preflight"] = preflightJson;

    std::ofstream metaOfs(metaPath, std::ios::out | std::ios::trunc);
    if (metaOfs.is_open())
        metaOfs << res.dump(2) << "\n";

    return res;
}

bool normalizeCampaignRecipeToTakes(const json& recipe,
                                    const json* contractDoc,
                                    json& outTakes,
                                    std::string& outError)
{
    if (!recipe.is_object())
    {
        outError = "Campaign recipe must be a JSON object";
        return false;
    }

    if (recipe.contains("takes") && recipe["takes"].is_array() && !recipe["takes"].empty())
    {
        outTakes = recipe["takes"];
        return true;
    }

    const bool isMeasurementRecipe =
        (recipe.value("kind", std::string()) == "abd.measurement-recipe") || (recipe.contains("measurement") && recipe["measurement"].is_object() && recipe["measurement"].contains("points") && recipe["measurement"]["points"].is_array());

    if (!isMeasurementRecipe)
    {
        outError = "Campaign recipe must be a JSON object with a non-empty 'takes' array or 'abd.measurement-recipe' points";
        return false;
    }

    const auto& meas   = recipe.at("measurement");
    const auto& points = meas.at("points");
    if (points.empty())
    {
        outError = "Measurement recipe 'measurement.points' array is empty";
        return false;
    }

    bool requiresMidi = false;
    if (recipe.contains("targetConstraints") && recipe["targetConstraints"].is_object() && recipe["targetConstraints"].contains("requiredCapabilities") && recipe["targetConstraints"]["requiredCapabilities"].is_array())
    {
        for (const auto& cap : recipe["targetConstraints"]["requiredCapabilities"])
        {
            if (cap.is_string() && cap.get<std::string>() == "MidiInput")
                requiresMidi = true;
        }
    }

    bool isManualContract = false;
    if (contractDoc != nullptr && contractDoc->is_object())
    {
        const std::string devType = contractDoc->value("deviceType", std::string());
        if (devType == "ANALOGUE_PEDAL" || devType == "MANUAL_PROMPT" || devType == "MANUAL_EURORACK")
            isManualContract = true;
    }

    int exMidiNote      = -1;
    int exVelocity      = 100;
    double exNoteOffSec = 0.5;
    if (recipe.contains("excitation") && recipe["excitation"].is_object() && recipe["excitation"].contains("notes") && recipe["excitation"]["notes"].is_array() && !recipe["excitation"]["notes"].empty() && recipe["excitation"]["notes"][0].is_object())
    {
        const auto& n0 = recipe["excitation"]["notes"][0];
        if (requiresMidi && !isManualContract)
        {
            exMidiNote   = n0.value("midiNote", 60);
            exVelocity   = std::clamp(static_cast<int>(std::llround(n0.value("velocity", 0.8) * 127.0)), 1, 127);
            exNoteOffSec = std::max(0.05, n0.value("gateMs", 500.0) / 1000.0);
        }
    }

    outTakes = json::array();
    for (size_t idx = 0; idx < points.size(); ++idx)
    {
        const auto& pt = points[idx];
        if (!pt.is_object())
            continue;

        const std::string param = pt.value("parameter", "control_" + std::to_string(idx + 1));
        const double normVal    = std::clamp(pt.value("normalizedValue", 0.5), 0.0, 1.0);
        const long long pct     = std::llround(normVal * 100.0);

        std::string safeParam;
        for (char c : param)
        {
            if (std::isalnum(static_cast<unsigned char>(c)) || c == '_')
                safeParam.push_back(c);
            else
                safeParam.push_back('_');
        }

        std::string inferredMode = "self_osc";
        if (param.rfind("env.", 0) == 0)
            inferredMode = "envelope";
        else if (param.rfind("filter.", 0) == 0 || param.rfind("vcf.", 0) == 0)
            inferredMode = "filter";
        else if (param.rfind("dist.", 0) == 0 || param.rfind("waveshaper.", 0) == 0 || param.rfind("dut.", 0) == 0)
            inferredMode = "nonlinearity";

        const std::string defaultStim = (!requiresMidi || isManualContract)
                                            ? ((inferredMode == "filter") ? "farina_sweep" : "farina_sweep")
                                            : "silence";
        const std::string stim        = pt.value("stimulus", defaultStim);
        const std::string instr       = pt.value("manualInstruction",
                                                 "Ajusta '" + param + "' al " + std::to_string(pct) + "%");

        json take = {
            {"id", "take_" + std::to_string(idx + 1) + "_" + safeParam + "_" + std::to_string(pct)},
            {"mode", pt.value("mode", inferredMode)},
            {"stimulus", stim},
            {"manualInstruction", instr},
            {"parameter", param},
            {"normalizedValue", normVal}};
        if (pt.contains("midiNote"))
            take["midiNote"] = pt["midiNote"];
        else if (exMidiNote >= 0)
            take["midiNote"] = exMidiNote;
        if (pt.contains("velocity"))
            take["velocity"] = pt["velocity"];
        else if (exMidiNote >= 0)
            take["velocity"] = exVelocity;
        if (exMidiNote >= 0)
            take["noteOffSec"] = exNoteOffSec;

        outTakes.push_back(std::move(take));
    }

    if (outTakes.empty())
    {
        outError = "No valid measurement points found in recipe";
        return false;
    }
    return true;
}

void printInteractiveContractGuide(const json& contractDoc, std::ostream& out)
{
    if (!contractDoc.is_object())
        return;

    out << "\n======================================================================\n";
    out << " CAMPANA MANUAL ASISTIDA: " << contractDoc.value("displayName", contractDoc.value("id", std::string("Hardware")))
        << " (" << contractDoc.value("deviceType", std::string("MANUAL")) << ")\n";
    out << "======================================================================\n";

    if (contractDoc.contains("routingGuide") && contractDoc["routingGuide"].is_object())
    {
        const auto& rg = contractDoc["routingGuide"];
        out << "[CONEXION Y RUTEO]\n";
        if (rg.contains("stimulusOutput") && rg["stimulusOutput"].is_string())
            out << "  Salida estimulo : " << rg["stimulusOutput"].get<std::string>() << "\n";
        if (rg.contains("responseInput") && rg["responseInput"].is_string())
            out << "  Entrada retorno : " << rg["responseInput"].get<std::string>() << "\n";
        if (rg.contains("notes") && rg["notes"].is_string())
            out << "  Nota            : " << rg["notes"].get<std::string>() << "\n";
        if (rg.contains("steps") && rg["steps"].is_array())
        {
            out << "  Pasos previos:\n";
            for (size_t i = 0; i < rg["steps"].size(); ++i)
            {
                if (rg["steps"][i].is_string())
                    out << "   " << (i + 1) << ". " << rg["steps"][i].get<std::string>() << "\n";
            }
        }
    }

    if (contractDoc.contains("lifecycle") && contractDoc["lifecycle"].is_object() && contractDoc["lifecycle"].contains("preSessionSetup") && contractDoc["lifecycle"]["preSessionSetup"].is_array())
    {
        const auto& setup = contractDoc["lifecycle"]["preSessionSetup"];
        if (!setup.empty())
        {
            out << "[AJUSTE INICIAL DE CONTROLES]\n";
            for (const auto& step : setup)
            {
                if (step.is_object() && step.contains("description") && step["description"].is_string())
                    out << "  - " << step["description"].get<std::string>() << "\n";
            }
        }
    }
}

json runCaptureCampaign(const std::string& recipePath,
                        const std::string& outDir,
                        bool interactive                   = false,
                        const std::string& cliContractPath = {},
                        const std::string& cliDevice       = {},
                        const std::string& cliOutDevice    = {},
                        int cliInCh                        = 0,
                        int cliOutCh                       = 0,
                        const std::string& cliProfile      = {},
                        bool cliWaitForSignal              = false,
                        double cliTriggerThresholdDb       = -45.0,
                        double cliTriggerTimeoutSec        = 15.0,
                        std::istream* promptIn             = nullptr,
                        std::ostream* promptOut            = nullptr,
                        int cliChannels                    = 0,
                        bool cliResume                     = false,
                        int cliSettleMs                    = -1)
{
    if (recipePath.empty())
        return json{{"valid", false}, {"error", "Missing required --recipe <campaign.json>"}};
    if (outDir.empty())
        return json{{"valid", false}, {"error", "Missing required --out-dir <dir>"}};

    std::ifstream ifs(recipePath);
    if (!ifs.is_open())
        return json{{"valid", false}, {"error", "Unable to open campaign recipe: " + recipePath}};

    json recipe;
    try
    {
        ifs >> recipe;
    }
    catch (const std::exception& e)
    {
        return json{{"valid", false}, {"error", std::string("Invalid campaign JSON: ") + e.what()}};
    }

    const std::string defContract = !cliContractPath.empty()
                                        ? cliContractPath
                                        : recipe.value("contract", std::string());
    json contractDoc;
    bool hasContractDoc = false;
    if (!defContract.empty())
    {
        std::ifstream cIfs(defContract);
        if (cIfs.is_open())
        {
            try
            {
                cIfs >> contractDoc;
                hasContractDoc = contractDoc.is_object();
            }
            catch (...)
            {}
        }
    }

    json takesArray;
    std::string normErr;
    if (!normalizeCampaignRecipeToTakes(recipe, hasContractDoc ? &contractDoc : nullptr, takesArray, normErr))
        return json{{"valid", false}, {"error", normErr}};

    std::error_code ec;
    const std::filesystem::path outDirPath(outDir);
    std::filesystem::create_directories(outDirPath, ec);
    if (ec)
        return json{{"valid", false}, {"error", "Failed to create campaign output directory: " + ec.message()}};

    const std::string defDevice     = !cliDevice.empty() ? cliDevice : recipe.value("device", std::string());
    const std::string defOutDevice  = !cliOutDevice.empty() ? cliOutDevice : recipe.value("outDevice", std::string());
    const std::string defDriver     = recipe.value("driver", std::string());
    const int defInCh               = (cliInCh > 0) ? cliInCh : recipe.value("inCh", 1);
    const int defOutCh              = (cliOutCh > 0) ? cliOutCh : recipe.value("outCh", 1);
    const std::string defMidiOut    = recipe.value("midiOut", std::string());
    const int defMidiCh             = recipe.value("midiCh", 1);
    const std::string defProfile    = !cliProfile.empty() ? cliProfile : recipe.value("profile", std::string());
    const std::string defProfileOut = recipe.value("profileOut", std::string());
    const double defSr              = recipe.value("sr", 48000.0);
    const int defBits               = recipe.value("bits", 32);
    const double defDurSec          = recipe.value("durSec", 2.0);
    const double defNoteOffSec      = recipe.value("noteOffSec", 1.2);
    const bool defSkipPreflight     = recipe.value("skipPreflight", false);
    const int defLatencySamples     = recipe.value("latencySamples", -1);
    const int defChannels           = (cliChannels > 0) ? cliChannels : recipe.value("channels", 1);
    const int defSettleMs           = (cliSettleMs >= 0) ? cliSettleMs : recipe.value("settleMs", 20);
    const bool effResume            = cliResume || recipe.value("resume", false);

    if (interactive && promptOut != nullptr)
    {
        if (hasContractDoc)
            printInteractiveContractGuide(contractDoc, *promptOut);
        else
            *promptOut << "\n[CAMPANA MANUAL ASISTIDA] Receta: " << recipePath << "\n";
        *promptOut << "\nPulsa [ENTER] cuando el equipo este conectado y listo...\n"
                   << std::flush;
        if (promptIn != nullptr)
        {
            std::string line;
            std::getline(*promptIn, line);
        }
    }

    json takesResults = json::array();
    json manifestJobs = json::array();
    int errorCount    = 0;

    for (size_t idx = 0; idx < takesArray.size(); ++idx)
    {
        const auto& take = takesArray[idx];
        if (!take.is_object())
        {
            ++errorCount;
            takesResults.push_back(json{{"index", idx}, {"valid", false}, {"error", "Take entry must be an object"}});
            continue;
        }

        const std::string takeId = take.value("id", "take_" + std::to_string(idx + 1));
        const std::string wavOut = (outDirPath / (takeId + ".wav")).string();
        const int midiNote       = take.value("midiNote", -1);
        const int velocity       = take.value("velocity", 100);
        const double durSec      = take.value("durSec", defDurSec);
        const double noteOffSec  = take.value("noteOffSec", defNoteOffSec);
        const std::string stim   = take.value("stimulus", std::string("silence"));
        const bool takeWaitSig   = take.value("waitForSignal", cliWaitForSignal);
        const double takeTrigDb  = take.value("triggerThresholdDb", cliTriggerThresholdDb);
        const double takeTrigTo  = take.value("triggerTimeoutSec", cliTriggerTimeoutSec);
        const int takeChannels   = take.value("channels", defChannels);

        auto appendManifestJob = [&](const std::string& jobWav) {
            json job = {
                {"id", takeId},
                {"mode", take.value("mode", std::string("self_osc"))},
                {"wav", jobWav}};
            if (midiNote >= 0)
                job["midiNote"] = midiNote;
            if (take.contains("nominalHz"))
                job["nominalHz"] = take["nominalHz"];
            for (const char* k : {"group", "submode", "topology", "noteOnSec", "noteOffSec", "holdSec",
                                  "trimStartSec", "trimEndSec", "channel", "minFreqHz", "maxFreqHz",
                                  "refWav", "includeCurves", "startSec", "durSec"})
            {
                if (take.contains(k))
                    job[k] = take[k];
            }
            manifestJobs.push_back(std::move(job));
        };

        if (effResume)
        {
            const std::filesystem::path wavPathFs(wavOut);
            const std::filesystem::path metaPathFs(wavOut + ".meta.json");
            if (std::filesystem::exists(wavPathFs, ec) && std::filesystem::file_size(wavPathFs, ec) > 44 && std::filesystem::exists(metaPathFs, ec))
            {
                std::ifstream mIfs(metaPathFs);
                if (mIfs.is_open())
                {
                    try
                    {
                        json meta;
                        mIfs >> meta;
                        if (meta.is_object() && meta.value("valid", false) && !meta.value("isSilent", false))
                        {
                            meta["id"]      = takeId;
                            meta["resumed"] = true;
                            takesResults.push_back(std::move(meta));
                            appendManifestJob(wavOut);
                            continue;
                        }
                    }
                    catch (...)
                    {}
                }
            }
        }

        if (interactive && promptOut != nullptr)
        {
            const std::string instr = take.value("manualInstruction", std::string());
            *promptOut << "\n----------------------------------------------------------------------\n";
            *promptOut << "[TOMA " << (idx + 1) << "/" << takesArray.size() << "] " << takeId
                       << " | Estimulo: " << stim << "\n";
            if (!instr.empty())
                *promptOut << "  -> " << instr << "\n";
            if (takeWaitSig)
                *promptOut << "  Pulsa [ENTER] para armar la escucha (umbral " << takeTrigDb << " dBFS) y luego toca...\n"
                           << std::flush;
            else
                *promptOut << "  Pulsa [ENTER] para enviar estimulo y grabar...\n"
                           << std::flush;
            if (promptIn != nullptr)
            {
                std::string line;
                std::getline(*promptIn, line);
            }
        }

        MidiSetupSpec midiSetup;
        midiSetup.contractPath  = take.value("contract", defContract);
        midiSetup.programChange = take.value("midiPc", -1);
        midiSetup.settleMs      = take.value("settleMs", defSettleMs);
        if (take.contains("midiCc") && take["midiCc"].is_array())
        {
            for (const auto& ccObj : take["midiCc"])
            {
                if (ccObj.is_object() && ccObj.contains("cc") && ccObj.contains("value"))
                    midiSetup.ccValues.emplace_back(ccObj["cc"].get<int>(), ccObj["value"].get<int>());
            }
        }
        if (take.contains("midiNrpn") && take["midiNrpn"].is_array())
        {
            for (const auto& nrpnObj : take["midiNrpn"])
            {
                if (nrpnObj.is_object() && nrpnObj.contains("msb") && nrpnObj.contains("lsb") && nrpnObj.contains("value"))
                    midiSetup.nrpnValues.push_back({nrpnObj["msb"].get<int>(), nrpnObj["lsb"].get<int>(), nrpnObj["value"].get<int>()});
            }
        }
        if (take.contains("midiEvents") && take["midiEvents"].is_array())
        {
            for (const auto& evObj : take["midiEvents"])
            {
                if (!evObj.is_object())
                    continue;
                MidiTimedEventSpec ev;
                ev.tSec = evObj.value("tSec", 0.0);
                ev.type = evObj.value("type", std::string());
                if (ev.type == "noteOn" || ev.type == "noteOff")
                {
                    ev.a = evObj.value("note", 60);
                    ev.b = evObj.value("velocity", ev.type == "noteOn" ? 100 : 0);
                }
                else if (ev.type == "cc")
                {
                    ev.a = evObj.value("cc", 0);
                    ev.b = evObj.value("value", 0);
                }
                else if (ev.type == "pitchBend" || ev.type == "programChange")
                {
                    ev.a = evObj.value("value", evObj.value("program", 8192));
                }
                if (!ev.type.empty())
                    midiSetup.timedEvents.push_back(std::move(ev));
            }
        }

        json takeRes = runRecordCapture(
            take.value("device", defDevice),
            take.value("outDevice", defOutDevice),
            take.value("driver", defDriver),
            take.value("inCh", defInCh),
            take.value("outCh", defOutCh),
            take.value("midiOut", defMidiOut),
            take.value("midiCh", defMidiCh),
            midiNote,
            velocity,
            noteOffSec,
            stim,
            durSec,
            take.value("sr", defSr),
            take.value("latencySamples", defLatencySamples),
            take.value("profile", defProfile),
            take.value("profileOut", defProfileOut),
            take.value("bits", defBits),
            take.value("skipPreflight", defSkipPreflight),
            false,
            midiSetup,
            wavOut,
            takeWaitSig,
            takeTrigDb,
            takeTrigTo,
            takeChannels);
        takeRes["id"] = takeId;
        if (take.contains("manualInstruction"))
            takeRes["manualInstruction"] = take["manualInstruction"];
        if (!takeRes.value("valid", false) || takeRes.contains("error"))
            ++errorCount;
        takesResults.push_back(takeRes);

        appendManifestJob(wavOut);
    }

    const std::string manifestPath = (outDirPath / "manifest.json").string();
    json manifestDoc               = {
        {"schemaVersion", "1.2.0"},
        {"campaignRecipe", recipePath},
        {"jobs", std::move(manifestJobs)}};
    if (recipe.contains("anchorJobId"))
        manifestDoc["anchorJobId"] = recipe["anchorJobId"];
    if (recipe.value("probeIdentity", false))
    {
        const json devProbe = runDevicesList(true);
        if (devProbe.contains("midiIdentities"))
            manifestDoc["hardwareIdentities"] = devProbe["midiIdentities"];
    }
    std::ofstream manOfs(manifestPath, std::ios::out | std::ios::trunc);
    if (manOfs.is_open())
        manOfs << manifestDoc.dump(2) << "\n";

    return json{
        {"valid", errorCount == 0},
        {"recipePath", recipePath},
        {"outDir", outDir},
        {"manifestPath", manifestPath},
        {"takeCount", takesResults.size()},
        {"errorCount", errorCount},
        {"takes", std::move(takesResults)}};
}
#else
namespace
{
json makeNoJuceStubError(const char* feature)
{
    return json{
        {"valid", false},
        {"error", std::string(feature) + " is not yet available in JUCE-free dry build (ABDAUDIOLAB_NO_JUCE=1)"}};
}
} // namespace

struct MidiNrpnSpec
{
    int paramMsb{0};
    int paramLsb{0};
    int value{0};
};

struct MidiTimedEventSpec
{
    double tSec{0.0};
    std::string type;
    int a{0};
    int b{0};
};

struct MidiSetupSpec
{
    int programChange{-1};
    std::vector<std::pair<int, int>> ccValues;
    std::vector<MidiNrpnSpec> nrpnValues;
    std::vector<MidiTimedEventSpec> timedEvents;
    int settleMs{20};
    std::string contractPath;
};

json runDevicesList(bool probeMidiIdentity = false)
{
    json audioDeviceTypes = json::array();
    {
        ma_context ctx;
        if (ma_context_init(nullptr, 0, nullptr, &ctx) == MA_SUCCESS)
        {
            ma_device_info* pPlaybackInfos = nullptr;
            ma_uint32 playbackCount        = 0;
            ma_device_info* pCaptureInfos  = nullptr;
            ma_uint32 captureCount         = 0;
            if (ma_context_get_devices(&ctx, &pPlaybackInfos, &playbackCount, &pCaptureInfos, &captureCount) == MA_SUCCESS)
            {
                json inputs  = json::array();
                json outputs = json::array();
                int defIn    = -1;
                int defOut   = -1;
                for (ma_uint32 i = 0; i < captureCount; ++i)
                {
                    inputs.push_back(std::string(pCaptureInfos[i].name));
                    if (pCaptureInfos[i].isDefault)
                        defIn = static_cast<int>(i);
                }
                for (ma_uint32 i = 0; i < playbackCount; ++i)
                {
                    outputs.push_back(std::string(pPlaybackInfos[i].name));
                    if (pPlaybackInfos[i].isDefault)
                        defOut = static_cast<int>(i);
                }
                audioDeviceTypes.push_back(json{
                    {"typeName", std::string(ma_get_backend_name(ctx.backend))},
                    {"defaultInputIndex", defIn},
                    {"defaultOutputIndex", defOut},
                    {"inputDevices", std::move(inputs)},
                    {"outputDevices", std::move(outputs)}});
            }
            ma_context_uninit(&ctx);
        }
    }

    json midiInputs  = json::array();
    json midiOutputs = json::array();
    std::vector<libremidi::input_port> inPorts;
    std::vector<libremidi::output_port> outPorts;
    {
        libremidi::observer obs;
        inPorts  = obs.get_input_ports();
        outPorts = obs.get_output_ports();
        for (const auto& port : inPorts)
        {
            midiInputs.push_back(json{
                {"name", port.display_name},
                {"identifier", port.port_name}});
        }
        for (const auto& port : outPorts)
        {
            midiOutputs.push_back(json{
                {"name", port.display_name},
                {"identifier", port.port_name}});
        }
    }

    json res = {
        {"valid", true},
        {"audioDeviceTypes", std::move(audioDeviceTypes)},
        {"midiInputs", std::move(midiInputs)},
        {"midiOutputs", std::move(midiOutputs)}};

    if (probeMidiIdentity)
    {
        struct Pkt
        {
            std::string portName;
            std::vector<uint8_t> bytes;
        };
        std::mutex mtx;
        std::vector<Pkt> pkts;
        std::vector<std::unique_ptr<libremidi::midi_in>> openIns;
        for (const auto& p : inPorts)
        {
            const std::string pName = p.display_name;
            auto min                = std::make_unique<libremidi::midi_in>(libremidi::input_configuration{
                               .on_message = [&, pName](const libremidi::message& msg) {
                    if (msg.bytes.size() >= 6 && msg.bytes.front() == 0xF0)
                    {
                        std::lock_guard<std::mutex> lk(mtx);
                        pkts.push_back({pName, std::vector<uint8_t>(msg.bytes.begin(), msg.bytes.end())});
                    }
                },
                               .ignore_sysex = false});
            if (min->open_port(p) == stdx::error{})
                openIns.push_back(std::move(min));
        }

        const std::vector<uint8_t> reqBroadcast{0xF0, 0x7E, 0x7F, 0x06, 0x01, 0xF7};
        const std::vector<uint8_t> reqDev10{0xF0, 0x7E, 0x10, 0x06, 0x01, 0xF7};
        for (const auto& p : outPorts)
        {
            if (p.display_name.find("Microsoft GS Wavetable") != std::string::npos)
                continue;
            libremidi::midi_out mout;
            if (mout.open_port(p) == stdx::error{})
            {
                mout.send_message(reqBroadcast);
                mout.send_message(reqDev10);
            }
        }
        std::this_thread::sleep_for(std::chrono::milliseconds(250));
        openIns.clear();

        auto bytesToHex = [](const std::vector<uint8_t>& b, size_t start, size_t len) {
            static constexpr char kHex[] = "0123456789ABCDEF";
            std::string out;
            const size_t end = std::min(b.size(), start + len);
            for (size_t i = start; i < end; ++i)
            {
                if (!out.empty()) out.push_back(' ');
                out.push_back(kHex[(b[i] >> 4) & 0x0F]);
                out.push_back(kHex[b[i] & 0x0F]);
            }
            return out;
        };

        json identities = json::array();
        std::set<std::string> seen;
        std::lock_guard<std::mutex> lk(mtx);
        for (const auto& pkt : pkts)
        {
            const auto& b = pkt.bytes;
            if (b.size() < 12 || b[0] != 0xF0 || b[1] != 0x7E || b[3] != 0x06 || b[4] != 0x02 || b.back() != 0xF7)
                continue;
            const std::string rawHex = bytesToHex(b, 0, b.size());
            if (!seen.insert(pkt.portName + "|" + rawHex).second)
                continue;
            const size_t mfgLen = (b[5] == 0x00 && b.size() >= 14) ? 3u : 1u;
            const size_t famOff = 5u + mfgLen;
            const size_t modOff = famOff + 2u;
            const size_t revOff = modOff + 2u;
            json entry          = {
                {"midiInName", pkt.portName},
                {"rawSysExHex", rawHex},
                {"deviceIdHex", bytesToHex(b, 2, 1)},
                {"manufacturerIdHex", bytesToHex(b, 5, mfgLen)},
                {"familyIdHex", (famOff + 2u <= b.size() - 1u) ? bytesToHex(b, famOff, 2) : std::string()},
                {"modelIdHex", (modOff + 2u <= b.size() - 1u) ? bytesToHex(b, modOff, 2) : std::string()},
                {"softwareRevisionHex", (revOff < b.size() - 1u) ? bytesToHex(b, revOff, (b.size() - 1u) - revOff) : std::string()}};
            if (mfgLen == 1u && b[5] == 0x41 && b.size() >= revOff + 4u)
                entry["firmwareVersion"] = std::to_string(b[revOff + 2]) + "." + std::to_string(b[revOff + 1]) + std::to_string(b[revOff]);
            identities.push_back(std::move(entry));
        }
        res["midiIdentities"] = std::move(identities);
    }

    return res;
}

json runVst3Inspect(const std::string& pluginPath, const std::string& targetUid)
{
    return abdaudiolab::cli::vst3::inspectVst3(pluginPath, targetUid);
}

json runVst3Render(const std::string& pluginPath,
                   const std::string& stimulusPath,
                   const std::string& outWavPath,
                   double sampleRate,
                   bool sampleRateExplicit,
                   int blockSize,
                   double durSec,
                   int midiNote,
                   int velocity,
                   double noteOffSec,
                   const std::vector<std::pair<std::string, float>>& paramOverrides,
                   int bits,
                   const std::string& statePath                                             = {},
                   double warmupSec                                                         = 0.0,
                   const std::string& sysexPath                                             = {},
                   const std::vector<abdaudiolab::cli::vst3::TimedParamChange>& timedParams = {},
                   const std::vector<abdaudiolab::cli::vst3::TimedSysExChange>& timedSysEx  = {},
                   const abdaudiolab::cli::vst3::ExtendedMidiOptions& extMidi               = {})
{
    if (outWavPath.empty())
        return json{{"valid", false}, {"error", "vst3 render requires --out <render.wav>"}};

    const auto r = abdaudiolab::cli::vst3::renderVst3(
        pluginPath, stimulusPath, sampleRate, sampleRateExplicit,
        blockSize, durSec, midiNote, velocity, noteOffSec, paramOverrides, statePath, warmupSec, sysexPath,
        timedParams, timedSysEx, extMidi);
    if (!r.error.empty())
        return json{{"valid", false}, {"error", r.error}};

    std::string wavErr;
    const int effBits = (bits == 32) ? 32 : 24;
    if (!abdaudiolab::audio::writeWavFile(std::filesystem::u8path(outWavPath), r.audio, effBits, &wavErr))
        return json{{"valid", false}, {"error", wavErr}};

    json out = {
        {"valid", true},
        {"pluginPath", pluginPath},
        {"pluginName", r.pluginName},
        {"outWav", outWavPath},
        {"sampleRate", r.sampleRate},
        {"numSamples", r.audio.getNumSamples()},
        {"bits", effBits}};
    if (!extMidi.sysexBankPath.empty() && extMidi.sysexBankIndex >= 0)
    {
        out["sysexBank"]  = extMidi.sysexBankPath;
        out["sysexIndex"] = extMidi.sysexBankIndex;
    }
    if (r.sysexPatchInfo.emittedFrames > 0)
    {
        out["sysexTotalFrames"]   = r.sysexPatchInfo.totalFrames;
        out["sysexEmittedFrames"] = r.sysexPatchInfo.emittedFrames;
        out["sysexFrameBytes"]    = r.sysexPatchInfo.frameBytes;
    }
    return out;
}

json runVst3Audit(const std::string& pluginPath,
                  const std::string& stimulusPath,
                  double sampleRate,
                  bool sampleRateExplicit,
                  int blockSize,
                  double durSec,
                  int midiNote,
                  int velocity,
                  double noteOffSec,
                  const std::vector<std::pair<std::string, float>>& paramOverrides,
                  double warmupSec                                           = 0.0,
                  const std::string& sysexPath                               = {},
                  const abdaudiolab::cli::vst3::ExtendedMidiOptions& extMidi = {})
{
    const auto r1 = abdaudiolab::cli::vst3::renderVst3(
        pluginPath, stimulusPath, sampleRate, sampleRateExplicit,
        blockSize, durSec, midiNote, velocity, noteOffSec, paramOverrides, {}, warmupSec, sysexPath, {}, {}, extMidi);
    if (!r1.error.empty())
        return json{{"valid", false}, {"error", r1.error}};

    const auto r2 = abdaudiolab::cli::vst3::renderVst3(
        pluginPath, stimulusPath, sampleRate, sampleRateExplicit,
        blockSize, durSec, midiNote, velocity, noteOffSec, paramOverrides, {}, warmupSec, sysexPath, {}, {}, extMidi);
    if (!r2.error.empty())
        return json{{"valid", false}, {"error", r2.error}};

    double maxDiff = 0.0;
    const int n    = std::min(r1.audio.getNumSamples(), r2.audio.getNumSamples());
    for (int ch = 0; ch < std::min(r1.audio.getNumChannels(), r2.audio.getNumChannels()); ++ch)
    {
        const float* p1 = r1.audio.getReadPointer(ch);
        const float* p2 = r2.audio.getReadPointer(ch);
        for (int i = 0; i < n; ++i)
            maxDiff = std::max(maxDiff, std::abs(static_cast<double>(p1[i]) - static_cast<double>(p2[i])));
    }

    return json{
        {"valid", maxDiff < 1e-6},
        {"deterministic", maxDiff < 1e-6},
        {"maxAbsDiff", maxDiff},
        {"pluginPath", pluginPath},
        {"pluginName", r1.pluginName},
        {"sampleRate", r1.sampleRate},
        {"numSamples", n}};
}

json runCalibrateNoise(const std::string& deviceName,
                       const std::string& /*driverType*/,
                       int inputChannelOneBased,
                       double durSec,
                       double sampleRate)
{
    const double reqSr  = (sampleRate > 0.0) ? sampleRate : 48000.0;
    const double reqDur = (durSec > 0.05) ? durSec : 1.5;
    const int chIdx     = std::max(0, inputChannelOneBased - 1);

    ma_context ctx;
    if (ma_context_init(nullptr, 0, nullptr, &ctx) != MA_SUCCESS)
        return json{{"valid", false}, {"error", "Failed to initialize miniaudio context"}};

    ma_device_info* pPlaybackInfos = nullptr;
    ma_uint32 playbackCount        = 0;
    ma_device_info* pCaptureInfos  = nullptr;
    ma_uint32 captureCount         = 0;
    if (ma_context_get_devices(&ctx, &pPlaybackInfos, &playbackCount, &pCaptureInfos, &captureCount) != MA_SUCCESS || captureCount == 0)
    {
        ma_context_uninit(&ctx);
        return json{{"valid", false}, {"error", "No audio capture devices found"}};
    }

    const ma_device_info* chosen = nullptr;
    if (deviceName.empty())
    {
        for (ma_uint32 i = 0; i < captureCount; ++i)
        {
            if (pCaptureInfos[i].isDefault)
            {
                chosen = &pCaptureInfos[i];
                break;
            }
        }
        if (chosen == nullptr)
            chosen = &pCaptureInfos[0];
    }
    else
    {
        char* endPtr   = nullptr;
        const long idx = std::strtol(deviceName.c_str(), &endPtr, 10);
        if (endPtr != deviceName.c_str() && *endPtr == '\0' && idx >= 0 && static_cast<ma_uint32>(idx) < captureCount)
        {
            chosen = &pCaptureInfos[static_cast<ma_uint32>(idx)];
        }
        else
        {
            std::string needle = deviceName;
            std::transform(needle.begin(), needle.end(), needle.begin(), [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
            for (ma_uint32 i = 0; i < captureCount; ++i)
            {
                std::string hay = pCaptureInfos[i].name;
                std::transform(hay.begin(), hay.end(), hay.begin(), [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
                if (hay == needle)
                {
                    chosen = &pCaptureInfos[i];
                    break;
                }
            }
            if (chosen == nullptr)
            {
                for (ma_uint32 i = 0; i < captureCount; ++i)
                {
                    std::string hay = pCaptureInfos[i].name;
                    std::transform(hay.begin(), hay.end(), hay.begin(), [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
                    if (hay.find(needle) != std::string::npos)
                    {
                        chosen = &pCaptureInfos[i];
                        break;
                    }
                }
            }
        }
    }

    if (chosen == nullptr)
    {
        ma_context_uninit(&ctx);
        return json{{"valid", false}, {"error", "Audio capture device not found: " + deviceName}};
    }

    struct CaptureState
    {
        std::vector<float> samples;
        size_t targetFrames = 0;
        int channelIndex    = 0;
        int numChannels     = 1;
        std::atomic<bool> done{false};
    } state;

    const int reqChannels = std::max(1, chIdx + 1);
    state.targetFrames    = static_cast<size_t>(std::max(1.0, reqSr * reqDur));
    state.samples.reserve(state.targetFrames);
    state.channelIndex = chIdx;
    state.numChannels  = reqChannels;

    ma_device_config cfg  = ma_device_config_init(ma_device_type_capture);
    cfg.capture.pDeviceID = &chosen->id;
    cfg.capture.format    = ma_format_f32;
    cfg.capture.channels  = static_cast<ma_uint32>(reqChannels);
    cfg.sampleRate        = static_cast<ma_uint32>(reqSr);
    cfg.pUserData         = &state;
    cfg.dataCallback      = [](ma_device* pDevice, void*, const void* pInput, ma_uint32 frameCount) {
        auto* st = static_cast<CaptureState*>(pDevice->pUserData);
        if (st == nullptr || pInput == nullptr || st->done.load(std::memory_order_acquire))
            return;
        const float* in = static_cast<const float*>(pInput);
        const int ch    = st->channelIndex;
        const int nCh   = st->numChannels;
        for (ma_uint32 f = 0; f < frameCount; ++f)
        {
            if (st->samples.size() >= st->targetFrames)
            {
                st->done.store(true, std::memory_order_release);
                break;
            }
            st->samples.push_back(in[static_cast<size_t>(f) * static_cast<size_t>(nCh) + static_cast<size_t>(ch)]);
        }
        if (st->samples.size() >= st->targetFrames)
            st->done.store(true, std::memory_order_release);
    };

    ma_device dev;
    if (ma_device_init(&ctx, &cfg, &dev) != MA_SUCCESS)
    {
        ma_context_uninit(&ctx);
        return json{{"valid", false}, {"error", std::string("Failed to open capture device: ") + chosen->name}};
    }

    const double actualSr   = (dev.sampleRate > 0) ? static_cast<double>(dev.sampleRate) : reqSr;
    const std::string devNm = chosen->name;
    const std::string drvNm = ma_get_backend_name(ctx.backend);

    if (ma_device_start(&dev) != MA_SUCCESS)
    {
        ma_device_uninit(&dev);
        ma_context_uninit(&ctx);
        return json{{"valid", false}, {"error", "Failed to start capture device: " + devNm}};
    }

    const auto deadline = std::chrono::steady_clock::now() + std::chrono::milliseconds(static_cast<int>(reqDur * 1000.0) + 3000);
    while (!state.done.load(std::memory_order_acquire) && std::chrono::steady_clock::now() < deadline)
        std::this_thread::sleep_for(std::chrono::milliseconds(10));

    ma_device_uninit(&dev);
    ma_context_uninit(&ctx);

    const size_t n = state.samples.size();
    if (n == 0)
        return json{{"valid", false}, {"error", "No audio samples captured"}};

    double sum     = 0.0;
    double sumSq   = 0.0;
    double peakAbs = 0.0;
    for (size_t i = 0; i < n; ++i)
    {
        const double v = static_cast<double>(state.samples[i]);
        sum += v;
        sumSq += v * v;
        peakAbs = std::max(peakAbs, std::abs(v));
    }
    const double dcOffset  = sum / static_cast<double>(n);
    const double rms       = std::sqrt(sumSq / static_cast<double>(n));
    const double rmsDbfs   = (rms > 1e-12) ? (20.0 * std::log10(rms)) : -144.0;
    const double peakDbfs  = (peakAbs > 1e-12) ? (20.0 * std::log10(peakAbs)) : -144.0;
    const bool passesFloor = (rmsDbfs <= -55.0);

    return json{
        {"valid", true},
        {"deviceName", devNm},
        {"driverType", drvNm},
        {"sampleRate", actualSr},
        {"inputChannel", inputChannelOneBased},
        {"durationSec", static_cast<double>(n) / actualSr},
        {"rmsDbfs", rmsDbfs},
        {"peakDbfs", peakDbfs},
        {"dcOffset", dcOffset},
        {"passesNoiseThreshold", passesFloor},
        {"recommendedMaxNoiseDbfs", -55.0}};
}

json runCalibrateLoopback(const std::string& inSel,
                          const std::string& outSel,
                          const std::string& /*driverType*/,
                          int inChOneBased,
                          int outChOneBased,
                          double sampleRate,
                          const std::string& /*profileId*/,
                          const std::string& /*profileOut*/)
{
    const double reqSr = (sampleRate > 0.0) ? sampleRate : 48000.0;
    const int inChIdx  = std::max(0, inChOneBased - 1);
    const int outChIdx = std::max(0, outChOneBased - 1);

    ma_context ctx;
    if (ma_context_init(nullptr, 0, nullptr, &ctx) != MA_SUCCESS)
        return json{{"valid", false}, {"error", "Failed to initialize miniaudio context"}};

    ma_device_info* pPlaybackInfos = nullptr;
    ma_uint32 playbackCount        = 0;
    ma_device_info* pCaptureInfos  = nullptr;
    ma_uint32 captureCount         = 0;
    if (ma_context_get_devices(&ctx, &pPlaybackInfos, &playbackCount, &pCaptureInfos, &captureCount) != MA_SUCCESS || captureCount == 0 || playbackCount == 0)
    {
        ma_context_uninit(&ctx);
        return json{{"valid", false}, {"error", "No audio duplex devices found"}};
    }

    auto resolveDev = [](const ma_device_info* infos, ma_uint32 count, const std::string& sel) -> const ma_device_info* {
        if (sel.empty())
        {
            for (ma_uint32 i = 0; i < count; ++i)
                if (infos[i].isDefault)
                    return &infos[i];
            return &infos[0];
        }
        char* endPtr   = nullptr;
        const long idx = std::strtol(sel.c_str(), &endPtr, 10);
        if (endPtr != sel.c_str() && *endPtr == '\0' && idx >= 0 && static_cast<ma_uint32>(idx) < count)
            return &infos[static_cast<ma_uint32>(idx)];
        std::string needle = sel;
        std::transform(needle.begin(), needle.end(), needle.begin(), [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
        for (ma_uint32 i = 0; i < count; ++i)
        {
            std::string hay = infos[i].name;
            std::transform(hay.begin(), hay.end(), hay.begin(), [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
            if (hay == needle)
                return &infos[i];
        }
        for (ma_uint32 i = 0; i < count; ++i)
        {
            std::string hay = infos[i].name;
            std::transform(hay.begin(), hay.end(), hay.begin(), [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
            if (hay.find(needle) != std::string::npos)
                return &infos[i];
        }
        return nullptr;
    };

    const ma_device_info* chosenIn  = resolveDev(pCaptureInfos, captureCount, inSel);
    const ma_device_info* chosenOut = resolveDev(pPlaybackInfos, playbackCount, outSel);
    if (chosenIn == nullptr || chosenOut == nullptr)
    {
        ma_context_uninit(&ctx);
        return json{{"valid", false}, {"error", "Failed to resolve input or output device for loopback"}};
    }

    const int leadSilence  = static_cast<int>(std::llround(0.25 * reqSr));
    const int sweepSamples = static_cast<int>(std::llround(0.50 * reqSr));
    const int tailSilence  = static_cast<int>(std::llround(0.25 * reqSr));
    const int totalSamples = leadSilence + sweepSamples + tailSilence;

    std::vector<float> stim(static_cast<size_t>(totalSamples), 0.0f);
    {
        const double f0    = 20.0;
        const double f1    = std::min(20000.0, reqSr * 0.45);
        const double T     = static_cast<double>(sweepSamples) / reqSr;
        const double k     = std::log(f1 / f0);
        const double twoPi = 6.28318530717958647692;
        for (int i = 0; i < sweepSamples; ++i)
        {
            const double t                             = static_cast<double>(i) / reqSr;
            const double phase                         = twoPi * f0 * T / k * (std::exp(k * t / T) - 1.0);
            stim[static_cast<size_t>(leadSilence + i)] = static_cast<float>(0.25 * std::sin(phase));
        }
    }

    struct DuplexState
    {
        const std::vector<float>* stim = nullptr;
        std::vector<float> cap;
        size_t pos      = 0;
        int inChIdx     = 0;
        int inChannels  = 1;
        int outChIdx    = 0;
        int outChannels = 1;
        std::atomic<bool> done{false};
    } state;

    state.stim = &stim;
    state.cap.assign(static_cast<size_t>(totalSamples), 0.0f);
    state.inChIdx     = inChIdx;
    state.inChannels  = std::max(1, inChIdx + 1);
    state.outChIdx    = outChIdx;
    state.outChannels = std::max(1, outChIdx + 1);

    ma_device_config cfg   = ma_device_config_init(ma_device_type_duplex);
    cfg.capture.pDeviceID  = &chosenIn->id;
    cfg.capture.format     = ma_format_f32;
    cfg.capture.channels   = static_cast<ma_uint32>(state.inChannels);
    cfg.playback.pDeviceID = &chosenOut->id;
    cfg.playback.format    = ma_format_f32;
    cfg.playback.channels  = static_cast<ma_uint32>(state.outChannels);
    cfg.sampleRate         = static_cast<ma_uint32>(reqSr);
    cfg.pUserData          = &state;
    cfg.dataCallback       = [](ma_device* pDevice, void* pOutput, const void* pInput, ma_uint32 frameCount) {
        auto* st = static_cast<DuplexState*>(pDevice->pUserData);
        if (st == nullptr)
            return;
        float* out      = static_cast<float*>(pOutput);
        const float* in = static_cast<const float*>(pInput);
        const size_t N  = st->stim->size();

        if (out != nullptr)
            std::fill(out, out + static_cast<size_t>(frameCount) * static_cast<size_t>(st->outChannels), 0.0f);

        for (ma_uint32 f = 0; f < frameCount; ++f)
        {
            if (st->pos >= N)
            {
                st->done.store(true, std::memory_order_release);
                break;
            }
            if (out != nullptr)
                out[static_cast<size_t>(f) * static_cast<size_t>(st->outChannels) + static_cast<size_t>(st->outChIdx)] = (*st->stim)[st->pos];
            if (in != nullptr)
                st->cap[st->pos] = in[static_cast<size_t>(f) * static_cast<size_t>(st->inChannels) + static_cast<size_t>(st->inChIdx)];
            ++st->pos;
        }
        if (st->pos >= N)
            st->done.store(true, std::memory_order_release);
    };

    ma_device dev;
    if (ma_device_init(&ctx, &cfg, &dev) != MA_SUCCESS)
    {
        ma_context_uninit(&ctx);
        return json{{"valid", false}, {"error", "Failed to open duplex audio device"}};
    }

    const double actualSr   = (dev.sampleRate > 0) ? static_cast<double>(dev.sampleRate) : reqSr;
    const std::string devNm = std::string(chosenIn->name) + " / " + chosenOut->name;
    const std::string drvNm = ma_get_backend_name(ctx.backend);

    if (ma_device_start(&dev) != MA_SUCCESS)
    {
        ma_device_uninit(&dev);
        ma_context_uninit(&ctx);
        return json{{"valid", false}, {"error", "Failed to start duplex audio device"}};
    }

    const auto deadline = std::chrono::steady_clock::now() + std::chrono::milliseconds(4000);
    while (!state.done.load(std::memory_order_acquire) && std::chrono::steady_clock::now() < deadline)
        std::this_thread::sleep_for(std::chrono::milliseconds(10));

    ma_device_uninit(&dev);
    ma_context_uninit(&ctx);

    double noiseSq = 0.0;
    for (int i = 0; i < leadSilence; ++i)
    {
        const double v = static_cast<double>(state.cap[static_cast<size_t>(i)]);
        noiseSq += v * v;
    }
    const double noiseRms  = std::sqrt(noiseSq / std::max(1, leadSilence));
    const double noiseDbfs = (noiseRms > 1e-12) ? (20.0 * std::log10(noiseRms)) : -144.0;

    double peakAbs = 0.0, sumSq = 0.0;
    for (int i = leadSilence; i < totalSamples; ++i)
    {
        const double v = static_cast<double>(state.cap[static_cast<size_t>(i)]);
        peakAbs        = std::max(peakAbs, std::abs(v));
        sumSq += v * v;
    }
    const int activeN     = std::max(1, totalSamples - leadSilence);
    const double peakDbfs = (peakAbs > 1e-12) ? (20.0 * std::log10(peakAbs)) : -144.0;
    const double rmsDbfs  = (std::sqrt(sumSq / activeN) > 1e-12) ? (20.0 * std::log10(std::sqrt(sumSq / activeN))) : -144.0;

    const int maxLag  = std::min(tailSilence - 1, static_cast<int>(std::llround(0.15 * actualSr)));
    double bestCorr   = -1.0;
    int bestLag       = 0;
    double stimNormSq = 0.0;
    for (int i = leadSilence; i < leadSilence + sweepSamples; ++i)
        stimNormSq += static_cast<double>(stim[static_cast<size_t>(i)]) * stim[static_cast<size_t>(i)];

    for (int lag = 0; lag <= maxLag; ++lag)
    {
        double dot = 0.0, capNormSq = 0.0;
        for (int i = leadSilence; i < leadSilence + sweepSamples; ++i)
        {
            const double s = stim[static_cast<size_t>(i)];
            const double c = state.cap[static_cast<size_t>(i + lag)];
            dot += s * c;
            capNormSq += c * c;
        }
        const double denom = std::sqrt(stimNormSq * capNormSq);
        const double corr  = (denom > 1e-12) ? (dot / denom) : 0.0;
        if (corr > bestCorr)
        {
            bestCorr = corr;
            bestLag  = lag;
        }
    }

    const double latencyMs            = (static_cast<double>(bestLag) / actualSr) * 1000.0;
    const bool directMonitoring       = (bestCorr > 0.70 && latencyMs < 0.75);
    const bool loopbackSignalDetected = (bestCorr > 0.35 && peakDbfs > -55.0);

    return json{
        {"valid", loopbackSignalDetected},
        {"deviceName", devNm},
        {"driverType", drvNm},
        {"sampleRate", actualSr},
        {"inputChannel", inChOneBased},
        {"outputChannel", outChOneBased},
        {"latencySamples", bestLag},
        {"latencyMs", latencyMs},
        {"correlation", bestCorr},
        {"noiseFloorDbfs", noiseDbfs},
        {"peakDbfs", peakDbfs},
        {"rmsDbfs", rmsDbfs},
        {"directMonitoring", directMonitoring}};
}

json runRecordCapture(const std::string& inSel,
                      const std::string& outSel,
                      const std::string& /*driverType*/,
                      int inChOneBased,
                      int outChOneBased,
                      const std::string& midiOutSel,
                      int midiChannel,
                      int midiNote,
                      int velocity,
                      double noteOffSec,
                      const std::string& stimulusSpec,
                      double durSec,
                      double sampleRate,
                      int latencySamplesOverride,
                      const std::string& profileId,
                      const std::string& profileOut,
                      int bits,
                      bool /*skipPreflight*/,
                      bool /*forcePreflight*/,
                      const MidiSetupSpec& midiSetup,
                      const std::string& outWavPath,
                      bool waitForSignal        = false,
                      double triggerThresholdDb = -45.0,
                      double triggerTimeoutSec  = 15.0,
                      int captureChannels       = 1)
{
    if (outWavPath.empty())
        return json{{"valid", false}, {"error", "record requires --out <capture.wav>"}};

    const double reqSr    = (sampleRate > 0.0) ? sampleRate : 48000.0;
    const double reqDur   = (durSec > 0.05) ? durSec : 3.0;
    const int inChIdx     = std::max(0, inChOneBased - 1);
    const int outChIdx    = std::max(0, outChOneBased - 1);
    const int effBits     = (bits == 24) ? 24 : 32;
    const int effChannels = std::clamp(captureChannels, 1, 2);
    int effMidiCh         = std::clamp(midiChannel, 1, 16) - 1;

    int latencySamples = std::max(0, latencySamplesOverride);
    if (latencySamplesOverride < 0 && (!profileId.empty() || !profileOut.empty()))
    {
        const auto profPath = !profileOut.empty()
                                  ? std::filesystem::path(profileOut)
                                  : (std::filesystem::path(".abdaudiolab_profiles") / ("loopback_" + profileId + ".json"));
        std::ifstream pIfs(profPath);
        if (pIfs.is_open())
        {
            try
            {
                json prof;
                pIfs >> prof;
                latencySamples = std::max(0, prof.value("latencySamples", 0));
            }
            catch (...)
            {}
        }
    }

    std::unique_ptr<libremidi::midi_out> midiOut;
    std::string midiPortName;
    if (!midiOutSel.empty() || midiNote >= 0 || midiSetup.programChange >= 0 || !midiSetup.ccValues.empty() || !midiSetup.nrpnValues.empty() || !midiSetup.timedEvents.empty())
    {
        libremidi::observer obs;
        const auto ports = obs.get_output_ports();
        if (!ports.empty())
        {
            const libremidi::output_port* chosenPort = nullptr;
            if (midiOutSel.empty())
            {
                chosenPort = &ports[0];
            }
            else
            {
                char* endPtr   = nullptr;
                const long idx = std::strtol(midiOutSel.c_str(), &endPtr, 10);
                if (endPtr != midiOutSel.c_str() && *endPtr == '\0' && idx >= 0 && static_cast<size_t>(idx) < ports.size())
                {
                    chosenPort = &ports[static_cast<size_t>(idx)];
                }
                else
                {
                    std::string needle = midiOutSel;
                    std::transform(needle.begin(), needle.end(), needle.begin(), [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
                    for (const auto& p : ports)
                    {
                        std::string hay = p.display_name;
                        std::transform(hay.begin(), hay.end(), hay.begin(), [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
                        if (hay.find(needle) != std::string::npos)
                        {
                            chosenPort = &p;
                            break;
                        }
                    }
                }
            }
            if (chosenPort != nullptr)
            {
                midiOut = std::make_unique<libremidi::midi_out>();
                if (midiOut->open_port(*chosenPort) == stdx::error{})
                    midiPortName = chosenPort->display_name;
                else
                    midiOut.reset();
            }
        }
    }

    ma_context ctx;
    if (ma_context_init(nullptr, 0, nullptr, &ctx) != MA_SUCCESS)
        return json{{"valid", false}, {"error", "Failed to initialize miniaudio context"}};

    ma_device_info* pPlaybackInfos = nullptr;
    ma_uint32 playbackCount        = 0;
    ma_device_info* pCaptureInfos  = nullptr;
    ma_uint32 captureCount         = 0;
    if (ma_context_get_devices(&ctx, &pPlaybackInfos, &playbackCount, &pCaptureInfos, &captureCount) != MA_SUCCESS || captureCount == 0)
    {
        ma_context_uninit(&ctx);
        return json{{"valid", false}, {"error", "No audio capture devices found"}};
    }

    auto findDevice = [](const std::string& sel, const ma_device_info* list, ma_uint32 count) -> const ma_device_info* {
        if (count == 0) return nullptr;
        if (sel.empty())
        {
            for (ma_uint32 i = 0; i < count; ++i)
                if (list[i].isDefault) return &list[i];
            return &list[0];
        }
        char* endPtr   = nullptr;
        const long idx = std::strtol(sel.c_str(), &endPtr, 10);
        if (endPtr != sel.c_str() && *endPtr == '\0' && idx >= 0 && static_cast<ma_uint32>(idx) < count)
            return &list[static_cast<ma_uint32>(idx)];
        std::string needle = sel;
        std::transform(needle.begin(), needle.end(), needle.begin(), [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
        for (ma_uint32 i = 0; i < count; ++i)
        {
            std::string hay = list[i].name;
            std::transform(hay.begin(), hay.end(), hay.begin(), [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
            if (hay == needle) return &list[i];
        }
        for (ma_uint32 i = 0; i < count; ++i)
        {
            std::string hay = list[i].name;
            std::transform(hay.begin(), hay.end(), hay.begin(), [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
            if (hay.find(needle) != std::string::npos) return &list[i];
        }
        return nullptr;
    };

    const ma_device_info* chosenIn = findDevice(inSel, pCaptureInfos, captureCount);
    if (chosenIn == nullptr)
    {
        ma_context_uninit(&ctx);
        return json{{"valid", false}, {"error", "Audio capture device not found: " + inSel}};
    }

    const bool hasAudioStim         = (!stimulusSpec.empty() && stimulusSpec != "silence" && stimulusSpec != "none");
    const ma_device_info* chosenOut = hasAudioStim ? findDevice(outSel, pPlaybackInfos, playbackCount) : nullptr;
    if (hasAudioStim && chosenOut == nullptr)
    {
        ma_context_uninit(&ctx);
        return json{{"valid", false}, {"error", "Audio output device not found for stimulus playback: " + outSel}};
    }

    std::vector<float> playback;
    if (hasAudioStim)
    {
        if (stimulusSpec.rfind("wav:", 0) == 0)
        {
            const auto wav = loadWavFile(stimulusSpec.substr(4));
            if (!wav.valid)
            {
                ma_context_uninit(&ctx);
                return json{{"valid", false}, {"error", wav.error}};
            }
            playback = wav.mono;
        }
        else
        {
            const int nStim = std::max(64, static_cast<int>(std::llround(reqDur * reqSr)));
            if (stimulusSpec == "sine")
            {
                playback.resize(static_cast<size_t>(nStim));
                for (int i = 0; i < nStim; ++i)
                    playback[static_cast<size_t>(i)] = static_cast<float>(0.5 * std::sin(2.0 * 3.14159265358979323846 * 1000.0 * i / reqSr));
            }
            else
            {
                using ST = abdaudiolab::audio::StimulusType;
                ST st    = ST::LogFarinaSweep;
                if (stimulusSpec == "white_noise")
                    st = ST::WhiteNoise;
                else if (stimulusSpec == "pink_noise")
                    st = ST::PinkNoise;
                abdaudiolab::audio::LabStimulusGenerator gen;
                gen.prepare(reqSr);
                gen.setStimulus(st, reqDur, 20.0f, static_cast<float>(std::min(20000.0, reqSr * 0.45)));
                playback.resize(static_cast<size_t>(nStim), 0.0f);
                gen.processBlock(playback.data(), nStim);
                for (float& s : playback)
                    s *= 0.5f;
            }
        }
    }

    if (midiOut)
    {
        MidiSetupSpec effSetup = midiSetup;
        if (!effSetup.contractPath.empty())
        {
            std::ifstream cIfs(effSetup.contractPath);
            if (cIfs.is_open())
            {
                try
                {
                    json cDoc;
                    cIfs >> cDoc;
                    if (cDoc.contains("midiChannel") && cDoc["midiChannel"].is_number_integer())
                        effMidiCh = std::clamp(cDoc["midiChannel"].get<int>(), 1, 16) - 1;
                    if (effSetup.programChange < 0 && cDoc.contains("initProgram") && cDoc["initProgram"].is_number_integer())
                        effSetup.programChange = cDoc["initProgram"].get<int>();
                }
                catch (...)
                {}
            }
        }
        if (effSetup.programChange >= 0 && effSetup.programChange <= 127)
        {
            midiOut->send_message(libremidi::message{static_cast<unsigned char>(0xC0 | effMidiCh), static_cast<unsigned char>(effSetup.programChange)});
            if (!effSetup.ccValues.empty() || !effSetup.nrpnValues.empty())
                std::this_thread::sleep_for(std::chrono::milliseconds(std::clamp(std::max(120, effSetup.settleMs), 0, 5000)));
        }
        size_t sentCc = 0;
        for (const auto& [cc, val] : effSetup.ccValues)
        {
            midiOut->send_message(libremidi::message{static_cast<unsigned char>(0xB0 | effMidiCh), static_cast<unsigned char>(std::clamp(cc, 0, 127)), static_cast<unsigned char>(std::clamp(val, 0, 127))});
            ++sentCc;
            if (effSetup.ccValues.size() > 8 && (sentCc % 4 == 0))
                std::this_thread::sleep_for(std::chrono::milliseconds(1));
        }
        for (const auto& n : effSetup.nrpnValues)
        {
            const int v14 = std::clamp(n.value, 0, 16383);
            midiOut->send_message(libremidi::message{static_cast<unsigned char>(0xB0 | effMidiCh), 99, static_cast<unsigned char>(std::clamp(n.paramMsb, 0, 127))});
            midiOut->send_message(libremidi::message{static_cast<unsigned char>(0xB0 | effMidiCh), 98, static_cast<unsigned char>(std::clamp(n.paramLsb, 0, 127))});
            midiOut->send_message(libremidi::message{static_cast<unsigned char>(0xB0 | effMidiCh), 6, static_cast<unsigned char>((v14 >> 7) & 0x7F)});
            midiOut->send_message(libremidi::message{static_cast<unsigned char>(0xB0 | effMidiCh), 38, static_cast<unsigned char>(v14 & 0x7F)});
        }
        if (effSetup.programChange >= 0 || !effSetup.ccValues.empty() || !effSetup.nrpnValues.empty())
        {
            const int settle = std::clamp(effSetup.settleMs, 0, 5000);
            if (settle > 0)
                std::this_thread::sleep_for(std::chrono::milliseconds(settle));
        }
    }

    const size_t desiredFrames = static_cast<size_t>(std::max<long long>(64LL, std::llround(reqSr * reqDur)));
    const size_t preRollCap    = waitForSignal ? static_cast<size_t>(std::clamp<long long>(std::llround(0.030 * reqSr), 64, 4096)) : 0u;
    const size_t startSkip     = waitForSignal ? 0u : static_cast<size_t>(latencySamples);
    const size_t totalCapture  = desiredFrames + startSkip + preRollCap;

    struct RecState
    {
        std::vector<float> left;
        std::vector<float> right;
        std::vector<float> preL;
        std::vector<float> preR;
        std::vector<float> playback;
        size_t targetFrames = 0;
        size_t preRollCap   = 1;
        size_t preWrite     = 0;
        size_t preFilled    = 0;
        size_t preCopied    = 0;
        size_t playPos      = 0;
        int channelIndex    = 0;
        int outChannelIndex = 0;
        int numInChannels   = 1;
        int numOutChannels  = 2;
        int captureChannels = 1;
        bool waitForSignal  = false;
        float triggerLin    = 0.0f;
        std::atomic<bool> triggered{true};
        std::atomic<bool> done{false};
    } state;

    const int reqInChannels  = std::max(1, inChIdx + effChannels);
    const int reqOutChannels = std::max(2, outChIdx + 1);
    state.targetFrames       = totalCapture;
    state.left.reserve(totalCapture);
    if (effChannels == 2)
        state.right.reserve(totalCapture);
    state.preRollCap = std::max<size_t>(1, preRollCap);
    state.preL.assign(state.preRollCap, 0.0f);
    if (effChannels == 2)
        state.preR.assign(state.preRollCap, 0.0f);
    state.playback        = std::move(playback);
    state.channelIndex    = inChIdx;
    state.outChannelIndex = outChIdx;
    state.numInChannels   = reqInChannels;
    state.numOutChannels  = reqOutChannels;
    state.captureChannels = effChannels;
    state.waitForSignal   = waitForSignal;
    state.triggerLin      = waitForSignal ? static_cast<float>(std::pow(10.0, std::clamp(triggerThresholdDb, -90.0, -1.0) / 20.0)) : 0.0f;
    state.triggered.store(!waitForSignal, std::memory_order_release);

    ma_device_config cfg  = ma_device_config_init(hasAudioStim ? ma_device_type_duplex : ma_device_type_capture);
    cfg.capture.pDeviceID = &chosenIn->id;
    cfg.capture.format    = ma_format_f32;
    cfg.capture.channels  = static_cast<ma_uint32>(reqInChannels);
    if (hasAudioStim)
    {
        cfg.playback.pDeviceID = &chosenOut->id;
        cfg.playback.format    = ma_format_f32;
        cfg.playback.channels  = static_cast<ma_uint32>(reqOutChannels);
    }
    cfg.sampleRate   = static_cast<ma_uint32>(reqSr);
    cfg.pUserData    = &state;
    cfg.dataCallback = [](ma_device* pDevice, void* pOutput, const void* pInput, ma_uint32 frameCount) {
        auto* st = static_cast<RecState*>(pDevice->pUserData);
        if (pOutput != nullptr && st != nullptr)
            std::fill_n(static_cast<float*>(pOutput), static_cast<size_t>(frameCount) * static_cast<size_t>(st->numOutChannels), 0.0f);
        if (st == nullptr || pInput == nullptr || st->done.load(std::memory_order_acquire))
            return;

        const float* in = static_cast<const float*>(pInput);
        if (!st->triggered.load(std::memory_order_acquire))
        {
            for (ma_uint32 f = 0; f < frameCount; ++f)
            {
                const float l = in[static_cast<size_t>(f) * static_cast<size_t>(st->numInChannels) + static_cast<size_t>(st->channelIndex)];
                const float r = (st->captureChannels == 2 && st->channelIndex + 1 < st->numInChannels)
                                    ? in[static_cast<size_t>(f) * static_cast<size_t>(st->numInChannels) + static_cast<size_t>(st->channelIndex + 1)]
                                    : l;
                if (std::max(std::abs(l), st->captureChannels == 2 ? std::abs(r) : 0.0f) >= st->triggerLin)
                {
                    const size_t toPre = std::min(st->preRollCap, st->preFilled);
                    const size_t start = (st->preWrite + st->preRollCap - toPre) % st->preRollCap;
                    for (size_t p = 0; p < toPre && st->left.size() < st->targetFrames; ++p)
                    {
                        const size_t idx = (start + p) % st->preRollCap;
                        st->left.push_back(st->preL[idx]);
                        if (st->captureChannels == 2)
                            st->right.push_back(st->preR[idx]);
                    }
                    st->preCopied = st->left.size();
                    for (ma_uint32 k = f; k < frameCount && st->left.size() < st->targetFrames; ++k)
                    {
                        const float lk = in[static_cast<size_t>(k) * static_cast<size_t>(st->numInChannels) + static_cast<size_t>(st->channelIndex)];
                        const float rk = (st->captureChannels == 2 && st->channelIndex + 1 < st->numInChannels)
                                             ? in[static_cast<size_t>(k) * static_cast<size_t>(st->numInChannels) + static_cast<size_t>(st->channelIndex + 1)]
                                             : lk;
                        st->left.push_back(lk);
                        if (st->captureChannels == 2)
                            st->right.push_back(rk);
                    }
                    st->triggered.store(true, std::memory_order_release);
                    if (st->left.size() >= st->targetFrames)
                        st->done.store(true, std::memory_order_release);
                    return;
                }
                st->preL[st->preWrite] = l;
                if (st->captureChannels == 2)
                    st->preR[st->preWrite] = r;
                st->preWrite = (st->preWrite + 1) % st->preRollCap;
                if (st->preFilled < st->preRollCap)
                    ++st->preFilled;
            }
            return;
        }

        if (pOutput != nullptr && !st->playback.empty() && st->playPos < st->playback.size())
        {
            float* out          = static_cast<float*>(pOutput);
            const size_t toPlay = std::min<size_t>(frameCount, st->playback.size() - st->playPos);
            for (size_t f = 0; f < toPlay; ++f)
                out[f * static_cast<size_t>(st->numOutChannels) + static_cast<size_t>(st->outChannelIndex)] = st->playback[st->playPos + f];
            st->playPos += toPlay;
        }

        for (ma_uint32 f = 0; f < frameCount; ++f)
        {
            if (st->left.size() >= st->targetFrames)
            {
                st->done.store(true, std::memory_order_release);
                break;
            }
            const float l = in[static_cast<size_t>(f) * static_cast<size_t>(st->numInChannels) + static_cast<size_t>(st->channelIndex)];
            const float r = (st->captureChannels == 2 && st->channelIndex + 1 < st->numInChannels)
                                ? in[static_cast<size_t>(f) * static_cast<size_t>(st->numInChannels) + static_cast<size_t>(st->channelIndex + 1)]
                                : l;
            st->left.push_back(l);
            if (st->captureChannels == 2)
                st->right.push_back(r);
        }
        if (st->left.size() >= st->targetFrames)
            st->done.store(true, std::memory_order_release);
    };

    ma_device dev;
    if (ma_device_init(&ctx, &cfg, &dev) != MA_SUCCESS)
    {
        ma_context_uninit(&ctx);
        return json{{"valid", false}, {"error", std::string("Failed to open audio device: ") + chosenIn->name}};
    }

    const double actualSr   = (dev.sampleRate > 0) ? static_cast<double>(dev.sampleRate) : reqSr;
    const std::string devNm = chosenIn->name;
    const std::string drvNm = ma_get_backend_name(ctx.backend);

    if (ma_device_start(&dev) != MA_SUCCESS)
    {
        ma_device_uninit(&dev);
        ma_context_uninit(&ctx);
        return json{{"valid", false}, {"error", "Failed to start audio device: " + devNm}};
    }

    std::vector<MidiTimedEventSpec> sortedTimed = midiSetup.timedEvents;
    std::sort(sortedTimed.begin(), sortedTimed.end(), [](const MidiTimedEventSpec& x, const MidiTimedEventSpec& y) { return x.tSec < y.tSec; });
    std::vector<int> activeNotes;
    if (midiOut && midiNote >= 0 && midiNote <= 127 && sortedTimed.empty())
    {
        midiOut->send_message(libremidi::message{static_cast<unsigned char>(0x90 | effMidiCh), static_cast<unsigned char>(midiNote), static_cast<unsigned char>(std::clamp(velocity, 1, 127))});
        activeNotes.push_back(midiNote);
        if (noteOffSec > 0.0 && noteOffSec < reqDur)
            sortedTimed.push_back({noteOffSec, "noteOff", midiNote, 0});
    }

    const int waitBudgetMs = waitForSignal ? static_cast<int>(std::llround(std::clamp(triggerTimeoutSec, 0.5, 300.0) * 1000.0)) : 0;
    const auto startTime   = std::chrono::steady_clock::now();
    const auto deadline    = startTime + std::chrono::milliseconds(waitBudgetMs + static_cast<int>(reqDur * 1000.0) + 4000);
    size_t nextEvIdx       = 0;
    while (!state.done.load(std::memory_order_acquire) && std::chrono::steady_clock::now() < deadline)
    {
        if (midiOut && nextEvIdx < sortedTimed.size())
        {
            const double elapsed = std::chrono::duration<double>(std::chrono::steady_clock::now() - startTime).count();
            while (nextEvIdx < sortedTimed.size() && elapsed >= sortedTimed[nextEvIdx].tSec)
            {
                const auto& ev = sortedTimed[nextEvIdx++];
                if (ev.type == "noteOn")
                {
                    const int n = std::clamp(ev.a, 0, 127);
                    const int v = std::clamp(ev.b > 0 ? ev.b : 100, 1, 127);
                    midiOut->send_message(libremidi::message{static_cast<unsigned char>(0x90 | effMidiCh), static_cast<unsigned char>(n), static_cast<unsigned char>(v)});
                    activeNotes.push_back(n);
                }
                else if (ev.type == "noteOff")
                {
                    midiOut->send_message(libremidi::message{static_cast<unsigned char>(0x80 | effMidiCh), static_cast<unsigned char>(std::clamp(ev.a, 0, 127)), 0});
                }
                else if (ev.type == "cc")
                {
                    midiOut->send_message(libremidi::message{static_cast<unsigned char>(0xB0 | effMidiCh), static_cast<unsigned char>(std::clamp(ev.a, 0, 127)), static_cast<unsigned char>(std::clamp(ev.b, 0, 127))});
                }
                else if (ev.type == "pitchBend")
                {
                    const int pb = std::clamp(ev.a, 0, 16383);
                    midiOut->send_message(libremidi::message{static_cast<unsigned char>(0xE0 | effMidiCh), static_cast<unsigned char>(pb & 0x7F), static_cast<unsigned char>((pb >> 7) & 0x7F)});
                }
                else if (ev.type == "programChange")
                {
                    midiOut->send_message(libremidi::message{static_cast<unsigned char>(0xC0 | effMidiCh), static_cast<unsigned char>(std::clamp(ev.a, 0, 127))});
                }
            }
        }
        std::this_thread::sleep_for(std::chrono::milliseconds(4));
    }

    if (midiOut && (!activeNotes.empty() || (midiNote >= 0 && midiNote <= 127)))
    {
        for (int n : activeNotes)
            midiOut->send_message(libremidi::message{static_cast<unsigned char>(0x80 | effMidiCh), static_cast<unsigned char>(n), 0});
        if (midiNote >= 0 && midiNote <= 127)
            midiOut->send_message(libremidi::message{static_cast<unsigned char>(0x80 | effMidiCh), static_cast<unsigned char>(midiNote), 0});
        midiOut->send_message(libremidi::message{static_cast<unsigned char>(0xB0 | effMidiCh), 123, 0});
    }

    ma_device_uninit(&dev);
    ma_context_uninit(&ctx);

    if (waitForSignal && !state.triggered.load(std::memory_order_acquire))
        return json{{"valid", false}, {"error", "Audio signal trigger timed out before threshold was reached"}, {"triggerTimedOut", true}};

    if (state.left.size() <= startSkip + 32)
        return json{{"valid", false}, {"error", "Hardware audio capture timed out or returned insufficient samples"}};

    const size_t finalSamples = std::min(desiredFrames + state.preCopied, state.left.size() - startSkip);
    std::vector<float> outL(state.left.begin() + static_cast<ptrdiff_t>(startSkip),
                            state.left.begin() + static_cast<ptrdiff_t>(startSkip + finalSamples));
    std::vector<float> outR;
    if (effChannels == 2 && state.right.size() >= startSkip + finalSamples)
        outR.assign(state.right.begin() + static_cast<ptrdiff_t>(startSkip),
                    state.right.begin() + static_cast<ptrdiff_t>(startSkip + finalSamples));

    std::string wavErr;
    if (effChannels == 2 && !outR.empty())
    {
        abdaudiolab::audio::PureAudioBuffer pureBuf;
        pureBuf.sampleRate = actualSr;
        pureBuf.setSize(2, static_cast<int>(finalSamples));
        std::copy(outL.begin(), outL.end(), pureBuf.getWritePointer(0));
        std::copy(outR.begin(), outR.end(), pureBuf.getWritePointer(1));
        if (!abdaudiolab::audio::writeWavFile(outWavPath, pureBuf, effBits, &wavErr))
            return json{{"valid", false}, {"error", wavErr}};
    }
    else
    {
        if (!writeMonoWavWithBits(outWavPath, outL, actualSr, effBits, wavErr))
            return json{{"valid", false}, {"error", wavErr}};
    }

    double peakL = 0.0, sumSqL = 0.0, peakR = 0.0, sumSqR = 0.0;
    for (size_t i = 0; i < finalSamples; ++i)
    {
        const double l = static_cast<double>(outL[i]);
        const double r = (effChannels == 2 && !outR.empty()) ? static_cast<double>(outR[i]) : l;
        peakL          = std::max(peakL, std::abs(l));
        peakR          = std::max(peakR, std::abs(r));
        sumSqL += l * l;
        sumSqR += r * r;
    }
    const double peakAbs       = std::max(peakL, peakR);
    const double peakLeftDbfs  = (peakL > 1e-12) ? (20.0 * std::log10(peakL)) : -144.0;
    const double peakRightDbfs = (peakR > 1e-12) ? (20.0 * std::log10(peakR)) : -144.0;
    const double rmsLeftDbfs   = (std::sqrt(sumSqL / finalSamples) > 1e-12) ? (20.0 * std::log10(std::sqrt(sumSqL / finalSamples))) : -144.0;
    const double rmsRightDbfs  = (std::sqrt(sumSqR / finalSamples) > 1e-12) ? (20.0 * std::log10(std::sqrt(sumSqR / finalSamples))) : -144.0;
    const double meanSq        = 0.5 * (sumSqL + sumSqR) / finalSamples;
    const double peakDbfs      = (peakAbs > 1e-12) ? (20.0 * std::log10(peakAbs)) : -144.0;
    const double rmsDbfs       = (std::sqrt(meanSq) > 1e-12) ? (20.0 * std::log10(std::sqrt(meanSq))) : -144.0;
    const bool hasClip         = (peakDbfs >= -0.5);
    const bool isSilent        = (rmsDbfs <= -90.0);

    double detectedF0Hz  = 0.0;
    int detectedMidiNote = -1;
    if (midiNote < 0 && !isSilent && finalSamples >= 256)
    {
        const size_t pitchSamples = std::min(finalSamples, static_cast<size_t>(actualSr * 2.0));
        std::vector<float> pitchSlice(pitchSamples);
        for (size_t i = 0; i < pitchSamples; ++i)
            pitchSlice[i] = (effChannels == 2 && !outR.empty()) ? 0.5f * (outL[i] + outR[i]) : outL[i];
        bool isOscTmp = false;
        double pkTmp = 0.0, rmsTmp = 0.0, thdTmp = 0.0, zcTmp = 0.0, nsdfTmp = 0.0, confTmp = 0.0;
        std::string statusTmp;
        const double estHz = estimateSignalFundamentalFromSlice(
            pitchSlice, actualSr, 0.0, isOscTmp, pkTmp, rmsTmp, thdTmp, zcTmp, nsdfTmp, confTmp, statusTmp);
        if (estHz > 15.0)
        {
            detectedF0Hz     = estHz;
            detectedMidiNote = std::clamp(static_cast<int>(std::llround(69.0 + 12.0 * std::log2(estHz / 440.0))), 0, 127);
        }
    }

    const std::string metaPath = outWavPath + ".meta.json";
    json res                   = {
        {"valid", !hasClip},
        {"outWav", outWavPath},
        {"metaJson", metaPath},
        {"deviceName", devNm},
        {"driverType", drvNm},
        {"midiOutName", midiPortName},
        {"midiChannel", effMidiCh + 1},
        {"midiNote", midiNote},
        {"stimulus", stimulusSpec.empty() ? "silence" : stimulusSpec},
        {"sampleRate", actualSr},
        {"bitsPerSample", effBits},
        {"channels", effChannels},
        {"inputChannel", inChOneBased},
        {"outputChannel", outChOneBased},
        {"latencyCompensatedSamples", startSkip},
        {"numSamples", finalSamples},
        {"durationSec", static_cast<double>(finalSamples) / actualSr},
        {"peakDbfs", peakDbfs},
        {"rmsDbfs", rmsDbfs},
        {"peakLeftDbfs", peakLeftDbfs},
        {"peakRightDbfs", peakRightDbfs},
        {"rmsLeftDbfs", rmsLeftDbfs},
        {"rmsRightDbfs", rmsRightDbfs},
        {"hasClipping", hasClip},
        {"isSilent", isSilent},
        {"detectedF0Hz", detectedF0Hz},
        {"detectedMidiNote", detectedMidiNote}};
    if (waitForSignal)
    {
        res["waitForSignal"]      = true;
        res["triggered"]          = state.triggered.load(std::memory_order_acquire);
        res["preRollSamples"]     = state.preCopied;
        res["triggerThresholdDb"] = triggerThresholdDb;
    }

    std::ofstream metaOfs(metaPath, std::ios::out | std::ios::trunc);
    if (metaOfs.is_open())
        metaOfs << res.dump(2) << "\n";

    return res;
}
#endif

bool normalizeCampaignRecipeToTakesShared(const json& recipe,
                                          const json* contractDoc,
                                          json& outTakes,
                                          std::string& outError)
{
    if (!recipe.is_object())
    {
        outError = "Campaign recipe must be a JSON object";
        return false;
    }
    if (recipe.contains("takes") && recipe["takes"].is_array() && !recipe["takes"].empty())
    {
        outTakes = recipe["takes"];
        return true;
    }
    const bool isMeasurementRecipe = (recipe.value("kind", std::string()) == "abd.measurement-recipe") || (recipe.contains("measurement") && recipe["measurement"].is_object() && recipe["measurement"].contains("points") && recipe["measurement"]["points"].is_array());
    if (!isMeasurementRecipe)
    {
        outError = "Campaign recipe must be a JSON object with a non-empty 'takes' array or 'abd.measurement-recipe' points";
        return false;
    }
    const auto& points = recipe.at("measurement").at("points");
    if (points.empty())
    {
        outError = "Measurement recipe 'measurement.points' array is empty";
        return false;
    }
    bool requiresMidi = false;
    if (recipe.contains("targetConstraints") && recipe["targetConstraints"].is_object() && recipe["targetConstraints"].contains("requiredCapabilities") && recipe["targetConstraints"]["requiredCapabilities"].is_array())
        for (const auto& cap : recipe["targetConstraints"]["requiredCapabilities"])
            if (cap.is_string() && cap.get<std::string>() == "MidiInput") requiresMidi = true;
    bool isManualContract = false;
    if (contractDoc != nullptr && contractDoc->is_object())
    {
        const std::string devType = contractDoc->value("deviceType", std::string());
        if (devType == "ANALOGUE_PEDAL" || devType == "MANUAL_PROMPT" || devType == "MANUAL_EURORACK") isManualContract = true;
    }
    int exMidiNote = -1, exVelocity = 100;
    double exNoteOffSec = 0.5;
    if (recipe.contains("excitation") && recipe["excitation"].is_object() && recipe["excitation"].contains("notes") && recipe["excitation"]["notes"].is_array() && !recipe["excitation"]["notes"].empty() && recipe["excitation"]["notes"][0].is_object())
    {
        const auto& n0 = recipe["excitation"]["notes"][0];
        if (requiresMidi && !isManualContract)
        {
            exMidiNote   = n0.value("midiNote", 60);
            exVelocity   = std::clamp(static_cast<int>(std::llround(n0.value("velocity", 0.8) * 127.0)), 1, 127);
            exNoteOffSec = std::max(0.05, n0.value("gateMs", 500.0) / 1000.0);
        }
    }
    outTakes = json::array();
    for (size_t idx = 0; idx < points.size(); ++idx)
    {
        const auto& pt = points[idx];
        if (!pt.is_object()) continue;
        const std::string param = pt.value("parameter", "control_" + std::to_string(idx + 1));
        const double normVal    = std::clamp(pt.value("normalizedValue", 0.5), 0.0, 1.0);
        const long long pct     = std::llround(normVal * 100.0);
        std::string safeParam;
        for (char c : param) safeParam.push_back((std::isalnum(static_cast<unsigned char>(c)) || c == '_') ? c : '_');
        std::string inferredMode = "self_osc";
        if (param.rfind("env.", 0) == 0)
            inferredMode = "envelope";
        else if (param.rfind("filter.", 0) == 0 || param.rfind("vcf.", 0) == 0)
            inferredMode = "filter";
        else if (param.rfind("dist.", 0) == 0 || param.rfind("waveshaper.", 0) == 0 || param.rfind("dut.", 0) == 0)
            inferredMode = "nonlinearity";
        const std::string stim = pt.value("stimulus", (!requiresMidi || isManualContract) ? "farina_sweep" : "silence");
        json take              = {{"id", "take_" + std::to_string(idx + 1) + "_" + safeParam + "_" + std::to_string(pct)}, {"mode", pt.value("mode", inferredMode)}, {"stimulus", stim}, {"manualInstruction", pt.value("manualInstruction", "Ajusta '" + param + "' al " + std::to_string(pct) + "%")}, {"parameter", param}, {"normalizedValue", normVal}};
        if (pt.contains("midiNote"))
            take["midiNote"] = pt["midiNote"];
        else if (exMidiNote >= 0)
            take["midiNote"] = exMidiNote;
        if (pt.contains("velocity"))
            take["velocity"] = pt["velocity"];
        else if (exMidiNote >= 0)
            take["velocity"] = exVelocity;
        if (exMidiNote >= 0) take["noteOffSec"] = exNoteOffSec;
        outTakes.push_back(std::move(take));
    }
    if (outTakes.empty())
    {
        outError = "No valid measurement points found in recipe";
        return false;
    }
    return true;
}

json runCaptureCampaign(const std::string& recipePath,
                        const std::string& outDir,
                        bool interactive                   = false,
                        const std::string& cliContractPath = {},
                        const std::string& cliDevice       = {},
                        const std::string& cliOutDevice    = {},
                        int cliInCh                        = 0,
                        int cliOutCh                       = 0,
                        const std::string& cliProfile      = {},
                        bool cliWaitForSignal              = false,
                        double cliTriggerThresholdDb       = -45.0,
                        double cliTriggerTimeoutSec        = 15.0,
                        std::istream* promptIn             = nullptr,
                        std::ostream* promptOut            = nullptr,
                        int cliChannels                    = 0,
                        bool cliResume                     = false,
                        int cliSettleMs                    = -1)
{
    if (recipePath.empty()) return json{{"valid", false}, {"error", "Missing required --recipe <campaign.json>"}};
    if (outDir.empty()) return json{{"valid", false}, {"error", "Missing required --out-dir <dir>"}};
    std::ifstream ifs(recipePath);
    if (!ifs.is_open()) return json{{"valid", false}, {"error", "Unable to open campaign recipe: " + recipePath}};
    json recipe;
    try
    {
        ifs >> recipe;
    }
    catch (const std::exception& e)
    {
        return json{{"valid", false}, {"error", std::string("Invalid campaign JSON: ") + e.what()}};
    }

    const std::string defContract = !cliContractPath.empty() ? cliContractPath : recipe.value("contract", std::string());
    json contractDoc;
    bool hasContractDoc = false;
    if (!defContract.empty())
    {
        std::ifstream cIfs(defContract);
        if (cIfs.is_open())
        {
            try
            {
                cIfs >> contractDoc;
                hasContractDoc = contractDoc.is_object();
            }
            catch (...)
            {}
        }
    }
    json takesArray;
    std::string normErr;
    if (!normalizeCampaignRecipeToTakesShared(recipe, hasContractDoc ? &contractDoc : nullptr, takesArray, normErr))
        return json{{"valid", false}, {"error", normErr}};

    std::error_code ec;
    const std::filesystem::path outDirPath(outDir);
    std::filesystem::create_directories(outDirPath, ec);
    if (ec) return json{{"valid", false}, {"error", "Failed to create campaign output directory: " + ec.message()}};

    const std::string defDevice     = !cliDevice.empty() ? cliDevice : recipe.value("device", std::string());
    const std::string defOutDevice  = !cliOutDevice.empty() ? cliOutDevice : recipe.value("outDevice", std::string());
    const std::string defDriver     = recipe.value("driver", std::string());
    const int defInCh               = (cliInCh > 0) ? cliInCh : recipe.value("inCh", 1);
    const int defOutCh              = (cliOutCh > 0) ? cliOutCh : recipe.value("outCh", 1);
    const std::string defMidiOut    = recipe.value("midiOut", std::string());
    const int defMidiCh             = recipe.value("midiCh", 1);
    const std::string defProfile    = !cliProfile.empty() ? cliProfile : recipe.value("profile", std::string());
    const std::string defProfileOut = recipe.value("profileOut", std::string());
    const double defSr              = recipe.value("sr", 48000.0);
    const int defBits               = recipe.value("bits", 32);
    const double defDurSec          = recipe.value("durSec", 2.0);
    const double defNoteOffSec      = recipe.value("noteOffSec", 1.2);
    const bool defSkipPreflight     = recipe.value("skipPreflight", false);
    const int defLatencySamples     = recipe.value("latencySamples", -1);
    const int defChannels           = (cliChannels > 0) ? cliChannels : recipe.value("channels", 1);
    const int defSettleMs           = (cliSettleMs >= 0) ? cliSettleMs : recipe.value("settleMs", 20);
    const bool effResume            = cliResume || recipe.value("resume", false);

    if (interactive && promptOut != nullptr)
    {
        *promptOut << "\n[CAMPANA ASISTIDA] Receta: " << recipePath << "\nPulsa [ENTER] cuando el equipo este listo...\n"
                   << std::flush;
        if (promptIn != nullptr)
        {
            std::string line;
            std::getline(*promptIn, line);
        }
    }

    json takesResults = json::array();
    json manifestJobs = json::array();
    int errorCount    = 0;

    for (size_t idx = 0; idx < takesArray.size(); ++idx)
    {
        const auto& take = takesArray[idx];
        if (!take.is_object())
        {
            ++errorCount;
            takesResults.push_back(json{{"index", idx}, {"valid", false}, {"error", "Take entry must be an object"}});
            continue;
        }
        const std::string takeId = take.value("id", "take_" + std::to_string(idx + 1));
        const std::string wavOut = (outDirPath / (takeId + ".wav")).string();
        const int midiNote       = take.value("midiNote", -1);
        const int velocity       = take.value("velocity", 100);
        const double durSec      = take.value("durSec", defDurSec);
        const double noteOffSec  = take.value("noteOffSec", defNoteOffSec);
        const std::string stim   = take.value("stimulus", std::string("silence"));
        const bool takeWaitSig   = take.value("waitForSignal", cliWaitForSignal);
        const double takeTrigDb  = take.value("triggerThresholdDb", cliTriggerThresholdDb);
        const double takeTrigTo  = take.value("triggerTimeoutSec", cliTriggerTimeoutSec);
        const int takeChannels   = take.value("channels", defChannels);

        auto appendManifestJob = [&](const std::string& jobWav) {
            json job = {{"id", takeId}, {"mode", take.value("mode", std::string("self_osc"))}, {"wav", jobWav}};
            if (midiNote >= 0) job["midiNote"] = midiNote;
            if (take.contains("nominalHz")) job["nominalHz"] = take["nominalHz"];
            for (const char* k : {"group", "submode", "topology", "noteOnSec", "noteOffSec", "holdSec",
                                  "trimStartSec", "trimEndSec", "channel", "minFreqHz", "maxFreqHz",
                                  "refWav", "includeCurves", "startSec", "durSec", "hopMs", "modHz"})
            {
                if (take.contains(k)) job[k] = take[k];
            }
            manifestJobs.push_back(std::move(job));
        };

        if (effResume)
        {
            const std::filesystem::path wavPathFs(wavOut);
            const std::filesystem::path metaPathFs(wavOut + ".meta.json");
            if (std::filesystem::exists(wavPathFs, ec) && std::filesystem::file_size(wavPathFs, ec) > 44 && std::filesystem::exists(metaPathFs, ec))
            {
                std::ifstream mIfs(metaPathFs);
                if (mIfs.is_open())
                {
                    try
                    {
                        json meta;
                        mIfs >> meta;
                        if (meta.is_object() && meta.value("valid", false) && !meta.value("isSilent", false))
                        {
                            meta["id"]      = takeId;
                            meta["resumed"] = true;
                            takesResults.push_back(std::move(meta));
                            appendManifestJob(wavOut);
                            continue;
                        }
                    }
                    catch (...)
                    {}
                }
            }
        }

        if (interactive && promptOut != nullptr)
        {
            *promptOut << "\n[TOMA " << (idx + 1) << "/" << takesArray.size() << "] " << takeId << "\nPulsa [ENTER] para grabar...\n"
                       << std::flush;
            if (promptIn != nullptr)
            {
                std::string line;
                std::getline(*promptIn, line);
            }
        }

        MidiSetupSpec midiSetup;
        midiSetup.contractPath  = take.value("contract", defContract);
        midiSetup.programChange = take.value("midiPc", -1);
        midiSetup.settleMs      = take.value("settleMs", defSettleMs);
        if (take.contains("midiCc") && take["midiCc"].is_array())
            for (const auto& ccObj : take["midiCc"])
                if (ccObj.is_object() && ccObj.contains("cc") && ccObj.contains("value"))
                    midiSetup.ccValues.emplace_back(ccObj["cc"].get<int>(), ccObj["value"].get<int>());
        if (take.contains("midiNrpn") && take["midiNrpn"].is_array())
            for (const auto& nrpnObj : take["midiNrpn"])
                if (nrpnObj.is_object() && nrpnObj.contains("msb") && nrpnObj.contains("lsb") && nrpnObj.contains("value"))
                    midiSetup.nrpnValues.push_back({nrpnObj["msb"].get<int>(), nrpnObj["lsb"].get<int>(), nrpnObj["value"].get<int>()});
        if (take.contains("midiEvents") && take["midiEvents"].is_array())
        {
            for (const auto& evObj : take["midiEvents"])
            {
                if (!evObj.is_object()) continue;
                MidiTimedEventSpec ev;
                ev.tSec = evObj.value("tSec", 0.0);
                ev.type = evObj.value("type", std::string());
                if (ev.type == "noteOn" || ev.type == "noteOff")
                {
                    ev.a = evObj.value("note", 60);
                    ev.b = evObj.value("velocity", ev.type == "noteOn" ? 100 : 0);
                }
                else if (ev.type == "cc")
                {
                    ev.a = evObj.value("cc", 0);
                    ev.b = evObj.value("value", 0);
                }
                else if (ev.type == "pitchBend" || ev.type == "programChange")
                {
                    ev.a = evObj.value("value", evObj.value("program", 8192));
                }
                if (!ev.type.empty()) midiSetup.timedEvents.push_back(std::move(ev));
            }
        }

        json takeRes = runRecordCapture(
            take.value("device", defDevice), take.value("outDevice", defOutDevice), take.value("driver", defDriver),
            take.value("inCh", defInCh), take.value("outCh", defOutCh), take.value("midiOut", defMidiOut),
            take.value("midiCh", defMidiCh), midiNote, velocity, noteOffSec, stim, durSec,
            take.value("sr", defSr), take.value("latencySamples", defLatencySamples),
            take.value("profile", defProfile), take.value("profileOut", defProfileOut),
            take.value("bits", defBits), take.value("skipPreflight", defSkipPreflight), false,
            midiSetup, wavOut, takeWaitSig, takeTrigDb, takeTrigTo, takeChannels);
        takeRes["id"] = takeId;
        if (take.contains("manualInstruction")) takeRes["manualInstruction"] = take["manualInstruction"];
        if (!takeRes.value("valid", false) || takeRes.contains("error")) ++errorCount;
        takesResults.push_back(takeRes);
        appendManifestJob(wavOut);
    }

    const std::string manifestPath = (outDirPath / "manifest.json").string();
    json manifestDoc               = {{"schemaVersion", "1.2.0"}, {"campaignRecipe", recipePath}, {"jobs", std::move(manifestJobs)}};
    if (recipe.contains("anchorJobId")) manifestDoc["anchorJobId"] = recipe["anchorJobId"];
    if (recipe.value("probeIdentity", false))
    {
        const json devProbe = runDevicesList(true);
        if (devProbe.contains("midiIdentities")) manifestDoc["hardwareIdentities"] = devProbe["midiIdentities"];
    }
    std::ofstream manOfs(manifestPath, std::ios::out | std::ios::trunc);
    if (manOfs.is_open()) manOfs << manifestDoc.dump(2) << "\n";

    return json{
        {"valid", errorCount == 0}, {"recipePath", recipePath}, {"outDir", outDir}, {"manifestPath", manifestPath}, {"takeCount", takesResults.size()}, {"errorCount", errorCount}, {"takes", std::move(takesResults)}};
}

json computeNumericDeltas(const json& hw, const json& sw)
{
    json delta = json::object();
    if (!hw.is_object() || !sw.is_object())
        return delta;

    for (auto it = hw.begin(); it != hw.end(); ++it)
    {
        const std::string& key = it.key();
        if (!sw.contains(key))
            continue;

        const auto& hv = it.value();
        const auto& sv = sw.at(key);
        if (hv.is_number() && sv.is_number())
        {
            const double diff = sv.get<double>() - hv.get<double>();
            if (std::isfinite(diff))
                delta[key] = diff;
        }
        else if (hv.is_object() && sv.is_object() && hv.contains("value") && sv.contains("value") && hv.at("value").is_number() && sv.at("value").is_number())
        {
            const double diff = sv.at("value").get<double>() - hv.at("value").get<double>();
            if (std::isfinite(diff))
                delta[key] = diff;
        }
        else if (hv.is_object() && sv.is_object() && !hv.contains("error") && !sv.contains("error"))
        {
            json sub = computeNumericDeltas(hv, sv);
            if (!sub.empty())
                delta[key] = std::move(sub);
        }
    }
    return delta;
}

bool extractJobAnchorRmsDbfs(const json& res, double& outRmsDbfs)
{
    if (!res.is_object() || res.contains("error"))
        return false;

    const std::string ch = res.value("channel", std::string("mono"));
    if (res.contains("stereoMetrics") && res["stereoMetrics"].is_object())
    {
        const auto& sm = res["stereoMetrics"];
        if (ch == "left" && sm.contains("rmsLeftDbfs") && sm["rmsLeftDbfs"].is_number())
        {
            outRmsDbfs = sm["rmsLeftDbfs"].get<double>();
            return true;
        }
        if (ch == "right" && sm.contains("rmsRightDbfs") && sm["rmsRightDbfs"].is_number())
        {
            outRmsDbfs = sm["rmsRightDbfs"].get<double>();
            return true;
        }
        if (ch == "side" && sm.contains("rmsSideDbfs") && sm["rmsSideDbfs"].is_number())
        {
            outRmsDbfs = sm["rmsSideDbfs"].get<double>();
            return true;
        }
        if (sm.contains("rmsStereoDbfs") && sm["rmsStereoDbfs"].is_number())
        {
            outRmsDbfs = sm["rmsStereoDbfs"].get<double>();
            return true;
        }
    }

    for (const char* key : {"rmsDbfs", "rmsOutDbfs", "rmsTotalDbfs", "tailRmsDbfs"})
    {
        if (res.contains(key) && res[key].is_number())
        {
            outRmsDbfs = res[key].get<double>();
            return true;
        }
    }
    return false;
}

json analyzeManifestJob(const json& job,
                        bool useCompare,
                        const std::string& defaultChannel,
                        bool defaultIncludeCurves,
                        const std::string& defaultExportIrWav,
                        double defaultTrimStartSec,
                        double defaultTrimEndSec,
                        bool defaultHasNoiseFloorDb,
                        double defaultNoiseFloorDb)
{
    const std::string mode        = job.value("mode", "");
    const std::string channelName = job.value("channel", defaultChannel);
    const bool includeCurves      = job.value("includeCurves", defaultIncludeCurves);
    const std::string exportIrWav = useCompare
                                        ? job.value("compareExportIrWav", std::string())
                                        : job.value("exportIrWav", defaultExportIrWav);

    if (!exportIrWav.empty() && mode != "filter")
        return json{{"error", "--export-ir is only supported with --mode filter --submode kirkeby"}};

    if (mode == "keytrack")
    {
        if (!isValidChannelMode(channelName))
            return json{{"error", "Unsupported channel mode: '" + channelName + "' (expected mono|left|right|mid|side)"}};
        const int pivot = job.value("pivotNote", 60);
        return runKeytrack(job.value("notes", json::array()), pivot, useCompare, channelName);
    }

    if (mode == "knob_law" || mode == "sweep_fit")
    {
        const auto pts = job.value("points", json::array());
        if (!pts.is_array() || pts.size() < 2)
            return json{{"error", "knob_law requires at least 2 points in points[] / --points-json"}};

        json resolved = json::array();
        for (const auto& pt : pts)
        {
            if (!pt.is_object() || !pt.contains("knob") || !pt.at("knob").is_number())
                return json{{"error", "Each knob_law point must be an object with numeric 'knob'"}};

            if (pt.contains("value") && pt.at("value").is_number())
            {
                resolved.push_back(json{{"knob", pt.at("knob").get<double>()}, {"value", pt.at("value").get<double>()}});
            }
            else if (pt.contains("wav") && pt.at("wav").is_string())
            {
                json subJob    = pt;
                subJob["mode"] = pt.value("mode", std::string("gain_snr"));
                if (!subJob.contains("channel"))
                    subJob["channel"] = channelName;
                const json subRes = analyzeManifestJob(
                    subJob, useCompare, channelName, false, "",
                    defaultTrimStartSec, defaultTrimEndSec, defaultHasNoiseFloorDb, defaultNoiseFloorDb);
                if (subRes.contains("error"))
                    return subRes;

                const std::string metricKey = pt.value("metric", std::string("rmsStereoDbfs"));
                if (!subRes.contains(metricKey) || !subRes.at(metricKey).is_number())
                    return json{{"error", "knob_law point metric '" + metricKey + "' not found or non-numeric in analysis output"}};

                resolved.push_back(json{
                    {"knob", pt.at("knob").get<double>()},
                    {"value", subRes.at(metricKey).get<double>()}});
            }
            else
            {
                return json{{"error", "Each knob_law point must provide numeric 'value' or 'wav'"}};
            }
        }
        return runKnobLaw(resolved, job.value("exportCppLut", std::string()), job.value("tableName", std::string()));
    }

    if (mode == "lut_2d")
    {
        return runLut2D(job.value("points", json::object()),
                        includeCurves,
                        job.value("exportCppLut", std::string()),
                        job.value("tableName", std::string()));
    }

    std::string wavPath = useCompare ? job.value("compareWav", std::string())
                                     : job.value("wav", std::string());
    if (!useCompare && wavPath.empty() && mode == "compare")
        wavPath = job.value("candWav", std::string());
    if (wavPath.empty())
        return json{{"error", "Missing wav path"}};

    const auto wav = loadWavFile(wavPath);
    if (!wav.valid)
        return json{{"error", wav.error}};

    std::vector<float> signal;
    std::string chErr;
    if (!selectSignalChannel(wav, channelName, signal, chErr))
        return json{{"error", chErr}};

    const double startSec = job.value("startSec", 0.0);
    const double durSec   = job.value("durSec", 0.0);

    auto attachStereoMetrics = [&](json& res, double sSec, double dSec) {
        if (res.is_object() && !res.contains("error"))
            res["stereoMetrics"] = computeSlicedStereoMetricsJson(wav, sSec, dSec);
    };

    if (mode == "self_osc" || mode == "pitch")
    {
        const int midiNote = job.contains("midiNote")
                                 ? job.value("midiNote", -1)
                                 : job.value("note", -1);
        json res           = runSelfOscOrPitch(wav,
                                               signal,
                                               channelName,
                                               startSec,
                                               durSec,
                                               job.value("nominalHz", 0.0),
                                               midiNote);
        attachStereoMetrics(res, startSec, durSec);
        return res;
    }

    if (mode == "envelope")
    {
        json res = runEnvelope(wav,
                               signal,
                               channelName,
                               job.value("noteOnSec", 0.05),
                               job.value("noteOffSec", 1.50));
        attachStereoMetrics(res, 0.0, 0.0);
        return res;
    }

    if (mode == "delay")
    {
        const double holdSec = job.contains("holdSec")
                                   ? job.value("holdSec", 0.04)
                                   : job.value("hold", 0.04);
        json res             = runDelay(wav, signal, channelName, holdSec);
        attachStereoMetrics(res, 0.0, 0.0);
        return res;
    }

    if (mode == "reverb")
    {
        const double trimS = job.value("trimStartSec", defaultTrimStartSec);
        const double trimE = job.value("trimEndSec", defaultTrimEndSec);
        if (trimS < 0.0 || trimE < 0.0 || (trimE > 0.0 && trimE <= trimS))
            return json{{"error", "Invalid reverb trim window (trimEndSec must be > trimStartSec)"}};
        json res = runReverb(wav, signal, channelName, startSec, durSec, trimS, trimE);
        attachStereoMetrics(res, startSec, durSec);
        return res;
    }

    if (mode == "gain_snr")
    {
        const bool hasNf  = job.contains("noiseFloorDbfs") || defaultHasNoiseFloorDb;
        const double nfDb = job.contains("noiseFloorDbfs")
                                ? job.value("noiseFloorDbfs", -85.0)
                                : defaultNoiseFloorDb;
        if (hasNf && nfDb >= 0.0)
            return json{{"error", "Invalid noiseFloorDbfs: must be < 0.0 dBFS"}};

        const std::string refPath = useCompare
                                        ? job.value("compareRefWav", job.value("refWav", std::string()))
                                        : job.value("refWav", std::string());
        WavBuffer refWav;
        std::vector<float> refSignal;
        const WavBuffer* refWavPtr          = nullptr;
        const std::vector<float>* refSigPtr = nullptr;
        if (!refPath.empty())
        {
            refWav = loadWavFile(refPath);
            if (!refWav.valid)
                return json{{"error", refWav.error}};
            if (!selectSignalChannel(refWav, channelName, refSignal, chErr))
                return json{{"error", chErr}};
            refWavPtr = &refWav;
            refSigPtr = &refSignal;
        }

        json res = runGainSnr(wav, signal, channelName, startSec, durSec, hasNf, nfDb, refWavPtr, refSigPtr);
        attachStereoMetrics(res, startSec, durSec);
        return res;
    }

    if (mode == "compare")
    {
        const std::string refPath = useCompare
                                        ? job.value("compareRefWav", job.value("refWav", std::string()))
                                        : job.value("refWav", std::string());
        if (refPath.empty())
            return json{{"error", "Mode 'compare' requires refWav (--ref / --ref-wav)"}};

        const auto refWav = loadWavFile(refPath);
        if (!refWav.valid)
            return json{{"error", refWav.error}};

        const bool align          = job.value("align", true);
        const bool normalizeGain  = job.value("normalizeGain", false);
        const std::string nullWav = useCompare ? std::string() : job.value("exportNullWav", std::string());
        json res                  = runCompare(wav, refWav, channelName, startSec, durSec, align, normalizeGain, nullWav);
        attachStereoMetrics(res, startSec, durSec);
        return res;
    }

    if (mode == "stage_diff" || mode == "wet_extract")
    {
        const std::string refPath = useCompare
                                        ? job.value("compareRefWav", job.value("refWav", std::string()))
                                        : job.value("refWav", std::string());
        if (refPath.empty())
            return json{{"error", "Mode '" + mode + "' requires refWav (--ref-wav)"}};

        const auto refWav = loadWavFile(refPath);
        if (!refWav.valid)
            return json{{"error", refWav.error}};

        const double maxLagMs    = job.value("maxLagMs", 5.0);
        const std::string wetWav = useCompare ? std::string() : job.value("exportWet", std::string());
        json res                 = runStageDiff(wav, refWav, startSec, durSec, maxLagMs, wetWav);
        attachStereoMetrics(res, startSec, durSec);
        return res;
    }

    if (mode == "waveshaper")
    {
        json res = runWaveshaper(wav, signal, channelName, startSec, durSec,
                                 job.value("nominalHz", 0.0), includeCurves);
        attachStereoMetrics(res, startSec, durSec);
        return res;
    }

    if (mode == "modulation")
    {
        json res = runModulation(wav, signal, channelName, startSec, durSec);
        attachStereoMetrics(res, startSec, durSec);
        return res;
    }

    if (mode == "imd")
    {
        json res = runImd(wav, signal, channelName,
                          job.value("submode", std::string("smpte")), startSec, durSec);
        attachStereoMetrics(res, startSec, durSec);
        return res;
    }

    if (mode == "linear_check")
    {
        const std::string refPath = useCompare
                                        ? job.value("compareRefWav", job.value("refWav", std::string()))
                                        : job.value("refWav", std::string());
        if (refPath.empty())
            return json{{"error", "Mode 'linear_check' requires refWav (--ref-wav)"}};

        const auto refWav = loadWavFile(refPath);
        if (!refWav.valid)
            return json{{"error", refWav.error}};
        std::vector<float> refSignal;
        if (!selectSignalChannel(refWav, channelName, refSignal, chErr))
            return json{{"error", chErr}};

        const double nfDb = job.contains("noiseFloorDbfs")
                                ? job.value("noiseFloorDbfs", -90.0)
                                : (defaultHasNoiseFloorDb ? defaultNoiseFloorDb : -90.0);
        json res          = runLinearCheck(wav, signal, refWav, refSignal, channelName, startSec, durSec, nfDb);
        attachStereoMetrics(res, startSec, durSec);
        return res;
    }

    if (mode == "filter" || mode == "wiener_hammerstein")
    {
        const std::string refPath = useCompare
                                        ? job.value("compareRefWav", job.value("refWav", std::string()))
                                        : job.value("refWav", std::string());
        if (refPath.empty())
            return json{{"error", "Missing refWav path for " + mode}};

        const auto refWav = loadWavFile(refPath);
        if (!refWav.valid)
            return json{{"error", refWav.error}};

        std::vector<float> refSignal;
        if (!selectSignalChannel(refWav, channelName, refSignal, chErr))
            return json{{"error", chErr}};

        if (mode == "filter")
        {
            const double minFreqHz = job.contains("minFreqHz")
                                         ? job.value("minFreqHz", 20.0)
                                         : job.value("minF", 20.0);
            const double maxFreqHz = job.contains("maxFreqHz")
                                         ? job.value("maxFreqHz", 20000.0)
                                         : job.value("maxF", 20000.0);
            json res               = runFilter(wav,
                                               signal,
                                               refSignal,
                                               channelName,
                                               job.value("submode", std::string("psd")),
                                               job.value("topology", std::string("lowPass")),
                                               startSec,
                                               durSec,
                                               minFreqHz,
                                               maxFreqHz,
                                               includeCurves,
                                               exportIrWav);
            attachStereoMetrics(res, startSec, durSec);
            return res;
        }

        json res = runWienerHammerstein(wav,
                                        signal,
                                        refSignal,
                                        channelName,
                                        startSec,
                                        durSec,
                                        includeCurves);
        attachStereoMetrics(res, startSec, durSec);
        return res;
    }

    if (mode == "spectral_envelope")
    {
        const double effHop = job.value("hopMs", 25.0);
        const auto slice    = sliceSignal(signal, wav.sampleRate, startSec, durSec);
        const auto se       = abdaudiolab::math::analytics::analyzeSpectralEnvelope(slice, wav.sampleRate, effHop, startSec);

        abdaudiolab::math::analytics::SpectralEnvelopeDiffResult diff;
        bool hasDiff              = false;
        const std::string refPath = useCompare
                                        ? job.value("compareRefWav", job.value("refWav", std::string()))
                                        : job.value("refWav", std::string());
        if (!refPath.empty())
        {
            const auto refWav = loadWavFile(refPath);
            if (!refWav.valid)
                return json{{"error", refWav.error}};
            std::vector<float> refSignal;
            if (!selectSignalChannel(refWav, channelName, refSignal, chErr))
                return json{{"error", chErr}};
            const auto refSlice = sliceSignal(refSignal, refWav.sampleRate, startSec, durSec);
            const auto refSe    = abdaudiolab::math::analytics::analyzeSpectralEnvelope(refSlice, refWav.sampleRate, effHop, startSec);
            if (se.valid && refSe.valid)
            {
                diff    = abdaudiolab::math::analytics::compareSpectralEnvelopes(se, refSe);
                hasDiff = diff.valid;
            }
        }
        json res = spectralEnvelopeToJson(se, hasDiff ? &diff : nullptr, includeCurves);
        if (se.valid && se.sustainCentroidHz > 20.0 && se.peakCentroidHz > 20.0)
        {
            double minC = se.peakCentroidHz;
            for (const auto& fr : se.frames)
                if (fr.centroidHz > 20.0)
                    minC = std::min(minC, fr.centroidHz);
            const double targetPeakHz = (std::abs(se.peakCentroidHz - se.sustainCentroidHz) >= std::abs(minC - se.sustainCentroidHz))
                                            ? se.peakCentroidHz
                                            : minC;
            const auto exc            = abd::analytics::FilterDynamicModulationAnalytics::estimateEnvelopeExcursion(se.sustainCentroidHz, targetPeakHz);
            if (exc.valid)
            {
                res["excursionSemitones"] = exc.excursionSemitones;
                res["excursionOctaves"]   = exc.excursionSemitones / 12.0;
                res["isInverted"]         = exc.isInverted;
            }
        }
        attachStereoMetrics(res, startSec, durSec);
        return res;
    }

    if (mode == "glide_tracking")
    {
        const double effHop = job.value("hopMs", 10.0);
        const int mNote     = job.contains("midiNote") ? job.value("midiNote", -1) : job.value("note", -1);
        double effNom       = job.value("nominalHz", 0.0);
        if (effNom <= 0.0 && mNote >= 0)
            effNom = abdaudiolab::synth::SynthPitchEstimator::midiNoteToFrequencyHz(mNote);
        const auto slice = sliceSignal(signal, wav.sampleRate, startSec, durSec);
        const auto gt    = abdaudiolab::math::analytics::analyzeGlideTracking(slice, wav.sampleRate, effHop, effNom, startSec);
        json res         = glideTrackingToJson(gt, includeCurves);
        attachStereoMetrics(res, startSec, durSec);
        return res;
    }

    if (mode == "osc_character")
    {
        const int mNote     = job.contains("midiNote") ? job.value("midiNote", -1) : job.value("note", -1);
        const double effNom = job.value("nominalHz", 0.0);
        const double modHz  = job.value("modHz", 0.0);
        json res            = runOscCharacter(wav, signal, channelName, startSec, durSec, effNom, mNote, modHz, includeCurves);
        attachStereoMetrics(res, startSec, durSec);
        return res;
    }

    if (mode == "complex_envelope")
    {
        const double effHop     = job.value("hopMs", 10.0);
        const int mNote         = job.contains("midiNote") ? job.value("midiNote", -1) : job.value("note", -1);
        const double effNom     = job.value("nominalHz", 0.0);
        const double noteOnSec  = job.value("noteOnSec", 0.0);
        const double noteOffSec = job.value("noteOffSec", 0.0);
        json res                = runComplexEnvelope(wav, signal, channelName, startSec, durSec, effHop, noteOnSec, noteOffSec, effNom, mNote, includeCurves);
        attachStereoMetrics(res, startSec, durSec);
        return res;
    }

    return json{{"error", "Unsupported analysis mode: " + mode}};
}

bool hasCompareTargets(const json& job)
{
    if (job.value("mode", "") == "keytrack")
    {
        const auto notes = job.value("notes", json::array());
        if (!notes.is_array() || notes.empty())
            return false;
        for (const auto& entry : notes)
        {
            if (entry.value("compareWav", std::string()).empty())
                return false;
        }
        return true;
    }
    return !job.value("compareWav", std::string()).empty();
}

std::string formatBuildTimestampIso()
{
    const char* rawDate                      = __DATE__; // "Mmm dd yyyy"
    const char* rawTime                      = __TIME__; // "HH:MM:SS"
    static constexpr const char* kMonths[12] = {
        "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"};
    int month = 1;
    for (int m = 0; m < 12; ++m)
    {
        if (std::strncmp(rawDate, kMonths[m], 3) == 0)
        {
            month = m + 1;
            break;
        }
    }
    const int day  = std::atoi(rawDate + 4);
    const int year = std::atoi(rawDate + 7);
    char buf[32]{};
    std::snprintf(buf, sizeof(buf), "%04d-%02d-%02d %s", year, month, day, rawTime);
    return std::string(buf);
}

void printVersionBanner(std::ostream& os)
{
    os << "ABDAudioLab_Cli v" << abdaudiolab::version::kAppVersion
       << " (Build #" << abdaudiolab::version::kBuildNumber
       << " | Compiled: " << formatBuildTimestampIso() << ")\n";
}

void printNoArgsHelp(std::ostream& os)
{
    printVersionBanner(os);
    os << "Precision Audio Metrology & Reverse Engineering Suite for Hardware Synths and VST3\n"
       << "Developed by " << abdaudiolab::version::kAuthor << " | https://github.com/ajabal/ABDAudioLab\n\n"
       << "USAGE:\n"
       << "  ABDAudioLab_Cli <command> [options]\n"
       << "  ABDAudioLab_Cli --mode <mode> --wav <audio.wav> [options]\n"
       << "  ABDAudioLab_Cli --manifest <campaign.json> [options]\n\n"
       << "PRIMARY COMMANDS:\n"
       << "  compare           A/B verification between hardware and VST3 (5D verdict & null-delta)\n"
       << "  vst3              Headless VST3 operations: inspect, audit determinism, or render offline\n"
       << "  record            Capture physical synth audio with synchronized MIDI / stimulus\n"
       << "  calibrate         Rig metrology calibration: system noise floor & loopback latency\n"
       << "  devices           Enumerate audio interfaces, driver types, and available MIDI ports\n"
       << "  stimulus          Synthesize deterministic test signals (Farina sweep, noise, IMD)\n"
       << "  contract          Validate hardware JSON contract profiles against schema\n"
       << "  capture-campaign  Automate multi-take hardware captures from a recipe JSON\n\n"
       << "DSP ANALYSIS ENGINES (--mode <name>):\n"
       << "  Oscillator/Pitch: self_osc, pitch, keytrack, glide_tracking, waveshaper\n"
       << "  Filter & Transfer: filter\n"
       << "  Dynamics/Spectra: envelope, spectral_envelope, gain_snr\n"
       << "  Time & FX:        delay, reverb, modulation\n"
       << "  Grey-Box & Model: wiener_hammerstein, stage_diff, knob_law, imd, linear_check\n\n"
       << "AI & AUTOMATION:\n"
       << "  --mcp             Start native Model Context Protocol (MCP) JSON-RPC 2.0 server (stdio)\n"
       << "  --schema          Emit complete machine-readable CLI schema in JSON format\n\n"
       << "QUICK START EXAMPLES:\n"
       << "  1. Compare physical synth take vs VST3 software clone:\n"
       << "     ABDAudioLab_Cli compare --ref hardware.wav --cand-vst3 Plugin.vst3 --align --fail-on fail\n\n"
       << "  2. Headless VST3 determinism & state roundtrip audit:\n"
       << "     ABDAudioLab_Cli vst3 audit --plugin Synth.vst3 --midi-note 60\n\n"
       << "  3. Characterize filter frequency response with Kirkeby deconvolution:\n"
       << "     ABDAudioLab_Cli --mode filter --wav dut.wav --ref-wav ref.wav --submode kirkeby --export-ir ir.wav\n\n"
       << "  4. Calibrate audio interface loopback latency and save profile:\n"
       << "     ABDAudioLab_Cli calibrate loopback --device 0 --out-device 0 --profile-out rig.json\n\n"
       << "GETTING HELP:\n"
       << "  Run 'ABDAudioLab_Cli --help' for the complete reference manual with all flags.\n"
       << "  Run 'ABDAudioLab_Cli --list-modes' to view all 25 modes (17 DSP engines + 8 commands).\n"
       << "  Run 'ABDAudioLab_Cli --help <mode>' for detailed options on a specific mode.\n";
}

void printUsage(std::ostream& os)
{
    printVersionBanner(os);
    os << "Precision Audio Metrology & Reverse Engineering Suite for Hardware Synths and VST3\n"
       << "Developed by " << abdaudiolab::version::kAuthor << " | https://github.com/ajabal/ABDAudioLab\n\n"
       << "USAGE:\n"
       << "  ABDAudioLab_Cli <command> [options]\n"
       << "  ABDAudioLab_Cli --mode <mode> --wav <audio.wav> [options]\n"
       << "  ABDAudioLab_Cli --manifest <campaign.json> [options]\n"
       << "  ABDAudioLab_Cli [options]\n\n"
       << "1. WORKFLOW COMMANDS:\n"
       << "  compare           Compare reference vs candidate audio or VST3 (5D verdict, ESR, bands, stereoBands)\n"
       << "                    ABDAudioLab_Cli compare (--ref <wav> | --ref-vst3 <vst3>) (--cand <wav> | --cand-vst3 <vst3>) [options]\n"
       << "  vst3              Headless VST3 inspection, determinism audit, and offline rendering\n"
       << "                    ABDAudioLab_Cli vst3 inspect --plugin <plugin.vst3> [--uid <id>]\n"
       << "                    ABDAudioLab_Cli vst3 audit   --plugin <plugin.vst3> [vst3/midi/sysex options]\n"
       << "                    ABDAudioLab_Cli vst3 render  --plugin <plugin.vst3> --out <render.wav> [vst3/midi/sysex options]\n"
       << "  record            Direct hardware capture with MIDI / audio trigger & latency offset (alias: capture)\n"
       << "                    ABDAudioLab_Cli record --out <capture.wav> [hardware/midi/stimulus options]\n"
       << "  calibrate         Rig metrology calibration (noise floor & closed-loop loopback latency)\n"
       << "                    ABDAudioLab_Cli calibrate noise [--device <sel>] [--driver <type>] [--in-ch 1] [--dur-sec 1.5] [--sr HZ]\n"
       << "                    ABDAudioLab_Cli calibrate loopback [--device <sel>] [--out-device <sel>] [--profile <id>] [--profile-out <json>]\n"
       << "  capture-campaign  Automated or interactive multi-take campaign (recipe JSON -> aligned WAVs + manifest.json)\n"
       << "                    ABDAudioLab_Cli capture-campaign --recipe <recipe.json> --out-dir <dir> [hardware options]\n"
       << "  devices           Enumerate audio interfaces, drivers, MIDI ports, and paired interfaces\n"
       << "                    ABDAudioLab_Cli devices list [--out <devices.json>] [--format summary|pretty|json|markdown]\n"
       << "  stimulus          Synthesize calibration stimuli (farina_sweep, white_noise, pink_noise, sine, amp_ramp, smpte_imd, ccif_imd, sync_pulses, nam_calibration, dirac)\n"
       << "                    ABDAudioLab_Cli stimulus --type <type> --out <stim.wav> [--sr 48000] [--dur-sec 4.0] [--min-f HZ] [--max-f HZ] [--freq-hz HZ] [--amp 0..1] [--bits 24|32f]\n"
       << "  contract          Validate hardware JSON profile against contract schema\n"
       << "                    ABDAudioLab_Cli contract validate --contract <hardware.json> [--out <report.json>]\n\n"
       << "2. STANDALONE DSP ANALYSIS ENGINES (--mode <name>):\n"
       << "  Oscillator/Pitch: self_osc, pitch, keytrack, glide_tracking, waveshaper\n"
       << "  Filter & Transfer: filter\n"
       << "  Dynamics/Spectra: envelope, spectral_envelope, gain_snr\n"
       << "  Time & FX:        delay, reverb, modulation\n"
       << "  Grey-Box & Model: wiener_hammerstein, stage_diff (wet_extract), knob_law (sweep_fit), imd, linear_check\n\n"
       << "3. GLOBAL, OUTPUT & AUTOMATION OPTIONS:\n"
       << "  --format <fmt>         Output format: pretty, json, summary, markdown (default: pretty)\n"
       << "  --out <path>           Output report JSON or target WAV path (record / vst3 render / stimulus)\n"
       << "  --channel <mode>       Channel selector: mono, left, right, mid, side (default: mono)\n"
       << "  --manifest <file.json> Run reproducible batch campaign manifest\n"
       << "  --anchor-job <job_id>  Compute relative dB gains anchored to a reference job ID in manifest\n"
       << "  --include-curves       Include full time/frequency/transfer curve arrays in JSON output\n"
       << "  --allow-partial        Return exit code 0 if manifest completes with non-fatal warnings\n"
       << "  --mcp                  Start Model Context Protocol (MCP) JSON-RPC 2.0 server on stdio\n"
       << "  --schema               Emit complete machine-readable CLI schema JSON\n"
       << "  --list-modes           List all 25 CLI modes and commands\n"
       << "  --version, -v          Display version and build metadata\n"
       << "  --help [mode], -h      Display this manual, or detailed help for <mode>\n\n"
       << "4. VST3, MIDI & UNIVERSAL SYSEX OPTIONS (vst3, compare, record):\n"
       << "  --plugin <file.vst3>   Target VST3 bundle for inspect/audit/render\n"
       << "  --ref-vst3 <f.vst3>    Reference VST3 bundle in compare mode\n"
       << "  --cand-vst3 <f.vst3>   Candidate VST3 bundle in compare mode\n"
       << "  --uid <uid>            Select specific VST3 factory class UID\n"
       << "  --state <file>         Preset/state file path for VST3 render\n"
       << "  --stimulus <wav|spec>  Input audio stimulus WAV (or signal spec in record)\n"
       << "  --sr <hz>              Sample rate in Hz (default: 48000 or WAV native)\n"
       << "  --block-size <16..8192> Processing block size in samples (default: 256)\n"
       << "  --bits <24|32f>        WAV output bit depth (24-bit PCM or 32-bit float)\n"
       << "  --param <key=0..1>     Candidate parameter override (by id, title, or #index; repeatable)\n"
       << "  --ref-param <key=0..1> Reference parameter override in compare mode (repeatable)\n"
       << "  --param-at <s:k=0..1>  Timed candidate parameter change at sec (repeatable)\n"
       << "  --warmup-sec <sec>     Pre-roll silent warmup duration before render (both ref & cand unless overridden)\n"
       << "  --ref-warmup-sec <sec> Reference VST3 warmup duration in compare mode (overrides --warmup-sec)\n"
       << "  --cand-warmup-sec <s>  Candidate VST3 warmup duration in compare mode (overrides --warmup-sec)\n"
       << "  --midi-note, --note N  MIDI note number 0..127 (default: -1 / disabled in vst3 unless set)\n"
       << "  --velocity <1..127>    MIDI Note-On velocity (default: 100)\n"
       << "  --midi-ch <1..16>      MIDI channel 1..16 (default: 1)\n"
       << "  --midi-seq <list>      Multi-note sequence: \"t0:note:vel:dur,t1:note:dur,...\"\n"
       << "  --midi-cc <[s:]cc=v>   MIDI CC 0..127 (static in record; timed sec:cc=val via IMidiMapping in vst3/compare)\n"
       << "  --pitch-bend <[s:]v>   Timed Pitch Bend (-1.0..+1.0; default sec=0.0; repeatable)\n"
       << "  --aftertouch <[s:]v>   Timed Channel Aftertouch (0.0..1.0 or 0..127; default sec=0.0; repeatable)\n"
       << "  --midi-pc <0..127>     MIDI Program Change (record / capture-campaign)\n"
       << "  --midi-nrpn <m:l=v>    MIDI NRPN msb:lsb=value (0..16383, record / capture-campaign)\n"
       << "  --sysex <file.syx>     SysEx dump injected at render start (or warmup)\n"
       << "  --ref-sysex <file.syx> Reference SysEx dump in compare mode\n"
       << "  --sysex-at <s:f.syx>   Timed SysEx file injection at sec (repeatable)\n"
       << "  --sysex-bank <f.syx>   Multi-message .syx bank file (extracts message at --sysex-index)\n"
       << "  --sysex-index <N>      Zero-based message index inside --sysex-bank (default: 0)\n"
       << "  --ref-sysex-bank <f>   Reference .syx bank file in compare mode\n"
       << "  --ref-sysex-index <N>  Zero-based message index inside --ref-sysex-bank\n"
       << "  --sysex-patch <spec>   Generic byte patch(es) offset=val[,offset=val...] (hex 0xNN or dec; repeatable emits 1 frame each)\n"
       << "  --sysex-checksum <s>   7-bit checksum range:pos[:sum7|twos7|xor7] over bytes [start..end) written at pos\n\n"
       << "5. METROLOGICAL ANALYSIS & COMPARISON FLAGS:\n"
       << "  Audio inputs:          --wav <wav> | --cand <wav>   --ref-wav <wav> | --ref <wav>   --compare-wav <wav> --compare-ref-wav <wav>\n"
       << "  Windows & Framing:     --start-sec <sec> --dur-sec <sec> --hop-ms <ms> --note-on-sec <sec> --note-off-sec <sec>\n"
       << "                         --hold-sec <sec> --trim-start-sec <sec> --trim-end-sec <sec>\n"
       << "  Pitch & Tuning:        --nominal-hz <hz> --pivot-note <0..127> --notes-json <json-array>\n"
       << "  Filter & Sweeps:       --submode <psd|kirkeby|smpte|ccif> --topology <lowPass|highPass|bandPass|bandStop|allPass|comb>\n"
       << "                         --min-f <hz> --max-f <hz> --export-ir <ir.wav>\n"
       << "  Residuals & Curve Fit: --noise-floor-db <dbfs> --max-lag-ms <ms> --export-wet <wet.wav> --points-json <json-array>\n"
       << "  Comparison & Gates:    --align | --no-align --normalize-gain --fail-on <none|warn|fail> --export-null-wav <res.wav>\n\n"
       << "6. HARDWARE I/O & CAPTURE CAMPAIGN FLAGS:\n"
       << "  --device <sel>         Audio input device name or index\n"
       << "  --out-device <sel>     Audio output device name or index\n"
       << "  --driver <type>        Audio driver backend filter\n"
       << "  --in-ch <1..64>        Input channel pair base (1-based)\n"
       << "  --out-ch <1..64>       Output channel pair base (1-based)\n"
       << "  --midi-out <sel>       MIDI output port name or index\n"
       << "  --contract <hw.json>   Hardware contract JSON profile\n"
       << "  --profile <id>         Calibration loopback profile ID\n"
       << "  --profile-out <json>   Output path to save calibrated loopback profile\n"
       << "  --latency-samples <N>  Explicit roundtrip latency override in samples (0..480000)\n"
       << "  --preflight            Force 1 kHz gain-staging preflight probe before record\n"
       << "  --skip-preflight       Skip preflight probe before record\n"
       << "  --recipe <file.json>   Capture campaign recipe JSON\n"
       << "  --out-dir <dir>        Output directory for capture-campaign WAVs & manifest.json\n"
       << "  --interactive          Interactive operator prompts during capture-campaign\n"
       << "  --wait-for-signal      Arm audio-threshold trigger instead of immediate capture\n"
       << "  --trigger-threshold-db Input threshold (-90..-1 dBFS) for --wait-for-signal\n"
       << "  --trigger-timeout-sec  Timeout in seconds (0.5..300) for --wait-for-signal\n\n"
       << "EXAMPLES:\n"
       << "  1. A/B VST3 comparison with independent warmups and universal .syx bank transform:\n"
       << "     ABDAudioLab_Cli compare --ref-vst3 Ref.vst3 --cand-vst3 Cand.vst3 --ref-warmup-sec 3.0 --cand-warmup-sec 0.0\n"
       << "       --sysex-bank bank.syx --sysex-index 1 --sysex-patch 7=0x00,8=0x40 --sysex-checksum 5:265:265:sum7 --midi-note 60 --align\n\n"
       << "  2. Track time-varying filter envelope vs reference (STFT spectral_envelope):\n"
       << "     ABDAudioLab_Cli --mode spectral_envelope --wav cand.wav --ref-wav ref.wav --hop-ms 25\n\n"
       << "  3. Measure portamento glide curve & vibrato depth on MIDI note sequence:\n"
       << "     ABDAudioLab_Cli vst3 render --plugin Synth.vst3 --midi-seq \"0.0:60:100:0.6,0.5:72:100:0.8\" --out glide.wav\n"
       << "     ABDAudioLab_Cli --mode glide_tracking --wav glide.wav --hop-ms 10\n\n"
       << "  4. Filter frequency response via Kirkeby deconvolution with IR export:\n"
       << "     ABDAudioLab_Cli --mode filter --wav dut.wav --ref-wav ref.wav --submode kirkeby --topology lowPass --export-ir ir.wav\n\n"
       << "EXIT CODES:\n"
       << "  0  Success (or partial success with --allow-partial)\n"
       << "  1  Runtime, I/O, or metrological analysis error\n"
       << "  2  Invalid CLI syntax, missing argument, or out-of-range parameter\n"
       << "  3  Verdict gate triggered (--fail-on warn|fail condition met in compare mode)\n";
}

void printListModes(std::ostream& os)
{
    printVersionBanner(os);
    os << "Supported Metrological Analysis Engines (25 modes):\n\n"
       << "  " << std::left << std::setw(22) << "MODE" << std::setw(18) << "DOMAIN" << "SUMMARY\n"
       << "  " << std::string(88, '-') << "\n";

    auto getDomain = [](const std::string& name) -> const char* {
        if (name == "self_osc" || name == "pitch" || name == "keytrack" || name == "waveshaper" || name == "glide_tracking")
            return "Oscillator";
        if (name == "filter")
            return "Filter";
        if (name == "envelope" || name == "gain_snr" || name == "spectral_envelope")
            return "Dynamics";
        if (name == "delay" || name == "reverb" || name == "modulation")
            return "Time & FX";
        if (name == "wiener_hammerstein" || name == "stage_diff" || name == "knob_law" || name == "imd" || name == "linear_check")
            return "Grey-Box";
        if (name == "compare")
            return "Verification";
        if (name == "stimulus")
            return "Synthesis";
        if (name == "vst3")
            return "Headless VST3";
        if (name == "calibrate" || name == "record" || name == "devices" || name == "capture-campaign")
            return "Hardware I/O";
        return "Contract";
    };

    for (const auto& desc : kModeDescriptors)
    {
        os << "  " << std::left << std::setw(22) << desc.name
           << std::setw(18) << getDomain(desc.name)
           << desc.summary << "\n";
    }
    os << "\nRun `ABDAudioLab_Cli --help <mode>` for detailed flags, manifest keys, and examples.\n";
}

bool printModeHelp(const std::string& modeName, std::ostream& os, std::ostream& errStream)
{
    const auto* desc = findModeDescriptor(modeName);
    if (!desc)
    {
        errStream << "Unknown mode for --help: '" << modeName << "'\n"
                  << "Run `ABDAudioLab_Cli --list-modes` to inspect supported modes.\n";
        return false;
    }

    printVersionBanner(os);
    os << "--------------------------------------------------------------------------------\n"
       << "Mode:          " << desc->name << "\n"
       << "Description:   " << desc->summary << "\n"
       << "Required:      " << desc->requiredFlags << "\n"
       << "Optional:      " << desc->optionalFlags << "\n"
       << "Manifest keys: " << desc->manifestKeys << "\n"
       << "Output fields: " << desc->outputFields << "\n"
       << "--------------------------------------------------------------------------------\n"
       << "Example:\n  " << desc->example << "\n";
    return true;
}

json buildSchemaJson()
{
    json modesJson = json::array();
    for (const auto& desc : kModeDescriptors)
    {
        modesJson.push_back(json{
            {"name", desc.name},
            {"summary", desc.summary},
            {"requiredFlags", desc.requiredFlags},
            {"optionalFlags", desc.optionalFlags},
            {"manifestKeys", desc.manifestKeys},
            {"outputFields", desc.outputFields},
            {"example", desc.example}});
    }

    return json{
        {"schemaVersion", "1.2.0"},
        {"tool", "ABDAudioLab_Cli"},
        {"version", abdaudiolab::version::kAppVersion},
        {"buildNumber", abdaudiolab::version::kBuildNumber},
        {"buildTimestamp", formatBuildTimestampIso()},
        {"exitCodes", json{
                          {"0", "Success (or partial success with --allow-partial)"},
                          {"1", "Runtime, I/O, or metrological analysis error"},
                          {"2", "Invalid CLI syntax or out-of-range arguments"},
                          {"3", "Verdict gate triggered (--fail-on warn|fail in compare mode)"}}},
        {"globalOptions", json{{"channels", json::array({"mono", "left", "right", "mid", "side"})}, {"formats", json::array({"pretty", "json", "summary", "markdown"})}, {"filterSubmodes", json::array({"psd", "kirkeby"})}, {"filterTopologies", json::array({"lowPass", "highPass", "bandPass", "bandStop", "allPass", "comb"})}, {"manifestTopLevelKeys", json::array({"sampleRate", "anchorJobId", "jobs"})}, {"commonOutputBlocks", json{{"stereoMetrics", json::array({"rmsStereoDbfs", "rmsLeftDbfs", "rmsRightDbfs", "rmsMonoSumDbfs", "rmsSideDbfs", "phaseCancellationDb", "lrBalanceDb", "stereoCorrelation", "peakStereoDbfs", "peakLeftDbfs", "peakRightDbfs"})}, {"stereoBands", json::array({"valid", "sub", "low", "mid", "high", "air"})}, {"anchorMetrics", json::array({"anchorJobId", "hwRmsRelAnchorDb", "swRmsRelAnchorDb", "deltaRelAnchorDb"})}}}, {"flags", json::array({"--aftertouch", "--align", "--allow-partial", "--amp", "--anchor-job", "--bits", "--block-size", "--cand", "--cand-vst3", "--cand-warmup-sec", "--channel", "--compare-ref-wav", "--compare-wav", "--contract", "--device", "--driver", "--dur-sec", "--export-ir", "--export-null-wav", "--export-wet", "--fail-on", "--format", "--freq-hz", "--help", "-h", "--hold-sec", "--hop-ms", "--in-ch", "--include-curves", "--interactive", "--latency-samples", "--list-modes", "--manifest", "--max-f", "--max-lag-ms", "--mcp", "--midi-cc", "--midi-ch", "--midi-note", "--midi-nrpn", "--midi-out", "--midi-pc", "--midi-seq", "--min-f", "--mode", "--no-align", "--noise-floor-db", "--nominal-hz", "--normalize-gain", "--note", "--note-off-sec", "--note-on-sec", "--notes-json", "--out", "--out-ch", "--out-device", "--out-dir", "--param", "--param-at", "--pitch-bend", "--pivot-note", "--plugin", "--points-json", "--preflight", "--profile", "--profile-out", "--recipe", "--ref", "--ref-param", "--ref-sysex", "--ref-sysex-bank", "--ref-sysex-index", "--ref-vst3", "--ref-warmup-sec", "--ref-wav", "--schema", "--skip-preflight", "--sr", "--start-sec", "--state", "--stimulus", "--submode", "--sysex", "--sysex-at", "--sysex-bank", "--sysex-checksum", "--sysex-index", "--sysex-patch", "--topology", "--trigger-threshold-db", "--trigger-timeout-sec", "--trim-end-sec", "--trim-start-sec", "--type", "--uid", "--velocity", "--version", "-v", "--wait-for-signal", "--warmup-sec", "--wav"})}}},
        {"modes", std::move(modesJson)}};
}

std::string formatMetricScalar(const json& v)
{
    if (v.is_number_float())
    {
        std::ostringstream oss;
        oss << std::fixed << std::setprecision(4) << v.get<double>();
        return oss.str();
    }
    if (v.is_number_integer() || v.is_boolean())
        return v.dump();
    if (v.is_string())
        return v.get<std::string>();
    if (v.is_object() && v.contains("value"))
    {
        std::string s          = formatMetricScalar(v.at("value"));
        const std::string unit = v.value("unit", std::string());
        if (!unit.empty())
            s += " " + unit;
        const std::string st = v.value("status", std::string());
        if (!st.empty())
            s += " [" + st + "]";
        return s;
    }
    return "";
}

void appendSummaryBlock(std::ostringstream& oss, const std::string& label, const json& obj)
{
    oss << "  [" << label << "] ";
    if (!obj.is_object())
    {
        oss << "(empty)\n";
        return;
    }
    if (obj.contains("error"))
    {
        oss << "ERROR: " << obj.at("error").get<std::string>() << "\n";
        return;
    }
    oss << "OK\n";
    for (auto it = obj.begin(); it != obj.end(); ++it)
    {
        const std::string& k = it.key();
        if (k == "curves" || k == "h1Taps" || k == "h2Taps" || k == "notes" || k == "taps" || k == "dominantModesHz")
            continue;
        const std::string valStr = formatMetricScalar(it.value());
        if (!valStr.empty())
            oss << "    " << k << ": " << valStr << "\n";
    }
    if (!obj.contains("rmsStereoDbfs") && obj.contains("stereoMetrics") && obj["stereoMetrics"].is_object())
    {
        const auto& sm = obj["stereoMetrics"];
        oss << "    stereoMetrics.rmsStereoDbfs: " << formatMetricScalar(sm.value("rmsStereoDbfs", -120.0)) << "\n"
            << "    stereoMetrics.lrBalanceDb: " << formatMetricScalar(sm.value("lrBalanceDb", 0.0)) << "\n"
            << "    stereoMetrics.stereoCorrelation: " << formatMetricScalar(sm.value("stereoCorrelation", 1.0)) << "\n";
    }
}

std::string formatSummaryReport(const json& report)
{
    std::ostringstream oss;
    oss << "ABDAudioLab_Cli v" << report.value("version", std::string())
        << " (Build #" << report.value("buildNumber", 0) << ")\n";

    if (report.value("mode", std::string()) == "devices" && report.contains("hw") && report["hw"].is_object())
    {
        const auto& hw = report["hw"];
        int inIdx      = 0;
        oss << "\n[Audio Inputs] (use --device <index|substring|exact_name>)\n";
        for (const auto& drv : hw.value("audioDeviceTypes", json::array()))
        {
            const std::string drvName = drv.value("typeName", std::string());
            const int defIn           = drv.value("defaultInputIndex", -1);
            const auto& ins           = drv.value("inputDevices", json::array());
            for (size_t i = 0; i < ins.size(); ++i)
            {
                oss << "  [" << inIdx++ << "] [" << drvName << "] " << ins[i].get<std::string>()
                    << ((static_cast<int>(i) == defIn) ? "  *default" : "") << "\n";
            }
        }
        int outIdx = 0;
        oss << "\n[Audio Outputs]\n";
        for (const auto& drv : hw.value("audioDeviceTypes", json::array()))
        {
            const std::string drvName = drv.value("typeName", std::string());
            const int defOut          = drv.value("defaultOutputIndex", -1);
            const auto& outs          = drv.value("outputDevices", json::array());
            for (size_t i = 0; i < outs.size(); ++i)
            {
                oss << "  [" << outIdx++ << "] [" << drvName << "] " << outs[i].get<std::string>()
                    << ((static_cast<int>(i) == defOut) ? "  *default" : "") << "\n";
            }
        }
        const auto& mIn  = hw.value("midiInputs", json::array());
        const auto& mOut = hw.value("midiOutputs", json::array());
        oss << "\n[MIDI Inputs]\n";
        for (size_t i = 0; i < mIn.size(); ++i)
            oss << "  [" << i << "] " << mIn[i].value("name", std::string()) << "\n";
        oss << "\n[MIDI Outputs]\n";
        for (size_t i = 0; i < mOut.size(); ++i)
            oss << "  [" << i << "] " << mOut[i].value("name", std::string()) << "\n";

        const auto& paired = hw.value("pairedInterfaces", json::array());
        if (!paired.empty())
        {
            oss << "\n[Detected Hardware Interfaces]\n";
            for (const auto& iface : paired)
            {
                oss << "  - " << iface.value("displayName", std::string())
                    << " (audio: " << iface.value("matchedAudioDeviceName", std::string("-"))
                    << ", midi: " << iface.value("matchedMidiDeviceName", std::string("-")) << ")\n";
            }
        }
        return oss.str();
    }

    if (report.contains("jobs") && report["jobs"].is_array())
    {
        const auto& summary = report.value("summary", json::object());
        oss << "Manifest: " << report.value("manifest", std::string())
            << " | Jobs: " << summary.value("jobCount", size_t(0))
            << " | Errors: " << summary.value("errorCount", 0) << "\n";
        if (report.contains("anchor") && report["anchor"].is_object())
            appendSummaryBlock(oss, "anchor", report["anchor"]);
        for (const auto& job : report["jobs"])
        {
            oss << "\n- Job '" << job.value("id", std::string()) << "' (" << job.value("mode", std::string()) << ")\n";
            appendSummaryBlock(oss, "hw", job.value("hw", json::object()));
            if (job.contains("sw"))
                appendSummaryBlock(oss, "sw", job.value("sw", json::object()));
            if (job.contains("deltaSwMinusHw"))
                appendSummaryBlock(oss, "deltaSwMinusHw", job.value("deltaSwMinusHw", json::object()));
            if (job.contains("anchorMetrics"))
                appendSummaryBlock(oss, "anchorMetrics", job.value("anchorMetrics", json::object()));
        }
    }
    else
    {
        oss << "Mode: " << report.value("mode", std::string()) << "\n";
        appendSummaryBlock(oss, "hw", report.value("hw", json::object()));
        if (report.contains("sw"))
            appendSummaryBlock(oss, "sw", report.value("sw", json::object()));
        if (report.contains("deltaSwMinusHw"))
            appendSummaryBlock(oss, "deltaSwMinusHw", report.value("deltaSwMinusHw", json::object()));
    }
    return oss.str();
}

void appendMarkdownTable(std::ostringstream& oss, const std::string& heading, const json& obj)
{
    oss << "### " << heading << "\n\n";
    if (!obj.is_object())
    {
        oss << "_No data._\n\n";
        return;
    }
    if (obj.contains("error"))
    {
        oss << "> **Error:** " << obj.at("error").get<std::string>() << "\n\n";
        return;
    }
    oss << "| Metric | Value |\n|---|---|\n";
    for (auto it = obj.begin(); it != obj.end(); ++it)
    {
        const std::string& k = it.key();
        if (k == "curves" || k == "h1Taps" || k == "h2Taps" || k == "notes" || k == "taps" || k == "dominantModesHz")
            continue;
        const std::string valStr = formatMetricScalar(it.value());
        if (!valStr.empty())
            oss << "| `" << k << "` | `" << valStr << "` |\n";
    }
    if (!obj.contains("rmsStereoDbfs") && obj.contains("stereoMetrics") && obj["stereoMetrics"].is_object())
    {
        const auto& sm = obj["stereoMetrics"];
        oss << "| `stereoMetrics.rmsStereoDbfs` | `" << formatMetricScalar(sm.value("rmsStereoDbfs", -120.0)) << "` |\n"
            << "| `stereoMetrics.lrBalanceDb` | `" << formatMetricScalar(sm.value("lrBalanceDb", 0.0)) << "` |\n"
            << "| `stereoMetrics.stereoCorrelation` | `" << formatMetricScalar(sm.value("stereoCorrelation", 1.0)) << "` |\n";
    }
    oss << "\n";
}

std::string formatMarkdownReport(const json& report)
{
    std::ostringstream oss;
    oss << "# ABDAudioLab CLI Metrology Report\n\n"
        << "* **Tool:** `" << report.value("tool", std::string("ABDAudioLab_Cli")) << "` v"
        << report.value("version", std::string()) << " (Build #" << report.value("buildNumber", 0) << ")\n"
        << "* **Compiled:** `" << report.value("buildTimestamp", std::string()) << "`\n";

    if (report.value("mode", std::string()) == "devices" && report.contains("hw") && report["hw"].is_object())
    {
        const auto& hw = report["hw"];
        int inIdx      = 0;
        oss << "\n[Audio Inputs] (use --device <index|substring|exact_name>)\n";
        for (const auto& drv : hw.value("audioDeviceTypes", json::array()))
        {
            const std::string drvName = drv.value("typeName", std::string());
            const int defIn           = drv.value("defaultInputIndex", -1);
            const auto& ins           = drv.value("inputDevices", json::array());
            for (size_t i = 0; i < ins.size(); ++i)
            {
                oss << "  [" << inIdx++ << "] [" << drvName << "] " << ins[i].get<std::string>()
                    << ((static_cast<int>(i) == defIn) ? "  *default" : "") << "\n";
            }
        }
        int outIdx = 0;
        oss << "\n[Audio Outputs]\n";
        for (const auto& drv : hw.value("audioDeviceTypes", json::array()))
        {
            const std::string drvName = drv.value("typeName", std::string());
            const int defOut          = drv.value("defaultOutputIndex", -1);
            const auto& outs          = drv.value("outputDevices", json::array());
            for (size_t i = 0; i < outs.size(); ++i)
            {
                oss << "  [" << outIdx++ << "] [" << drvName << "] " << outs[i].get<std::string>()
                    << ((static_cast<int>(i) == defOut) ? "  *default" : "") << "\n";
            }
        }
        const auto& mIn  = hw.value("midiInputs", json::array());
        const auto& mOut = hw.value("midiOutputs", json::array());
        oss << "\n[MIDI Inputs]\n";
        for (size_t i = 0; i < mIn.size(); ++i)
            oss << "  [" << i << "] " << mIn[i].value("name", std::string()) << "\n";
        oss << "\n[MIDI Outputs]\n";
        for (size_t i = 0; i < mOut.size(); ++i)
            oss << "  [" << i << "] " << mOut[i].value("name", std::string()) << "\n";

        const auto& paired = hw.value("pairedInterfaces", json::array());
        if (!paired.empty())
        {
            oss << "\n[Detected Hardware Interfaces]\n";
            for (const auto& iface : paired)
            {
                oss << "  - " << iface.value("displayName", std::string())
                    << " (audio: " << iface.value("matchedAudioDeviceName", std::string("-"))
                    << ", midi: " << iface.value("matchedMidiDeviceName", std::string("-")) << ")\n";
            }
        }
        return oss.str();
    }

    if (report.contains("jobs") && report["jobs"].is_array())
    {
        const auto& summary = report.value("summary", json::object());
        oss << "* **Manifest:** `" << report.value("manifest", std::string()) << "`\n"
            << "* **Jobs:** " << summary.value("jobCount", size_t(0))
            << " | **Errors:** " << summary.value("errorCount", 0) << "\n\n";
        if (report.contains("anchor") && report["anchor"].is_object())
            appendMarkdownTable(oss, "Campaign Anchor (`anchor`)", report["anchor"]);
        for (const auto& job : report["jobs"])
        {
            oss << "## Job: `" << job.value("id", std::string()) << "` (`" << job.value("mode", std::string()) << "`)\n\n";
            appendMarkdownTable(oss, "Hardware / Primary (`hw`)", job.value("hw", json::object()));
            if (job.contains("sw"))
                appendMarkdownTable(oss, "Software / Compare (`sw`)", job.value("sw", json::object()));
            if (job.contains("deltaSwMinusHw"))
                appendMarkdownTable(oss, "Delta (`sw - hw`)", job.value("deltaSwMinusHw", json::object()));
            if (job.contains("anchorMetrics"))
                appendMarkdownTable(oss, "Anchor Relative (`anchorMetrics`)", job.value("anchorMetrics", json::object()));
        }
    }
    else
    {
        oss << "* **Mode:** `" << report.value("mode", std::string()) << "`\n\n";
        appendMarkdownTable(oss, "Hardware / Primary (`hw`)", report.value("hw", json::object()));
        if (report.contains("sw"))
            appendMarkdownTable(oss, "Software / Compare (`sw`)", report.value("sw", json::object()));
        if (report.contains("deltaSwMinusHw"))
            appendMarkdownTable(oss, "Delta (`sw - hw`)", report.value("deltaSwMinusHw", json::object()));
    }
    return oss.str();
}

std::string formatReportOutput(const json& report, const std::string& formatMode)
{
    if (formatMode == "json")
        return report.dump();
    if (formatMode == "summary")
        return formatSummaryReport(report);
    if (formatMode == "markdown")
        return formatMarkdownReport(report);
    return report.dump(2);
}

} // namespace

int runAudioLabCli(int argc, const char* const* argv, std::ostream& outStream, std::ostream& errStream)
{
    if (argc > 1 && std::string(argv[1]) == "--mcp")
        return runAudioLabMcpLoop(std::cin, outStream, errStream);

    std::string manifestPath;
    std::string anchorJobIdCli;
    std::string outPath;
    std::string mode;
    std::string wavPath;
    std::string refWavPath;
    std::string compareWavPath;
    std::string compareRefWavPath;
    std::string submode     = "psd";
    std::string topology    = "lowPass";
    std::string channelMode = "mono";
    std::string formatMode  = "pretty";
    std::string exportIrWav;
    std::string exportWetWav;
    std::string exportNullWav;
    std::string failOn = "none";
    std::string notesJsonStr;
    std::string pointsJsonStr;
    std::string stimType = "farina_sweep";
    std::string contractPath;
    std::string pluginPath;
    std::string vst3StatePath;
    std::string vst3SysexPath;
    std::string refVst3SysexPath;
    std::string sysexBankPath;
    int sysexBankIndex = -1;
    std::string refSysexBankPath;
    int refSysexBankIndex = -1;
    std::string pluginUid;
    std::string stimulusPath;
    std::string refVst3Path;
    std::string candVst3Path;
    std::string audioDeviceName;
    std::string audioOutDeviceName;
    std::string audioDriverType;
    std::string midiOutSelector;
    std::string loopbackProfileId;
    std::string loopbackProfileOut;
    std::string campaignRecipePath;
    std::string campaignOutDir;
    int inputChannelOneBased   = 1;
    int outputChannelOneBased  = 1;
    int midiChannel            = 1;
    int latencySamplesOverride = -1;
    bool skipPreflight         = false;
    bool forcePreflight        = false;
    bool waitForSignal         = false;
    bool interactiveCampaign   = false;
    bool resumeCampaign        = false;
    bool probeMidiIdentity     = false;
    int captureChannels        = 1;
    bool hasCaptureChannels    = false;
    int settleMsOverride       = -1;
    double triggerThresholdDb  = -45.0;
    double triggerTimeoutSec   = 15.0;
    MidiSetupSpec midiSetup;
    std::vector<std::pair<std::string, float>> paramOverrides;
    std::vector<std::pair<std::string, float>> refParamOverrides;
#if defined(ABDAUDIOLAB_NO_JUCE)
    std::vector<abdaudiolab::cli::vst3::TimedParamChange> timedParams;
    std::vector<abdaudiolab::cli::vst3::TimedSysExChange> timedSysEx;
    abdaudiolab::cli::vst3::ExtendedMidiOptions extMidi;
#endif
    double startSec      = 0.0;
    double durSec        = 0.0;
    double hopMs         = 0.0;
    double nominalHz     = 0.0;
    double noteOnSec     = 0.05;
    double noteOffSec    = 1.50;
    double warmupSec     = 0.0;
    double refWarmupSec  = 0.0;
    double candWarmupSec = 0.0;
    bool hasRefWarmup    = false;
    bool hasCandWarmup   = false;
    double holdSec       = 0.04;
    double trimStartSec  = 0.08;
    double trimEndSec    = 0.0;
    double noiseFloorDb  = -85.0;
    double maxLagMs      = 5.0;
    double modHz         = 0.0;
    std::string exportCppLutPath;
    std::string tableName;
    double stimSampleRate = 48000.0;
    bool hasExplicitSr    = false;
    double stimFreqHz     = 1000.0;
    double stimAmp        = 0.5;
    int stimBits          = 32;
    int blockSize         = 256;
    int midiVelocity      = 100;
    bool hasNoiseFloorDb  = false;
    double minFreqHz      = 20.0;
    double maxFreqHz      = 20000.0;
    int pivotNote         = 60;
    int midiNote          = -1;
    bool includeCurves    = false;
    bool allowPartial     = false;
    bool alignCompare     = true;
    bool normalizeGain    = false;

    auto requireNextArg = [&](int& i, const std::string& flag, std::string& outVal) -> bool {
        if (i + 1 >= argc)
        {
            errStream << "Missing value for argument: " << flag << "\n";
            return false;
        }
        outVal = argv[++i];
        return true;
    };

    if (argc <= 1)
    {
        printNoArgsHelp(errStream);
        return 2;
    }

    int startArgIdx = 1;
    if (argc > 1 && std::string(argv[1]) == "compare")
    {
        mode        = "compare";
        startArgIdx = 2;
    }
    else if (argc > 1 && std::string(argv[1]) == "stimulus")
    {
        mode        = "stimulus";
        durSec      = 4.0;
        startArgIdx = 2;
    }
    else if (argc > 1 && std::string(argv[1]) == "contract")
    {
        if (argc <= 2 || std::string(argv[2]) != "validate")
        {
            errStream << "Usage: ABDAudioLab_Cli contract validate --contract <hardware.json>\n";
            return 2;
        }
        mode        = "contract_validate";
        startArgIdx = 3;
    }
    else if (argc > 1 && std::string(argv[1]) == "devices")
    {
        if (argc <= 2 || std::string(argv[2]) != "list")
        {
            errStream << "Usage: ABDAudioLab_Cli devices list [--out <devices.json>] [--format <summary|pretty|json|markdown>]\n";
            return 2;
        }
        mode        = "devices_list";
        formatMode  = "summary";
        startArgIdx = 3;
    }
    else if (argc > 1 && std::string(argv[1]) == "vst3")
    {
        if (argc <= 2)
        {
            errStream << "Usage: ABDAudioLab_Cli vst3 <inspect|render> --plugin <ruta.vst3> ...\n";
            return 2;
        }
        const std::string sub(argv[2]);
        if (sub == "inspect")
            mode = "vst3_inspect";
        else if (sub == "audit")
        {
            mode   = "vst3_audit";
            durSec = 1.0;
        }
        else if (sub == "render")
        {
            mode   = "vst3_render";
            durSec = 2.0;
        }
        else
        {
            errStream << "Unknown vst3 subcommand '" << sub << "' (expected inspect|audit|render)\n";
            return 2;
        }
        startArgIdx = 3;
    }
    else if (argc > 1 && std::string(argv[1]) == "calibrate")
    {
        if (argc <= 2)
        {
            errStream << "Usage: ABDAudioLab_Cli calibrate <noise|loopback> ...\n";
            return 2;
        }
        const std::string sub(argv[2]);
        if (sub == "noise")
        {
            mode   = "calibrate_noise";
            durSec = 1.5;
        }
        else if (sub == "loopback")
        {
            mode = "calibrate_loopback";
        }
        else
        {
            errStream << "Unknown calibrate subcommand '" << sub << "' (expected noise|loopback)\n";
            return 2;
        }
        startArgIdx = 3;
    }
    else if (argc > 1 && (std::string(argv[1]) == "record" || std::string(argv[1]) == "capture"))
    {
        mode        = "record";
        durSec      = 3.0;
        startArgIdx = 2;
    }
    else if (argc > 1 && std::string(argv[1]) == "capture-campaign")
    {
        mode        = "capture_campaign";
        startArgIdx = 2;
    }

    for (int i = startArgIdx; i < argc; ++i)
    {
        const std::string arg(argv[i]);
        if (arg == "--help" || arg == "-h")
        {
            if (i + 1 < argc && argv[i + 1][0] != '-')
            {
                const std::string helpMode(argv[++i]);
                return printModeHelp(helpMode, outStream, errStream) ? 0 : 2;
            }
            printUsage(outStream);
            return 0;
        }
        else if (arg == "--version" || arg == "-v")
        {
            printVersionBanner(outStream);
            return 0;
        }
        else if (arg == "--list-modes")
        {
            printListModes(outStream);
            return 0;
        }
        else if (arg == "--schema")
        {
            outStream << buildSchemaJson().dump(2) << "\n";
            return 0;
        }
        else if (arg == "--include-curves")
        {
            includeCurves = true;
        }
        else if (arg == "--allow-partial")
        {
            allowPartial = true;
        }
        else if (arg == "--manifest")
        {
            if (!requireNextArg(i, arg, manifestPath)) return 2;
        }
        else if (arg == "--anchor-job")
        {
            if (!requireNextArg(i, arg, anchorJobIdCli)) return 2;
        }
        else if (arg == "--out")
        {
            if (!requireNextArg(i, arg, outPath)) return 2;
        }
        else if (arg == "--export-cpp-lut")
        {
            if (!requireNextArg(i, arg, exportCppLutPath)) return 2;
        }
        else if (arg == "--table-name")
        {
            if (!requireNextArg(i, arg, tableName)) return 2;
        }
        else if (arg == "--mod-hz")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseDoubleStrict(raw, arg, modHz, errStream)) return 2;
        }
        else if (arg == "--mode")
        {
            if (!requireNextArg(i, arg, mode)) return 2;
        }
        else if (arg == "--wav" || arg == "--cand")
        {
            if (!requireNextArg(i, arg, wavPath)) return 2;
        }
        else if (arg == "--ref-wav" || arg == "--ref")
        {
            if (!requireNextArg(i, arg, refWavPath)) return 2;
        }
        else if (arg == "--align")
        {
            alignCompare = true;
        }
        else if (arg == "--no-align")
        {
            alignCompare = false;
        }
        else if (arg == "--normalize-gain")
        {
            normalizeGain = true;
        }
        else if (arg == "--fail-on")
        {
            if (!requireNextArg(i, arg, failOn)) return 2;
            if (failOn != "none" && failOn != "warn" && failOn != "fail")
            {
                errStream << "Invalid --fail-on value '" << failOn << "' (expected none|warn|fail)\n";
                return 2;
            }
        }
        else if (arg == "--export-null-wav")
        {
            if (!requireNextArg(i, arg, exportNullWav)) return 2;
        }
        else if (arg == "--export-wet")
        {
            if (!requireNextArg(i, arg, exportWetWav)) return 2;
        }
        else if (arg == "--max-lag-ms")
        {
            std::string val;
            if (!requireNextArg(i, arg, val) || !parseDoubleStrict(val, arg, maxLagMs, errStream)) return 2;
            if (maxLagMs < 0.0)
            {
                errStream << "Invalid --max-lag-ms value: " << val << "\n";
                return 2;
            }
        }
        else if (arg == "--compare-wav")
        {
            if (!requireNextArg(i, arg, compareWavPath)) return 2;
        }
        else if (arg == "--compare-ref-wav")
        {
            if (!requireNextArg(i, arg, compareRefWavPath)) return 2;
        }
        else if (arg == "--submode")
        {
            if (!requireNextArg(i, arg, submode)) return 2;
        }
        else if (arg == "--topology")
        {
            if (!requireNextArg(i, arg, topology)) return 2;
        }
        else if (arg == "--channel")
        {
            if (!requireNextArg(i, arg, channelMode)) return 2;
        }
        else if (arg == "--format")
        {
            if (!requireNextArg(i, arg, formatMode)) return 2;
        }
        else if (arg == "--export-ir")
        {
            if (!requireNextArg(i, arg, exportIrWav)) return 2;
        }
        else if (arg == "--notes-json")
        {
            if (!requireNextArg(i, arg, notesJsonStr)) return 2;
        }
        else if (arg == "--points-json")
        {
            if (!requireNextArg(i, arg, pointsJsonStr)) return 2;
        }
        else if (arg == "--type")
        {
            if (!requireNextArg(i, arg, stimType)) return 2;
        }
        else if (arg == "--contract")
        {
            if (!requireNextArg(i, arg, contractPath)) return 2;
        }
        else if (arg == "--sr")
        {
            std::string val;
            if (!requireNextArg(i, arg, val) || !parseDoubleStrict(val, arg, stimSampleRate, errStream)) return 2;
            if (stimSampleRate <= 0.0)
            {
                errStream << "Invalid --sr value: " << val << "\n";
                return 2;
            }
            hasExplicitSr = true;
        }
        else if (arg == "--freq-hz")
        {
            std::string val;
            if (!requireNextArg(i, arg, val) || !parseDoubleStrict(val, arg, stimFreqHz, errStream)) return 2;
            if (stimFreqHz <= 0.0)
            {
                errStream << "Invalid --freq-hz value: " << val << "\n";
                return 2;
            }
        }
        else if (arg == "--amp")
        {
            std::string val;
            if (!requireNextArg(i, arg, val) || !parseDoubleStrict(val, arg, stimAmp, errStream)) return 2;
            if (stimAmp <= 0.0 || stimAmp > 1.0)
            {
                errStream << "Invalid --amp value (must be in (0, 1.0]): " << val << "\n";
                return 2;
            }
        }
        else if (arg == "--bits")
        {
            std::string val;
            if (!requireNextArg(i, arg, val)) return 2;
            if (val == "24")
                stimBits = 24;
            else if (val == "32" || val == "32f")
                stimBits = 32;
            else
            {
                errStream << "Invalid --bits value '" << val << "' (expected 24 or 32f)\n";
                return 2;
            }
        }
        else if (arg == "--start-sec")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseDoubleStrict(raw, arg, startSec, errStream)) return 2;
        }
        else if (arg == "--dur-sec")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseDoubleStrict(raw, arg, durSec, errStream)) return 2;
        }
        else if (arg == "--hop-ms")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseDoubleStrict(raw, arg, hopMs, errStream)) return 2;
            if (hopMs <= 0.0)
            {
                errStream << "Invalid --hop-ms value (must be > 0): " << raw << "\n";
                return 2;
            }
        }
        else if (arg == "--nominal-hz")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseDoubleStrict(raw, arg, nominalHz, errStream)) return 2;
        }
        else if (arg == "--note-on-sec")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseDoubleStrict(raw, arg, noteOnSec, errStream)) return 2;
        }
        else if (arg == "--note-off-sec")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseDoubleStrict(raw, arg, noteOffSec, errStream)) return 2;
        }
        else if (arg == "--warmup-sec")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseDoubleStrict(raw, arg, warmupSec, errStream)) return 2;
        }
        else if (arg == "--ref-warmup-sec")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseDoubleStrict(raw, arg, refWarmupSec, errStream)) return 2;
            hasRefWarmup = true;
        }
        else if (arg == "--cand-warmup-sec")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseDoubleStrict(raw, arg, candWarmupSec, errStream)) return 2;
            hasCandWarmup = true;
        }
        else if (arg == "--hold-sec")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseDoubleStrict(raw, arg, holdSec, errStream)) return 2;
        }
        else if (arg == "--trim-start-sec")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseDoubleStrict(raw, arg, trimStartSec, errStream)) return 2;
        }
        else if (arg == "--trim-end-sec")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseDoubleStrict(raw, arg, trimEndSec, errStream)) return 2;
        }
        else if (arg == "--noise-floor-db")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseDoubleStrict(raw, arg, noiseFloorDb, errStream)) return 2;
            hasNoiseFloorDb = true;
        }
        else if (arg == "--min-f")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseDoubleStrict(raw, arg, minFreqHz, errStream)) return 2;
        }
        else if (arg == "--max-f")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseDoubleStrict(raw, arg, maxFreqHz, errStream)) return 2;
        }
        else if (arg == "--pivot-note")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseIntStrict(raw, arg, 0, 127, pivotNote, errStream)) return 2;
        }
        else if (arg == "--midi-note" || arg == "--note")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseIntStrict(raw, arg, 0, 127, midiNote, errStream)) return 2;
        }
        else if (arg == "--plugin")
        {
            if (!requireNextArg(i, arg, pluginPath)) return 2;
        }
        else if (arg == "--state")
        {
            if (!requireNextArg(i, arg, vst3StatePath)) return 2;
        }
        else if (arg == "--sysex")
        {
            if (!requireNextArg(i, arg, vst3SysexPath)) return 2;
        }
        else if (arg == "--ref-sysex")
        {
            if (!requireNextArg(i, arg, refVst3SysexPath)) return 2;
        }
        else if (arg == "--sysex-bank")
        {
            if (!requireNextArg(i, arg, sysexBankPath)) return 2;
        }
        else if (arg == "--sysex-index")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseIntStrict(raw, arg, 0, 16384, sysexBankIndex, errStream)) return 2;
        }
        else if (arg == "--ref-sysex-bank")
        {
            if (!requireNextArg(i, arg, refSysexBankPath)) return 2;
        }
        else if (arg == "--ref-sysex-index")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseIntStrict(raw, arg, 0, 16384, refSysexBankIndex, errStream)) return 2;
        }
        else if (arg == "--sysex-patch")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw)) return 2;
#if defined(ABDAUDIOLAB_NO_JUCE)
            abdaudiolab::cli::SysexBytePatch patch;
            std::string pErr;
            if (!abdaudiolab::cli::parseSysexPatchArg(raw, patch, pErr))
            {
                errStream << pErr << "\n";
                return 2;
            }
            extMidi.sysexTransform.patches.push_back(std::move(patch));
#endif
        }
        else if (arg == "--sysex-checksum")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw)) return 2;
#if defined(ABDAUDIOLAB_NO_JUCE)
            std::string cErr;
            if (!abdaudiolab::cli::parseSysexChecksumArg(raw, extMidi.sysexTransform.checksum, cErr))
            {
                errStream << cErr << "\n";
                return 2;
            }
#endif
        }
        else if (arg == "--uid")
        {
            if (!requireNextArg(i, arg, pluginUid)) return 2;
        }
        else if (arg == "--stimulus")
        {
            if (!requireNextArg(i, arg, stimulusPath)) return 2;
        }
        else if (arg == "--cand-vst3")
        {
            if (!requireNextArg(i, arg, candVst3Path)) return 2;
        }
        else if (arg == "--device")
        {
            if (!requireNextArg(i, arg, audioDeviceName)) return 2;
        }
        else if (arg == "--driver")
        {
            if (!requireNextArg(i, arg, audioDriverType)) return 2;
        }
        else if (arg == "--in-ch")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseIntStrict(raw, arg, 1, 64, inputChannelOneBased, errStream)) return 2;
        }
        else if (arg == "--out-device")
        {
            if (!requireNextArg(i, arg, audioOutDeviceName)) return 2;
        }
        else if (arg == "--out-ch")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseIntStrict(raw, arg, 1, 64, outputChannelOneBased, errStream)) return 2;
        }
        else if (arg == "--midi-out")
        {
            if (!requireNextArg(i, arg, midiOutSelector)) return 2;
        }
        else if (arg == "--midi-ch")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseIntStrict(raw, arg, 1, 16, midiChannel, errStream)) return 2;
        }
        else if (arg == "--profile")
        {
            if (!requireNextArg(i, arg, loopbackProfileId)) return 2;
        }
        else if (arg == "--profile-out")
        {
            if (!requireNextArg(i, arg, loopbackProfileOut)) return 2;
        }
        else if (arg == "--latency-samples")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseIntStrict(raw, arg, 0, 480000, latencySamplesOverride, errStream)) return 2;
        }
        else if (arg == "--skip-preflight")
        {
            skipPreflight = true;
        }
        else if (arg == "--preflight")
        {
            forcePreflight = true;
        }
        else if (arg == "--recipe")
        {
            if (!requireNextArg(i, arg, campaignRecipePath)) return 2;
        }
        else if (arg == "--out-dir")
        {
            if (!requireNextArg(i, arg, campaignOutDir)) return 2;
        }
        else if (arg == "--wait-for-signal")
        {
            waitForSignal = true;
        }
        else if (arg == "--interactive")
        {
            interactiveCampaign = true;
        }
        else if (arg == "--resume")
        {
            resumeCampaign = true;
        }
        else if (arg == "--midi-probe")
        {
            probeMidiIdentity = true;
        }
        else if (arg == "--channels")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseIntStrict(raw, arg, 1, 2, captureChannels, errStream)) return 2;
            hasCaptureChannels = true;
        }
        else if (arg == "--settle-ms")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseIntStrict(raw, arg, 0, 5000, settleMsOverride, errStream)) return 2;
            midiSetup.settleMs = settleMsOverride;
        }
        else if (arg == "--midi-events-json")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw)) return 2;
            try
            {
                const json arr = json::parse(raw);
                if (!arr.is_array())
                {
                    errStream << "--midi-events-json must be a JSON array\n";
                    return 2;
                }
                for (const auto& evObj : arr)
                {
                    if (!evObj.is_object()) continue;
                    MidiTimedEventSpec ev;
                    ev.tSec = evObj.value("tSec", 0.0);
                    ev.type = evObj.value("type", std::string());
                    if (ev.type == "noteOn" || ev.type == "noteOff")
                    {
                        ev.a = evObj.value("note", 60);
                        ev.b = evObj.value("velocity", ev.type == "noteOn" ? 100 : 0);
                    }
                    else if (ev.type == "cc")
                    {
                        ev.a = evObj.value("cc", 0);
                        ev.b = evObj.value("value", 0);
                    }
                    else if (ev.type == "pitchBend" || ev.type == "programChange")
                    {
                        ev.a = evObj.value("value", evObj.value("program", 8192));
                    }
                    if (!ev.type.empty())
                        midiSetup.timedEvents.push_back(std::move(ev));
                }
            }
            catch (const std::exception& e)
            {
                errStream << "Invalid --midi-events-json: " << e.what() << "\n";
                return 2;
            }
        }
        else if (arg == "--trigger-threshold-db")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseDoubleStrict(raw, arg, triggerThresholdDb, errStream)) return 2;
            if (triggerThresholdDb < -90.0 || triggerThresholdDb > -1.0)
            {
                errStream << "Invalid --trigger-threshold-db value (expected -90..-1): " << raw << "\n";
                return 2;
            }
        }
        else if (arg == "--trigger-timeout-sec")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseDoubleStrict(raw, arg, triggerTimeoutSec, errStream)) return 2;
            if (triggerTimeoutSec < 0.5 || triggerTimeoutSec > 300.0)
            {
                errStream << "Invalid --trigger-timeout-sec value (expected 0.5..300): " << raw << "\n";
                return 2;
            }
        }
        else if (arg == "--ref-vst3")
        {
            if (!requireNextArg(i, arg, refVst3Path)) return 2;
        }
        else if (arg == "--midi-pc")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseIntStrict(raw, arg, 0, 127, midiSetup.programChange, errStream)) return 2;
        }
        else if (arg == "--midi-cc")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw)) return 2;
            const auto eqPos = raw.find('=');
            if (eqPos == std::string::npos || eqPos == 0 || eqPos + 1 >= raw.size())
            {
                errStream << "Invalid --midi-cc format '" << raw << "' (expected [sec:]cc=val)\n";
                return 2;
            }
            const std::string lhs = raw.substr(0, eqPos);
            const auto colPos     = lhs.find(':');
            double ccSec          = 0.0;
            std::string ccStr     = lhs;
            if (colPos != std::string::npos)
            {
                if (!parseDoubleStrict(lhs.substr(0, colPos), arg, ccSec, errStream) || ccSec < 0.0)
                    return 2;
                ccStr = lhs.substr(colPos + 1);
            }
            int ccNum = 0, ccVal = 0;
            if (!parseIntStrict(ccStr, arg, 0, 127, ccNum, errStream) || !parseIntStrict(raw.substr(eqPos + 1), arg, 0, 127, ccVal, errStream))
                return 2;
            midiSetup.ccValues.emplace_back(ccNum, ccVal);
#if defined(ABDAUDIOLAB_NO_JUCE)
            extMidi.midiCc.push_back({ccSec, ccNum, ccVal, std::max(0, midiChannel - 1)});
#endif
        }
        else if (arg == "--midi-seq")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw)) return 2;
#if defined(ABDAUDIOLAB_NO_JUCE)
            std::string seqErr;
            if (!parseMidiSeqArg(raw, extMidi.midiSeq, seqErr))
            {
                errStream << seqErr << "\n";
                return 2;
            }
#endif
        }
        else if (arg == "--pitch-bend")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw)) return 2;
            double pbSec = 0.0, pbVal = 0.0;
            std::string pbErr;
            if (!parseTimedFloatArg(raw, -1.0, 1.0, false, pbSec, pbVal, pbErr, "--pitch-bend"))
            {
                errStream << pbErr << "\n";
                return 2;
            }
#if defined(ABDAUDIOLAB_NO_JUCE)
            extMidi.pitchBend.push_back({pbSec, pbVal, std::max(0, midiChannel - 1)});
#endif
        }
        else if (arg == "--aftertouch")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw)) return 2;
            double atSec = 0.0, atVal = 0.0;
            std::string atErr;
            if (!parseTimedFloatArg(raw, 0.0, 1.0, true, atSec, atVal, atErr, "--aftertouch"))
            {
                errStream << atErr << "\n";
                return 2;
            }
#if defined(ABDAUDIOLAB_NO_JUCE)
            extMidi.aftertouch.push_back({atSec, atVal, std::max(0, midiChannel - 1)});
#endif
        }
        else if (arg == "--midi-nrpn")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw)) return 2;
            const auto colPos = raw.find(':');
            const auto eqPos  = raw.find('=');
            if (colPos == std::string::npos || eqPos == std::string::npos || eqPos <= colPos + 1)
            {
                errStream << "Invalid --midi-nrpn format '" << raw << "' (expected msb:lsb=val)\n";
                return 2;
            }
            int msb = 0, lsb = 0, val = 0;
            if (!parseIntStrict(raw.substr(0, colPos), arg, 0, 127, msb, errStream) || !parseIntStrict(raw.substr(colPos + 1, eqPos - colPos - 1), arg, 0, 127, lsb, errStream) || !parseIntStrict(raw.substr(eqPos + 1), arg, 0, 16383, val, errStream))
                return 2;
            midiSetup.nrpnValues.push_back({msb, lsb, val});
        }
        else if (arg == "--ref-param")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw)) return 2;
            const auto eqPos = raw.find('=');
            if (eqPos == std::string::npos || eqPos == 0 || eqPos + 1 >= raw.size())
            {
                errStream << "Invalid --ref-param format '" << raw << "' (expected id=val)\n";
                return 2;
            }
            const std::string key = raw.substr(0, eqPos);
            double val            = 0.0;
            if (!parseDoubleStrict(raw.substr(eqPos + 1), arg, val, errStream))
                return 2;
            refParamOverrides.emplace_back(key, static_cast<float>(val));
        }
        else if (arg == "--block-size")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseIntStrict(raw, arg, 16, 8192, blockSize, errStream)) return 2;
        }
        else if (arg == "--velocity")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw) || !parseIntStrict(raw, arg, 1, 127, midiVelocity, errStream)) return 2;
        }
        else if (arg == "--param")
        {
            std::string raw;
            if (!requireNextArg(i, arg, raw)) return 2;
            const auto eqPos = raw.find('=');
            if (eqPos == std::string::npos || eqPos == 0 || eqPos + 1 >= raw.size())
            {
                errStream << "Invalid --param format '" << raw << "' (expected id=val)\n";
                return 2;
            }
            const std::string key = raw.substr(0, eqPos);
            double val            = 0.0;
            if (!parseDoubleStrict(raw.substr(eqPos + 1), arg, val, errStream))
                return 2;
            paramOverrides.emplace_back(key, static_cast<float>(val));
        }
        else if (arg == "--param-at")
        {
            // Formato: <segundos>:<clave>=<0..1>. Se aplica a mitad del render.
            std::string raw;
            if (!requireNextArg(i, arg, raw)) return 2;
            const auto colon = raw.find(':');
            const auto eqPos = (colon == std::string::npos) ? std::string::npos : raw.find('=', colon + 1);
            if (colon == std::string::npos || eqPos == std::string::npos || colon == 0 || eqPos <= colon + 1)
            {
                errStream << "Invalid --param-at format '" << raw
                          << "' (expected sec:id=val)\n";
                return 2;
            }
            double sec = 0.0;
            double val = 0.0;
            if (!parseDoubleStrict(raw.substr(0, colon), arg, sec, errStream)) return 2;
            if (sec < 0.0)
            {
                errStream << "Invalid --param-at time '" << raw << "' (must be >= 0)\n";
                return 2;
            }
            if (!parseDoubleStrict(raw.substr(eqPos + 1), arg, val, errStream)) return 2;
            abdaudiolab::cli::vst3::TimedParamChange tc;
            tc.sec   = sec;
            tc.key   = raw.substr(colon + 1, eqPos - colon - 1);
            tc.value = static_cast<float>(std::clamp(val, 0.0, 1.0));
            timedParams.push_back(std::move(tc));
        }
        else if (arg == "--sysex-at")
        {
            // Formato: <segundos>:<ruta.syx>. Se envia a mitad del render.
            std::string raw;
            if (!requireNextArg(i, arg, raw)) return 2;
            const auto colon = raw.find(':');
            if (colon == std::string::npos || colon == 0 || colon + 1 >= raw.size())
            {
                errStream << "Invalid --sysex-at format '" << raw
                          << "' (expected sec:path.syx)\n";
                return 2;
            }
            double sec = 0.0;
            if (!parseDoubleStrict(raw.substr(0, colon), arg, sec, errStream)) return 2;
            if (sec < 0.0)
            {
                errStream << "Invalid --sysex-at time '" << raw << "' (must be >= 0)\n";
                return 2;
            }
            abdaudiolab::cli::vst3::TimedSysExChange ts;
            ts.sec  = sec;
            ts.path = raw.substr(colon + 1);
            timedSysEx.push_back(std::move(ts));
        }
        else
        {
            errStream << "Error: Unknown argument '" << arg << "'\n\n"
                      << "Run 'ABDAudioLab_Cli --help' for available commands and options.\n";
            return 2;
        }
    }

    if (!isValidChannelMode(channelMode))
    {
        errStream << "Invalid --channel value: '" << channelMode << "' (expected mono|left|right|mid|side)\n";
        return 2;
    }
    if (!isValidFormatMode(formatMode))
    {
        errStream << "Invalid --format value: '" << formatMode << "' (expected pretty|json|summary|markdown)\n";
        return 2;
    }
    if (mode == "imd")
    {
        if (submode == "psd")
            submode = "smpte";
        if (submode != "smpte" && submode != "ccif" && submode != "SMPTE" && submode != "CCIF")
        {
            errStream << "Invalid --submode value for imd: '" << submode << "' (expected smpte|ccif)\n";
            return 2;
        }
    }
    else if (!isValidSubmode(submode))
    {
        errStream << "Invalid --submode value: '" << submode << "' (expected psd|kirkeby)\n";
        return 2;
    }
    if (startSec < 0.0 || durSec < 0.0 || noteOnSec < 0.0 || noteOffSec < 0.0 || holdSec < 0.0 || trimStartSec < 0.0 || trimEndSec < 0.0 || nominalHz < 0.0)
    {
        errStream << "Timing and frequency CLI flags cannot be negative.\n";
        return 2;
    }
    if (trimEndSec > 0.0 && trimEndSec <= trimStartSec)
    {
        errStream << "Invalid reverb trim window: --trim-end-sec (" << trimEndSec
                  << ") must be greater than --trim-start-sec (" << trimStartSec << ").\n";
        return 2;
    }
    if (hasNoiseFloorDb && noiseFloorDb >= 0.0)
    {
        errStream << "Invalid --noise-floor-db (" << noiseFloorDb << "): must be strictly < 0.0 dBFS.\n";
        return 2;
    }
    if (minFreqHz <= 0.0 || maxFreqHz <= minFreqHz)
    {
        errStream << "Invalid frequency range: --min-f (" << minFreqHz
                  << ") must be > 0 and < --max-f (" << maxFreqHz << ").\n";
        return 2;
    }
    if (!anchorJobIdCli.empty() && manifestPath.empty())
    {
        errStream << "--anchor-job requires --manifest <manifest.json>.\n";
        return 2;
    }

    json report;
    report["schemaVersion"]  = "1.2.0";
    report["tool"]           = "ABDAudioLab_Cli";
    report["version"]        = abdaudiolab::version::kAppVersion;
    report["buildNumber"]    = abdaudiolab::version::kBuildNumber;
    report["buildTimestamp"] = formatBuildTimestampIso();

    int errorCount = 0;

    if (!manifestPath.empty())
    {
        std::ifstream ifs(manifestPath);
        if (!ifs.is_open())
        {
            errStream << "Unable to open manifest: " << manifestPath << "\n";
            return 1;
        }

        json manifest;
        try
        {
            ifs >> manifest;
        }
        catch (const std::exception& e)
        {
            errStream << "Invalid JSON manifest: " << e.what() << "\n";
            return 2;
        }

        if (!manifest.is_object() || !manifest.contains("jobs") || !manifest["jobs"].is_array())
        {
            errStream << "Invalid JSON manifest: top-level object must contain a 'jobs' array.\n";
            return 2;
        }

        std::string effAnchorJobId = anchorJobIdCli;
        if (effAnchorJobId.empty() && manifest.contains("anchorJobId"))
        {
            if (!manifest["anchorJobId"].is_string())
            {
                errStream << "Invalid JSON manifest: 'anchorJobId' must be a string.\n";
                return 2;
            }
            effAnchorJobId = manifest["anchorJobId"].get<std::string>();
        }

        const auto& jobs = manifest["jobs"];
        if (!effAnchorJobId.empty())
        {
            bool anchorFound = false;
            for (const auto& job : jobs)
            {
                if (job.is_object() && job.value("id", std::string()) == effAnchorJobId)
                {
                    anchorFound = true;
                    break;
                }
            }
            if (!anchorFound)
            {
                errStream << "Anchor job id '" << effAnchorJobId << "' not found in manifest jobs[].\n";
                return 2;
            }
        }

        report["manifest"]   = manifestPath;
        report["sampleRate"] = manifest.value("sampleRate", 44100.0);

        std::vector<json> jobEntries;
        jobEntries.reserve(jobs.size());

        for (const auto& job : jobs)
        {
            if (!job.is_object())
            {
                ++errorCount;
                jobEntries.push_back(json{
                    {"id", ""},
                    {"mode", ""},
                    {"group", ""},
                    {"hw", json{{"error", "Manifest job entry is not a JSON object"}}}});
                continue;
            }

            json entry;
            entry["id"]    = job.value("id", "");
            entry["mode"]  = job.value("mode", "");
            entry["group"] = job.value("group", "");

            const json hwRes = analyzeManifestJob(
                job, false, channelMode, includeCurves, exportIrWav,
                trimStartSec, trimEndSec, hasNoiseFloorDb, noiseFloorDb);
            entry["hw"] = hwRes;
            if (hwRes.contains("error"))
                ++errorCount;

            if (hasCompareTargets(job))
            {
                const json swRes = analyzeManifestJob(
                    job, true, channelMode, includeCurves, "",
                    trimStartSec, trimEndSec, hasNoiseFloorDb, noiseFloorDb);
                entry["sw"]             = swRes;
                entry["deltaSwMinusHw"] = computeNumericDeltas(hwRes, swRes);
                if (swRes.contains("error"))
                    ++errorCount;
            }

            jobEntries.push_back(std::move(entry));
        }

        if (!effAnchorJobId.empty())
        {
            double anchorHwRms = -120.0;
            double anchorSwRms = -120.0;
            bool hasAnchorHw   = false;
            bool hasAnchorSw   = false;

            for (const auto& entry : jobEntries)
            {
                if (entry.value("id", std::string()) == effAnchorJobId)
                {
                    hasAnchorHw = extractJobAnchorRmsDbfs(entry.at("hw"), anchorHwRms);
                    if (entry.contains("sw"))
                        hasAnchorSw = extractJobAnchorRmsDbfs(entry.at("sw"), anchorSwRms);
                    break;
                }
            }

            json anchorSummary = {
                {"anchorJobId", effAnchorJobId}};
            if (hasAnchorHw)
            {
                anchorSummary["hwAnchorRmsDbfs"] = anchorHwRms;
            }
            else
            {
                anchorSummary["error"] = "Anchor job '" + effAnchorJobId + "' failed or produced no valid RMS metric";
            }
            if (hasAnchorSw)
            {
                anchorSummary["swAnchorRmsDbfs"] = anchorSwRms;
                if (hasAnchorHw)
                    anchorSummary["anchorGainOffsetSwMinusHwDb"] = anchorSwRms - anchorHwRms;
            }
            report["anchor"] = std::move(anchorSummary);

            for (auto& entry : jobEntries)
            {
                bool hasHwRel = false;
                bool hasSwRel = false;
                double hwRel  = 0.0;
                double swRel  = 0.0;

                if (hasAnchorHw)
                {
                    double jobHwRms = -120.0;
                    if (extractJobAnchorRmsDbfs(entry["hw"], jobHwRms))
                    {
                        hwRel                         = jobHwRms - anchorHwRms;
                        entry["hw"]["rmsRelAnchorDb"] = hwRel;
                        hasHwRel                      = true;
                    }
                }

                if (hasAnchorSw && entry.contains("sw"))
                {
                    double jobSwRms = -120.0;
                    if (extractJobAnchorRmsDbfs(entry["sw"], jobSwRms))
                    {
                        swRel                         = jobSwRms - anchorSwRms;
                        entry["sw"]["rmsRelAnchorDb"] = swRel;
                        hasSwRel                      = true;
                    }
                }

                if (entry.contains("sw"))
                {
                    entry["deltaSwMinusHw"] = computeNumericDeltas(entry["hw"], entry["sw"]);
                    if (hasHwRel && hasSwRel)
                    {
                        const double deltaRel                       = swRel - hwRel;
                        entry["deltaSwMinusHw"]["hwRmsRelAnchorDb"] = hwRel;
                        entry["deltaSwMinusHw"]["swRmsRelAnchorDb"] = swRel;
                        entry["deltaSwMinusHw"]["deltaRelAnchorDb"] = deltaRel;
                        entry["anchorMetrics"]                      = json{
                                                 {"anchorJobId", effAnchorJobId},
                                                 {"hwRmsRelAnchorDb", hwRel},
                                                 {"swRmsRelAnchorDb", swRel},
                                                 {"deltaRelAnchorDb", deltaRel}};
                    }
                    else if (hasHwRel)
                    {
                        entry["anchorMetrics"] = json{
                            {"anchorJobId", effAnchorJobId},
                            {"hwRmsRelAnchorDb", hwRel}};
                    }
                }
                else if (hasHwRel)
                {
                    entry["anchorMetrics"] = json{
                        {"anchorJobId", effAnchorJobId},
                        {"hwRmsRelAnchorDb", hwRel}};
                }
            }
        }

        report["jobs"] = json::array();
        for (auto& entry : jobEntries)
            report["jobs"].push_back(std::move(entry));

        report["summary"] = {
            {"jobCount", report["jobs"].size()},
            {"errorCount", errorCount}};
    }
    else if (mode == "stimulus")
    {
        const double effDur = (durSec > 0.0) ? durSec : 4.0;
        const json hwRes    = runStimulus(
            stimType, outPath, stimSampleRate, effDur, minFreqHz, maxFreqHz, stimFreqHz, stimAmp, stimBits);
        report["id"]   = "stimulus_gen";
        report["mode"] = "stimulus";
        report["hw"]   = hwRes;
        if (hwRes.contains("error"))
            ++errorCount;
        outPath.clear(); // --out is the target WAV path for stimulus; print JSON metadata to stdout
    }
    else if (mode == "contract_validate")
    {
        const json hwRes = runContractValidate(contractPath);
        report["id"]     = "contract_validate";
        report["mode"]   = "contract";
        report["hw"]     = hwRes;
        if (hwRes.contains("error") || (hwRes.contains("valid") && !hwRes["valid"].get<bool>()))
            ++errorCount;
    }
    else if (mode == "devices_list")
    {
        const json hwRes = runDevicesList(probeMidiIdentity);
        report["id"]     = "devices_list";
        report["mode"]   = "devices";
        report["hw"]     = hwRes;
        if (hwRes.contains("error") || (hwRes.contains("valid") && !hwRes["valid"].get<bool>()))
            ++errorCount;
    }
    else if (mode == "vst3_inspect")
    {
        const json hwRes = runVst3Inspect(pluginPath, pluginUid);
        report["id"]     = "vst3_inspect";
        report["mode"]   = "vst3";
        report["hw"]     = hwRes;
        if (hwRes.contains("error") || (hwRes.contains("valid") && !hwRes["valid"].get<bool>()))
            ++errorCount;
    }
    else if (mode == "vst3_audit")
    {
#if defined(ABDAUDIOLAB_NO_JUCE)
        if (!contractPath.empty()) extMidi.contractPath = contractPath;
        if (!sysexBankPath.empty())
        {
            extMidi.sysexBankPath  = sysexBankPath;
            extMidi.sysexBankIndex = (sysexBankIndex >= 0) ? sysexBankIndex : 0;
        }
#endif
        const double effDur = (durSec > 0.0) ? durSec : 1.0;
        const json hwRes    = runVst3Audit(
            pluginPath, stimulusPath, stimSampleRate, hasExplicitSr,
            blockSize, effDur, midiNote, midiVelocity, noteOffSec, paramOverrides
#if defined(ABDAUDIOLAB_NO_JUCE)
            ,
            warmupSec, vst3SysexPath, extMidi
#endif
        );
        report["id"]   = "vst3_audit";
        report["mode"] = "vst3";
        report["hw"]   = hwRes;
        if (hwRes.contains("error") || (hwRes.contains("valid") && !hwRes["valid"].get<bool>()))
            ++errorCount;
    }
    else if (mode == "vst3_render")
    {
#if defined(ABDAUDIOLAB_NO_JUCE)
        if (!contractPath.empty()) extMidi.contractPath = contractPath;
        if (!sysexBankPath.empty())
        {
            extMidi.sysexBankPath  = sysexBankPath;
            extMidi.sysexBankIndex = (sysexBankIndex >= 0) ? sysexBankIndex : 0;
        }
#endif
        const double effDur = (durSec > 0.0) ? durSec : 2.0;
        const json hwRes    = runVst3Render(
            pluginPath, stimulusPath, outPath, stimSampleRate, hasExplicitSr,
            blockSize, effDur, midiNote, midiVelocity, noteOffSec, paramOverrides, stimBits, vst3StatePath
#if defined(ABDAUDIOLAB_NO_JUCE)
            ,
            warmupSec, vst3SysexPath, timedParams, timedSysEx, extMidi
#endif
        );
        report["id"]   = "vst3_render";
        report["mode"] = "vst3";
        report["hw"]   = hwRes;
        if (hwRes.contains("error") || (hwRes.contains("valid") && !hwRes["valid"].get<bool>()))
            ++errorCount;
        outPath.clear(); // --out is the target WAV path for vst3 render; print JSON telemetry to stdout
    }
    else if (mode == "calibrate_noise")
    {
        const double effDur = (durSec > 0.0) ? durSec : 1.5;
        const json hwRes    = runCalibrateNoise(
            audioDeviceName, audioDriverType, inputChannelOneBased, effDur, stimSampleRate);
        report["id"]   = "calibrate_noise";
        report["mode"] = "calibrate";
        report["hw"]   = hwRes;
        if (hwRes.contains("error") || (hwRes.contains("valid") && !hwRes["valid"].get<bool>()))
            ++errorCount;
    }
    else if (mode == "calibrate_loopback")
    {
        const json hwRes = runCalibrateLoopback(
            audioDeviceName, audioOutDeviceName, audioDriverType,
            inputChannelOneBased, outputChannelOneBased, stimSampleRate,
            loopbackProfileId, loopbackProfileOut);
        report["id"]   = "calibrate_loopback";
        report["mode"] = "calibrate";
        report["hw"]   = hwRes;
        if (hwRes.contains("error") || (hwRes.contains("valid") && !hwRes["valid"].get<bool>()))
            ++errorCount;
    }
    else if (mode == "record")
    {
        midiSetup.contractPath = contractPath;
        const double effDur    = (durSec > 0.0) ? durSec : 3.0;
        const json hwRes       = runRecordCapture(
            audioDeviceName, audioOutDeviceName, audioDriverType,
            inputChannelOneBased, outputChannelOneBased,
            midiOutSelector, midiChannel, midiNote, midiVelocity, noteOffSec,
            stimulusPath, effDur, stimSampleRate,
            latencySamplesOverride, loopbackProfileId, loopbackProfileOut,
            stimBits, skipPreflight, forcePreflight, midiSetup, outPath,
            waitForSignal, triggerThresholdDb, triggerTimeoutSec, captureChannels);
        report["id"]   = "record_capture";
        report["mode"] = "record";
        report["hw"]   = hwRes;
        if (hwRes.contains("error") || (hwRes.contains("valid") && !hwRes["valid"].get<bool>()))
            ++errorCount;
        outPath.clear(); // --out is the target WAV path for record; print JSON summary to stdout
    }
    else if (mode == "capture_campaign")
    {
        const json hwRes = runCaptureCampaign(
            campaignRecipePath, campaignOutDir,
            interactiveCampaign, contractPath,
            audioDeviceName, audioOutDeviceName,
            inputChannelOneBased, outputChannelOneBased,
            loopbackProfileId,
            waitForSignal, triggerThresholdDb, triggerTimeoutSec,
            interactiveCampaign ? &std::cin : nullptr,
            interactiveCampaign ? &errStream : nullptr,
            hasCaptureChannels ? captureChannels : 0,
            resumeCampaign,
            settleMsOverride);
        report["id"]   = "capture_campaign";
        report["mode"] = "capture-campaign";
        report["hw"]   = hwRes;
        if (hwRes.contains("error") || (hwRes.contains("valid") && !hwRes["valid"].get<bool>()))
            ++errorCount;
    }
    else if (mode == "compare" && (!candVst3Path.empty() || !refVst3Path.empty()))
    {
#if defined(ABDAUDIOLAB_NO_JUCE)
        auto wavFromPure = [](const abdaudiolab::audio::PureAudioBuffer& b, double sr) -> WavBuffer {
            WavBuffer w;
            w.sampleRate  = sr > 0.0 ? sr : 48000.0;
            w.numChannels = b.getNumChannels();
            const int n   = b.getNumSamples();
            w.left.resize(static_cast<size_t>(n));
            w.right.resize(static_cast<size_t>(n));
            w.mono.resize(static_cast<size_t>(n));
            const float* c0 = b.getReadPointer(0);
            const float* c1 = (w.numChannels > 1) ? b.getReadPointer(1) : c0;
            for (int i = 0; i < n; ++i)
            {
                w.left[static_cast<size_t>(i)]  = c0[i];
                w.right[static_cast<size_t>(i)] = c1[i];
                w.mono[static_cast<size_t>(i)]  = 0.5f * (c0[i] + c1[i]);
            }
            w.valid = (n > 0);
            return w;
        };

        const double effRefWarmup  = hasRefWarmup ? refWarmupSec : warmupSec;
        const double effCandWarmup = hasCandWarmup ? candWarmupSec : warmupSec;

        abdaudiolab::cli::vst3::ExtendedMidiOptions candExtMidi = extMidi;
        if (!contractPath.empty()) candExtMidi.contractPath = contractPath;
        if (!sysexBankPath.empty())
        {
            candExtMidi.sysexBankPath  = sysexBankPath;
            candExtMidi.sysexBankIndex = (sysexBankIndex >= 0) ? sysexBankIndex : 0;
        }
        abdaudiolab::cli::vst3::ExtendedMidiOptions refExtMidi = extMidi;
        if (!contractPath.empty()) refExtMidi.contractPath = contractPath;
        if (!refSysexBankPath.empty())
        {
            refExtMidi.sysexBankPath  = refSysexBankPath;
            refExtMidi.sysexBankIndex = (refSysexBankIndex >= 0) ? refSysexBankIndex : 0;
        }
        else if (refVst3SysexPath.empty() && !sysexBankPath.empty())
        {
            refExtMidi.sysexBankPath  = sysexBankPath;
            refExtMidi.sysexBankIndex = (sysexBankIndex >= 0) ? sysexBankIndex : 0;
        }
        const std::string effRefSysex = (refVst3SysexPath.empty() && refSysexBankPath.empty()) ? vst3SysexPath : refVst3SysexPath;

        WavBuffer refWav;
        int refSysexEmitted = 0;
        int refSysexBytes   = 0;
        if (!refVst3Path.empty())
        {
            const double effDur = (durSec > 0.0) ? durSec : 2.0;
            const auto rRef     = abdaudiolab::cli::vst3::renderVst3(
                refVst3Path, stimulusPath, stimSampleRate, hasExplicitSr,
                blockSize, effDur, midiNote, midiVelocity, noteOffSec, refParamOverrides, {}, effRefWarmup, effRefSysex, timedParams, timedSysEx, refExtMidi);
            if (!rRef.error.empty())
            {
                report["id"]   = "compare_vst3";
                report["mode"] = "compare";
                report["hw"]   = json{{"error", rRef.error}};
                ++errorCount;
            }
            else
            {
                refWav          = wavFromPure(rRef.audio, rRef.sampleRate);
                refSysexEmitted = rRef.sysexPatchInfo.emittedFrames;
                refSysexBytes   = rRef.sysexPatchInfo.frameBytes;
            }
        }
        else if (!refWavPath.empty())
        {
            refWav = loadWavFile(refWavPath);
            if (!refWav.valid)
            {
                report["id"]   = "compare_vst3";
                report["mode"] = "compare";
                report["hw"]   = json{{"error", refWav.error}};
                ++errorCount;
            }
        }
        else
        {
            errStream << "Mode 'compare' requires --ref <reference.wav> or --ref-vst3 <ref.vst3>\n";
            return 2;
        }

        if (refWav.valid)
        {
            WavBuffer candWav;
            std::string candPluginName;
            int candSysexEmitted = 0;
            int candSysexBytes   = 0;
            if (!candVst3Path.empty())
            {
                const double refDurSec = static_cast<double>(refWav.mono.size()) / std::max(1.0, refWav.sampleRate);
                const double effDur    = (durSec > 0.0) ? durSec : refDurSec;
                const double effSr     = hasExplicitSr ? stimSampleRate : refWav.sampleRate;
                const auto rendered    = abdaudiolab::cli::vst3::renderVst3(
                    candVst3Path, stimulusPath, effSr, true,
                    blockSize, effDur, midiNote, midiVelocity, noteOffSec, paramOverrides, {}, effCandWarmup, vst3SysexPath, timedParams, timedSysEx, candExtMidi);
                if (!rendered.error.empty())
                {
                    report["id"]   = "compare_vst3";
                    report["mode"] = "compare";
                    report["hw"]   = json{{"error", rendered.error}};
                    ++errorCount;
                }
                else
                {
                    candWav          = wavFromPure(rendered.audio, rendered.sampleRate);
                    candPluginName   = rendered.pluginName;
                    candSysexEmitted = rendered.sysexPatchInfo.emittedFrames;
                    candSysexBytes   = rendered.sysexPatchInfo.frameBytes;
                }
            }
            else if (!wavPath.empty())
            {
                candWav = loadWavFile(wavPath);
                if (!candWav.valid)
                {
                    report["id"]   = "compare_vst3";
                    report["mode"] = "compare";
                    report["hw"]   = json{{"error", candWav.error}};
                    ++errorCount;
                }
            }
            else
            {
                errStream << "Mode 'compare' requires --cand <candidate.wav> or --cand-vst3 <cand.vst3>\n";
                return 2;
            }

            if (candWav.valid)
            {
                json hwRes = runCompare(
                    candWav, refWav, channelMode, startSec, durSec, alignCompare, normalizeGain, exportNullWav);
                if (!refVst3Path.empty())
                    hwRes["refVst3"] = refVst3Path;
                if (!candVst3Path.empty())
                {
                    hwRes["candVst3"]   = candVst3Path;
                    hwRes["pluginName"] = candPluginName;
                }
                if (!candExtMidi.sysexBankPath.empty() && candExtMidi.sysexBankIndex >= 0)
                {
                    hwRes["sysexBank"]  = candExtMidi.sysexBankPath;
                    hwRes["sysexIndex"] = candExtMidi.sysexBankIndex;
                }
                if (candSysexEmitted > 0)
                {
                    hwRes["sysexEmittedFrames"] = candSysexEmitted;
                    hwRes["sysexFrameBytes"]    = candSysexBytes;
                }
                else if (refSysexEmitted > 0)
                {
                    hwRes["sysexEmittedFrames"] = refSysexEmitted;
                    hwRes["sysexFrameBytes"]    = refSysexBytes;
                }
                report["id"]   = "compare_vst3";
                report["mode"] = "compare";
                report["hw"]   = hwRes;
                if (hwRes.contains("error"))
                    ++errorCount;
            }
        }
#else
        WavBuffer refWav;
        if (!refVst3Path.empty())
        {
            const double effDur = (durSec > 0.0) ? durSec : 2.0;
            const auto rRef     = renderVst3ToAudioBuffer(
                refVst3Path, stimulusPath, stimSampleRate, hasExplicitSr,
                blockSize, effDur, midiNote, midiVelocity, noteOffSec, refParamOverrides, false);
            if (!rRef.error.empty())
            {
                report["id"]   = "compare_vst3";
                report["mode"] = "compare";
                report["hw"]   = json{{"error", rRef.error}};
                ++errorCount;
            }
            else
            {
                refWav = wavBufferFromAudioBuffer(rRef.audio, rRef.sampleRate);
            }
        }
        else if (!refWavPath.empty())
        {
            refWav = loadWavFile(refWavPath);
            if (!refWav.valid)
            {
                report["id"]   = "compare_vst3";
                report["mode"] = "compare";
                report["hw"]   = json{{"error", refWav.error}};
                ++errorCount;
            }
        }
        else
        {
            errStream << "Mode 'compare' requires --ref <reference.wav> or --ref-vst3 <ref.vst3>\n";
            return 2;
        }

        if (refWav.valid)
        {
            WavBuffer candWav;
            std::string candPluginName;
            if (!candVst3Path.empty())
            {
                const double refDurSec = static_cast<double>(refWav.mono.size()) / std::max(1.0, refWav.sampleRate);
                const double effDur    = (durSec > 0.0) ? durSec : refDurSec;
                const double effSr     = hasExplicitSr ? stimSampleRate : refWav.sampleRate;
                const auto rendered    = renderVst3ToAudioBuffer(
                    candVst3Path, stimulusPath, effSr, true,
                    blockSize, effDur, midiNote, midiVelocity, noteOffSec, paramOverrides, false);
                if (!rendered.error.empty())
                {
                    report["id"]   = "compare_vst3";
                    report["mode"] = "compare";
                    report["hw"]   = json{{"error", rendered.error}};
                    ++errorCount;
                }
                else
                {
                    candWav        = wavBufferFromAudioBuffer(rendered.audio, rendered.sampleRate);
                    candPluginName = rendered.pluginName;
                }
            }
            else if (!wavPath.empty())
            {
                candWav = loadWavFile(wavPath);
                if (!candWav.valid)
                {
                    report["id"]   = "compare_vst3";
                    report["mode"] = "compare";
                    report["hw"]   = json{{"error", candWav.error}};
                    ++errorCount;
                }
            }
            else
            {
                errStream << "Mode 'compare' requires --cand <cand.wav> or --cand-vst3 <cand.vst3>\n";
                return 2;
            }

            if (candWav.valid)
            {
                json hwRes = runCompare(
                    candWav, refWav, channelMode, startSec, durSec, alignCompare, normalizeGain, exportNullWav);
                if (!refVst3Path.empty())
                    hwRes["refVst3"] = refVst3Path;
                if (!candVst3Path.empty())
                {
                    hwRes["candVst3"]   = candVst3Path;
                    hwRes["pluginName"] = candPluginName;
                }
                report["id"]   = "compare_vst3";
                report["mode"] = "compare";
                report["hw"]   = hwRes;
                if (hwRes.contains("error"))
                    ++errorCount;
            }
        }
#endif
    }
    else if (!mode.empty())
    {
        json singleJob = {
            {"id", "single_probe"},
            {"mode", mode},
            {"group", "cli"},
            {"wav", wavPath},
            {"refWav", refWavPath},
            {"compareWav", compareWavPath},
            {"compareRefWav", compareRefWavPath},
            {"submode", submode},
            {"topology", topology},
            {"channel", channelMode},
            {"includeCurves", includeCurves},
            {"exportIrWav", exportIrWav},
            {"exportWet", exportWetWav},
            {"exportNullWav", exportNullWav},
            {"align", alignCompare},
            {"normalizeGain", normalizeGain},
            {"maxLagMs", maxLagMs},
            {"startSec", startSec},
            {"durSec", durSec},
            {"hopMs", hopMs},
            {"nominalHz", nominalHz},
            {"midiNote", midiNote},
            {"noteOnSec", noteOnSec},
            {"noteOffSec", noteOffSec},
            {"holdSec", holdSec},
            {"trimStartSec", trimStartSec},
            {"trimEndSec", trimEndSec},
            {"minFreqHz", minFreqHz},
            {"maxFreqHz", maxFreqHz},
            {"pivotNote", pivotNote},
            {"modHz", modHz},
            {"exportCppLut", exportCppLutPath},
            {"tableName", tableName}};
        if (hasNoiseFloorDb)
            singleJob["noiseFloorDbfs"] = noiseFloorDb;

        if (!notesJsonStr.empty())
        {
            try
            {
                singleJob["notes"] = json::parse(notesJsonStr);
            }
            catch (const std::exception& e)
            {
                errStream << "Invalid --notes-json: " << e.what() << "\n";
                return 2;
            }
        }
        if (!pointsJsonStr.empty())
        {
            try
            {
                singleJob["points"] = json::parse(pointsJsonStr);
            }
            catch (const std::exception& e)
            {
                errStream << "Invalid --points-json: " << e.what() << "\n";
                return 2;
            }
        }

        const json hwRes = analyzeManifestJob(
            singleJob, false, channelMode, includeCurves, exportIrWav,
            trimStartSec, trimEndSec, hasNoiseFloorDb, noiseFloorDb);
        report["id"]   = "single_probe";
        report["mode"] = mode;
        report["hw"]   = hwRes;
        if (hwRes.contains("error"))
            ++errorCount;

        if (hasCompareTargets(singleJob))
        {
            const json swRes = analyzeManifestJob(
                singleJob, true, channelMode, includeCurves, "",
                trimStartSec, trimEndSec, hasNoiseFloorDb, noiseFloorDb);
            report["sw"]             = swRes;
            report["deltaSwMinusHw"] = computeNumericDeltas(hwRes, swRes);
            if (swRes.contains("error"))
                ++errorCount;
        }
    }
    else
    {
        printNoArgsHelp(errStream);
        return 2;
    }

    const std::string formatted = formatReportOutput(report, formatMode);
    if (!outPath.empty())
    {
        const std::filesystem::path p(outPath);
        if (p.has_parent_path())
        {
            std::error_code ec;
            std::filesystem::create_directories(p.parent_path(), ec);
            if (ec)
            {
                errStream << "Failed to create output directory for report: " << ec.message() << "\n";
                return 1;
            }
        }

        std::ofstream ofs(outPath, std::ios::out | std::ios::trunc);
        if (!ofs.is_open())
        {
            errStream << "Failed to write report: " << outPath << "\n";
            return 1;
        }
        ofs << formatted;
        if (!formatted.empty() && formatted.back() != '\n')
            ofs << "\n";
    }
    else
    {
        outStream << formatted;
        if (!formatted.empty() && formatted.back() != '\n')
            outStream << "\n";
    }

    if (errorCount > 0 && !allowPartial)
    {
        errStream << "ABDAudioLab_Cli finished with " << errorCount
                  << " metrological/I-O error(s). Inspect the generated report for details.\n";
        return 1;
    }

    if (failOn != "none" && report.contains("hw") && report["hw"].is_object())
    {
        const std::string v = report["hw"].value("verdict", std::string());
        if ((failOn == "fail" && v == "fail") || (failOn == "warn" && (v == "warn" || v == "fail")))
        {
            errStream << "ABDAudioLab_Cli compare verdict gate triggered: verdict=" << v
                      << " (--fail-on " << failOn << ")\n";
            return 3;
        }
    }

    return 0;
}

} // namespace abdaudiolab::cli
