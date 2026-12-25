#pragma once

#include <string>
#include <vector>

namespace abdaudiolab::math::analytics
{

struct GlideFrame
{
    double timeSec{0.0};
    double freqHz{0.0};
    double cents{0.0};
    double confidence{0.0};
    double rmsDbfs{-120.0};
};

struct GlideTrackingResult
{
    bool valid{false};
    std::string error;
    double sampleRate{48000.0};
    double detectedOnsetSec{0.0};
    double hopMs{10.0};
    double referenceHz{0.0};
    double startFreqHz{0.0};
    double endFreqHz{0.0};
    double totalShiftSemitones{0.0};
    double totalShiftCents{0.0};
    bool glideDetected{false};
    double glideStartTimeSec{0.0};
    double glideEndTimeSec{0.0};
    double glideTime10to90Ms{0.0};
    std::string curveShape{"none"};
    double linearHzR2{0.0};
    double expCentsR2{0.0};
    bool vibratoDetected{false};
    double vibratoRateHz{0.0};
    double vibratoDepthPeakToPeakCents{0.0};
    double pitchStdDevCents{0.0};
    int voicedFrames{0};
    std::vector<GlideFrame> frames;
};

GlideTrackingResult analyzeGlideTracking(const std::vector<float>& signal,
                                         double sampleRate,
                                         double hopMs          = 10.0,
                                         double nominalHz      = 0.0,
                                         double sliceOffsetSec = 0.0);

} // namespace abdaudiolab::math::analytics
