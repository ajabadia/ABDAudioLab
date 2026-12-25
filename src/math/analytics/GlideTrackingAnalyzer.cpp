#include "math/analytics/GlideTrackingAnalyzer.h"
#include "synth/SynthPitchEstimator.h"

#include <algorithm>
#include <cmath>
#include <numeric>

namespace abdaudiolab::math::analytics
{
namespace
{

double blockRmsDb(const float* data, std::size_t n)
{
    if (!data || n == 0)
        return -120.0;
    double sq = 0.0;
    for (std::size_t i = 0; i < n; ++i)
        sq += static_cast<double>(data[i]) * static_cast<double>(data[i]);
    const double rms = std::sqrt(sq / static_cast<double>(n));
    return (rms > 1e-9) ? std::max(-120.0, 20.0 * std::log10(rms)) : -120.0;
}

double medianOf(std::vector<double> vals)
{
    if (vals.empty())
        return 0.0;
    std::sort(vals.begin(), vals.end());
    const std::size_t mid = vals.size() / 2;
    return (vals.size() % 2 == 1) ? vals[mid] : 0.5 * (vals[mid - 1] + vals[mid]);
}

double olsR2(const std::vector<double>& x, const std::vector<double>& y)
{
    if (x.size() < 3 || x.size() != y.size())
        return 0.0;
    const double n  = static_cast<double>(x.size());
    const double mx = std::accumulate(x.begin(), x.end(), 0.0) / n;
    const double my = std::accumulate(y.begin(), y.end(), 0.0) / n;
    double sxx = 0.0, syy = 0.0, sxy = 0.0;
    for (std::size_t i = 0; i < x.size(); ++i)
    {
        const double dx = x[i] - mx;
        const double dy = y[i] - my;
        sxx += dx * dx;
        syy += dy * dy;
        sxy += dx * dy;
    }
    if (sxx <= 1e-18 || syy <= 1e-18)
        return 0.0;
    const double r = sxy / std::sqrt(sxx * syy);
    return std::clamp(r * r, 0.0, 1.0);
}

} // namespace

GlideTrackingResult analyzeGlideTracking(const std::vector<float>& signal,
                                         double sampleRate,
                                         double hopMs,
                                         double nominalHz,
                                         double sliceOffsetSec)
{
    GlideTrackingResult res;
    if (signal.size() < 512 || sampleRate <= 0.0)
    {
        res.error = "Signal too short for glide_tracking analysis";
        return res;
    }

    const double effHopMs      = std::clamp(hopMs > 0.0 ? hopMs : 10.0, 4.0, 100.0);
    const std::size_t winSamps = std::max<std::size_t>(512, static_cast<std::size_t>(std::llround(0.045 * sampleRate)));
    const std::size_t hopSamps = std::max<std::size_t>(64, static_cast<std::size_t>(std::llround((effHopMs * 0.001) * sampleRate)));
    if (signal.size() < winSamps)
    {
        res.error = "Signal shorter than 45 ms pitch tracking window";
        return res;
    }

    res.sampleRate = sampleRate;
    res.hopMs      = effHopMs;

    double peakDb = -120.0;
    for (std::size_t p = 0; p + winSamps <= signal.size(); p += hopSamps)
        peakDb = std::max(peakDb, blockRmsDb(signal.data() + p, winSamps));

    const double pitchHint = (nominalHz > 15.0) ? nominalHz : 220.0;
    const double rmsGateDb = std::max(peakDb - 40.0, -70.0);
    bool onsetSet          = false;

    for (std::size_t p = 0; p + winSamps <= signal.size(); p += hopSamps)
    {
        const double rmsDb = blockRmsDb(signal.data() + p, winSamps);
        if (rmsDb < rmsGateDb)
            continue;
        if (!onsetSet)
        {
            res.detectedOnsetSec = sliceOffsetSec + static_cast<double>(p) / sampleRate;
            onsetSet             = true;
        }
        const auto est = abdaudiolab::synth::SynthPitchEstimator::estimatePitch(signal, sampleRate, pitchHint, p, winSamps);
        if (est.voicedConfidence >= 0.55 && est.frequencyHz > 15.0)
        {
            GlideFrame gf;
            gf.timeSec    = static_cast<double>(p) / sampleRate - (res.detectedOnsetSec - sliceOffsetSec);
            gf.freqHz     = est.frequencyHz;
            gf.confidence = est.voicedConfidence;
            gf.rmsDbfs    = rmsDb;
            res.frames.push_back(gf);
        }
    }

    res.voicedFrames = static_cast<int>(res.frames.size());
    if (res.frames.size() < 4)
    {
        res.error = "Insufficient voiced pitch frames (< 4) for glide_tracking";
        return res;
    }

    // 3-point median despike to reject isolated octave glitches
    if (res.frames.size() >= 3)
    {
        std::vector<double> smoothed(res.frames.size());
        smoothed.front() = res.frames.front().freqHz;
        smoothed.back()  = res.frames.back().freqHz;
        for (std::size_t i = 1; i + 1 < res.frames.size(); ++i)
            smoothed[i] = medianOf({res.frames[i - 1].freqHz, res.frames[i].freqHz, res.frames[i + 1].freqHz});
        for (std::size_t i = 0; i < res.frames.size(); ++i)
            res.frames[i].freqHz = smoothed[i];
    }

    const std::size_t edgeN = std::max<std::size_t>(2, std::min<std::size_t>(5, res.frames.size() / 4));
    std::vector<double> startF, endF;
    for (std::size_t i = 0; i < edgeN; ++i)
        startF.push_back(res.frames[i].freqHz);
    for (std::size_t i = res.frames.size() - edgeN; i < res.frames.size(); ++i)
        endF.push_back(res.frames[i].freqHz);

    res.startFreqHz         = medianOf(startF);
    res.endFreqHz           = medianOf(endF);
    res.referenceHz         = (nominalHz > 15.0) ? nominalHz : res.startFreqHz;
    res.totalShiftCents     = (res.startFreqHz > 1.0 && res.endFreqHz > 1.0) ? 1200.0 * std::log2(res.endFreqHz / res.startFreqHz) : 0.0;
    res.totalShiftSemitones = res.totalShiftCents / 100.0;

    for (auto& gf : res.frames)
        gf.cents = 1200.0 * std::log2(gf.freqHz / std::max(1.0, res.referenceHz));

    const double startCents = 1200.0 * std::log2(res.startFreqHz / std::max(1.0, res.referenceHz));
    const double endCents   = 1200.0 * std::log2(res.endFreqHz / std::max(1.0, res.referenceHz));
    const double deltaCents = endCents - startCents;

    std::size_t idx90 = res.frames.size() - 1;
    if (std::abs(deltaCents) >= 50.0)
    {
        const double dir  = (deltaCents > 0.0) ? 1.0 : -1.0;
        const double c10  = startCents + 0.10 * deltaCents;
        const double c90  = startCents + 0.90 * deltaCents;
        std::size_t idx10 = 0;
        bool found10 = false, found90 = false;

        for (std::size_t i = 0; i < res.frames.size(); ++i)
        {
            if (!found10 && dir * (res.frames[i].cents - c10) >= 0.0)
            {
                idx10   = i;
                found10 = true;
            }
            if (found10 && !found90 && dir * (res.frames[i].cents - c90) >= 0.0)
            {
                idx90   = i;
                found90 = true;
                break;
            }
        }
        if (found10 && found90 && idx90 > idx10)
        {
            res.glideDetected     = true;
            res.glideStartTimeSec = res.frames[idx10].timeSec;
            res.glideEndTimeSec   = res.frames[idx90].timeSec;
            res.glideTime10to90Ms = (res.glideEndTimeSec - res.glideStartTimeSec) * 1000.0;

            std::vector<double> tx, yHz, yCents;
            for (std::size_t i = idx10; i <= idx90; ++i)
            {
                tx.push_back(res.frames[i].timeSec);
                yHz.push_back(res.frames[i].freqHz);
                yCents.push_back(res.frames[i].cents);
            }
            res.linearHzR2 = olsR2(tx, yHz);
            res.expCentsR2 = olsR2(tx, yCents);
            res.curveShape = (res.expCentsR2 >= res.linearHzR2) ? "exponential_cents" : "linear_hz";
        }
    }

    // Vibrato / pitch modulation over steady region
    std::size_t vibStart = res.glideDetected ? std::min(res.frames.size() - 1, idx90 + 2) : std::min(res.frames.size() - 1, static_cast<std::size_t>(std::ceil(30.0 / effHopMs)));
    std::size_t vibEnd   = (res.frames.size() > vibStart + 8) ? (res.frames.size() - 2) : res.frames.size();
    if (vibEnd > vibStart + 6)
    {
        const std::size_t m = vibEnd - vibStart;
        std::vector<double> vx(m), vc(m);
        double sx = 0.0, sy = 0.0;
        for (std::size_t i = 0; i < m; ++i)
        {
            vx[i] = res.frames[vibStart + i].timeSec;
            vc[i] = res.frames[vibStart + i].cents;
            sx += vx[i];
            sy += vc[i];
        }
        const double mx = sx / static_cast<double>(m), my = sy / static_cast<double>(m);
        double num = 0.0, den = 0.0;
        for (std::size_t i = 0; i < m; ++i)
        {
            num += (vx[i] - mx) * (vc[i] - my);
            den += (vx[i] - mx) * (vx[i] - mx);
        }
        const double slope = (den > 1e-12) ? (num / den) : 0.0;
        std::vector<double> detrended(m);
        double var = 0.0;
        for (std::size_t i = 0; i < m; ++i)
        {
            detrended[i] = vc[i] - (my + slope * (vx[i] - mx));
            var += detrended[i] * detrended[i];
        }
        res.pitchStdDevCents = std::sqrt(var / static_cast<double>(m));

        std::vector<double> sorted = detrended;
        std::sort(sorted.begin(), sorted.end());
        const std::size_t p5            = (sorted.size() >= 20) ? (sorted.size() / 20) : 0;
        const std::size_t p95           = (sorted.size() >= 20) ? (sorted.size() - 1 - p5) : (sorted.size() - 1);
        res.vibratoDepthPeakToPeakCents = sorted[p95] - sorted[p5];

        const double frameRateHz = 1000.0 / effHopMs;
        const std::size_t minLag = std::max<std::size_t>(2, static_cast<std::size_t>(std::floor(frameRateHz / 20.0)));
        const std::size_t maxLag = std::min<std::size_t>(m / 2, static_cast<std::size_t>(std::ceil(frameRateHz / 0.4)));
        double bestAc            = 0.0;
        std::size_t bestLag      = 0;
        for (std::size_t lag = minLag; lag <= maxLag; ++lag)
        {
            double dot = 0.0, e1 = 0.0, e2 = 0.0;
            for (std::size_t i = 0; i + lag < m; ++i)
            {
                dot += detrended[i] * detrended[i + lag];
                e1 += detrended[i] * detrended[i];
                e2 += detrended[i + lag] * detrended[i + lag];
            }
            const double denAc = std::sqrt(e1 * e2);
            const double ac    = (denAc > 1e-12) ? (dot / denAc) : 0.0;
            if (ac > bestAc)
            {
                bestAc  = ac;
                bestLag = lag;
            }
        }
        if (bestLag > 0 && bestAc > 0.35 && res.vibratoDepthPeakToPeakCents >= 5.0)
        {
            res.vibratoRateHz   = frameRateHz / static_cast<double>(bestLag);
            res.vibratoDetected = true;
        }
    }

    res.valid = true;
    return res;
}

} // namespace abdaudiolab::math::analytics
