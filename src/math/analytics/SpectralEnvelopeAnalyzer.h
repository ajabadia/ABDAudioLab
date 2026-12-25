#pragma once

#include <array>
#include <string>
#include <vector>

namespace abdaudiolab::math::analytics
{

struct SpectralEnvelopeFrame
{
    double timeSec{0.0};
    double rmsDbfs{-120.0};
    double centroidHz{0.0};
    double rolloff85Hz{0.0};
    std::array<double, 5> bandDb{-120.0, -120.0, -120.0, -120.0, -120.0};
};

struct SpectralEnvelopeResult
{
    bool valid{false};
    std::string error;
    double sampleRate{48000.0};
    double detectedOnsetSec{0.0};
    double hopMs{25.0};
    int fftSize{2048};
    double initialCentroidHz{0.0};
    double peakCentroidHz{0.0};
    double peakCentroidTimeMs{0.0};
    double sustainCentroidHz{0.0};
    double endCentroidHz{0.0};
    double centroidSpanHz{0.0};
    double initialRolloff85Hz{0.0};
    double peakRolloff85Hz{0.0};
    double sustainRolloff85Hz{0.0};
    std::array<double, 5> bandSpanDb{0.0, 0.0, 0.0, 0.0, 0.0};
    std::vector<SpectralEnvelopeFrame> frames;
};

struct SpectralEnvelopeDiffResult
{
    bool valid{false};
    int alignedFrames{0};
    double meanAbsCentroidErrorHz{0.0};
    double maxAbsCentroidErrorHz{0.0};
    double rmsCentroidErrorHz{0.0};
    double meanSignedCentroidBiasHz{0.0};
    double meanAbsRolloffErrorHz{0.0};
    std::array<double, 5> meanAbsBandErrorDb{0.0, 0.0, 0.0, 0.0, 0.0};
    std::array<double, 5> meanSignedBandBiasDb{0.0, 0.0, 0.0, 0.0, 0.0};
};

SpectralEnvelopeResult analyzeSpectralEnvelope(const std::vector<float>& signal,
                                               double sampleRate,
                                               double hopMs          = 25.0,
                                               double sliceOffsetSec = 0.0);

SpectralEnvelopeDiffResult compareSpectralEnvelopes(const SpectralEnvelopeResult& cand,
                                                    const SpectralEnvelopeResult& ref);

} // namespace abdaudiolab::math::analytics
