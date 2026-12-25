#pragma once

#include <miniaudio.h>

#include <algorithm>
#include <cstdint>
#include <filesystem>
#include <string>
#include <vector>

namespace abdaudiolab::audio
{

struct PureAudioBuffer
{
    double sampleRate{48000.0};
    std::vector<std::vector<float>> channels;

    int getNumChannels() const noexcept { return static_cast<int>(channels.size()); }
    int getNumSamples() const noexcept { return channels.empty() ? 0 : static_cast<int>(channels[0].size()); }

    void setSize(int numChannels, int numSamples)
    {
        channels.assign(static_cast<std::size_t>(std::max(0, numChannels)),
                        std::vector<float>(static_cast<std::size_t>(std::max(0, numSamples)), 0.0f));
    }

    float* getWritePointer(int ch, int offset = 0) noexcept
    {
        return channels[static_cast<std::size_t>(ch)].data() + offset;
    }

    const float* getReadPointer(int ch, int offset = 0) const noexcept
    {
        return channels[static_cast<std::size_t>(ch)].data() + offset;
    }
};

inline bool readWavFile(const std::filesystem::path& path, PureAudioBuffer& out, std::string* errOut = nullptr)
{
    ma_decoder_config cfg = ma_decoder_config_init(ma_format_f32, 0, 0);
    ma_decoder decoder{};
    if (ma_decoder_init_file(path.string().c_str(), &cfg, &decoder) != MA_SUCCESS)
    {
        if (errOut) *errOut = "Failed to open audio file: " + path.string();
        return false;
    }

    ma_uint64 totalFrames = 0;
    if (ma_decoder_get_length_in_pcm_frames(&decoder, &totalFrames) != MA_SUCCESS || totalFrames == 0)
    {
        ma_decoder_uninit(&decoder);
        if (errOut) *errOut = "Empty or unreadable audio file: " + path.string();
        return false;
    }

    const ma_uint32 ch = decoder.outputChannels;
    std::vector<float> interleaved(static_cast<std::size_t>(totalFrames * ch), 0.0f);
    ma_uint64 framesRead = 0;
    ma_decoder_read_pcm_frames(&decoder, interleaved.data(), totalFrames, &framesRead);
    out.sampleRate = static_cast<double>(decoder.outputSampleRate);
    ma_decoder_uninit(&decoder);

    out.setSize(static_cast<int>(ch), static_cast<int>(framesRead));
    for (ma_uint64 f = 0; f < framesRead; ++f)
    {
        for (ma_uint32 c = 0; c < ch; ++c)
            out.channels[c][static_cast<std::size_t>(f)] = interleaved[static_cast<std::size_t>(f * ch + c)];
    }
    return true;
}

inline bool writeWavFile(const std::filesystem::path& path,
                         const PureAudioBuffer& buf,
                         int bitDepth        = 24,
                         std::string* errOut = nullptr)
{
    const int numCh     = buf.getNumChannels();
    const int numFrames = buf.getNumSamples();
    if (numCh <= 0 || numFrames <= 0)
    {
        if (errOut) *errOut = "Cannot write empty audio buffer";
        return false;
    }

    std::error_code ec;
    if (path.has_parent_path())
        std::filesystem::create_directories(path.parent_path(), ec);

    ma_encoder_config f32Cfg = ma_encoder_config_init(ma_encoding_format_wav,
                                                      ma_format_f32,
                                                      static_cast<ma_uint32>(numCh),
                                                      static_cast<ma_uint32>(buf.sampleRate > 0.0 ? buf.sampleRate : 48000.0));
    ma_encoder encoder{};
    if (ma_encoder_init_file(path.string().c_str(), &f32Cfg, &encoder) != MA_SUCCESS)
    {
        if (errOut) *errOut = "Failed to create WAV file: " + path.string();
        return false;
    }

    std::vector<float> interleaved(static_cast<std::size_t>(numFrames * numCh), 0.0f);
    for (int f = 0; f < numFrames; ++f)
    {
        for (int c = 0; c < numCh; ++c)
            interleaved[static_cast<std::size_t>(f * numCh + c)] = buf.channels[static_cast<std::size_t>(c)][static_cast<std::size_t>(f)];
    }

    ma_uint64 written = 0;
    ma_encoder_write_pcm_frames(&encoder, interleaved.data(), static_cast<ma_uint64>(numFrames), &written);
    ma_encoder_uninit(&encoder);
    return written == static_cast<ma_uint64>(numFrames);
}

} // namespace abdaudiolab::audio
