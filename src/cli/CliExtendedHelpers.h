#pragma once

#include "math/analytics/GlideTrackingAnalyzer.h"
#include "math/analytics/SpectralEnvelopeAnalyzer.h"
#if defined(ABDAUDIOLAB_NO_JUCE)
#include "cli/PureVst3Host.h"
#endif

#include <nlohmann/json.hpp>

#include <algorithm>
#include <cstdlib>
#include <sstream>
#include <string>
#include <vector>

namespace abdaudiolab::cli
{

inline bool parseFiniteDouble(const std::string& s, double& outVal)
{
    if (s.empty())
        return false;
    char* endPtr   = nullptr;
    const double v = std::strtod(s.c_str(), &endPtr);
    if (endPtr == s.c_str() || *endPtr != '\0' || !std::isfinite(v))
        return false;
    outVal = v;
    return true;
}

inline bool parseStrictIntRange(const std::string& s, int minV, int maxV, int& outVal)
{
    if (s.empty())
        return false;
    char* endPtr = nullptr;
    const long v = std::strtol(s.c_str(), &endPtr, 10);
    if (endPtr == s.c_str() || *endPtr != '\0' || v < minV || v > maxV)
        return false;
    outVal = static_cast<int>(v);
    return true;
}

#if defined(ABDAUDIOLAB_NO_JUCE)
inline bool parseMidiSeqArg(const std::string& raw,
                            std::vector<vst3::MidiNoteEvent>& outSeq,
                            std::string& outErr)
{
    std::stringstream ss(raw);
    std::string item;
    while (std::getline(ss, item, ','))
    {
        if (item.empty())
            continue;
        std::vector<std::string> parts;
        std::stringstream ps(item);
        std::string tok;
        while (std::getline(ps, tok, ':'))
            parts.push_back(tok);

        vst3::MidiNoteEvent ev;
        if (parts.size() == 3)
        {
            if (!parseFiniteDouble(parts[0], ev.startSec) || ev.startSec < 0.0 || !parseStrictIntRange(parts[1], 0, 127, ev.pitch) || !parseFiniteDouble(parts[2], ev.durSec) || ev.durSec < 0.0)
            {
                outErr = "Invalid --midi-seq token '" + item + "' (expected t:note:dur or t:note:vel:dur)";
                return false;
            }
            ev.velocity = 100;
        }
        else if (parts.size() == 4)
        {
            if (!parseFiniteDouble(parts[0], ev.startSec) || ev.startSec < 0.0 || !parseStrictIntRange(parts[1], 0, 127, ev.pitch) || !parseStrictIntRange(parts[2], 1, 127, ev.velocity) || !parseFiniteDouble(parts[3], ev.durSec) || ev.durSec < 0.0)
            {
                outErr = "Invalid --midi-seq token '" + item + "' (expected t:note:vel:dur)";
                return false;
            }
        }
        else
        {
            outErr = "Invalid --midi-seq token '" + item + "' (expected t:note:dur or t:note:vel:dur)";
            return false;
        }
        outSeq.push_back(ev);
    }
    if (outSeq.empty())
    {
        outErr = "Empty --midi-seq sequence";
        return false;
    }
    return true;
}
#endif

inline bool parseTimedFloatArg(const std::string& raw,
                               double minVal,
                               double maxVal,
                               bool allowSevenBitScale,
                               double& outSec,
                               double& outVal,
                               std::string& outErr,
                               const char* flagName)
{
    const auto colPos  = raw.find(':');
    outSec             = 0.0;
    std::string valStr = raw;
    if (colPos != std::string::npos)
    {
        if (!parseFiniteDouble(raw.substr(0, colPos), outSec) || outSec < 0.0)
        {
            outErr = std::string("Invalid timestamp in ") + flagName + " '" + raw + "'";
            return false;
        }
        valStr = raw.substr(colPos + 1);
    }
    if (!parseFiniteDouble(valStr, outVal))
    {
        outErr = std::string("Invalid value in ") + flagName + " '" + raw + "'";
        return false;
    }
    if (allowSevenBitScale && outVal > 1.0 && outVal <= 127.0)
        outVal /= 127.0;
    if (outVal < minVal || outVal > maxVal)
    {
        outErr = std::string("Out-of-range value in ") + flagName + " '" + raw + "'";
        return false;
    }
    return true;
}

inline nlohmann::json spectralEnvelopeToJson(const abdaudiolab::math::analytics::SpectralEnvelopeResult& r,
                                             const abdaudiolab::math::analytics::SpectralEnvelopeDiffResult* diff,
                                             bool includeCurves)
{
    using nlohmann::json;
    if (!r.valid)
        return json{{"valid", false}, {"error", r.error}};

    json out = {
        {"valid", true},
        {"sampleRate", r.sampleRate},
        {"detectedOnsetSec", r.detectedOnsetSec},
        {"hopMs", r.hopMs},
        {"fftSize", r.fftSize},
        {"frameCount", static_cast<int>(r.frames.size())},
        {"initialCentroidHz", r.initialCentroidHz},
        {"peakCentroidHz", r.peakCentroidHz},
        {"peakCentroidTimeMs", r.peakCentroidTimeMs},
        {"sustainCentroidHz", r.sustainCentroidHz},
        {"endCentroidHz", r.endCentroidHz},
        {"centroidSpanHz", r.centroidSpanHz},
        {"initialRolloff85Hz", r.initialRolloff85Hz},
        {"peakRolloff85Hz", r.peakRolloff85Hz},
        {"sustainRolloff85Hz", r.sustainRolloff85Hz},
        {"bandSpanDb", json{
                           {"sub", r.bandSpanDb[0]},
                           {"low", r.bandSpanDb[1]},
                           {"mid", r.bandSpanDb[2]},
                           {"high", r.bandSpanDb[3]},
                           {"air", r.bandSpanDb[4]}}}};

    if (diff != nullptr && diff->valid)
    {
        out["refDiff"] = json{
            {"alignedFrames", diff->alignedFrames},
            {"meanAbsCentroidErrorHz", diff->meanAbsCentroidErrorHz},
            {"maxAbsCentroidErrorHz", diff->maxAbsCentroidErrorHz},
            {"rmsCentroidErrorHz", diff->rmsCentroidErrorHz},
            {"meanSignedCentroidBiasHz", diff->meanSignedCentroidBiasHz},
            {"meanAbsRolloffErrorHz", diff->meanAbsRolloffErrorHz},
            {"meanAbsBandErrorDb", json{
                                       {"sub", diff->meanAbsBandErrorDb[0]},
                                       {"low", diff->meanAbsBandErrorDb[1]},
                                       {"mid", diff->meanAbsBandErrorDb[2]},
                                       {"high", diff->meanAbsBandErrorDb[3]},
                                       {"air", diff->meanAbsBandErrorDb[4]}}},
            {"meanSignedBandBiasDb", json{{"sub", diff->meanSignedBandBiasDb[0]}, {"low", diff->meanSignedBandBiasDb[1]}, {"mid", diff->meanSignedBandBiasDb[2]}, {"high", diff->meanSignedBandBiasDb[3]}, {"air", diff->meanSignedBandBiasDb[4]}}}};
    }

    if (includeCurves)
    {
        json arr = json::array();
        for (const auto& f : r.frames)
        {
            arr.push_back(json{
                {"timeSec", f.timeSec},
                {"rmsDbfs", f.rmsDbfs},
                {"centroidHz", f.centroidHz},
                {"rolloff85Hz", f.rolloff85Hz},
                {"bandDb", {f.bandDb[0], f.bandDb[1], f.bandDb[2], f.bandDb[3], f.bandDb[4]}}});
        }
        out["frames"] = std::move(arr);
    }

    return out;
}

inline nlohmann::json glideTrackingToJson(const abdaudiolab::math::analytics::GlideTrackingResult& r,
                                          bool includeCurves)
{
    using nlohmann::json;
    if (!r.valid)
        return json{{"valid", false}, {"error", r.error}};

    json out = {
        {"valid", true},
        {"sampleRate", r.sampleRate},
        {"detectedOnsetSec", r.detectedOnsetSec},
        {"hopMs", r.hopMs},
        {"voicedFrames", r.voicedFrames},
        {"referenceHz", r.referenceHz},
        {"startFreqHz", r.startFreqHz},
        {"endFreqHz", r.endFreqHz},
        {"totalShiftSemitones", r.totalShiftSemitones},
        {"totalShiftCents", r.totalShiftCents},
        {"glideDetected", r.glideDetected},
        {"glideStartTimeSec", r.glideStartTimeSec},
        {"glideEndTimeSec", r.glideEndTimeSec},
        {"glideTime10to90Ms", r.glideTime10to90Ms},
        {"curveShape", r.curveShape},
        {"linearHzR2", r.linearHzR2},
        {"expCentsR2", r.expCentsR2},
        {"vibratoDetected", r.vibratoDetected},
        {"vibratoRateHz", r.vibratoRateHz},
        {"vibratoDepthPeakToPeakCents", r.vibratoDepthPeakToPeakCents},
        {"pitchStdDevCents", r.pitchStdDevCents}};

    if (includeCurves)
    {
        json arr = json::array();
        for (const auto& f : r.frames)
        {
            arr.push_back(json{
                {"timeSec", f.timeSec},
                {"freqHz", f.freqHz},
                {"cents", f.cents},
                {"confidence", f.confidence},
                {"rmsDbfs", f.rmsDbfs}});
        }
        out["frames"] = std::move(arr);
    }

    return out;
}

} // namespace abdaudiolab::cli
