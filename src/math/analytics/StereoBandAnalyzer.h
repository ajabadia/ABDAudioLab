#pragma once

#include "math/PureFft.h"
#include <nlohmann/json.hpp>

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <numbers>
#include <vector>

namespace abdaudiolab::math::analytics
{

struct StereoBandMetric
{
    double correlation{1.0};
    double sideToMidDb{-120.0};
    double lrBalanceDb{0.0};
    double midDbfs{-120.0};
    double sideDbfs{-120.0};
};

struct StereoBandsResult
{
    bool valid{false};
    StereoBandMetric sub;
    StereoBandMetric low;
    StereoBandMetric mid;
    StereoBandMetric high;
    StereoBandMetric air;
};

inline StereoBandsResult computeStereoBands(const float* left,
                                            const float* right,
                                            std::size_t numSamples,
                                            double sampleRate,
                                            int numChannels)
{
    StereoBandsResult out;
    if (left == nullptr || numSamples < 64 || sampleRate <= 0.0)
        return out;

    out.valid = true;
    if (numChannels <= 1 || right == nullptr)
        return out;

    int fftOrder = 12; // 4096
    while ((1 << fftOrder) > static_cast<int>(numSamples) && fftOrder > 8)
        --fftOrder;
    const int fftSize = 1 << fftOrder;
    const int hop     = std::max(64, fftSize / 2);

    abdaudiolab::math::PureFFT fft(fftOrder);
    std::vector<float> hann(static_cast<std::size_t>(fftSize), 0.0f);
    double winEnergy = 0.0;
    for (int i = 0; i < fftSize; ++i)
    {
        const double w                    = 0.5 * (1.0 - std::cos((2.0 * std::numbers::pi * i) / (fftSize - 1)));
        hann[static_cast<std::size_t>(i)] = static_cast<float>(w);
        winEnergy += w * w;
    }

    struct Acc
    {
        double eL{0.0};
        double eR{0.0};
        double reCross{0.0};
        double eM{0.0};
        double eS{0.0};
    };
    std::array<Acc, 5> acc{};
    static constexpr double kLo[5] = {20.0, 120.0, 400.0, 2500.0, 8000.0};
    static constexpr double kHi[5] = {120.0, 400.0, 2500.0, 8000.0, 20000.0};

    const double binHz = sampleRate / static_cast<double>(fftSize);
    const int maxBin   = fftSize / 2;

    std::vector<float> bufL(static_cast<std::size_t>(fftSize * 2), 0.0f);
    std::vector<float> bufR(static_cast<std::size_t>(fftSize * 2), 0.0f);

    int frames = 0;
    for (std::size_t pos = 0; pos < numSamples; pos += static_cast<std::size_t>(hop))
    {
        if (pos + static_cast<std::size_t>(fftSize) > numSamples && frames > 0)
            break;

        std::fill(bufL.begin(), bufL.end(), 0.0f);
        std::fill(bufR.begin(), bufR.end(), 0.0f);
        const std::size_t copyN = std::min(static_cast<std::size_t>(fftSize), numSamples - pos);
        for (std::size_t i = 0; i < copyN; ++i)
        {
            const float w = hann[i];
            bufL[i]       = left[pos + i] * w;
            bufR[i]       = right[pos + i] * w;
        }
        fft.performRealOnlyForwardTransform(bufL.data());
        fft.performRealOnlyForwardTransform(bufR.data());

        for (int k = 1; k < maxBin; ++k)
        {
            const double freq = static_cast<double>(k) * binHz;
            if (freq < 20.0 || freq >= 20000.0)
                continue;
            int b = 4;
            for (int bi = 0; bi < 5; ++bi)
            {
                if (freq >= kLo[bi] && freq < kHi[bi])
                {
                    b = bi;
                    break;
                }
            }
            const double rl = bufL[static_cast<std::size_t>(2 * k)];
            const double il = bufL[static_cast<std::size_t>(2 * k + 1)];
            const double rr = bufR[static_cast<std::size_t>(2 * k)];
            const double ir = bufR[static_cast<std::size_t>(2 * k + 1)];

            const double rm = 0.5 * (rl + rr);
            const double im = 0.5 * (il + ir);
            const double rs = 0.5 * (rl - rr);
            const double is = 0.5 * (il - ir);

            auto& a = acc[static_cast<std::size_t>(b)];
            a.eL += rl * rl + il * il;
            a.eR += rr * rr + ir * ir;
            a.reCross += rl * rr + il * ir;
            a.eM += rm * rm + im * im;
            a.eS += rs * rs + is * is;
        }
        ++frames;
    }

    const double norm = std::max(1.0, static_cast<double>(frames)) * std::max(1.0, winEnergy) * static_cast<double>(fftSize) * 0.5;
    auto finalize     = [&](const Acc& a) -> StereoBandMetric {
        StereoBandMetric m;
        const double denom = std::sqrt(a.eL * a.eR);
        m.correlation      = (denom > 1e-20) ? std::clamp(a.reCross / denom, -1.0, 1.0) : 1.0;
        m.sideToMidDb      = 10.0 * std::log10((a.eS + 1e-20) / (a.eM + 1e-20));
        m.sideToMidDb      = std::max(-120.0, m.sideToMidDb);
        m.lrBalanceDb      = std::clamp(10.0 * std::log10((a.eR + 1e-20) / (a.eL + 1e-20)), -60.0, 60.0);
        m.midDbfs          = std::max(-120.0, 10.0 * std::log10((a.eM / norm) + 1e-12));
        m.sideDbfs         = std::max(-120.0, 10.0 * std::log10((a.eS / norm) + 1e-12));
        return m;
    };

    out.sub  = finalize(acc[0]);
    out.low  = finalize(acc[1]);
    out.mid  = finalize(acc[2]);
    out.high = finalize(acc[3]);
    out.air  = finalize(acc[4]);
    return out;
}

inline nlohmann::json stereoBandMetricToJson(const StereoBandMetric& m)
{
    return nlohmann::json{
        {"correlation", m.correlation},
        {"sideToMidDb", m.sideToMidDb},
        {"lrBalanceDb", m.lrBalanceDb},
        {"midDbfs", m.midDbfs},
        {"sideDbfs", m.sideDbfs}};
}

inline nlohmann::json stereoBandsToJson(const StereoBandsResult& r)
{
    return nlohmann::json{
        {"valid", r.valid},
        {"sub", stereoBandMetricToJson(r.sub)},
        {"low", stereoBandMetricToJson(r.low)},
        {"mid", stereoBandMetricToJson(r.mid)},
        {"high", stereoBandMetricToJson(r.high)},
        {"air", stereoBandMetricToJson(r.air)}};
}

inline nlohmann::json stereoBandsDeltaToJson(const StereoBandsResult& cand, const StereoBandsResult& ref)
{
    auto d = [](const StereoBandMetric& c, const StereoBandMetric& r) {
        return nlohmann::json{
            {"deltaCorrelation", c.correlation - r.correlation},
            {"deltaSideToMidDb", c.sideToMidDb - r.sideToMidDb},
            {"deltaLrBalanceDb", c.lrBalanceDb - r.lrBalanceDb}};
    };
    return nlohmann::json{
        {"sub", d(cand.sub, ref.sub)},
        {"low", d(cand.low, ref.low)},
        {"mid", d(cand.mid, ref.mid)},
        {"high", d(cand.high, ref.high)},
        {"air", d(cand.air, ref.air)}};
}

struct SpectralCompareMetrics
{
    double subSignedDeltaDb{0.0};
    double lowSignedDeltaDb{0.0};
    double midSignedDeltaDb{0.0};
    double highSignedDeltaDb{0.0};
    double airSignedDeltaDb{0.0};
    double lowBandDeltaDb{0.0};
    double midBandDeltaDb{0.0};
    double highBandDeltaDb{0.0};
    double logMagMeanAbsDiffDb{0.0};
    double spectralCentroidDeltaHz{0.0};
    double spectralFlatnessDelta{0.0};
    double spectralCorrelation{1.0};
};

inline SpectralCompareMetrics computeSpectralCompareMetrics(const float* cand,
                                                            const float* ref,
                                                            std::size_t numSamples,
                                                            double sampleRate)
{
    SpectralCompareMetrics m;
    if (!cand || !ref || numSamples < 64 || sampleRate <= 0.0)
        return m;

    int fftOrder = 12;
    while ((1 << fftOrder) > static_cast<int>(numSamples) && fftOrder > 8)
        --fftOrder;
    const int fftSize = 1 << fftOrder;
    const int hop     = std::max(64, fftSize / 2);
    const int maxBin  = fftSize / 2;

    abdaudiolab::math::PureFFT fft(fftOrder);
    std::vector<float> hann(static_cast<std::size_t>(fftSize), 0.0f);
    for (int i = 0; i < fftSize; ++i)
        hann[static_cast<std::size_t>(i)] = static_cast<float>(0.5 * (1.0 - std::cos((2.0 * std::numbers::pi * i) / (fftSize - 1))));

    std::vector<float> bufC(static_cast<std::size_t>(fftSize * 2), 0.0f);
    std::vector<float> bufR(static_cast<std::size_t>(fftSize * 2), 0.0f);
    std::vector<double> psdC(static_cast<std::size_t>(maxBin), 1e-20);
    std::vector<double> psdR(static_cast<std::size_t>(maxBin), 1e-20);

    int frames = 0;
    for (std::size_t pos = 0; pos < numSamples; pos += static_cast<std::size_t>(hop))
    {
        if (pos + static_cast<std::size_t>(fftSize) > numSamples && frames > 0)
            break;
        std::fill(bufC.begin(), bufC.end(), 0.0f);
        std::fill(bufR.begin(), bufR.end(), 0.0f);
        const std::size_t copyN = std::min(static_cast<std::size_t>(fftSize), numSamples - pos);
        for (std::size_t i = 0; i < copyN; ++i)
        {
            bufC[i] = cand[pos + i] * hann[i];
            bufR[i] = ref[pos + i] * hann[i];
        }
        fft.performRealOnlyForwardTransform(bufC.data());
        fft.performRealOnlyForwardTransform(bufR.data());
        for (int k = 1; k < maxBin; ++k)
        {
            const float rc = bufC[static_cast<std::size_t>(2 * k)], ic = bufC[static_cast<std::size_t>(2 * k + 1)];
            const float rr = bufR[static_cast<std::size_t>(2 * k)], ir = bufR[static_cast<std::size_t>(2 * k + 1)];
            psdC[static_cast<std::size_t>(k)] += static_cast<double>(rc) * rc + static_cast<double>(ic) * ic;
            psdR[static_cast<std::size_t>(k)] += static_cast<double>(rr) * rr + static_cast<double>(ir) * ir;
        }
        ++frames;
    }

    const double binHz             = sampleRate / static_cast<double>(fftSize);
    static constexpr double kLo[5] = {20.0, 120.0, 400.0, 2500.0, 8000.0};
    static constexpr double kHi[5] = {120.0, 400.0, 2500.0, 8000.0, 20000.0};
    std::array<double, 5> eC{}, eR{};
    double totC = 0.0, totR = 0.0, wc = 0.0, wr = 0.0;
    double sumLogAbs = 0.0, dotL = 0.0, nc = 0.0, nr = 0.0;
    int validBins = 0;

    for (int k = 1; k < maxBin; ++k)
    {
        const double f = static_cast<double>(k) * binHz;
        if (f < 20.0 || f >= 20000.0)
            continue;
        const double pc = psdC[static_cast<std::size_t>(k)];
        const double pr = psdR[static_cast<std::size_t>(k)];
        totC += pc;
        totR += pr;
        wc += f * pc;
        wr += f * pr;

        const double ldc = 10.0 * std::log10(pc + 1e-20) + 200.0;
        const double ldr = 10.0 * std::log10(pr + 1e-20) + 200.0;
        sumLogAbs += std::abs(ldc - ldr);
        dotL += ldc * ldr;
        nc += ldc * ldc;
        nr += ldr * ldr;
        ++validBins;

        for (int b = 0; b < 5; ++b)
        {
            if (f >= kLo[b] && f < kHi[b])
            {
                eC[static_cast<std::size_t>(b)] += pc;
                eR[static_cast<std::size_t>(b)] += pr;
                break;
            }
        }
    }

    auto bandDelta = [&](int b) {
        return std::clamp(10.0 * std::log10((eC[static_cast<std::size_t>(b)] + 1e-20) / (eR[static_cast<std::size_t>(b)] + 1e-20)), -60.0, 60.0);
    };
    m.subSignedDeltaDb        = bandDelta(0);
    m.lowSignedDeltaDb        = bandDelta(1);
    m.midSignedDeltaDb        = bandDelta(2);
    m.highSignedDeltaDb       = bandDelta(3);
    m.airSignedDeltaDb        = bandDelta(4);
    m.lowBandDeltaDb          = 10.0 * std::log10((eC[0] + eC[1] + 1e-20) / (eR[0] + eR[1] + 1e-20));
    m.midBandDeltaDb          = m.midSignedDeltaDb;
    m.highBandDeltaDb         = 10.0 * std::log10((eC[3] + eC[4] + 1e-20) / (eR[3] + eR[4] + 1e-20));
    m.logMagMeanAbsDiffDb     = (validBins > 0) ? (sumLogAbs / validBins) : 0.0;
    const double centC        = (totC > 1e-20) ? (wc / totC) : 0.0;
    const double centR        = (totR > 1e-20) ? (wr / totR) : 0.0;
    m.spectralCentroidDeltaHz = centC - centR;
    const double corrDen      = std::sqrt(nc * nr);
    m.spectralCorrelation     = (corrDen > 1e-12) ? std::clamp(dotL / corrDen, -1.0, 1.0) : 1.0;
    return m;
}

} // namespace abdaudiolab::math::analytics
