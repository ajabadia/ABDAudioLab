#pragma once

#include "audio/PureWavIo.h"
#include <nlohmann/json.hpp>

#include "cli/SysexBankExtractor.h"
#include "pluginterfaces/vst/ivstaudioprocessor.h"
#include "pluginterfaces/vst/ivstcomponent.h"
#include "pluginterfaces/vst/ivsteditcontroller.h"
#include "pluginterfaces/vst/ivstevents.h"
#include "pluginterfaces/vst/ivstmidicontrollers.h"
#include "pluginterfaces/vst/ivstprocesscontext.h"
#include "public.sdk/source/vst/hosting/eventlist.h"
#include "public.sdk/source/vst/hosting/hostclasses.h"
#include "public.sdk/source/vst/hosting/module.h"
#include "public.sdk/source/vst/hosting/parameterchanges.h"
#include "public.sdk/source/vst/hosting/plugprovider.h"
#include "public.sdk/source/vst/hosting/processdata.h"
#include "public.sdk/source/vst/utility/stringconvert.h"

#include <algorithm>
#include <cmath>
#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <memory>
#include <optional>
#include <string>
#include <utility>
#include <vector>

namespace Steinberg::Vst
{
class ThreadChecker
{
public:
    virtual ~ThreadChecker() = default;
    virtual bool test(const char*, const std::function<void(const std::string&)>&) { return true; }
    static std::unique_ptr<ThreadChecker> create();
};
std::unique_ptr<ThreadChecker> ThreadChecker::create()
{
    return std::make_unique<ThreadChecker>();
}
} // namespace Steinberg::Vst

namespace abdaudiolab::cli::vst3
{

inline void ensureHostContext()
{
    static Steinberg::Vst::HostApplication sHostApp;
    Steinberg::Vst::PluginContextFactory::instance().setPluginContext(&sHostApp);
}

struct RenderResult
{
    audio::PureAudioBuffer audio;
    double sampleRate = 48000.0;
    std::string pluginName;
    SysexPatchInfo sysexPatchInfo;
    std::string error;
};

inline nlohmann::json inspectVst3(const std::string& pluginPath, const std::string& targetUid)
{
    ensureHostContext();
    std::string err;
    auto module = VST3::Hosting::Module::create(pluginPath, err);
    if (!module)
        return nlohmann::json{{"valid", false}, {"error", "Failed to load VST3 module: " + err}};

    const auto& factory        = module->getFactory();
    nlohmann::json pluginsJson = nlohmann::json::array();
    nlohmann::json paramsJson  = nlohmann::json::array();
    std::string selectedName;

    for (const auto& classInfo : factory.classInfos())
    {
        if (classInfo.category() != kVstAudioEffectClass)
            continue;

        const std::string uidStr = classInfo.ID().toString();
        pluginsJson.push_back(nlohmann::json{
            {"name", classInfo.name()},
            {"vendor", classInfo.vendor()},
            {"version", classInfo.version()},
            {"uid", uidStr},
            {"subCategories", classInfo.subCategoriesString()}});

        if (selectedName.empty() && (targetUid.empty() || targetUid == uidStr))
        {
            selectedName  = classInfo.name();
            auto provider = Steinberg::owned(new Steinberg::Vst::PlugProvider(factory, classInfo, true));
            if (provider && provider->initialize())
            {
                if (auto* ctrl = provider->getController())
                {
                    const Steinberg::int32 paramCount = ctrl->getParameterCount();
                    for (Steinberg::int32 i = 0; i < paramCount; ++i)
                    {
                        Steinberg::Vst::ParameterInfo info{};
                        if (ctrl->getParameterInfo(i, info) == Steinberg::kResultOk)
                        {
                            paramsJson.push_back(nlohmann::json{
                                {"index", i},
                                {"id", static_cast<uint32_t>(info.id)},
                                {"title", VST3::StringConvert::convert(info.title)},
                                {"units", VST3::StringConvert::convert(info.units)},
                                {"stepCount", info.stepCount},
                                {"defaultNormalizedValue", info.defaultNormalizedValue}});
                        }
                    }
                }
            }
        }
    }

    if (pluginsJson.empty())
        return nlohmann::json{{"valid", false}, {"error", "No VST3 Audio Effect classes found in: " + pluginPath}};

    return nlohmann::json{
        {"valid", true},
        {"pluginPath", pluginPath},
        {"selectedPlugin", selectedName},
        {"classes", std::move(pluginsJson)},
        {"parameters", std::move(paramsJson)}};
}

inline bool parseSysExFile(const std::string& path,
                           std::vector<std::vector<uint8_t>>& outFrames,
                           std::string& outErr)
{
    outFrames.clear();
    std::ifstream in(std::filesystem::u8path(path), std::ios::binary);
    if (!in)
    {
        outErr = "Failed to open SysEx file: " + path;
        return false;
    }

    const std::vector<uint8_t> raw((std::istreambuf_iterator<char>(in)), std::istreambuf_iterator<char>());
    size_t i = 0;
    while (i < raw.size())
    {
        if (raw[i] == 0xF0)
        {
            const size_t start = i;
            ++i;
            while (i < raw.size() && raw[i] != 0xF7)
            {
                if (raw[i] == 0xF0) break;
                ++i;
            }
            if (i < raw.size() && raw[i] == 0xF7)
            {
                outFrames.emplace_back(raw.begin() + static_cast<std::ptrdiff_t>(start),
                                       raw.begin() + static_cast<std::ptrdiff_t>(i + 1));
                ++i;
                continue;
            }
        }
        ++i;
    }

    if (outFrames.empty())
    {
        outErr = "No valid F0..F7 SysEx frames found in: " + path;
        return false;
    }
    return true;
}

// Cambio programado dentro del render: se aplica en el bloque que contiene
// `sec` segundos, para poder medir rampas y suavizados.
struct TimedParamChange
{
    double sec{0.0};
    std::string key;
    float value{0.0f};
};

struct TimedSysExChange
{
    double sec{0.0};
    std::string path;
};

struct MidiNoteEvent
{
    double startSec{0.0};
    int pitch{60};
    int velocity{100};
    double durSec{0.5};
    int channel{0};
};

struct TimedMidiCc
{
    double sec{0.0};
    int cc{1};
    int value{0};
    int channel{0};
};

struct TimedPitchBend
{
    double sec{0.0};
    double value{0.0};
    int channel{0};
};

struct TimedAftertouch
{
    double sec{0.0};
    double value{0.0};
    int channel{0};
};

struct ExtendedMidiOptions
{
    std::vector<MidiNoteEvent> midiSeq;
    std::vector<TimedMidiCc> midiCc;
    std::vector<TimedPitchBend> pitchBend;
    std::vector<TimedAftertouch> aftertouch;
    std::string sysexBankPath;
    int sysexBankIndex{-1};
    std::string contractPath;
    SysexTransformOptions sysexTransform;
};

inline RenderResult renderVst3(const std::string& pluginPath,
                               const std::string& stimulusPath,
                               double sampleRate,
                               bool sampleRateExplicit,
                               int blockSize,
                               double durSec,
                               int midiNote,
                               int velocity,
                               double noteOffSec,
                               const std::vector<std::pair<std::string, float>>& paramOverrides,
                               const std::string& /*statePath*/                 = {},
                               double warmupSec                                 = 0.0,
                               const std::string& sysexPath                     = {},
                               const std::vector<TimedParamChange>& timedParams = {},
                               const std::vector<TimedSysExChange>& timedSysEx  = {},
                               const ExtendedMidiOptions& extMidi               = {})
{
    ensureHostContext();
    RenderResult res;
    std::string err;

    std::vector<std::vector<uint8_t>> sysexFrames;
    if (!sysexPath.empty())
    {
        if (!parseSysExFile(sysexPath, sysexFrames, err))
        {
            res.error = err;
            return res;
        }
        if (extMidi.sysexBankPath.empty() && !applySysexTransformToFrames(sysexFrames, extMidi.sysexTransform, err))
        {
            res.error = err;
            return res;
        }
        res.sysexPatchInfo.totalFrames   = static_cast<int>(sysexFrames.size());
        res.sysexPatchInfo.emittedFrames = static_cast<int>(sysexFrames.size());
        res.sysexPatchInfo.frameBytes    = sysexFrames.empty() ? 0 : static_cast<int>(sysexFrames.front().size());
    }
    if (!extMidi.sysexBankPath.empty() && extMidi.sysexBankIndex >= 0)
    {
        std::vector<std::vector<uint8_t>> bankFrames;
        if (!extractSysexBankPatch(extMidi.sysexBankPath, extMidi.sysexBankIndex, extMidi.sysexTransform, bankFrames, res.sysexPatchInfo, err, extMidi.contractPath))
        {
            res.error = err;
            return res;
        }
        sysexFrames.insert(sysexFrames.end(), bankFrames.begin(), bankFrames.end());
    }
    auto module = VST3::Hosting::Module::create(pluginPath, err);
    if (!module)
    {
        res.error = "Failed to load VST3 module: " + err;
        return res;
    }

    const auto& factory = module->getFactory();
    std::optional<VST3::Hosting::ClassInfo> chosenClass;
    for (const auto& ci : factory.classInfos())
    {
        if (ci.category() == kVstAudioEffectClass)
        {
            chosenClass = ci;
            break;
        }
    }
    if (!chosenClass)
    {
        res.error = "No VST3 Audio Effect class found in: " + pluginPath;
        return res;
    }
    res.pluginName = chosenClass->name();

    auto provider = Steinberg::owned(new Steinberg::Vst::PlugProvider(factory, *chosenClass, true));
    if (!provider || !provider->initialize())
    {
        res.error = "Failed to initialize VST3 PlugProvider";
        return res;
    }

    auto* comp = provider->getComponent();
    auto* ctrl = provider->getController();
    Steinberg::FUnknownPtr<Steinberg::Vst::IAudioProcessor> proc(comp);
    if (!comp || !proc)
    {
        res.error = "VST3 component does not implement IAudioProcessor";
        return res;
    }

    audio::PureAudioBuffer stimBuf;
    double sr = (sampleRate > 0.0) ? sampleRate : 48000.0;
    if (!stimulusPath.empty())
    {
        if (!audio::readWavFile(std::filesystem::u8path(stimulusPath), stimBuf, &err))
        {
            res.error = err;
            return res;
        }
        if (!sampleRateExplicit && stimBuf.sampleRate > 0.0)
            sr = stimBuf.sampleRate;
    }

    const int effBlock   = std::clamp(blockSize > 0 ? blockSize : 512, 16, 8192);
    const double effDur  = (durSec > 0.0) ? durSec : (!stimulusPath.empty() ? static_cast<double>(stimBuf.getNumSamples()) / sr : 2.0);
    const int totalSamps = std::max(1, static_cast<int>(std::llround(effDur * sr)));
    res.sampleRate       = sr;

    Steinberg::Vst::ProcessSetup setup{};
    setup.processMode        = Steinberg::Vst::kOffline;
    setup.symbolicSampleSize = Steinberg::Vst::kSample32;
    setup.maxSamplesPerBlock = effBlock;
    setup.sampleRate         = sr;
    if (proc->setupProcessing(setup) != Steinberg::kResultOk)
    {
        res.error = "VST3 setupProcessing failed";
        return res;
    }

    const int inBuses    = std::max(0, comp->getBusCount(Steinberg::Vst::kAudio, Steinberg::Vst::kInput));
    const int outBuses   = std::max(0, comp->getBusCount(Steinberg::Vst::kAudio, Steinberg::Vst::kOutput));
    const int evInBuses  = std::max(0, comp->getBusCount(Steinberg::Vst::kEvent, Steinberg::Vst::kInput));
    const int evOutBuses = std::max(0, comp->getBusCount(Steinberg::Vst::kEvent, Steinberg::Vst::kOutput));

    std::vector<int> inBusCh(static_cast<size_t>(inBuses), 2);
    for (int i = 0; i < inBuses; ++i)
    {
        Steinberg::Vst::BusInfo bi{};
        if (comp->getBusInfo(Steinberg::Vst::kAudio, Steinberg::Vst::kInput, i, bi) == Steinberg::kResultOk)
            inBusCh[static_cast<size_t>(i)] = std::max(1, static_cast<int>(bi.channelCount));
        comp->activateBus(Steinberg::Vst::kAudio, Steinberg::Vst::kInput, i, i == 0);
    }

    std::vector<int> outBusCh(static_cast<size_t>(outBuses), 2);
    for (int i = 0; i < outBuses; ++i)
    {
        Steinberg::Vst::BusInfo bi{};
        if (comp->getBusInfo(Steinberg::Vst::kAudio, Steinberg::Vst::kOutput, i, bi) == Steinberg::kResultOk)
            outBusCh[static_cast<size_t>(i)] = std::max(1, static_cast<int>(bi.channelCount));
        comp->activateBus(Steinberg::Vst::kAudio, Steinberg::Vst::kOutput, i, true);
    }

    for (int i = 0; i < evInBuses; ++i)
        comp->activateBus(Steinberg::Vst::kEvent, Steinberg::Vst::kInput, i, true);
    for (int i = 0; i < evOutBuses; ++i)
        comp->activateBus(Steinberg::Vst::kEvent, Steinberg::Vst::kOutput, i, true);

    comp->setActive(true);
    proc->setProcessing(true);

    // Match & apply parameter overrides
    std::vector<std::pair<Steinberg::Vst::ParamID, double>> matchedParams;
    if (ctrl && !paramOverrides.empty())
    {
        const Steinberg::int32 pCount = ctrl->getParameterCount();
        for (const auto& [key, val] : paramOverrides)
        {
            const double clamped = std::clamp(static_cast<double>(val), 0.0, 1.0);

            // Un numero es SIEMPRE un id, nunca un indice. Antes se probaba el
            // indice como respaldo y "--param 95" (el desplazamiento dentro de
            // la pagina B, que no es ningun id) caia en el parametro de indice
            // 95, un MIDI/controller: el render salia igual y nadie avisaba.
            // Para pedir un indice hay que escribir #95.
            const bool byIndex                = !key.empty() && key[0] == '#';
            const std::string probe           = byIndex ? key.substr(1) : key;
            int matchedIdx                    = -1;
            Steinberg::Vst::ParamID matchedId = 0;
            if (byIndex)
            {
                bool digits = !probe.empty();
                for (const char c : probe) digits = digits && c >= '0' && c <= '9';
                const long idx = digits ? std::strtol(probe.c_str(), nullptr, 10) : -1;
                Steinberg::Vst::ParameterInfo info{};
                if (idx >= 0 && idx < pCount &&
                    ctrl->getParameterInfo(static_cast<Steinberg::int32>(idx), info) == Steinberg::kResultOk)
                {
                    matchedIdx = static_cast<int>(idx);
                    matchedId  = info.id;
                }
            }
            else
            {
                for (int pass = 0; pass < 2 && matchedIdx < 0; ++pass)
                {
                    for (Steinberg::int32 i = 0; i < pCount; ++i)
                    {
                        Steinberg::Vst::ParameterInfo info{};
                        if (ctrl->getParameterInfo(i, info) != Steinberg::kResultOk) continue;
                        const std::string idStr    = std::to_string(static_cast<uint32_t>(info.id));
                        const std::string titleStr = VST3::StringConvert::convert(info.title);
                        const bool match           = (pass == 0) ? (probe == idStr) : (probe == titleStr);
                        if (match)
                        {
                            matchedIdx = i;
                            matchedId  = info.id;
                            break;
                        }
                    }
                }
            }
            if (matchedIdx < 0)
            {
                res.error = "--param: no parameter id or title matches '" + key +
                            "' (use the id or title from `vst3 inspect`; write #N for index N)";
                return res;
            }
            ctrl->setParamNormalized(matchedId, clamped);
            matchedParams.emplace_back(matchedId, clamped);
        }
    }

    // Cambios con instante: se resuelven ahora y se aplican en el bloque que
    // contiene su muestra, con el sampleOffset correcto dentro del bloque.
    struct PendingParam
    {
        int sample{0};
        Steinberg::Vst::ParamID id{0};
        double val{0.0};
    };
    std::vector<PendingParam> pendingParams;
    if (ctrl && !timedParams.empty())
    {
        const Steinberg::int32 pCount = ctrl->getParameterCount();
        for (const auto& tp : timedParams)
        {
            bool found                  = false;
            Steinberg::Vst::ParamID pid = 0;
            // Misma regla que --param: un numero es un id, #N es un indice.
            const bool byIndex      = !tp.key.empty() && tp.key[0] == '#';
            const std::string probe = byIndex ? tp.key.substr(1) : tp.key;
            for (int pass = 0; pass < 2 && !found; ++pass)
            {
                for (Steinberg::int32 i = 0; i < pCount && !found; ++i)
                {
                    Steinberg::Vst::ParameterInfo info{};
                    if (ctrl->getParameterInfo(i, info) != Steinberg::kResultOk) continue;
                    const std::string idStr    = std::to_string(static_cast<uint32_t>(info.id));
                    const std::string titleStr = VST3::StringConvert::convert(info.title);
                    const bool match           = byIndex ? (pass == 1 && probe == std::to_string(i))
                                                         : (pass == 0 && (probe == idStr || probe == titleStr));
                    if (match)
                    {
                        found = true;
                        pid   = info.id;
                    }
                }
            }
            if (!found)
            {
                res.error = "--param-at: no parameter id or title matches '" + tp.key +
                            "' (write #N for index N)";
                return res;
            }
            pendingParams.push_back({static_cast<int>(std::llround(tp.sec * sr)), pid,
                                     std::clamp(static_cast<double>(tp.value), 0.0, 1.0)});
        }
        std::sort(pendingParams.begin(), pendingParams.end(),
                  [](const PendingParam& a, const PendingParam& b) { return a.sample < b.sample; });
    }

    if (ctrl && (!extMidi.midiCc.empty() || !extMidi.pitchBend.empty() || !extMidi.aftertouch.empty()))
    {
        Steinberg::FUnknownPtr<Steinberg::Vst::IMidiMapping> midiMap(ctrl);
        auto pushMappedMidi = [&](double sec, int channel, Steinberg::Vst::CtrlNumber ctrlNum, double normVal) {
            Steinberg::Vst::ParamID pid = 0;
            if (midiMap && midiMap->getMidiControllerAssignment(
                               0, static_cast<Steinberg::int16>(std::clamp(channel, 0, 15)), ctrlNum, pid) == Steinberg::kResultOk)
            {
                const int smp = std::max(0, static_cast<int>(std::llround(sec * sr)));
                pendingParams.push_back({smp, pid, std::clamp(normVal, 0.0, 1.0)});
            }
        };
        for (const auto& cc : extMidi.midiCc)
            pushMappedMidi(cc.sec, cc.channel, static_cast<Steinberg::Vst::CtrlNumber>(std::clamp(cc.cc, 0, 127)),
                           static_cast<double>(std::clamp(cc.value, 0, 127)) / 127.0);
        for (const auto& pb : extMidi.pitchBend)
            pushMappedMidi(pb.sec, pb.channel, Steinberg::Vst::kPitchBend,
                           0.5 + 0.5 * std::clamp(pb.value, -1.0, 1.0));
        for (const auto& at : extMidi.aftertouch)
            pushMappedMidi(at.sec, at.channel, Steinberg::Vst::kAfterTouch,
                           std::clamp(at.value, 0.0, 1.0));

        std::sort(pendingParams.begin(), pendingParams.end(),
                  [](const PendingParam& a, const PendingParam& b) { return a.sample < b.sample; });
    }

    struct PendingSysEx
    {
        int sample{0};
        std::vector<std::vector<uint8_t>> frames;
    };
    std::vector<PendingSysEx> pendingSysEx;
    for (const auto& ts : timedSysEx)
    {
        std::vector<std::vector<uint8_t>> fr;
        std::string e2;
        if (!parseSysExFile(ts.path, fr, e2))
        {
            res.error = e2;
            return res;
        }
        pendingSysEx.push_back({static_cast<int>(std::llround(ts.sec * sr)), std::move(fr)});
    }
    std::sort(pendingSysEx.begin(), pendingSysEx.end(),
              [](const PendingSysEx& a, const PendingSysEx& b) { return a.sample < b.sample; });

    res.audio.sampleRate = sr;
    res.audio.setSize(2, totalSamps);

    std::vector<std::vector<float>> inStorage;
    std::vector<float*> inPtrFlat;
    std::vector<Steinberg::Vst::AudioBusBuffers> inBusArr(static_cast<size_t>(inBuses));
    int totalInCh = 0;
    for (int c : inBusCh) totalInCh += c;
    inStorage.resize(static_cast<size_t>(totalInCh), std::vector<float>(static_cast<size_t>(effBlock), 0.0f));
    inPtrFlat.resize(static_cast<size_t>(totalInCh), nullptr);
    for (int k = 0; k < totalInCh; ++k) inPtrFlat[static_cast<size_t>(k)] = inStorage[static_cast<size_t>(k)].data();
    int chOff = 0;
    for (int i = 0; i < inBuses; ++i)
    {
        inBusArr[static_cast<size_t>(i)].numChannels      = inBusCh[static_cast<size_t>(i)];
        inBusArr[static_cast<size_t>(i)].silenceFlags     = (i == 0) ? 0u : ~0ull;
        inBusArr[static_cast<size_t>(i)].channelBuffers32 = &inPtrFlat[static_cast<size_t>(chOff)];
        chOff += inBusCh[static_cast<size_t>(i)];
    }

    std::vector<std::vector<float>> outStorage;
    std::vector<float*> outPtrFlat;
    std::vector<Steinberg::Vst::AudioBusBuffers> outBusArr(static_cast<size_t>(outBuses));
    int totalOutCh = 0;
    for (int c : outBusCh) totalOutCh += c;
    outStorage.resize(static_cast<size_t>(totalOutCh), std::vector<float>(static_cast<size_t>(effBlock), 0.0f));
    outPtrFlat.resize(static_cast<size_t>(totalOutCh), nullptr);
    for (int k = 0; k < totalOutCh; ++k) outPtrFlat[static_cast<size_t>(k)] = outStorage[static_cast<size_t>(k)].data();
    chOff = 0;
    for (int i = 0; i < outBuses; ++i)
    {
        outBusArr[static_cast<size_t>(i)].numChannels      = outBusCh[static_cast<size_t>(i)];
        outBusArr[static_cast<size_t>(i)].silenceFlags     = 0u;
        outBusArr[static_cast<size_t>(i)].channelBuffers32 = &outPtrFlat[static_cast<size_t>(chOff)];
        chOff += outBusCh[static_cast<size_t>(i)];
    }

    Steinberg::Vst::ProcessContext procCtx{};
    procCtx.state              = Steinberg::Vst::ProcessContext::kPlaying | Steinberg::Vst::ProcessContext::kTempoValid | Steinberg::Vst::ProcessContext::kTimeSigValid | Steinberg::Vst::ProcessContext::kProjectTimeMusicValid;
    procCtx.sampleRate         = sr;
    procCtx.tempo              = 120.0;
    procCtx.timeSigNumerator   = 4;
    procCtx.timeSigDenominator = 4;

    Steinberg::Vst::ParameterChanges paramChanges;
    Steinberg::Vst::ParameterChanges outParamChanges;
    Steinberg::Vst::EventList eventList;
    Steinberg::Vst::EventList outEventList;

    auto enqueueParamsRange = [&](size_t startIdx, size_t count) {
        paramChanges.clearQueue();
        const size_t endIdx = std::min(matchedParams.size(), startIdx + count);
        for (size_t idx = startIdx; idx < endIdx; ++idx)
        {
            const auto& [pid, val] = matchedParams[idx];
            if (ctrl) ctrl->setParamNormalized(pid, val);
            Steinberg::int32 qIdx = 0;
            if (auto* q = paramChanges.addParameterData(pid, qIdx))
            {
                Steinberg::int32 ptIdx = 0;
                q->addPoint(0, val, ptIdx);
            }
        }
    };

    auto enqueueSysExFrame = [&](size_t frameIdx) {
        const auto& frame = sysexFrames[frameIdx];
        Steinberg::Vst::Event ev{};
        ev.busIndex     = 0;
        ev.sampleOffset = 0;
        ev.type         = Steinberg::Vst::Event::kDataEvent;
        ev.data.type    = Steinberg::Vst::DataEvent::kMidiSysEx;
        ev.data.size    = static_cast<Steinberg::uint32>(frame.size());
        ev.data.bytes   = frame.data();
        eventList.addEvent(ev);
    };

    const int warmupSamples                = (warmupSec > 0.0) ? static_cast<int>(std::llround(warmupSec * sr)) : 0;
    const int sysexStartSamp               = (warmupSamples * 4) / 10;
    int paramStartSamp                     = !sysexFrames.empty() ? warmupSamples : (warmupSamples / 2);
    size_t nextSysExIdx                    = 0;
    size_t nextParamIdx                    = 0;
    constexpr size_t kParamsPerWarmupBlock = 4;
    int warmupBlockIdx                     = 0;

    int wPos = 0;
    while (wPos < warmupSamples)
    {
        const int n = std::min(effBlock, warmupSamples - wPos);
        for (auto& buf : inStorage) std::fill(buf.begin(), buf.begin() + n, 0.0f);
        for (auto& buf : outStorage) std::fill(buf.begin(), buf.begin() + n, 0.0f);
        eventList.clear();
        outEventList.clear();
        outParamChanges.clearQueue();

        if (!sysexFrames.empty() && wPos >= sysexStartSamp && nextSysExIdx < sysexFrames.size() && (warmupBlockIdx % 4 == 0))
        {
            enqueueSysExFrame(nextSysExIdx);
            ++nextSysExIdx;
            if (nextSysExIdx == sysexFrames.size())
                paramStartSamp = wPos + static_cast<int>(std::llround(0.35 * sr));
        }

        if (wPos >= paramStartSamp && nextParamIdx < matchedParams.size())
        {
            const size_t count = std::min(kParamsPerWarmupBlock, matchedParams.size() - nextParamIdx);
            enqueueParamsRange(nextParamIdx, count);
            nextParamIdx += count;
        }
        else
        {
            paramChanges.clearQueue();
        }

        Steinberg::Vst::ProcessData data{};
        data.processMode            = Steinberg::Vst::kOffline;
        data.symbolicSampleSize     = Steinberg::Vst::kSample32;
        data.numSamples             = n;
        data.numInputs              = inBuses;
        data.numOutputs             = outBuses;
        data.inputs                 = (inBuses > 0) ? inBusArr.data() : nullptr;
        data.outputs                = (outBuses > 0) ? outBusArr.data() : nullptr;
        data.inputEvents            = &eventList;
        data.outputEvents           = &outEventList;
        data.inputParameterChanges  = (paramChanges.getParameterCount() > 0) ? &paramChanges : nullptr;
        data.outputParameterChanges = &outParamChanges;
        data.processContext         = &procCtx;
        proc->process(data);
        paramChanges.clearQueue();
        procCtx.projectTimeSamples += n;
        procCtx.projectTimeMusic += (static_cast<double>(n) / sr) * (procCtx.tempo / 60.0);
        wPos += n;
        ++warmupBlockIdx;
    }

    struct ScheduledNote
    {
        int sample{0};
        bool isNoteOn{true};
        int pitch{60};
        int velocity{100};
        int channel{0};
    };
    std::vector<ScheduledNote> scheduledNotes;
    if (!extMidi.midiSeq.empty())
    {
        for (const auto& mn : extMidi.midiSeq)
        {
            const int onSmp = std::max(0, static_cast<int>(std::llround(mn.startSec * sr)));
            scheduledNotes.push_back({onSmp, true, std::clamp(mn.pitch, 0, 127), std::clamp(mn.velocity, 1, 127), std::clamp(mn.channel, 0, 15)});
            if (mn.durSec > 0.0)
            {
                const int offSmp = std::max(onSmp + 1, static_cast<int>(std::llround((mn.startSec + mn.durSec) * sr)));
                scheduledNotes.push_back({offSmp, false, std::clamp(mn.pitch, 0, 127), 0, std::clamp(mn.channel, 0, 15)});
            }
        }
    }
    else if (midiNote >= 0 && midiNote <= 127)
    {
        scheduledNotes.push_back({0, true, midiNote, std::clamp(velocity, 1, 127), 0});
        if (noteOffSec > 0.0)
        {
            const int offSmp = std::max(1, static_cast<int>(std::llround(noteOffSec * sr)));
            scheduledNotes.push_back({offSmp, false, midiNote, 0, 0});
        }
    }
    std::sort(scheduledNotes.begin(), scheduledNotes.end(),
              [](const ScheduledNote& a, const ScheduledNote& b) {
                  if (a.sample != b.sample) return a.sample < b.sample;
                  // Put NoteOff before NoteOn at identical sample offsets so repeated notes retrigger cleanly
                  return (!a.isNoteOn && b.isNoteOn);
              });
    std::size_t nextNoteIdx = 0;

    int pos = 0;
    while (pos < totalSamps)
    {
        const int n = std::min(effBlock, totalSamps - pos);
        for (auto& buf : inStorage) std::fill(buf.begin(), buf.begin() + n, 0.0f);
        for (auto& buf : outStorage) std::fill(buf.begin(), buf.begin() + n, 0.0f);

        if (stimBuf.getNumSamples() > 0 && inBuses > 0 && inBusCh[0] > 0)
        {
            const int avail = std::min(n, std::max(0, stimBuf.getNumSamples() - pos));
            if (avail > 0)
            {
                std::memcpy(inStorage[0].data(), stimBuf.getReadPointer(0) + pos, static_cast<size_t>(avail) * sizeof(float));
                if (inBusCh[0] > 1)
                {
                    const int rCh = (stimBuf.getNumChannels() > 1) ? 1 : 0;
                    std::memcpy(inStorage[1].data(), stimBuf.getReadPointer(rCh) + pos, static_cast<size_t>(avail) * sizeof(float));
                }
            }
        }

        if (pos == 0)
        {
            if (warmupSamples == 0)
                enqueueParamsRange(0, matchedParams.size());
            else if (nextParamIdx < matchedParams.size())
            {
                enqueueParamsRange(nextParamIdx, matchedParams.size() - nextParamIdx);
                nextParamIdx = matchedParams.size();
            }
            else
                paramChanges.clearQueue();
        }
        else
        {
            paramChanges.clearQueue();
        }

        for (const auto& pp : pendingParams)
        {
            if (pp.sample < pos || pp.sample >= pos + n)
                continue;
            Steinberg::int32 qIdx = 0;
            if (auto* q = paramChanges.addParameterData(pp.id, qIdx))
            {
                Steinberg::int32 ptIdx = 0;
                q->addPoint(static_cast<Steinberg::int32>(pp.sample - pos), pp.val, ptIdx);
            }
            if (ctrl)
                ctrl->setParamNormalized(pp.id, pp.val);
        }

        eventList.clear();
        outEventList.clear();
        outParamChanges.clearQueue();
        if (pos == 0)
        {
            const size_t startSysEx = (warmupSamples == 0) ? 0 : nextSysExIdx;
            for (size_t sIdx = startSysEx; sIdx < sysexFrames.size(); ++sIdx)
                enqueueSysExFrame(sIdx);
            nextSysExIdx = sysexFrames.size();
        }
        for (const auto& ps : pendingSysEx)
        {
            if (ps.sample < pos || ps.sample >= pos + n)
                continue;
            for (const auto& frame : ps.frames)
            {
                Steinberg::Vst::Event ev{};
                ev.busIndex     = 0;
                ev.sampleOffset = static_cast<Steinberg::int32>(ps.sample - pos);
                ev.type         = Steinberg::Vst::Event::kDataEvent;
                ev.data.type    = Steinberg::Vst::DataEvent::kMidiSysEx;
                ev.data.size    = static_cast<Steinberg::uint32>(frame.size());
                ev.data.bytes   = frame.data();
                eventList.addEvent(ev);
            }
        }
        while (nextNoteIdx < scheduledNotes.size() && scheduledNotes[nextNoteIdx].sample < pos + n)
        {
            const auto& sn             = scheduledNotes[nextNoteIdx++];
            const Steinberg::int32 off = static_cast<Steinberg::int32>(std::clamp(sn.sample - pos, 0, n - 1));
            Steinberg::Vst::Event ev{};
            ev.busIndex     = 0;
            ev.sampleOffset = off;
            if (sn.isNoteOn)
            {
                ev.type            = Steinberg::Vst::Event::kNoteOnEvent;
                ev.noteOn.channel  = static_cast<Steinberg::int16>(sn.channel);
                ev.noteOn.pitch    = static_cast<Steinberg::int16>(sn.pitch);
                ev.noteOn.velocity = static_cast<float>(std::clamp(sn.velocity, 1, 127)) / 127.0f;
            }
            else
            {
                ev.type             = Steinberg::Vst::Event::kNoteOffEvent;
                ev.noteOff.channel  = static_cast<Steinberg::int16>(sn.channel);
                ev.noteOff.pitch    = static_cast<Steinberg::int16>(sn.pitch);
                ev.noteOff.velocity = 0.0f;
            }
            eventList.addEvent(ev);
        }

        Steinberg::Vst::ProcessData data{};
        data.processMode            = Steinberg::Vst::kOffline;
        data.symbolicSampleSize     = Steinberg::Vst::kSample32;
        data.numSamples             = n;
        data.numInputs              = inBuses;
        data.numOutputs             = outBuses;
        data.inputs                 = (inBuses > 0) ? inBusArr.data() : nullptr;
        data.outputs                = (outBuses > 0) ? outBusArr.data() : nullptr;
        data.inputEvents            = &eventList;
        data.outputEvents           = &outEventList;
        data.inputParameterChanges  = (paramChanges.getParameterCount() > 0) ? &paramChanges : nullptr;
        data.outputParameterChanges = &outParamChanges;
        data.processContext         = &procCtx;

        proc->process(data);
        paramChanges.clearQueue();
        procCtx.projectTimeSamples += n;
        procCtx.projectTimeMusic += (static_cast<double>(n) / sr) * (procCtx.tempo / 60.0);

        if (outBuses > 0 && !outStorage.empty())
        {
            std::memcpy(res.audio.getWritePointer(0) + pos, outStorage[0].data(), static_cast<size_t>(n) * sizeof(float));
            const size_t rIdx = (outBusCh[0] > 1 && outStorage.size() > 1) ? 1u : 0u;
            std::memcpy(res.audio.getWritePointer(1) + pos, outStorage[rIdx].data(), static_cast<size_t>(n) * sizeof(float));
        }
        pos += n;
    }

    proc->setProcessing(false);
    comp->setActive(false);
    return res;
}

} // namespace abdaudiolab::cli::vst3
