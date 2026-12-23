#include "BuildVersion.h"
#include "cli/AudioLabCliRunner.h"

#include <nlohmann/json.hpp>

#include <iostream>
#include <sstream>
#include <string>
#include <vector>

namespace abdaudiolab::cli
{
namespace
{
using json = nlohmann::json;

json makeToolDef(const std::string& name,
                 const std::string& description,
                 const json& properties,
                 const json& required,
                 bool readOnly,
                 bool destructive)
{
    return json{
        {"name", name},
        {"description", description},
        {"inputSchema", {{"type", "object"}, {"properties", properties}, {"required", required}}},
        {"annotations", {{"readOnlyHint", readOnly}, {"destructiveHint", destructive}}}};
}

json buildMcpToolsList()
{
    json tools = json::array();

    tools.push_back(makeToolDef(
        "audiolab_measure_nonlinear",
        "Measure nonlinear distortion, Wiener-Hammerstein model, static waveshaper curve, SMPTE/CCIF IMD, or linear bypass check.",
        {{"mode", {{"type", "string"}, {"enum", {"wiener_hammerstein", "waveshaper", "imd", "linear_check"}}}},
         {"wav", {{"type", "string"}}},
         {"refWav", {{"type", "string"}}},
         {"submode", {{"type", "string"}, {"enum", {"smpte", "ccif"}}}},
         {"channel", {{"type", "string"}, {"enum", {"mono", "left", "right", "mid", "side"}}}},
         {"startSec", {{"type", "number"}}},
         {"durSec", {{"type", "number"}}},
         {"includeCurves", {{"type", "boolean"}}}},
        json::array({"wav"}),
        true,
        false));

    tools.push_back(makeToolDef(
        "audiolab_measure_transfer",
        "Measure filter/cabinet/EQ transfer function H(f) via Kirkeby deconvolution or Welch PSD with optional IR export.",
        {{"wav", {{"type", "string"}}},
         {"refWav", {{"type", "string"}}},
         {"submode", {{"type", "string"}, {"enum", {"psd", "kirkeby"}}}},
         {"topology", {{"type", "string"}, {"enum", {"lowPass", "highPass", "bandPass", "bandStop", "allPass", "comb"}}}},
         {"channel", {{"type", "string"}}},
         {"exportIrWav", {{"type", "string"}}},
         {"includeCurves", {{"type", "boolean"}}}},
        json::array({"wav"}),
        true,
        false));

    tools.push_back(makeToolDef(
        "audiolab_measure_delay",
        "Detect multi-tap delay echoes (taps[], delayMs, levelDbfs, echoToDirectDb, LPF attenuation).",
        {{"wav", {{"type", "string"}}},
         {"refWav", {{"type", "string"}}},
         {"channel", {{"type", "string"}}},
         {"startSec", {{"type", "number"}}},
         {"durSec", {{"type", "number"}}}},
        json::array({"wav"}),
        true,
        false));

    tools.push_back(makeToolDef(
        "audiolab_measure_reverb",
        "Characterize reverb tail (Schroeder T60/T30/T20, tailToDirectDb, Comb Ringing spectralCrestDb, dominantModesHz[], lrTailBalanceDb).",
        {{"wav", {{"type", "string"}}},
         {"channel", {{"type", "string"}}},
         {"trimStartSec", {{"type", "number"}}},
         {"trimEndSec", {{"type", "number"}}}},
        json::array({"wav"}),
        true,
        false));

    tools.push_back(makeToolDef(
        "audiolab_measure_modulation",
        "Analyze LFO/Chorus/Phaser modulation rate (Hz), depth (%), and asymmetry.",
        {{"wav", {{"type", "string"}}},
         {"channel", {{"type", "string"}}},
         {"startSec", {{"type", "number"}}},
         {"durSec", {{"type", "number"}}}},
        json::array({"wav"}),
        true,
        false));

    tools.push_back(makeToolDef(
        "audiolab_measure_pitch_tracking",
        "Measure self-oscillation pitch, harmonic parity (even/odd/h2..h8), duty cycle, or multi-note keytracking R^2.",
        {{"mode", {{"type", "string"}, {"enum", {"self_osc", "pitch", "keytrack"}}}},
         {"wav", {{"type", "string"}}},
         {"midiNote", {{"type", "integer"}}},
         {"nominalHz", {{"type", "number"}}},
         {"pivotNote", {{"type", "integer"}}},
         {"notes", {{"type", "array"}}},
         {"channel", {{"type", "string"}}}},
        json::array(),
        true,
        false));

    tools.push_back(makeToolDef(
        "audiolab_measure_envelope",
        "Measure ADSR envelope timings (10-90% attack, decay, sustain ratio, release).",
        {{"wav", {{"type", "string"}}},
         {"noteOnSec", {{"type", "number"}}},
         {"noteOffSec", {{"type", "number"}}},
         {"holdSec", {{"type", "number"}}},
         {"channel", {{"type", "string"}}}},
        json::array({"wav"}),
        true,
        false));

    tools.push_back(makeToolDef(
        "audiolab_measure_spectral_envelope",
        "Track STFT spectral centroid, 85% rolloff, and 5-band energy trajectory relative to onset (with optional refWav comparison).",
        {{"wav", {{"type", "string"}}},
         {"refWav", {{"type", "string"}}},
         {"channel", {{"type", "string"}, {"enum", {"mono", "left", "right", "mid", "side"}}}},
         {"startSec", {{"type", "number"}}},
         {"durSec", {{"type", "number"}}},
         {"hopMs", {{"type", "number"}}},
         {"includeCurves", {{"type", "boolean"}}}},
        json::array({"wav"}),
        true,
        false));

    tools.push_back(makeToolDef(
        "audiolab_measure_glide_tracking",
        "Track monophonic pitch f0(t) over time to measure portamento 10%-90% glide time, linear vs exp curve fit, and vibrato rate/depth.",
        {{"wav", {{"type", "string"}}},
         {"channel", {{"type", "string"}, {"enum", {"mono", "left", "right", "mid", "side"}}}},
         {"startSec", {{"type", "number"}}},
         {"durSec", {{"type", "number"}}},
         {"hopMs", {{"type", "number"}}},
         {"nominalHz", {{"type", "number"}}},
         {"midiNote", {{"type", "integer"}}},
         {"includeCurves", {{"type", "boolean"}}}},
        json::array({"wav"}),
        true,
        false));

    tools.push_back(makeToolDef(
        "audiolab_extract_wet_stage",
        "Isolate wet residual w(t) = y(t) - alpha * x(t - lag) between wet+dry and dry stage WAVs.",
        {{"wav", {{"type", "string"}}},
         {"refWav", {{"type", "string"}}},
         {"maxLagMs", {{"type", "number"}}},
         {"exportWetWav", {{"type", "string"}}}},
        json::array({"wav", "refWav"}),
        true,
        false));

    tools.push_back(makeToolDef(
        "audiolab_fit_knob_law",
        "Fit normalized knob [0..1] sweep measurements against Linear, Poly2..4, Exponential, and Audio Taper A/C/W laws.",
        {{"points", {{"type", "array"}}}},
        json::array({"points"}),
        true,
        false));

    tools.push_back(makeToolDef(
        "audiolab_run_manifest",
        "Execute a reproducible batch manifest.json with optional anchorJobId and stereoMetrics.",
        {{"manifest", {{"type", "string"}}},
         {"anchorJobId", {{"type", "string"}}},
         {"allowPartial", {{"type", "boolean"}}}},
        json::array({"manifest"}),
        true,
        false));

    tools.push_back(makeToolDef(
        "audiolab_generate_stimulus",
        "Generate a deterministic calibration stimulus WAV (farina_sweep, white_noise, pink_noise, sine, amp_ramp, smpte_imd, ccif_imd, sync_pulses, nam_calibration, dirac).",
        {{"type", {{"type", "string"}}},
         {"outWav", {{"type", "string"}}},
         {"sr", {{"type", "number"}}},
         {"durSec", {{"type", "number"}}},
         {"bits", {{"type", "string"}, {"enum", {"24", "32f"}}}}},
        json::array({"type", "outWav"}),
        false,
        true));

    tools.push_back(makeToolDef(
        "audiolab_compare_audio",
        "Compare Audio vs Audio, Audio vs VST3, or VST3 vs VST3 with 5 signed spectral bands, per-band stereo coherence, independent warmups, and AudioABVerdictEngine.",
        {{"refWav", {{"type", "string"}}},
         {"candWav", {{"type", "string"}}},
         {"refVst3", {{"type", "string"}}},
         {"candVst3", {{"type", "string"}}},
         {"stimulus", {{"type", "string"}}},
         {"midiNote", {{"type", "integer"}}},
         {"velocity", {{"type", "integer"}}},
         {"startSec", {{"type", "number"}}},
         {"durSec", {{"type", "number"}}},
         {"noteOffSec", {{"type", "number"}}},
         {"warmupSec", {{"type", "number"}}},
         {"refWarmupSec", {{"type", "number"}}},
         {"candWarmupSec", {{"type", "number"}}},
         {"sysex", {{"type", "string"}}},
         {"refSysex", {{"type", "string"}}},
         {"sysexBank", {{"type", "string"}}},
         {"sysexIndex", {{"type", "integer"}}},
         {"refSysexBank", {{"type", "string"}}},
         {"refSysexIndex", {{"type", "integer"}}},
         {"sysexPatch", {{"type", "array"}, {"items", {{"type", "string"}}}}},
         {"sysexChecksum", {{"type", "string"}}},
         {"midiSeq", {{"type", "string"}}},
         {"midiCc", {{"type", "array"}, {"items", {{"type", "string"}}}}},
         {"pitchBend", {{"type", "array"}, {"items", {{"type", "string"}}}}},
         {"aftertouch", {{"type", "array"}, {"items", {{"type", "string"}}}}},
         {"params", {{"type", "array"}, {"items", {{"type", "string"}}}}},
         {"refParams", {{"type", "array"}, {"items", {{"type", "string"}}}}},
         {"align", {{"type", "boolean"}}},
         {"normalizeGain", {{"type", "boolean"}}},
         {"exportNullWav", {{"type", "string"}}}},
        json::array(),
        true,
        false));

    tools.push_back(makeToolDef(
        "audiolab_render_vst3",
        "Headless VST3 inspect, deterministic audit, or offline WAV render with full MIDI sequence, CC/PitchBend/Aftertouch, warmup, and .syx bank selection.",
        {{"action", {{"type", "string"}, {"enum", {"inspect", "audit", "render"}}}},
         {"plugin", {{"type", "string"}}},
         {"outWav", {{"type", "string"}}},
         {"stimulus", {{"type", "string"}}},
         {"midiNote", {{"type", "integer"}}},
         {"velocity", {{"type", "integer"}}},
         {"durSec", {{"type", "number"}}},
         {"noteOffSec", {{"type", "number"}}},
         {"warmupSec", {{"type", "number"}}},
         {"sr", {{"type", "number"}}},
         {"sysex", {{"type", "string"}}},
         {"sysexBank", {{"type", "string"}}},
         {"sysexIndex", {{"type", "integer"}}},
         {"sysexPatch", {{"type", "array"}, {"items", {{"type", "string"}}}}},
         {"sysexChecksum", {{"type", "string"}}},
         {"midiSeq", {{"type", "string"}}},
         {"midiCc", {{"type", "array"}, {"items", {{"type", "string"}}}}},
         {"pitchBend", {{"type", "array"}, {"items", {{"type", "string"}}}}},
         {"aftertouch", {{"type", "array"}, {"items", {{"type", "string"}}}}},
         {"paramAt", {{"type", "array"}, {"items", {{"type", "string"}}}}},
         {"sysexAt", {{"type", "array"}, {"items", {{"type", "string"}}}}},
         {"params", {{"type", "array"}, {"items", {{"type", "string"}}}}}},
        json::array({"action", "plugin"}),
        true,
        false));

    tools.push_back(makeToolDef(
        "audiolab_list_devices",
        "List available system audio input/output devices, MIDI ports, and paired hardware interfaces.",
        json::object(),
        json::array(),
        true,
        false));

    tools.push_back(makeToolDef(
        "audiolab_capture_hardware",
        "Calibrate noise/loopback or record physical hardware with optional MIDI or audio-threshold trigger (requires explicit confirmHardwareCapture: true).",
        {{"action", {{"type", "string"}, {"enum", {"calibrate_noise", "calibrate_loopback", "record"}}}},
         {"confirmHardwareCapture", {{"type", "boolean"}}},
         {"device", {{"type", "string"}}},
         {"outDevice", {{"type", "string"}}},
         {"inCh", {{"type", "integer"}}},
         {"outCh", {{"type", "integer"}}},
         {"midiOut", {{"type", "string"}}},
         {"midiNote", {{"type", "integer"}}},
         {"stimulus", {{"type", "string"}}},
         {"contract", {{"type", "string"}}},
         {"durSec", {{"type", "number"}}},
         {"outWav", {{"type", "string"}}},
         {"profile", {{"type", "string"}}},
         {"waitForSignal", {{"type", "boolean"}}},
         {"triggerThresholdDb", {{"type", "number"}}},
         {"triggerTimeoutSec", {{"type", "number"}}}},
        json::array({"action", "confirmHardwareCapture"}),
        false,
        true));

    return tools;
}

json buildMcpResourcesList()
{
    return json::array({{{"uri", "abdaudiolab://docs/capture-methodology"},
                         {"name", "ABDAudioLab Hardware Capture Methodology"},
                         {"mimeType", "text/markdown"},
                         {"description", "Recommended gain staging, noise floor thresholds, disabling Direct Monitoring, and Kirkeby vs Welch sweeps."}},
                        {{"uri", "abdaudiolab://docs/hardware-datasheet-schema"},
                         {"name", "Open Hardware Datasheet JSON Schema"},
                         {"mimeType", "application/json"},
                         {"description", "Standardized community JSON schema for reproducible analog hardware metrology reports."}},
                        {{"uri", "abdaudiolab://cli/schema"},
                         {"name", "ABDAudioLab_Cli Live Mode Schema"},
                         {"mimeType", "application/json"},
                         {"description", "Live machine-readable schema of all ABDAudioLab_Cli modes and flags."}}});
}

int invokeCliWithVector(const std::vector<std::string>& args, std::string& outStr, std::string& errStr)
{
    std::vector<const char*> argv;
    argv.reserve(args.size() + 1);
    argv.push_back("ABDAudioLab_Cli");
    for (const auto& s : args)
        argv.push_back(s.c_str());

    std::ostringstream outS, errS;
    const int rc = runAudioLabCli(static_cast<int>(argv.size()), argv.data(), outS, errS);
    outStr       = outS.str();
    errStr       = errS.str();
    return rc;
}

json handleToolCall(const std::string& name, const json& args)
{
    std::vector<std::string> cliArgs;
    auto pushOptStr = [&](const char* key, const char* flag) {
        if (args.contains(key) && args[key].is_string() && !args[key].get<std::string>().empty())
        {
            cliArgs.emplace_back(flag);
            cliArgs.push_back(args[key].get<std::string>());
        }
    };
    auto pushOptNum = [&](const char* key, const char* flag) {
        if (args.contains(key) && args[key].is_number())
        {
            cliArgs.emplace_back(flag);
            cliArgs.push_back(args[key].dump());
        }
    };
    auto pushOptStrArr = [&](const char* key, const char* flag) {
        if (args.contains(key) && args[key].is_array())
        {
            for (const auto& item : args[key])
            {
                if (item.is_string() && !item.get<std::string>().empty())
                {
                    cliArgs.emplace_back(flag);
                    cliArgs.push_back(item.get<std::string>());
                }
            }
        }
    };

    if (name == "audiolab_measure_nonlinear")
    {
        const std::string m = args.value("mode", std::string("wiener_hammerstein"));
        cliArgs             = {"--mode", m, "--format", "json"};
        pushOptStr("wav", "--wav");
        pushOptStr("refWav", "--ref-wav");
        pushOptStr("submode", "--submode");
        pushOptStr("channel", "--channel");
        pushOptNum("startSec", "--start-sec");
        pushOptNum("durSec", "--dur-sec");
        if (args.value("includeCurves", false))
            cliArgs.emplace_back("--include-curves");
    }
    else if (name == "audiolab_measure_transfer")
    {
        cliArgs = {"--mode", "filter", "--format", "json"};
        pushOptStr("wav", "--wav");
        pushOptStr("refWav", "--ref-wav");
        pushOptStr("submode", "--submode");
        pushOptStr("topology", "--topology");
        pushOptStr("channel", "--channel");
        pushOptStr("exportIrWav", "--export-ir");
        if (args.value("includeCurves", false))
            cliArgs.emplace_back("--include-curves");
    }
    else if (name == "audiolab_measure_delay")
    {
        cliArgs = {"--mode", "delay", "--format", "json"};
        pushOptStr("wav", "--wav");
        pushOptStr("refWav", "--ref-wav");
        pushOptStr("channel", "--channel");
        pushOptNum("startSec", "--start-sec");
        pushOptNum("durSec", "--dur-sec");
    }
    else if (name == "audiolab_measure_reverb")
    {
        cliArgs = {"--mode", "reverb", "--format", "json"};
        pushOptStr("wav", "--wav");
        pushOptStr("channel", "--channel");
        pushOptNum("trimStartSec", "--trim-start-sec");
        pushOptNum("trimEndSec", "--trim-end-sec");
    }
    else if (name == "audiolab_measure_modulation")
    {
        cliArgs = {"--mode", "modulation", "--format", "json"};
        pushOptStr("wav", "--wav");
        pushOptStr("channel", "--channel");
        pushOptNum("startSec", "--start-sec");
        pushOptNum("durSec", "--dur-sec");
    }
    else if (name == "audiolab_measure_pitch_tracking")
    {
        const std::string m = args.value("mode", std::string("self_osc"));
        cliArgs             = {"--mode", m, "--format", "json"};
        pushOptStr("wav", "--wav");
        pushOptStr("channel", "--channel");
        pushOptNum("midiNote", "--midi-note");
        pushOptNum("nominalHz", "--nominal-hz");
        pushOptNum("pivotNote", "--pivot-note");
        if (args.contains("notes") && args["notes"].is_array())
        {
            cliArgs.emplace_back("--notes-json");
            cliArgs.push_back(args["notes"].dump());
        }
    }
    else if (name == "audiolab_measure_envelope")
    {
        cliArgs = {"--mode", "envelope", "--format", "json"};
        pushOptStr("wav", "--wav");
        pushOptStr("channel", "--channel");
        pushOptNum("noteOnSec", "--note-on-sec");
        pushOptNum("noteOffSec", "--note-off-sec");
        pushOptNum("holdSec", "--hold-sec");
    }
    else if (name == "audiolab_measure_spectral_envelope")
    {
        cliArgs = {"--mode", "spectral_envelope", "--format", "json"};
        pushOptStr("wav", "--wav");
        pushOptStr("refWav", "--ref-wav");
        pushOptStr("channel", "--channel");
        pushOptNum("startSec", "--start-sec");
        pushOptNum("durSec", "--dur-sec");
        pushOptNum("hopMs", "--hop-ms");
        if (args.value("includeCurves", false))
            cliArgs.emplace_back("--include-curves");
    }
    else if (name == "audiolab_measure_glide_tracking")
    {
        cliArgs = {"--mode", "glide_tracking", "--format", "json"};
        pushOptStr("wav", "--wav");
        pushOptStr("channel", "--channel");
        pushOptNum("startSec", "--start-sec");
        pushOptNum("durSec", "--dur-sec");
        pushOptNum("hopMs", "--hop-ms");
        pushOptNum("nominalHz", "--nominal-hz");
        pushOptNum("midiNote", "--midi-note");
        if (args.value("includeCurves", false))
            cliArgs.emplace_back("--include-curves");
    }
    else if (name == "audiolab_extract_wet_stage")
    {
        cliArgs = {"--mode", "stage_diff", "--format", "json"};
        pushOptStr("wav", "--wav");
        pushOptStr("refWav", "--ref-wav");
        pushOptNum("maxLagMs", "--max-lag-ms");
        pushOptStr("exportWetWav", "--export-wet");
    }
    else if (name == "audiolab_fit_knob_law")
    {
        cliArgs = {"--mode", "knob_law", "--format", "json"};
        if (args.contains("points") && args["points"].is_array())
        {
            cliArgs.emplace_back("--points-json");
            cliArgs.push_back(args["points"].dump());
        }
    }
    else if (name == "audiolab_run_manifest")
    {
        cliArgs = {"--format", "json"};
        pushOptStr("manifest", "--manifest");
        pushOptStr("anchorJobId", "--anchor-job");
        if (args.value("allowPartial", false))
            cliArgs.emplace_back("--allow-partial");
    }
    else if (name == "audiolab_generate_stimulus")
    {
        cliArgs = {"stimulus", "--format", "json"};
        pushOptStr("type", "--type");
        pushOptStr("outWav", "--out");
        pushOptNum("sr", "--sr");
        pushOptNum("durSec", "--dur-sec");
        pushOptStr("bits", "--bits");
    }
    else if (name == "audiolab_compare_audio")
    {
        cliArgs = {"compare", "--format", "json"};
        pushOptStr("refWav", "--ref");
        pushOptStr("candWav", "--cand");
        pushOptStr("refVst3", "--ref-vst3");
        pushOptStr("candVst3", "--cand-vst3");
        pushOptStr("stimulus", "--stimulus");
        pushOptNum("midiNote", "--midi-note");
        pushOptNum("velocity", "--velocity");
        pushOptNum("startSec", "--start-sec");
        pushOptNum("durSec", "--dur-sec");
        pushOptNum("noteOffSec", "--note-off-sec");
        pushOptNum("warmupSec", "--warmup-sec");
        pushOptNum("refWarmupSec", "--ref-warmup-sec");
        pushOptNum("candWarmupSec", "--cand-warmup-sec");
        pushOptStr("sysex", "--sysex");
        pushOptStr("refSysex", "--ref-sysex");
        pushOptStr("sysexBank", "--sysex-bank");
        pushOptNum("sysexIndex", "--sysex-index");
        pushOptStr("refSysexBank", "--ref-sysex-bank");
        pushOptNum("refSysexIndex", "--ref-sysex-index");
        pushOptStrArr("sysexPatch", "--sysex-patch");
        pushOptStr("sysexChecksum", "--sysex-checksum");
        pushOptStr("midiSeq", "--midi-seq");
        pushOptStrArr("midiCc", "--midi-cc");
        pushOptStrArr("pitchBend", "--pitch-bend");
        pushOptStrArr("aftertouch", "--aftertouch");
        pushOptStrArr("params", "--param");
        pushOptStrArr("refParams", "--ref-param");
        pushOptStr("exportNullWav", "--export-null-wav");
        if (args.contains("align") && !args["align"].get<bool>())
            cliArgs.emplace_back("--no-align");
        if (args.value("normalizeGain", false))
            cliArgs.emplace_back("--normalize-gain");
    }
    else if (name == "audiolab_render_vst3")
    {
        const std::string action = args.value("action", std::string("inspect"));
        cliArgs                  = {"vst3", action, "--format", "json"};
        pushOptStr("plugin", "--plugin");
        pushOptStr("outWav", "--out");
        pushOptStr("stimulus", "--stimulus");
        pushOptNum("midiNote", "--midi-note");
        pushOptNum("velocity", "--velocity");
        pushOptNum("durSec", "--dur-sec");
        pushOptNum("noteOffSec", "--note-off-sec");
        pushOptNum("warmupSec", "--warmup-sec");
        pushOptNum("sr", "--sr");
        pushOptStr("sysex", "--sysex");
        pushOptStr("sysexBank", "--sysex-bank");
        pushOptNum("sysexIndex", "--sysex-index");
        pushOptStrArr("sysexPatch", "--sysex-patch");
        pushOptStr("sysexChecksum", "--sysex-checksum");
        pushOptStr("midiSeq", "--midi-seq");
        pushOptStrArr("midiCc", "--midi-cc");
        pushOptStrArr("pitchBend", "--pitch-bend");
        pushOptStrArr("aftertouch", "--aftertouch");
        pushOptStrArr("paramAt", "--param-at");
        pushOptStrArr("sysexAt", "--sysex-at");
        pushOptStrArr("params", "--param");
    }
    else if (name == "audiolab_list_devices")
    {
        cliArgs = {"devices", "list", "--format", "json"};
    }
    else if (name == "audiolab_capture_hardware")
    {
        if (!args.value("confirmHardwareCapture", false))
        {
            return json{
                {"content", json::array({{{"type", "text"}, {"text", "Hardware capture requires explicit operator consent (confirmHardwareCapture: true)."}}})},
                {"isError", true}};
        }
        const std::string action = args.value("action", std::string("calibrate_noise"));
        if (action == "calibrate_noise")
            cliArgs = {"calibrate", "noise", "--format", "json"};
        else if (action == "calibrate_loopback")
            cliArgs = {"calibrate", "loopback", "--format", "json"};
        else
            cliArgs = {"record", "--format", "json"};

        pushOptStr("device", "--device");
        pushOptStr("outDevice", "--out-device");
        pushOptNum("inCh", "--in-ch");
        pushOptNum("outCh", "--out-ch");
        pushOptStr("midiOut", "--midi-out");
        pushOptNum("midiNote", "--midi-note");
        pushOptStr("stimulus", "--stimulus");
        pushOptStr("contract", "--contract");
        pushOptNum("durSec", "--dur-sec");
        pushOptStr("outWav", "--out");
        pushOptStr("profile", "--profile");
        if (args.value("waitForSignal", false))
            cliArgs.emplace_back("--wait-for-signal");
        pushOptNum("triggerThresholdDb", "--trigger-threshold-db");
        pushOptNum("triggerTimeoutSec", "--trigger-timeout-sec");
    }
    else
    {
        return json{
            {"content", json::array({{{"type", "text"}, {"text", "Unknown MCP tool: " + name}}})},
            {"isError", true}};
    }

    std::string outStr, errStr;
    const int rc                  = invokeCliWithVector(cliArgs, outStr, errStr);
    const std::string payloadText = !outStr.empty() ? outStr : errStr;

    json result = {
        {"content", json::array({{{"type", "text"}, {"text", payloadText}}})},
        {"isError", rc != 0}};
    if (!outStr.empty())
    {
        try
        {
            result["structuredContent"] = json::parse(outStr);
        }
        catch (...)
        {}
    }
    return result;
}

json handleResourceRead(const std::string& uri, bool& found)
{
    found = true;
    if (uri == "abdaudiolab://docs/capture-methodology")
    {
        const std::string md =
            "# ABDAudioLab Hardware Capture Methodology\n\n"
            "1. **Noise Floor Check (`calibrate noise`)**: Keep input floor <= -55 dBFS before recording.\n"
            "2. **Loopback & Direct Monitoring (`calibrate loopback`)**: Disable hardware Direct Monitoring; lag < 0.75 ms with high correlation indicates direct passthrough.\n"
            "3. **Gain Staging (`PreflightPingProbe`)**: Nominal 1 kHz ping at -12 dBFS; keep peaks strictly < -0.5 dBFS.\n"
            "4. **Sweeps vs Noise**: Use `farina_sweep` for Kirkeby IR deconvolution and `white_noise` / `pink_noise` for Welch PSD.\n";
        return json::array({{{"uri", uri}, {"mimeType", "text/markdown"}, {"text", md}}});
    }
    if (uri == "abdaudiolab://docs/hardware-datasheet-schema")
    {
        const json dsSchema = {
            {"$schema", "https://json-schema.org/draft/2020-12/schema"},
            {"title", "ABDAudioLab Open Hardware Datasheet"},
            {"type", "object"},
            {"required", {"schemaVersion", "tool", "mode", "hw"}},
            {"properties", {{"schemaVersion", {{"type", "string"}}}, {"mode", {{"type", "string"}}}, {"hw", {{"type", "object"}}}, {"sw", {{"type", "object"}}}, {"deltaSwMinusHw", {{"type", "object"}}}}}};
        return json::array({{{"uri", uri}, {"mimeType", "application/json"}, {"text", dsSchema.dump(2)}}});
    }
    if (uri == "abdaudiolab://cli/schema")
    {
        std::string outStr, errStr;
        invokeCliWithVector({"--schema"}, outStr, errStr);
        return json::array({{{"uri", uri}, {"mimeType", "application/json"}, {"text", outStr}}});
    }
    found = false;
    return json::array();
}

} // namespace

std::string dispatchMcpJsonRpcLine(const std::string& jsonRpcLine)
{
    std::string line = jsonRpcLine;
    if (!line.empty() && line.back() == '\r')
        line.pop_back();
    if (line.find_first_not_of(" \t") == std::string::npos)
        return {};

    json req;
    try
    {
        req = json::parse(line);
    }
    catch (const std::exception& e)
    {
        json errResp = {
            {"jsonrpc", "2.0"},
            {"id", nullptr},
            {"error", {{"code", -32700}, {"message", std::string("Parse error: ") + e.what()}}}};
        return errResp.dump();
    }

    const bool hasId         = req.contains("id") && !req["id"].is_null();
    const json reqId         = hasId ? req["id"] : json(nullptr);
    const std::string method = req.value("method", std::string());

    // Notifications (no id) require no response in JSON-RPC 2.0
    if (!hasId)
        return {};

    json resp = {{"jsonrpc", "2.0"}, {"id", reqId}};
    if (method == "initialize")
    {
        resp["result"] = {
            {"protocolVersion", "2024-11-05"},
            {"capabilities", {{"tools", json::object()}, {"resources", json::object()}}},
            {"serverInfo", {{"name", "abdaudiolab-mcp"}, {"version", abdaudiolab::version::kAppVersion}}}};
    }
    else if (method == "ping")
    {
        resp["result"] = json::object();
    }
    else if (method == "tools/list")
    {
        resp["result"] = {{"tools", buildMcpToolsList()}};
    }
    else if (method == "tools/call")
    {
        const json params      = req.value("params", json::object());
        const std::string name = params.value("name", std::string());
        const json args        = params.value("arguments", json::object());
        resp["result"]         = handleToolCall(name, args);
    }
    else if (method == "resources/list")
    {
        resp["result"] = {{"resources", buildMcpResourcesList()}};
    }
    else if (method == "resources/read")
    {
        const json params     = req.value("params", json::object());
        const std::string uri = params.value("uri", std::string());
        bool found            = false;
        const json contents   = handleResourceRead(uri, found);
        if (!found)
            resp["error"] = {{"code", -32602}, {"message", "Resource not found: " + uri}};
        else
            resp["result"] = {{"contents", contents}};
    }
    else
    {
        resp["error"] = {{"code", -32601}, {"message", "Method not found: " + method}};
    }

    return resp.dump();
}

int runAudioLabMcpLoop(std::istream& inStream, std::ostream& outStream, std::ostream& /*errStream*/)
{
    std::string line;
    while (std::getline(inStream, line))
    {
        const std::string resp = dispatchMcpJsonRpcLine(line);
        if (!resp.empty())
            outStream << resp << "\n"
                      << std::flush;
    }

    return 0;
}

} // namespace abdaudiolab::cli
