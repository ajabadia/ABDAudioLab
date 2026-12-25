#include "math/analytics/SpectralEnvelopeAnalyzer.h"
#include "math/PureFft.h"

#include <algorithm>
#include <cmath>
#include <numbers>

namespace abdaudiolab::math::analytics
{
namespace
{

double blockRmsDbfs(const float* data, std::size_t n)
{
    if (!data || n == 0)
        return -120.0;
    double sq = 0.0;
    for (std::size_t i = 0; i < n; ++i)
        sq += static_cast<double>(data[i]) * static_cast<double>(data[i]);
    const double rms = std::sqrt(sq / static_cast<double>(n));
    return (rms > 1e-9) ? std::max(-120.0, 20.0 * std::log10(rms)) : -120.0;
}

std::size_t detectOnsetSample(const std::vector<float>& signal, double sr)
{
    const std::size_t step = std::max<std::size_t>(16, static_cast<std::size_t>(std::llround(0.005 * sr)));
    double peakBlockDb     = -120.0;
    for (std::size_t i = 0; i < signal.size(); i += step)
    {
        const std::size_t len = std::min(step, signal.size() - i);
        peakBlockDb           = std::max(peakBlockDb, blockRmsDbfs(signal.data() + i, len));
    }
    const double threshDb = std::max(peakBlockDb - 45.0, -70.0);
    for (std::size_t i = 0; i < signal.size(); i += step)
    {
        const std::size_t len = std::min(step, signal.size() - i);
        if (blockRmsDbfs(signal.data() + i, len) >= threshDb)
            return i;
    }
    return 0;
}

} // namespace

SpectralEnvelopeResult analyzeSpectralEnvelope(const std::vector<float>& signal,
                                               double sampleRate,
                                               double hopMs,
                                               double sliceOffsetSec)
{
    SpectralEnvelopeResult res;
    if (signal.size() < 256 || sampleRate <= 0.0)
    {
        res.error = "Signal too short for spectral_envelope analysis";
        return res;
    }

    const double effHopMs = std::clamp(hopMs > 0.0 ? hopMs : 25.0, 5.0, 200.0);
    int fftOrder          = 11; // 2048
    while ((1 << fftOrder) > static_cast<int>(signal.size()) && fftOrder > 8)
        --fftOrder;
    const int fftSize = 1 << fftOrder;

    res.sampleRate = sampleRate;
    res.hopMs      = effHopMs;
    res.fftSize    = fftSize;

    const std::size_t onsetSample = detectOnsetSample(signal, sampleRate);
    res.detectedOnsetSec          = sliceOffsetSec + static_cast<double>(onsetSample) / sampleRate;

    const std::size_t hopSamps = std::max<std::size_t>(32, static_cast<std::size_t>(std::llround((effHopMs * 0.001) * sampleRate)));
    std::vector<float> hann(static_cast<std::size_t>(fftSize), 0.0f);
    double winEnergy = 0.0;
    for (int i = 0; i < fftSize; ++i)
    {
        const double w                    = 0.5 * (1.0 - std::cos((2.0 * std::numbers::pi * i) / (fftSize - 1)));
        hann[static_cast<std::size_t>(i)] = static_cast<float>(w);
        winEnergy += w * w;
    }

    abdaudiolab::math::PureFFT fft(fftOrder);
    std::vector<float> fftBuf(static_cast<std::size_t>(fftSize * 2), 0.0f);
    const double binHz             = sampleRate / static_cast<double>(fftSize);
    const int maxBin               = fftSize / 2;
    const double scaleNorm         = std::max(1.0, winEnergy) * static_cast<double>(fftSize) * 0.5;
    static constexpr double kLo[5] = {20.0, 120.0, 400.0, 2500.0, 8000.0};
    static constexpr double kHi[5] = {120.0, 400.0, 2500.0, 8000.0, 20000.0};

    double peakRms = -120.0;
    for (std::size_t pos = onsetSample; pos < signal.size(); pos += hopSamps)
    {
        if (pos + static_cast<std::size_t>(fftSize) > signal.size() && !res.frames.empty())
            break;

        std::fill(fftBuf.begin(), fftBuf.end(), 0.0f);
        const std::size_t copyN = std::min(static_cast<std::size_t>(fftSize), signal.size() - pos);
        for (std::size_t i = 0; i < copyN; ++i)
            fftBuf[i] = signal[pos + i] * hann[i];

        SpectralEnvelopeFrame f;
        f.timeSec = static_cast<double>(pos - onsetSample) / sampleRate;
        f.rmsDbfs = blockRmsDbfs(signal.data() + pos, copyN);
        peakRms   = std::max(peakRms, f.rmsDbfs);

        fft.performRealOnlyForwardTransform(fftBuf.data());

        double totalPow  = 0.0;
        double weightedF = 0.0;
        std::array<double, 5> bandE{};
        std::vector<double> cumPow(static_cast<std::size_t>(maxBin + 1), 0.0);

        for (int k = 1; k < maxBin; ++k)
        {
            const double freq = static_cast<double>(k) * binHz;
            const double re   = fftBuf[static_cast<std::size_t>(2 * k)];
            const double im   = fftBuf[static_cast<std::size_t>(2 * k + 1)];
            const double p    = re * re + im * im;
            if (freq >= 20.0)
            {
                totalPow += p;
                weightedF += freq * p;
                for (int bi = 0; bi < 5; ++bi)
                {
                    if (freq >= kLo[bi] && freq < kHi[bi])
                    {
                        bandE[static_cast<std::size_t>(bi)] += p;
                        break;
                    }
                }
            }
            cumPow[static_cast<std::size_t>(k)] = totalPow;
        }

        if (totalPow > 1e-18)
        {
            f.centroidHz          = weightedF / totalPow;
            const double target85 = 0.85 * totalPow;
            for (int k = 1; k < maxBin; ++k)
            {
                if (cumPow[static_cast<std::size_t>(k)] >= target85)
                {
                    f.rolloff85Hz = static_cast<double>(k) * binHz;
                    break;
                }
            }
        }
        for (int bi = 0; bi < 5; ++bi)
            f.bandDb[static_cast<std::size_t>(bi)] = std::max(-120.0, 10.0 * std::log10((bandE[static_cast<std::size_t>(bi)] / scaleNorm) + 1e-12));

        res.frames.push_back(std::move(f));
    }

    if (res.frames.empty())
    {
        res.error = "No STFT frames generated for spectral_envelope";
        return res;
    }

    std::vector<const SpectralEnvelopeFrame*> active;
    for (const auto& f : res.frames)
    {
        if (f.rmsDbfs >= std::max(peakRms - 40.0, -75.0))
            active.push_back(&f);
    }
    if (active.empty())
        active.push_back(&res.frames.front());

    const std::size_t initCount = std::max<std::size_t>(1, std::min(active.size(), static_cast<std::size_t>(std::ceil(50.0 / effHopMs))));
    double sumInitC = 0.0, sumInitR = 0.0;
    for (std::size_t i = 0; i < initCount; ++i)
    {
        sumInitC += active[i]->centroidHz;
        sumInitR += active[i]->rolloff85Hz;
    }
    res.initialCentroidHz  = sumInitC / static_cast<double>(initCount);
    res.initialRolloff85Hz = sumInitR / static_cast<double>(initCount);

    double minActiveC             = active.front()->centroidHz;
    std::array<double, 5> minBand = active.front()->bandDb;
    std::array<double, 5> maxBand = active.front()->bandDb;
    res.peakCentroidHz            = active.front()->centroidHz;
    res.peakCentroidTimeMs        = active.front()->timeSec * 1000.0;
    res.peakRolloff85Hz           = active.front()->rolloff85Hz;

    for (const auto* f : active)
    {
        if (f->centroidHz > res.peakCentroidHz)
        {
            res.peakCentroidHz     = f->centroidHz;
            res.peakCentroidTimeMs = f->timeSec * 1000.0;
        }
        minActiveC          = std::min(minActiveC, f->centroidHz);
        res.peakRolloff85Hz = std::max(res.peakRolloff85Hz, f->rolloff85Hz);
        for (int bi = 0; bi < 5; ++bi)
        {
            minBand[static_cast<std::size_t>(bi)] = std::min(minBand[static_cast<std::size_t>(bi)], f->bandDb[static_cast<std::size_t>(bi)]);
            maxBand[static_cast<std::size_t>(bi)] = std::max(maxBand[static_cast<std::size_t>(bi)], f->bandDb[static_cast<std::size_t>(bi)]);
        }
    }
    res.centroidSpanHz = std::max(0.0, res.peakCentroidHz - minActiveC);
    for (int bi = 0; bi < 5; ++bi)
        res.bandSpanDb[static_cast<std::size_t>(bi)] = std::max(0.0, maxBand[static_cast<std::size_t>(bi)] - minBand[static_cast<std::size_t>(bi)]);

    const std::size_t susStart = (active.size() * 3) / 10;
    const std::size_t susEnd   = std::max(susStart + 1, (active.size() * 3) / 4);
    double sumSusC = 0.0, sumSusR = 0.0;
    for (std::size_t i = susStart; i < susEnd; ++i)
    {
        sumSusC += active[i]->centroidHz;
        sumSusR += active[i]->rolloff85Hz;
    }
    res.sustainCentroidHz  = sumSusC / static_cast<double>(susEnd - susStart);
    res.sustainRolloff85Hz = sumSusR / static_cast<double>(susEnd - susStart);

    const std::size_t endStart = (active.size() > initCount) ? (active.size() - initCount) : 0;
    double sumEndC             = 0.0;
    for (std::size_t i = endStart; i < active.size(); ++i)
        sumEndC += active[i]->centroidHz;
    res.endCentroidHz = sumEndC / static_cast<double>(active.size() - endStart);

    res.valid = true;
    return res;
}

SpectralEnvelopeDiffResult compareSpectralEnvelopes(const SpectralEnvelopeResult& cand,
                                                    const SpectralEnvelopeResult& ref)
{
    SpectralEnvelopeDiffResult diff;
    if (!cand.valid || !ref.valid || cand.frames.empty() || ref.frames.empty())
        return diff;

    double candPeak = -120.0, refPeak = -120.0;
    for (const auto& f : cand.frames) candPeak = std::max(candPeak, f.rmsDbfs);
    for (const auto& f : ref.frames) refPeak = std::max(refPeak, f.rmsDbfs);

    const std::size_t n = std::min(cand.frames.size(), ref.frames.size());
    double sumAbsC = 0.0, sumSqC = 0.0, sumSignedC = 0.0, sumAbsR = 0.0;
    std::array<double, 5> sumAbsB{};
    std::array<double, 5> sumSigB{};

    for (std::size_t i = 0; i < n; ++i)
    {
        const auto& c = cand.frames[i];
        const auto& r = ref.frames[i];
        if (c.rmsDbfs < candPeak - 40.0 || r.rmsDbfs < refPeak - 40.0)
            continue;

        const double dc = c.centroidHz - r.centroidHz;
        sumAbsC += std::abs(dc);
        sumSqC += dc * dc;
        sumSignedC += dc;
        diff.maxAbsCentroidErrorHz = std::max(diff.maxAbsCentroidErrorHz, std::abs(dc));
        sumAbsR += std::abs(c.rolloff85Hz - r.rolloff85Hz);

        for (int bi = 0; bi < 5; ++bi)
        {
            const double db = c.bandDb[static_cast<std::size_t>(bi)] - r.bandDb[static_cast<std::size_t>(bi)];
            sumAbsB[static_cast<std::size_t>(bi)] += std::abs(db);
            sumSigB[static_cast<std::size_t>(bi)] += db;
        }
        ++diff.alignedFrames;
    }

    if (diff.alignedFrames == 0)
        return diff;

    const double invN             = 1.0 / static_cast<double>(diff.alignedFrames);
    diff.meanAbsCentroidErrorHz   = sumAbsC * invN;
    diff.rmsCentroidErrorHz       = std::sqrt(sumSqC * invN);
    diff.meanSignedCentroidBiasHz = sumSignedC * invN;
    diff.meanAbsRolloffErrorHz    = sumAbsR * invN;
    for (int bi = 0; bi < 5; ++bi)
    {
        diff.meanAbsBandErrorDb[static_cast<std::size_t>(bi)]   = sumAbsB[static_cast<std::size_t>(bi)] * invN;
        diff.meanSignedBandBiasDb[static_cast<std::size_t>(bi)] = sumSigB[static_cast<std::size_t>(bi)] * invN;
    }
    diff.valid = true;
    return diff;
}

} // namespace abdaudiolab::math::analytics
