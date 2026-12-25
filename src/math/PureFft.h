#pragma once

#include <algorithm>
#include <cmath>
#include <complex>
#include <numbers>
#include <vector>

namespace abdaudiolab::math
{

/**
 * @brief Pure C++20 radix-2 Cooley-Tukey FFT drop-in compatible with juce::dsp::FFT
 *        for real-only forward/inverse, frequency-only, and complex transforms.
 */
class PureFFT
{
public:
    explicit PureFFT(int order)
        : fftOrder(std::max(0, order)), fftSize(1 << std::max(0, order))
    {
    }

    int getSize() const noexcept { return fftSize; }

    void perform(const std::complex<float>* input, std::complex<float>* output, bool inverse) const noexcept
    {
        if (fftSize <= 0 || !input || !output) return;
        std::vector<std::complex<double>> buf(static_cast<std::size_t>(fftSize));
        for (int i = 0; i < fftSize; ++i)
            buf[static_cast<std::size_t>(i)] = {static_cast<double>(input[i].real()), static_cast<double>(input[i].imag())};

        transformInPlace(buf, inverse);

        const double scale = inverse ? (1.0 / static_cast<double>(fftSize)) : 1.0;
        for (int i = 0; i < fftSize; ++i)
        {
            output[i] = std::complex<float>(
                static_cast<float>(buf[static_cast<std::size_t>(i)].real() * scale),
                static_cast<float>(buf[static_cast<std::size_t>(i)].imag() * scale));
        }
    }

    // Matches juce::dsp::FFT interleaved layout (buffer size >= 2 * fftSize)
    void performRealOnlyForwardTransform(float* inputOutputData, bool /*onlyNonNegative*/ = false) const noexcept
    {
        if (fftSize <= 0 || !inputOutputData) return;
        std::vector<std::complex<double>> buf(static_cast<std::size_t>(fftSize));
        for (int i = 0; i < fftSize; ++i)
            buf[static_cast<std::size_t>(i)] = {static_cast<double>(inputOutputData[i]), 0.0};

        transformInPlace(buf, false);

        for (int i = 0; i < fftSize; ++i)
        {
            inputOutputData[2 * i]     = static_cast<float>(buf[static_cast<std::size_t>(i)].real());
            inputOutputData[2 * i + 1] = static_cast<float>(buf[static_cast<std::size_t>(i)].imag());
        }
    }

    void performRealOnlyInverseTransform(float* inputOutputData) const noexcept
    {
        if (fftSize <= 0 || !inputOutputData) return;
        std::vector<std::complex<double>> buf(static_cast<std::size_t>(fftSize));
        for (int i = 0; i < fftSize; ++i)
        {
            buf[static_cast<std::size_t>(i)] = {
                static_cast<double>(inputOutputData[2 * i]),
                static_cast<double>(inputOutputData[2 * i + 1])};
        }

        transformInPlace(buf, true);

        const double scale = 1.0 / static_cast<double>(fftSize);
        for (int i = 0; i < fftSize; ++i)
            inputOutputData[i] = static_cast<float>(buf[static_cast<std::size_t>(i)].real() * scale);
    }

    void performFrequencyOnlyForwardTransform(float* inputOutputData, bool /*onlyNonNegative*/ = false) const noexcept
    {
        if (fftSize <= 0 || !inputOutputData) return;
        std::vector<std::complex<double>> buf(static_cast<std::size_t>(fftSize));
        for (int i = 0; i < fftSize; ++i)
            buf[static_cast<std::size_t>(i)] = {static_cast<double>(inputOutputData[i]), 0.0};

        transformInPlace(buf, false);

        for (int i = 0; i < fftSize; ++i)
            inputOutputData[i] = static_cast<float>(std::abs(buf[static_cast<std::size_t>(i)]));
    }

private:
    static void transformInPlace(std::vector<std::complex<double>>& a, bool inverse) noexcept
    {
        const std::size_t n = a.size();
        for (std::size_t i = 1, j = 0; i < n; ++i)
        {
            std::size_t bit = n >> 1;
            for (; j & bit; bit >>= 1)
                j ^= bit;
            j ^= bit;
            if (i < j)
                std::swap(a[i], a[j]);
        }

        for (std::size_t len = 2; len <= n; len <<= 1)
        {
            const double ang = 2.0 * std::numbers::pi / static_cast<double>(len) * (inverse ? 1.0 : -1.0);
            const std::complex<double> wlen(std::cos(ang), std::sin(ang));
            for (std::size_t i = 0; i < n; i += len)
            {
                std::complex<double> w(1.0, 0.0);
                for (std::size_t j = 0; j < len / 2; ++j)
                {
                    const auto u       = a[i + j];
                    const auto v       = a[i + j + len / 2] * w;
                    a[i + j]           = u + v;
                    a[i + j + len / 2] = u - v;
                    w *= wlen;
                }
            }
        }
    }

    int fftOrder{0};
    int fftSize{1};
};

} // namespace abdaudiolab::math
