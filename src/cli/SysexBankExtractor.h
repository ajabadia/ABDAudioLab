#pragma once

#include "ContractSysexBankCodec.h"
#include <algorithm>
#include <cctype>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <sstream>
#include <string>
#include <utility>
#include <vector>

namespace abdaudiolab::cli
{

struct SysexBytePatch
{
    std::vector<std::pair<std::size_t, uint8_t>> edits;
    std::vector<std::pair<std::string, double>> namedEdits;
};

enum class SysexChecksumMode
{
    None,
    Sum7,
    TwosComplement7,
    Xor7
};

struct SysexChecksumSpec
{
    SysexChecksumMode mode{SysexChecksumMode::None};
    std::size_t start{0};
    std::size_t end{0};
    std::size_t pos{0};
};

struct SysexTransformOptions
{
    std::vector<SysexBytePatch> patches;
    SysexChecksumSpec checksum;
};

struct SysexPatchInfo
{
    int totalFrames{0};
    int selectedIndex{0};
    int emittedFrames{0};
    int frameBytes{0};
};

inline bool parseUintStrict(const std::string& raw, int base, unsigned long maxVal, unsigned long& outVal)
{
    if (raw.empty())
        return false;
    char* endPtr          = nullptr;
    const unsigned long v = std::strtoul(raw.c_str(), &endPtr, base);
    if (endPtr == raw.c_str() || *endPtr != '\0' || v > maxVal)
        return false;
    outVal = v;
    return true;
}

inline bool parseSysexPatchArg(const std::string& raw, SysexBytePatch& outPatch, std::string& outErr)
{
    outPatch.edits.clear();
    outPatch.namedEdits.clear();
    std::stringstream ss(raw);
    std::string token;
    while (std::getline(ss, token, ','))
    {
        if (token.empty())
            continue;
        const auto eq = token.find('=');
        if (eq == std::string::npos || eq == 0 || eq + 1 >= token.size())
        {
            outErr = "Invalid --sysex-patch token '" + token + "' (expected offset=val or paramId=val)";
            return false;
        }
        const std::string keyStr = token.substr(0, eq);
        const std::string valStr = token.substr(eq + 1);
        const bool isNumericKey  = std::all_of(keyStr.begin(), keyStr.end(), [](unsigned char c) { return std::isdigit(c) != 0; });
        if (isNumericKey)
        {
            unsigned long offset = 0;
            if (!parseUintStrict(keyStr, 10, 65535ul, offset))
            {
                outErr = "Invalid offset in --sysex-patch token '" + token + "'";
                return false;
            }
            const bool isHex      = (valStr.size() > 2 && valStr[0] == '0' && (valStr[1] == 'x' || valStr[1] == 'X'));
            unsigned long byteVal = 0;
            if (!parseUintStrict(valStr, isHex ? 16 : 10, 255ul, byteVal))
            {
                outErr = "Invalid byte value in --sysex-patch token '" + token + "' (expected 0..255 or 0x00..0xFF)";
                return false;
            }
            outPatch.edits.emplace_back(static_cast<std::size_t>(offset), static_cast<uint8_t>(byteVal));
        }
        else
        {
            char* endPtr      = nullptr;
            const double dval = std::strtod(valStr.c_str(), &endPtr);
            if (endPtr == valStr.c_str() || *endPtr != '\0' || !std::isfinite(dval))
            {
                outErr = "Invalid numeric value in --sysex-patch token '" + token + "'";
                return false;
            }
            outPatch.namedEdits.emplace_back(keyStr, dval);
        }
    }
    if (outPatch.edits.empty() && outPatch.namedEdits.empty())
    {
        outErr = "Empty --sysex-patch specification";
        return false;
    }
    return true;
}

inline bool parseSysexChecksumArg(const std::string& raw, SysexChecksumSpec& outSpec, std::string& outErr)
{
    std::vector<std::string> parts;
    std::stringstream ss(raw);
    std::string tok;
    while (std::getline(ss, tok, ':'))
        parts.push_back(tok);

    if (parts.size() < 3 || parts.size() > 4)
    {
        outErr = "Invalid --sysex-checksum format '" + raw + "' (expected start:end:pos[:sum7|twos7|xor7])";
        return false;
    }

    unsigned long s = 0, e = 0, p = 0;
    if (!parseUintStrict(parts[0], 10, 65535ul, s) || !parseUintStrict(parts[1], 10, 65535ul, e) || !parseUintStrict(parts[2], 10, 65535ul, p) || s >= e)
    {
        outErr = "Invalid byte range or position in --sysex-checksum '" + raw + "' (requires start < end)";
        return false;
    }

    SysexChecksumMode mode = SysexChecksumMode::Sum7;
    if (parts.size() == 4)
    {
        std::string m = parts[3];
        std::transform(m.begin(), m.end(), m.begin(), [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
        if (m == "sum7")
            mode = SysexChecksumMode::Sum7;
        else if (m == "twos7")
            mode = SysexChecksumMode::TwosComplement7;
        else if (m == "xor7")
            mode = SysexChecksumMode::Xor7;
        else
        {
            outErr = "Unknown --sysex-checksum mode '" + parts[3] + "' (expected sum7|twos7|xor7)";
            return false;
        }
    }

    outSpec.mode  = mode;
    outSpec.start = static_cast<std::size_t>(s);
    outSpec.end   = static_cast<std::size_t>(e);
    outSpec.pos   = static_cast<std::size_t>(p);
    return true;
}

inline bool applySysexTransformToFrames(std::vector<std::vector<uint8_t>>& frames,
                                        const SysexTransformOptions& transform,
                                        std::string& outErr)
{
    if (transform.patches.empty() && transform.checksum.mode == SysexChecksumMode::None)
        return true;

    auto applyChecksum = [&](std::vector<uint8_t>& f) -> bool {
        if (transform.checksum.mode == SysexChecksumMode::None)
            return true;
        if (transform.checksum.end > f.size() || transform.checksum.pos >= f.size() || transform.checksum.start >= transform.checksum.end)
        {
            outErr = "--sysex-checksum bounds out of range for frame of size " + std::to_string(f.size());
            return false;
        }
        if (transform.checksum.mode == SysexChecksumMode::Xor7)
        {
            uint8_t acc = 0;
            for (std::size_t k = transform.checksum.start; k < transform.checksum.end; ++k)
                acc ^= f[k];
            f[transform.checksum.pos] = static_cast<uint8_t>(acc & 0x7Fu);
        }
        else
        {
            uint32_t sum = 0;
            for (std::size_t k = transform.checksum.start; k < transform.checksum.end; ++k)
                sum += f[k];
            if (transform.checksum.mode == SysexChecksumMode::TwosComplement7)
                f[transform.checksum.pos] = static_cast<uint8_t>((-static_cast<int32_t>(sum)) & 0x7Fu);
            else
                f[transform.checksum.pos] = static_cast<uint8_t>(sum & 0x7Fu);
        }
        return true;
    };

    std::vector<std::vector<uint8_t>> transformed;
    if (transform.patches.empty())
    {
        transformed = frames;
        for (auto& f : transformed)
        {
            if (!applyChecksum(f))
                return false;
        }
    }
    else
    {
        for (const auto& baseFrame : frames)
        {
            for (const auto& patch : transform.patches)
            {
                std::vector<uint8_t> f = baseFrame;
                for (const auto& [off, val] : patch.edits)
                {
                    if (off >= f.size())
                    {
                        outErr = "--sysex-patch offset " + std::to_string(off) + " out of range for frame of size " + std::to_string(f.size());
                        return false;
                    }
                    f[off] = val;
                }
                if (!applyChecksum(f))
                    return false;
                transformed.push_back(std::move(f));
            }
        }
    }
    frames = std::move(transformed);
    return true;
}

inline bool extractSysexBankPatch(const std::string& bankPath,
                                  int patchIndex,
                                  const SysexTransformOptions& transform,
                                  std::vector<std::vector<uint8_t>>& outFrames,
                                  SysexPatchInfo& outInfo,
                                  std::string& outErr,
                                  const std::string& contractPath = {})
{
    outFrames.clear();
    outInfo = SysexPatchInfo{};

    std::ifstream in(std::filesystem::u8path(bankPath), std::ios::binary);
    if (!in)
    {
        outErr = "Failed to open SysEx bank file: " + bankPath;
        return false;
    }

    const std::vector<uint8_t> raw((std::istreambuf_iterator<char>(in)), std::istreambuf_iterator<char>());
    std::vector<std::vector<uint8_t>> messages;
    std::size_t i = 0;
    while (i < raw.size())
    {
        if (raw[i] == 0xF0)
        {
            const std::size_t start = i;
            ++i;
            while (i < raw.size() && raw[i] != 0xF7)
            {
                if (raw[i] == 0xF0)
                    break;
                ++i;
            }
            if (i < raw.size() && raw[i] == 0xF7)
            {
                messages.emplace_back(raw.begin() + static_cast<std::ptrdiff_t>(start),
                                      raw.begin() + static_cast<std::ptrdiff_t>(i + 1));
                ++i;
                continue;
            }
        }
        ++i;
    }

    if (sysex_contract::tryExtractContractBankPatch(contractPath, bankPath, raw, messages, patchIndex, transform, outFrames, outInfo, outErr))
        return outErr.empty();

    if (messages.empty())
    {
        outErr = "No valid F0..F7 SysEx frames found in bank: " + bankPath;
        return false;
    }

    outInfo.totalFrames   = static_cast<int>(messages.size());
    outInfo.selectedIndex = patchIndex;
    if (patchIndex < 0 || patchIndex >= outInfo.totalFrames)
    {
        outErr = "--sysex-index " + std::to_string(patchIndex) + " out of range (0.." + std::to_string(outInfo.totalFrames - 1) + ") in " + bankPath;
        return false;
    }

    outFrames.push_back(messages[static_cast<std::size_t>(patchIndex)]);
    if (!applySysexTransformToFrames(outFrames, transform, outErr))
        return false;

    outInfo.emittedFrames = static_cast<int>(outFrames.size());
    outInfo.frameBytes    = outFrames.empty() ? 0 : static_cast<int>(outFrames.front().size());
    return true;
}

} // namespace abdaudiolab::cli
