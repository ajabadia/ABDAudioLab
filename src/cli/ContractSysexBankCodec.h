#pragma once
// ContractSysexBankCodec.h — Generic, aseptic, contract-driven SysEx bank reassembler & patch editor.

#include <nlohmann/json.hpp>

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <sstream>
#include <string>
#include <utility>
#include <vector>

namespace abdaudiolab::cli::sysex_contract
{

struct ContractSpec
{
    bool valid{false};
    std::string id;
    std::filesystem::path contractsDir;
    uint8_t mfgId{0};
    uint8_t devId{0};
    uint8_t modelId{0};
    uint8_t dumpCmd{0};
    std::string checksumAlgo{"NONE"};
    int addressBytes{0};
    uint32_t bankBaseAddr{0};
    uint32_t editBufAddr{0};
    std::size_t patchSize{0};
    std::size_t patchStride{0};
    std::size_t maxChunk{0};
    nlohmann::json paramSpec;
};

inline bool parseHexBytes(const std::string& hex, std::vector<uint8_t>& out)
{
    out.clear();
    std::istringstream iss(hex);
    std::string tok;
    while (iss >> tok)
    {
        char* end             = nullptr;
        const unsigned long v = std::strtoul(tok.c_str(), &end, 16);
        if (end == tok.c_str() || *end != '\0' || v > 255ul) return false;
        out.push_back(static_cast<uint8_t>(v));
    }
    return !out.empty();
}

inline uint32_t decode7BitAddr(const uint8_t* bytes, int count) noexcept
{
    uint32_t addr = 0;
    for (int i = 0; i < count; ++i) addr = (addr << 7) | static_cast<uint32_t>(bytes[i] & 0x7Fu);
    return addr;
}

inline void encode7BitAddr(uint32_t addr, int count, uint8_t* out) noexcept
{
    for (int i = count - 1; i >= 0; --i)
    {
        out[i] = static_cast<uint8_t>(addr & 0x7Fu);
        addr >>= 7;
    }
}

inline std::filesystem::path findContractsDir(const std::filesystem::path& hintPath)
{
    if (const char* env = std::getenv("ABDSHARED_CONTRACTS_DIR"))
        if (*env && std::filesystem::is_directory(env)) return std::filesystem::path(env);
    std::vector<std::filesystem::path> roots;
    if (!hintPath.empty()) roots.push_back(hintPath.has_parent_path() ? hintPath.parent_path() : hintPath);
    roots.push_back(std::filesystem::current_path());
    for (const auto& r : roots)
    {
        auto cur = std::filesystem::absolute(r);
        for (int depth = 0; depth < 6; ++depth)
        {
            const auto p1 = cur / "ABDShared" / "Contracts";
            if (std::filesystem::is_directory(p1)) return p1;
            const auto p2 = cur / "Contracts";
            if (std::filesystem::exists(p2 / "hardware_profile.schema.json")) return p2;
            if (!cur.has_parent_path() || cur.parent_path() == cur) break;
            cur = cur.parent_path();
        }
    }
    return {};
}

inline bool loadContractFromJson(const std::filesystem::path& filePath, ContractSpec& out)
{
    std::ifstream in(filePath, std::ios::binary);
    if (!in) return false;
    nlohmann::json j;
    try
    {
        in >> j;
    }
    catch (...)
    {
        return false;
    }
    if (!j.is_object() || !j.contains("bankManagement")) return false;
    const auto& bm = j["bankManagement"];
    if (!bm.is_object() || !bm.contains("sysexProtocol")) return false;
    const auto& sp = bm["sysexProtocol"];
    std::vector<uint8_t> mfg, mdl, cmd, dev, bankA, editA;
    if (!parseHexBytes(sp.value("manufacturerIdHex", ""), mfg) || mfg.empty()) return false;
    if (!parseHexBytes(sp.value("modelIdByteHex", ""), mdl) || mdl.empty()) return false;
    if (!parseHexBytes(sp.value("dumpCommandHex", ""), cmd) || cmd.empty()) return false;
    parseHexBytes(sp.value("midiDefaultDeviceIdHex", "00"), dev);

    out.id           = j.value("id", "");
    out.contractsDir = filePath.parent_path();
    out.mfgId        = mfg[0];
    out.devId        = dev.empty() ? 0 : dev[0];
    out.modelId      = mdl[0];
    out.dumpCmd      = cmd[0];
    out.checksumAlgo = sp.value("checksumAlgorithm", "NONE");
    out.addressBytes = sp.value("addressBytes", 0);
    out.patchSize    = bm.value("patchDataSize", std::size_t(0));
    out.patchStride  = sp.value("patchStrideBytes", out.patchSize);
    out.maxChunk     = sp.value("maxPayloadChunkBytes", out.patchSize);
    if (out.addressBytes > 0)
    {
        if (parseHexBytes(sp.value("bankBaseAddressHex", ""), bankA))
            out.bankBaseAddr = decode7BitAddr(bankA.data(), static_cast<int>(bankA.size()));
        if (parseHexBytes(sp.value("editBufferAddressHex", ""), editA))
            out.editBufAddr = decode7BitAddr(editA.data(), static_cast<int>(editA.size()));
    }
    const auto psPath = out.contractsDir / (out.id + "_parameter_spec.json");
    if (!out.id.empty() && std::filesystem::exists(psPath))
    {
        std::ifstream psIn(psPath, std::ios::binary);
        try
        {
            if (psIn) psIn >> out.paramSpec;
        }
        catch (...)
        {}
    }
    out.valid = (out.patchSize > 0 && out.addressBytes > 0);
    return out.valid;
}

inline bool resolveContractSpec(const std::string& contractArg, const std::string& bankPath,
                                const std::vector<std::vector<uint8_t>>& messages, ContractSpec& out)
{
    const auto dir = findContractsDir(std::filesystem::u8path(bankPath));
    if (!contractArg.empty())
    {
        std::filesystem::path p = std::filesystem::u8path(contractArg);
        if (!std::filesystem::exists(p) && !dir.empty()) p = dir / (contractArg + ".json");
        return loadContractFromJson(p, out);
    }
    if (dir.empty() || messages.empty()) return false;
    const auto& f = messages.front();
    if (f.size() < 6 || f[0] != 0xF0u) return false;
    for (const auto& entry : std::filesystem::directory_iterator(dir))
    {
        if (entry.path().extension() != ".json") continue;
        ContractSpec cand;
        if (loadContractFromJson(entry.path(), cand) && cand.mfgId == f[1] && cand.modelId == f[3] && cand.dumpCmd == f[4])
        {
            out = std::move(cand);
            return true;
        }
    }
    return false;
}

inline bool applyNamedPatchEdit(const ContractSpec& spec, const std::string& paramId, double domainVal,
                                std::vector<uint8_t>& patchBuf, std::string& outErr)
{
    if (!spec.paramSpec.is_object() || !spec.paramSpec.contains("parameters"))
    {
        outErr = "Parameter dictionary not loaded for contract '" + spec.id + "' to resolve '" + paramId + "'";
        return false;
    }
    std::string normId = paramId;
    std::replace(normId.begin(), normId.end(), '.', '_');
    for (const auto& p : spec.paramSpec["parameters"])
    {
        const std::string pid = p.value("id", "");
        if (pid != paramId && pid != normId) continue;
        if (!p.contains("binaryPacking") || !p["binaryPacking"].is_object())
        {
            outErr = "Parameter '" + pid + "' has no binaryPacking in contract '" + spec.id + "'";
            return false;
        }
        const auto& bp        = p["binaryPacking"];
        const std::size_t off = bp.value("byteOffset", std::size_t(0));
        if (off >= patchBuf.size())
        {
            outErr = "binaryPacking.byteOffset out of range for '" + pid + "'";
            return false;
        }
        const double wMin = p.value("min", 0.0), wMax = p.value("max", 127.0);
        const double dMin = p.value("domainMin", wMin), dMax = p.value("domainMax", wMax);
        const double t = (std::abs(dMax - dMin) > 1e-9) ? std::clamp((domainVal - dMin) / (dMax - dMin), 0.0, 1.0) : 0.0;
        const int wire = static_cast<int>(std::llround(wMin + t * (wMax - wMin)));
        if (bp.value("encoding", "Unsigned") == "Bit")
        {
            const int shift = bp.value("bitShift", 0), mask = bp.value("bitMask", 1);
            const uint8_t clr = static_cast<uint8_t>(~(mask << shift));
            patchBuf[off]     = static_cast<uint8_t>((patchBuf[off] & clr) | ((wire & mask) << shift));
        }
        else
            patchBuf[off] = static_cast<uint8_t>(std::clamp(wire, 0, 127));
        return true;
    }
    outErr = "Unknown contract parameter '" + paramId + "' in '" + spec.id + "'";
    return false;
}

inline uint8_t computeContractChecksum(const std::string& algo, const uint8_t* body, std::size_t len) noexcept
{
    uint32_t sum = 0;
    for (std::size_t i = 0; i < len; ++i) sum += body[i];
    if (algo == "ROLAND_7BIT") return static_cast<uint8_t>((128u - (sum % 128u)) & 0x7Fu);
    if (algo == "SUM_7BIT") return static_cast<uint8_t>(sum & 0x7Fu);
    return 0u;
}

template <typename PatchInfoT, typename TransformT>
inline bool tryExtractContractBankPatch(const std::string& contractArg, const std::string& bankPath,
                                        const std::vector<uint8_t>& raw, const std::vector<std::vector<uint8_t>>& messages,
                                        int patchIndex, const TransformT& transform,
                                        std::vector<std::vector<uint8_t>>& outFrames, PatchInfoT& outInfo, std::string& outErr)
{
    ContractSpec spec;
    if (!resolveContractSpec(contractArg, bankPath, messages, spec)) return false;

    const bool isRaw = messages.empty() && raw.size() >= spec.patchSize && (raw.size() % spec.patchSize) == 0;
    std::vector<std::vector<uint8_t>> patches;
    if (isRaw)
    {
        const std::size_t n = raw.size() / spec.patchSize;
        patches.resize(n, std::vector<uint8_t>(spec.patchSize, 0));
        for (std::size_t s = 0; s < n; ++s)
            std::copy_n(raw.data() + s * spec.patchSize, spec.patchSize, patches[s].begin());
    }
    else
    {
        const std::size_t minLen   = static_cast<std::size_t>(7 + spec.addressBytes);
        const std::size_t maxSlots = 128u;
        std::vector<uint8_t> bank(maxSlots * spec.patchStride, 0), editBuf(spec.patchSize, 0);
        std::vector<bool> touched(maxSlots, false);
        bool hasEdit = false;
        for (const auto& m : messages)
        {
            if (m.size() < minLen || m[0] != 0xF0u || m[1] != spec.mfgId || m[3] != spec.modelId || m[4] != spec.dumpCmd) continue;
            const uint32_t addr    = decode7BitAddr(m.data() + 5, spec.addressBytes);
            const std::size_t plen = m.size() - static_cast<std::size_t>(7 + spec.addressBytes);
            const uint8_t* pdata   = m.data() + 5 + spec.addressBytes;
            if (addr >= spec.bankBaseAddr)
            {
                const std::size_t rel = static_cast<std::size_t>(addr - spec.bankBaseAddr);
                for (std::size_t k = 0; k < plen && rel + k < bank.size(); ++k)
                {
                    bank[rel + k]                         = pdata[k] & 0x7Fu;
                    touched[(rel + k) / spec.patchStride] = true;
                }
            }
            else if (addr >= spec.editBufAddr && static_cast<std::size_t>(addr - spec.editBufAddr) < spec.patchSize)
            {
                const std::size_t rel = static_cast<std::size_t>(addr - spec.editBufAddr);
                for (std::size_t k = 0; k < plen && rel + k < spec.patchSize; ++k)
                {
                    editBuf[rel + k] = pdata[k] & 0x7Fu;
                    hasEdit          = true;
                }
            }
        }
        for (std::size_t s = 0; s < maxSlots; ++s)
        {
            if (!touched[s]) continue;
            std::vector<uint8_t> p(spec.patchSize, 0);
            std::copy_n(bank.data() + s * spec.patchStride, spec.patchSize, p.begin());
            patches.push_back(std::move(p));
        }
        if (patches.empty() && hasEdit) patches.push_back(std::move(editBuf));
    }

    if (patches.empty()) return false;
    outInfo.totalFrames   = static_cast<int>(patches.size());
    outInfo.selectedIndex = patchIndex;
    if (patchIndex < 0 || patchIndex >= outInfo.totalFrames)
    {
        outErr = "--sysex-index " + std::to_string(patchIndex) + " out of range (0.." + std::to_string(outInfo.totalFrames - 1) + ")";
        return true;
    }

    std::vector<uint8_t> selected = patches[static_cast<std::size_t>(patchIndex)];
    for (const auto& pe : transform.patches)
    {
        for (const auto& [off, val] : pe.edits)
        {
            if (off >= selected.size())
            {
                outErr = "--sysex-patch offset out of range";
                return true;
            }
            selected[off] = static_cast<uint8_t>(val & 0x7Fu);
        }
        for (const auto& [pid, dval] : pe.namedEdits)
        {
            if (!applyNamedPatchEdit(spec, pid, dval, selected, outErr)) return true;
        }
    }

    const bool hasChk          = (spec.checksumAlgo != "NONE");
    const std::size_t chunkCap = std::max<std::size_t>(1, spec.maxChunk);
    for (std::size_t off = 0; off < selected.size(); off += chunkCap)
    {
        const std::size_t len = std::min(chunkCap, selected.size() - off);
        std::vector<uint8_t> f(6 + static_cast<std::size_t>(spec.addressBytes) + len + (hasChk ? 1u : 0u), 0);
        f[0] = 0xF0u;
        f[1] = spec.mfgId;
        f[2] = spec.devId;
        f[3] = spec.modelId;
        f[4] = spec.dumpCmd;
        encode7BitAddr(spec.editBufAddr + static_cast<uint32_t>(off), spec.addressBytes, f.data() + 5);
        for (std::size_t k = 0; k < len; ++k) f[5 + spec.addressBytes + k] = selected[off + k] & 0x7Fu;
        if (hasChk) f[5 + spec.addressBytes + len] = computeContractChecksum(spec.checksumAlgo, f.data() + 5, static_cast<std::size_t>(spec.addressBytes) + len);
        f.back() = 0xF7u;
        outFrames.push_back(std::move(f));
    }
    outInfo.emittedFrames = static_cast<int>(outFrames.size());
    outInfo.frameBytes    = static_cast<int>(selected.size());
    return true;
}

} // namespace abdaudiolab::cli::sysex_contract
