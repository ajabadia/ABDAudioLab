#include <catch2/catch_test_macros.hpp>
#include <catch2/matchers/catch_matchers_floating_point.hpp>

#include "cli/AudioLabCliRunner.h"
#include "math/FarinaDeconvolver.h"

#include <juce_audio_basics/juce_audio_basics.h>
#include <juce_audio_formats/juce_audio_formats.h>
#include <juce_core/juce_core.h>
#include <nlohmann/json.hpp>

#include <cmath>
#include <filesystem>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

namespace
{
using json = nlohmann::json;

struct CliRunResult
{
    int exitCode = -1;
    std::string stdoutStr;
    std::string stderrStr;
};

CliRunResult runCliArgs(const std::vector<std::string>& args)
{
    std::vector<const char*> argv;
    argv.reserve(args.size() + 1);
    argv.push_back("ABDAudioLab_Cli");
    for (const auto& a : args)
        argv.push_back(a.c_str());

    std::ostringstream outStream;
    std::ostringstream errStream;

    CliRunResult res;
    res.exitCode  = abdaudiolab::cli::runAudioLabCli(static_cast<int>(argv.size()), argv.data(), outStream, errStream);
    res.stdoutStr = outStream.str();
    res.stderrStr = errStream.str();
    return res;
}

struct ScopedTempDir
{
    juce::File dir;

    explicit ScopedTempDir(const juce::String& prefix)
    {
        dir = juce::File::getSpecialLocation(juce::File::tempDirectory)
                  .getChildFile(prefix + "_" + juce::String::toHexString(juce::Random::getSystemRandom().nextInt64()));
        dir.createDirectory();
    }

    ~ScopedTempDir()
    {
        dir.deleteRecursively();
    }

    juce::File child(const juce::String& name) const { return dir.getChildFile(name); }
};

void writeWavFile(const juce::File& file,
                  double sampleRate,
                  const std::vector<float>& left,
                  const std::vector<float>* rightOpt = nullptr)
{
    file.deleteFile();
    const int numChannels = (rightOpt != nullptr) ? 2 : 1;
    const int numSamples  = static_cast<int>(left.size());

    juce::AudioBuffer<float> buf(numChannels, numSamples);
    for (int i = 0; i < numSamples; ++i)
    {
        buf.setSample(0, i, left[static_cast<size_t>(i)]);
        if (rightOpt != nullptr)
            buf.setSample(1, i, (*rightOpt)[static_cast<size_t>(i)]);
    }

    std::unique_ptr<juce::FileOutputStream> stream(file.createOutputStream());
    REQUIRE(stream != nullptr);
    REQUIRE(stream->openedOk());

    juce::WavAudioFormat wavFormat;
    juce::StringPairArray metadata;
    std::unique_ptr<juce::AudioFormatWriter> writer(
        wavFormat.createWriterFor(stream.get(), sampleRate, static_cast<unsigned int>(numChannels), 24, metadata, 0));
    REQUIRE(writer != nullptr);
    stream.release();

    REQUIRE(writer->writeFromAudioSampleBuffer(buf, 0, numSamples));
    writer.reset();
}

} // namespace

TEST_CASE("AudioLabCli help, version, list-modes and schema", "[cli]")
{
    const auto ver = runCliArgs({"--version"});
    REQUIRE(ver.exitCode == 0);
    REQUIRE(ver.stdoutStr.find("ABDAudioLab_Cli v") != std::string::npos);
    REQUIRE(ver.stdoutStr.find("Compiled:") != std::string::npos);

    const auto helpGlobal = runCliArgs({"--help"});
    REQUIRE(helpGlobal.exitCode == 0);
    REQUIRE(helpGlobal.stdoutStr.find("--channel") != std::string::npos);
    REQUIRE(helpGlobal.stdoutStr.find("--notes-json") != std::string::npos);
    REQUIRE(helpGlobal.stdoutStr.find("--midi-note") != std::string::npos);
    REQUIRE(helpGlobal.stdoutStr.find("--export-ir") != std::string::npos);

    const auto helpFilter = runCliArgs({"--help", "filter"});
    REQUIRE(helpFilter.exitCode == 0);
    REQUIRE(helpFilter.stdoutStr.find("Mode:") != std::string::npos);
    REQUIRE(helpFilter.stdoutStr.find("filter") != std::string::npos);
    REQUIRE(helpFilter.stdoutStr.find("--submode") != std::string::npos);

    const auto helpUnknown = runCliArgs({"--help", "does_not_exist"});
    REQUIRE(helpUnknown.exitCode == 2);
    REQUIRE(helpUnknown.stderrStr.find("Unknown mode") != std::string::npos);

    const auto modesRes = runCliArgs({"--list-modes"});
    REQUIRE(modesRes.exitCode == 0);
    REQUIRE(modesRes.stdoutStr.find("wiener_hammerstein") != std::string::npos);
    REQUIRE(modesRes.stdoutStr.find("gain_snr") != std::string::npos);

    const auto helpGain = runCliArgs({"--help", "gain_snr"});
    REQUIRE(helpGain.exitCode == 0);
    REQUIRE(helpGain.stdoutStr.find("stereoMetrics") != std::string::npos);

    const auto schemaRes = runCliArgs({"--schema"});
    REQUIRE(schemaRes.exitCode == 0);
    const json schema = json::parse(schemaRes.stdoutStr);
    REQUIRE(schema.at("schemaVersion") == "1.2.0");
    REQUIRE(schema.at("tool") == "ABDAudioLab_Cli");
    REQUIRE(schema.at("modes").is_array());
    REQUIRE(schema.at("modes").size() == 23);
}

TEST_CASE("AudioLabCli safe argument validation returns exit code 2", "[cli]")
{
    REQUIRE(runCliArgs({}).exitCode == 2);
    REQUIRE(runCliArgs({"--start-sec"}).exitCode == 2);
    REQUIRE(runCliArgs({"--start-sec", "not_a_number"}).exitCode == 2);
    REQUIRE(runCliArgs({"--pivot-note", "bad_int"}).exitCode == 2);
    REQUIRE(runCliArgs({"--midi-note", "200"}).exitCode == 2);
    REQUIRE(runCliArgs({"--mode", "pitch", "--wav", "a.wav", "--channel", "center"}).exitCode == 2);
    REQUIRE(runCliArgs({"--mode", "pitch", "--wav", "a.wav", "--format", "xml"}).exitCode == 2);
    REQUIRE(runCliArgs({"--mode", "filter", "--min-f", "10000", "--max-f", "100"}).exitCode == 2);
    REQUIRE(runCliArgs({"--mode", "reverb", "--wav", "a.wav", "--trim-start-sec", "0.5", "--trim-end-sec", "0.2"}).exitCode == 2);
    REQUIRE(runCliArgs({"--mode", "gain_snr", "--wav", "a.wav", "--noise-floor-db", "1.0"}).exitCode == 2);
    REQUIRE(runCliArgs({"--mode", "gain_snr", "--wav", "a.wav", "--anchor-job", "missing"}).exitCode == 2);
    REQUIRE(runCliArgs({"--unknown-flag"}).exitCode == 2);
}

TEST_CASE("AudioLabCli missing WAV returns exit code 1 and still writes JSON report", "[cli]")
{
    ScopedTempDir tmp("abd_cli_missing");
    const juce::File reportFile = tmp.child("missing_report.json");

    const auto res = runCliArgs({"--mode", "pitch",
                                 "--wav", tmp.child("nonexistent.wav").getFullPathName().toStdString(),
                                 "--out", reportFile.getFullPathName().toStdString()});

    REQUIRE(res.exitCode == 1);
    REQUIRE(reportFile.existsAsFile());

    const json report = json::parse(reportFile.loadFileAsString().toStdString());
    REQUIRE(report.at("hw").contains("error"));
}

TEST_CASE("AudioLabCli channel selection avoids out-of-phase stereo cancellation", "[cli]")
{
    ScopedTempDir tmp("abd_cli_chan");
    const juce::File wavFile = tmp.child("antiphase_440.wav");

    constexpr double sr    = 48000.0;
    constexpr int n        = 24000; // 0.5 s
    constexpr double twoPi = 6.28318530717958647692;
    std::vector<float> left(static_cast<size_t>(n));
    std::vector<float> right(static_cast<size_t>(n));
    for (int i = 0; i < n; ++i)
    {
        const float v                 = 0.5f * static_cast<float>(std::sin(twoPi * 440.0 * static_cast<double>(i) / sr));
        left[static_cast<size_t>(i)]  = v;
        right[static_cast<size_t>(i)] = -v;
    }
    writeWavFile(wavFile, sr, left, &right);
    const std::string wavPath = wavFile.getFullPathName().toStdString();

    // Mono mix cancels L + R completely.
    const auto monoRes = runCliArgs({"--mode", "pitch", "--wav", wavPath, "--channel", "mono", "--midi-note", "69"});
    REQUIRE(monoRes.exitCode == 0);
    const json monoJson = json::parse(monoRes.stdoutStr);
    REQUIRE(monoJson.at("hw").at("rmsDbfs").get<double>() < -90.0);

    // Selecting left or side recovers the clean 440 Hz A4 fundamental.
    const auto leftRes = runCliArgs({"--mode", "pitch", "--wav", wavPath, "--channel", "left", "--midi-note", "69"});
    REQUIRE(leftRes.exitCode == 0);
    const json leftJson = json::parse(leftRes.stdoutStr);
    REQUIRE(leftJson.at("hw").at("channel") == "left");
    REQUIRE(leftJson.at("hw").at("inputChannels") == 2);
    REQUIRE_THAT(leftJson.at("hw").at("oscillationFreqHz").get<double>(), Catch::Matchers::WithinAbs(440.0, 2.0));
    REQUIRE(std::abs(leftJson.at("hw").at("centsFromNominal").get<double>()) < 10.0);

    const auto sideRes = runCliArgs({"--mode", "pitch", "--wav", wavPath, "--channel", "side", "--midi-note", "69"});
    REQUIRE(sideRes.exitCode == 0);
    const json sideJson = json::parse(sideRes.stdoutStr);
    REQUIRE(sideJson.at("hw").at("rmsDbfs").get<double>() > -15.0);
    REQUIRE_THAT(sideJson.at("hw").at("oscillationFreqHz").get<double>(), Catch::Matchers::WithinAbs(440.0, 2.0));
}

TEST_CASE("AudioLabCli filter kirkeby supports include-curves, export-ir and readable formats", "[cli]")
{
    ScopedTempDir tmp("abd_cli_filter");
    const juce::File sweepFile = tmp.child("sweep.wav");
    const juce::File irFile    = tmp.child("deconv/identity_ir.wav");

    const auto sweep = abdaudiolab::math::FarinaDeconvolver::generateLogFarinaSweep(48000.0, 0.5, 20.0f, 20000.0f);
    writeWavFile(sweepFile, 48000.0, sweep, nullptr);
    const std::string sweepPath = sweepFile.getFullPathName().toStdString();
    const std::string irPath    = irFile.getFullPathName().toStdString();

    const auto res = runCliArgs({"--mode", "filter",
                                 "--submode", "kirkeby",
                                 "--wav", sweepPath,
                                 "--ref-wav", sweepPath,
                                 "--include-curves",
                                 "--export-ir", irPath});
    REQUIRE(res.exitCode == 0);
    const json report = json::parse(res.stdoutStr);
    const auto& hw    = report.at("hw");
    REQUIRE(hw.at("curves").at("frequenciesHz").is_array());
    REQUIRE(hw.at("curves").at("frequenciesHz").size() > 16);
    REQUIRE(hw.at("curves").at("magnitudeDb").size() == hw.at("curves").at("frequenciesHz").size());
    REQUIRE(hw.at("exportedIrWav") == irPath);
    REQUIRE(hw.at("irSamples").get<size_t>() > 0);
    REQUIRE(irFile.existsAsFile());
    REQUIRE(irFile.getSize() > 44);

    // Requesting --export-ir with --submode psd must fail cleanly with exit code 1.
    const auto badExport = runCliArgs({"--mode", "filter",
                                       "--submode", "psd",
                                       "--wav", sweepPath,
                                       "--ref-wav", sweepPath,
                                       "--export-ir", tmp.child("bad_psd_ir.wav").getFullPathName().toStdString()});
    REQUIRE(badExport.exitCode == 1);

    // Check summary and markdown formats do not emit em dashes and include mode/metrics.
    const auto mdRes = runCliArgs({"--mode", "filter",
                                   "--submode", "kirkeby",
                                   "--wav", sweepPath,
                                   "--ref-wav", sweepPath,
                                   "--format", "markdown"});
    REQUIRE(mdRes.exitCode == 0);
    REQUIRE(mdRes.stdoutStr.find("# ABDAudioLab CLI Metrology Report") != std::string::npos);
    REQUIRE(mdRes.stdoutStr.find("\xE2\x80\x94") == std::string::npos);
}

TEST_CASE("AudioLabCli manifest error propagation, allow-partial and symmetric keys", "[cli]")
{
    ScopedTempDir tmp("abd_cli_manifest");
    const juce::File sineWav      = tmp.child("sine_a4.wav");
    const juce::File manifestFile = tmp.child("manifest.json");

    constexpr double sr    = 48000.0;
    constexpr int n        = 16000;
    constexpr double twoPi = 6.28318530717958647692;
    std::vector<float> sine(static_cast<size_t>(n));
    for (int i = 0; i < n; ++i)
        sine[static_cast<size_t>(i)] = 0.5f * static_cast<float>(std::sin(twoPi * 440.0 * static_cast<double>(i) / sr));
    writeWavFile(sineWav, sr, sine, nullptr);

    const json manifest = {
        {"sampleRate", sr},
        {"jobs", json::array({json{
                                  {"id", "ok_pitch"},
                                  {"mode", "pitch"},
                                  {"wav", sineWav.getFullPathName().toStdString()},
                                  {"midiNote", 69}},
                              json{
                                  {"id", "broken_job"},
                                  {"mode", "delay"},
                                  {"wav", tmp.child("missing_delay.wav").getFullPathName().toStdString()},
                                  {"holdSec", 0.04}}})}};

    {
        std::ofstream ofs(manifestFile.getFullPathName().toStdString());
        REQUIRE(ofs.is_open());
        ofs << manifest.dump(2);
    }

    const std::string manifestPath = manifestFile.getFullPathName().toStdString();

    const auto strictRes = runCliArgs({"--manifest", manifestPath});
    REQUIRE(strictRes.exitCode == 1);
    const json strictJson = json::parse(strictRes.stdoutStr);
    REQUIRE(strictJson.at("summary").at("jobCount") == 2);
    REQUIRE(strictJson.at("summary").at("errorCount") == 1);
    REQUIRE_THAT(strictJson.at("jobs").at(0).at("hw").at("oscillationFreqHz").get<double>(),
                 Catch::Matchers::WithinAbs(440.0, 2.0));

    const auto partialRes = runCliArgs({"--manifest", manifestPath, "--allow-partial"});
    REQUIRE(partialRes.exitCode == 0);

    const auto badAnchorRes = runCliArgs({"--manifest", manifestPath, "--anchor-job", "does_not_exist"});
    REQUIRE(badAnchorRes.exitCode == 2);
}

TEST_CASE("AudioLabCli stereoMetrics and gain_snr resist anti-phase cancellation and measure L/R balance", "[cli]")
{
    ScopedTempDir tmp("abd_cli_gain_snr");
    const juce::File dutFile  = tmp.child("antiphase_unbalanced.wav");
    const juce::File refFile  = tmp.child("ref_inphase.wav");
    const juce::File clipFile = tmp.child("clipped.wav");

    constexpr double sr    = 48000.0;
    constexpr int n        = 24000;
    constexpr double twoPi = 6.28318530717958647692;
    std::vector<float> left(static_cast<size_t>(n));
    std::vector<float> right(static_cast<size_t>(n));
    std::vector<float> refMono(static_cast<size_t>(n));
    for (int i = 0; i < n; ++i)
    {
        const double s                  = std::sin(twoPi * 440.0 * static_cast<double>(i) / sr);
        left[static_cast<size_t>(i)]    = 0.25f * static_cast<float>(s);
        right[static_cast<size_t>(i)]   = -0.50f * static_cast<float>(s);
        refMono[static_cast<size_t>(i)] = 0.25f * static_cast<float>(s);
    }
    writeWavFile(dutFile, sr, left, &right);
    writeWavFile(refFile, sr, refMono, &refMono);

    const auto res = runCliArgs({"--mode", "gain_snr",
                                 "--wav", dutFile.getFullPathName().toStdString(),
                                 "--ref-wav", refFile.getFullPathName().toStdString(),
                                 "--noise-floor-db", "-90"});
    REQUIRE(res.exitCode == 0);
    const json report = json::parse(res.stdoutStr);
    const auto& hw    = report.at("hw");

    REQUIRE_THAT(hw.at("rmsLeftDbfs").get<double>(), Catch::Matchers::WithinAbs(-15.0515, 0.2));
    REQUIRE_THAT(hw.at("rmsRightDbfs").get<double>(), Catch::Matchers::WithinAbs(-9.0309, 0.2));
    REQUIRE_THAT(hw.at("rmsStereoDbfs").get<double>(), Catch::Matchers::WithinAbs(-11.0721, 0.2));
    REQUIRE_THAT(hw.at("lrBalanceDb").get<double>(), Catch::Matchers::WithinAbs(6.0206, 0.2));
    REQUIRE(hw.at("stereoCorrelation").get<double>() < -0.98);
    REQUIRE(hw.at("phaseCancellationDb").get<double>() < -9.5);
    REQUIRE_THAT(hw.at("stereoGainDb").get<double>(), Catch::Matchers::WithinAbs(3.9794, 0.25));
    REQUIRE(hw.at("snrDb").get<double>() > 78.0);
    REQUIRE(hw.at("isClipping").get<bool>() == false);
    REQUIRE(hw.at("clippedSamples").get<size_t>() == 0);
    REQUIRE_THAT(hw.at("stereoMetrics").at("rmsStereoDbfs").get<double>(),
                 Catch::Matchers::WithinAbs(hw.at("rmsStereoDbfs").get<double>(), 1e-4));

    std::vector<float> clipBuf(2048, 0.0f);
    for (size_t i = 100; i < 120; ++i)
        clipBuf[i] = 1.0f;
    writeWavFile(clipFile, sr, clipBuf, nullptr);

    const auto clipRes = runCliArgs({"--mode", "gain_snr", "--wav", clipFile.getFullPathName().toStdString()});
    REQUIRE(clipRes.exitCode == 0);
    const json clipJson = json::parse(clipRes.stdoutStr);
    REQUIRE(clipJson.at("hw").at("isClipping").get<bool>() == true);
    REQUIRE(clipJson.at("hw").at("clippedSamples").get<size_t>() >= 20);
}

TEST_CASE("AudioLabCli manifest anchorJobId makes campaign deltaRelAnchorDb invariant to interface preamp gain", "[cli]")
{
    ScopedTempDir tmp("abd_cli_anchor");
    const juce::File hwAnchor = tmp.child("hw_anchor.wav");
    const juce::File swAnchor = tmp.child("sw_anchor.wav");
    const juce::File hwStage  = tmp.child("hw_stage.wav");
    const juce::File swStage  = tmp.child("sw_stage.wav");
    const juce::File manFile  = tmp.child("anchor_manifest.json");

    constexpr double sr    = 48000.0;
    constexpr int n        = 12000;
    constexpr double twoPi = 6.28318530717958647692;
    auto makeTone          = [&](double amp) {
        std::vector<float> buf(static_cast<size_t>(n));
        for (int i = 0; i < n; ++i)
            buf[static_cast<size_t>(i)] = static_cast<float>(amp * std::sin(twoPi * 1000.0 * static_cast<double>(i) / sr));
        return buf;
    };

    const auto hwAncBuf = makeTone(0.15);
    const auto swAncBuf = makeTone(0.30); // +6.0206 dB interface/plugin gain offset
    const auto hwStgBuf = makeTone(0.30); // +6.0206 dB above hw_anchor
    const auto swStgBuf = makeTone(0.60); // +6.0206 dB above sw_anchor
    writeWavFile(hwAnchor, sr, hwAncBuf, &hwAncBuf);
    writeWavFile(swAnchor, sr, swAncBuf, &swAncBuf);
    writeWavFile(hwStage, sr, hwStgBuf, &hwStgBuf);
    writeWavFile(swStage, sr, swStgBuf, &swStgBuf);

    // Put stage_gain BEFORE anchor_tone to verify order independence.
    const json manifest = {
        {"sampleRate", sr},
        {"anchorJobId", "anchor_tone"},
        {"jobs", json::array({json{
                                  {"id", "stage_gain"},
                                  {"mode", "gain_snr"},
                                  {"wav", hwStage.getFullPathName().toStdString()},
                                  {"compareWav", swStage.getFullPathName().toStdString()}},
                              json{
                                  {"id", "anchor_tone"},
                                  {"mode", "gain_snr"},
                                  {"wav", hwAnchor.getFullPathName().toStdString()},
                                  {"compareWav", swAnchor.getFullPathName().toStdString()}}})}};

    {
        std::ofstream ofs(manFile.getFullPathName().toStdString());
        REQUIRE(ofs.is_open());
        ofs << manifest.dump(2);
    }

    const auto res = runCliArgs({"--manifest", manFile.getFullPathName().toStdString()});
    REQUIRE(res.exitCode == 0);
    const json report = json::parse(res.stdoutStr);

    REQUIRE(report.at("anchor").at("anchorJobId") == "anchor_tone");
    REQUIRE_THAT(report.at("anchor").at("anchorGainOffsetSwMinusHwDb").get<double>(),
                 Catch::Matchers::WithinAbs(6.0206, 0.1));

    const auto& stageJob = report.at("jobs").at(0);
    REQUIRE(stageJob.at("id") == "stage_gain");
    REQUIRE_THAT(stageJob.at("hw").at("rmsRelAnchorDb").get<double>(), Catch::Matchers::WithinAbs(6.0206, 0.1));
    REQUIRE_THAT(stageJob.at("sw").at("rmsRelAnchorDb").get<double>(), Catch::Matchers::WithinAbs(6.0206, 0.1));
    REQUIRE_THAT(stageJob.at("anchorMetrics").at("deltaRelAnchorDb").get<double>(), Catch::Matchers::WithinAbs(0.0, 0.05));
    REQUIRE_THAT(stageJob.at("deltaSwMinusHw").at("deltaRelAnchorDb").get<double>(), Catch::Matchers::WithinAbs(0.0, 0.05));

    const auto& anchorJob = report.at("jobs").at(1);
    REQUIRE_THAT(anchorJob.at("anchorMetrics").at("deltaRelAnchorDb").get<double>(), Catch::Matchers::WithinAbs(0.0, 0.05));
}

TEST_CASE("AudioLabCli delay multi-tap and reverb tailToDirectDb, comb ringing and lrTailBalanceDb", "[cli]")
{
    ScopedTempDir tmp("abd_cli_delay_reverb");
    const juce::File delayFile  = tmp.child("multitap_delay.wav");
    const juce::File reverbFile = tmp.child("reverb_comb.wav");

    constexpr double sr    = 48000.0;
    constexpr double twoPi = 6.28318530717958647692;

    // 1. Multi-tap delay buffer with progressive LPF centroid damping across 3 taps.
    {
        const int totalSamples = static_cast<int>(1.2 * sr);
        std::vector<float> buf(static_cast<size_t>(totalSamples), 0.0f);
        const int p0                 = 240; // 5 ms
        buf[static_cast<size_t>(p0)] = 0.8f;

        auto injectBurst = [&](int centerIdx, double peakAmp, double fLowHz, double fHighHz) {
            constexpr int burstLen = 384; // 8 ms Hann burst
            const int start        = std::max(0, centerIdx - burstLen / 2);
            double maxAbs          = 0.0;
            std::vector<double> raw(static_cast<size_t>(burstLen), 0.0);
            for (int k = 0; k < burstLen; ++k)
            {
                const double w              = 0.5 * (1.0 - std::cos(twoPi * static_cast<double>(k) / static_cast<double>(burstLen - 1)));
                const double t              = static_cast<double>(k) / sr;
                const double s              = (0.5 * std::sin(twoPi * fLowHz * t) + 0.5 * std::sin(twoPi * fHighHz * t)) * w;
                raw[static_cast<size_t>(k)] = s;
                maxAbs                      = std::max(maxAbs, std::abs(s));
            }
            const double scale = peakAmp / std::max(1e-6, maxAbs);
            for (int k = 0; k < burstLen && (start + k) < totalSamples; ++k)
                buf[static_cast<size_t>(start + k)] += static_cast<float>(raw[static_cast<size_t>(k)] * scale);
        };

        injectBurst(p0 + 4800, 0.40, 400.0, 4500.0); // +100 ms
        injectBurst(p0 + 9600, 0.20, 400.0, 1800.0); // +200 ms (-6.02 dB)
        injectBurst(p0 + 14400, 0.10, 400.0, 400.0); // +300 ms (-6.02 dB, darker centroid)
        writeWavFile(delayFile, sr, buf, &buf);

        const auto res = runCliArgs({"--mode", "delay",
                                     "--wav", delayFile.getFullPathName().toStdString(),
                                     "--hold-sec", "0.02"});
        REQUIRE(res.exitCode == 0);
        const json report = json::parse(res.stdoutStr);
        const auto& hw    = report.at("hw");
        REQUIRE(hw.at("tapCount").get<size_t>() == 3);
        REQUIRE(hw.at("taps").size() == 3);
        REQUIRE_THAT(hw.at("taps").at(0).at("delayMs").get<double>(), Catch::Matchers::WithinAbs(100.0, 4.0));
        REQUIRE_THAT(hw.at("taps").at(1).at("delayMs").get<double>(), Catch::Matchers::WithinAbs(200.0, 4.0));
        REQUIRE_THAT(hw.at("taps").at(2).at("delayMs").get<double>(), Catch::Matchers::WithinAbs(300.0, 4.0));
        REQUIRE_THAT(hw.at("taps").at(1).at("decayFromPrevDb").get<double>(), Catch::Matchers::WithinAbs(-6.02, 0.6));
        REQUIRE_THAT(hw.at("taps").at(2).at("decayFromPrevDb").get<double>(), Catch::Matchers::WithinAbs(-6.02, 0.6));
        REQUIRE(hw.at("taps").at(0).at("spectralCentroidHz").get<double>() > hw.at("taps").at(2).at("spectralCentroidHz").get<double>());
        REQUIRE(hw.at("dampingCentroidSlopeHzPerTap").get<double>() < -100.0);
    }

    // 2. Reverb buffer with strong comb resonance at 1000 Hz and +9.54 dB R > L skew.
    {
        const int totalSamples = static_cast<int>(1.8 * sr);
        std::vector<float> revL(static_cast<size_t>(totalSamples), 0.0f);
        std::vector<float> revR(static_cast<size_t>(totalSamples), 0.0f);

        // Direct burst at 10..25 ms
        for (int i = 480; i < 1200; ++i)
        {
            const float d                = 0.7f * static_cast<float>(std::sin(twoPi * 250.0 * static_cast<double>(i) / sr));
            revL[static_cast<size_t>(i)] = d;
            revR[static_cast<size_t>(i)] = d;
        }

        // Tail after 80 ms with decaying broadband floor + sharp 1000 Hz comb ringing mode (R = 3*L = +9.54 dB)
        juce::Random rng(42);
        const int tailBegin = static_cast<int>(0.08 * sr);
        for (int i = tailBegin; i < totalSamples; ++i)
        {
            const double tTail           = static_cast<double>(i - tailBegin) / sr;
            const double envDecay        = std::exp(-tTail * 2.5);
            const double tone            = std::sin(twoPi * 1000.0 * static_cast<double>(i) / sr) * envDecay;
            const double nL              = (rng.nextDouble() * 2.0 - 1.0) * 0.01 * envDecay;
            const double nR              = (rng.nextDouble() * 2.0 - 1.0) * 0.03 * envDecay;
            revL[static_cast<size_t>(i)] = static_cast<float>(0.05 * tone + nL);
            revR[static_cast<size_t>(i)] = static_cast<float>(0.15 * tone + nR);
        }
        writeWavFile(reverbFile, sr, revL, &revR);

        const auto res = runCliArgs({"--mode", "reverb",
                                     "--wav", reverbFile.getFullPathName().toStdString(),
                                     "--trim-start-sec", "0.08",
                                     "--trim-end-sec", "1.60"});
        REQUIRE(res.exitCode == 0);
        const json report = json::parse(res.stdoutStr);
        const auto& hw    = report.at("hw");

        REQUIRE(hw.at("tailToDirectDb").get<double>() < -5.0);
        REQUIRE_THAT(hw.at("lrTailBalanceDb").get<double>(), Catch::Matchers::WithinAbs(9.5424, 0.8));
        REQUIRE(hw.at("spectralCrestDb").get<double>() > 12.0);
        REQUIRE(hw.at("dominantModesHz").is_array());
        REQUIRE(!hw.at("dominantModesHz").empty());
        REQUIRE_THAT(hw.at("dominantMode1Hz").get<double>(), Catch::Matchers::WithinAbs(1000.0, 15.0));
        REQUIRE(hw.at("dominantMode1ProminenceDb").get<double>() > 12.0);
    }
}

TEST_CASE("AudioLabCli harmonic parity distinguishes symmetric odd clipping, asymmetric even clipping and PWM duty cycle", "[cli]")
{
    ScopedTempDir tmp("abd_cli_parity");
    const juce::File symFile  = tmp.child("sym_odd.wav");
    const juce::File asymFile = tmp.child("asym_even.wav");
    const juce::File pwmFile  = tmp.child("pwm_25.wav");

    constexpr double sr    = 48000.0;
    constexpr int n        = 24000;
    constexpr double f0    = 200.0;
    constexpr double twoPi = 6.28318530717958647692;

    std::vector<float> symBuf(static_cast<size_t>(n));
    std::vector<float> asymBuf(static_cast<size_t>(n));
    std::vector<float> pwmBuf(static_cast<size_t>(n));

    for (int i = 0; i < n; ++i)
    {
        const double phase              = std::fmod(f0 * static_cast<double>(i) / sr, 1.0);
        const double s                  = std::sin(twoPi * phase);
        symBuf[static_cast<size_t>(i)]  = static_cast<float>(0.6 * std::tanh(3.0 * s));
        const double x                  = 0.5 * s;
        asymBuf[static_cast<size_t>(i)] = static_cast<float>(x + 0.35 * x * x);
        pwmBuf[static_cast<size_t>(i)]  = (phase < 0.25) ? 0.6f : -0.6f;
    }

    writeWavFile(symFile, sr, symBuf, nullptr);
    writeWavFile(asymFile, sr, asymBuf, nullptr);
    writeWavFile(pwmFile, sr, pwmBuf, nullptr);

    const auto symRes = runCliArgs({"--mode", "pitch", "--wav", symFile.getFullPathName().toStdString(), "--nominal-hz", "200"});
    REQUIRE(symRes.exitCode == 0);
    const json symHw = json::parse(symRes.stdoutStr).at("hw");
    REQUIRE(symHw.at("oddThdPercent").get<double>() > 10.0);
    REQUIRE(symHw.at("evenThdPercent").get<double>() < 0.2);
    REQUIRE(symHw.at("evenToOddDb").get<double>() < -25.0);
    REQUIRE(std::abs(symHw.at("dcOffset").get<double>()) < 0.01);

    const auto asymRes = runCliArgs({"--mode", "self_osc", "--wav", asymFile.getFullPathName().toStdString(), "--nominal-hz", "200"});
    REQUIRE(asymRes.exitCode == 0);
    const json asymHw = json::parse(asymRes.stdoutStr).at("hw");
    REQUIRE(asymHw.at("evenThdPercent").get<double>() > 5.0);
    REQUIRE(asymHw.at("oddThdPercent").get<double>() < 0.3);
    REQUIRE(asymHw.at("evenToOddDb").get<double>() > 20.0);
    REQUIRE(asymHw.at("dcOffset").get<double>() > 0.02);
    REQUIRE(asymHw.at("h2Db").get<double>() > asymHw.at("h3Db").get<double>() + 20.0);

    const auto pwmRes = runCliArgs({"--mode", "pitch", "--wav", pwmFile.getFullPathName().toStdString(), "--nominal-hz", "200"});
    REQUIRE(pwmRes.exitCode == 0);
    const json pwmHw = json::parse(pwmRes.stdoutStr).at("hw");
    REQUIRE_THAT(pwmHw.at("dutyCyclePercent").get<double>(), Catch::Matchers::WithinAbs(25.0, 1.5));
}

TEST_CASE("AudioLabCli compare subcommand with 5 signed spectral bands, alignment and fail-on gate", "[cli]")
{
    ScopedTempDir tmp("abd_cli_compare_5band");
    const juce::File refFile  = tmp.child("ref.wav");
    const juce::File candFile = tmp.child("cand.wav");
    const juce::File nullFile = tmp.child("null_residual.wav");

    constexpr double sr    = 48000.0;
    constexpr int numSmp   = 48000;
    constexpr double twoPi = 6.28318530717958647692;

    std::vector<float> refBuf(static_cast<size_t>(numSmp), 0.0f);
    std::vector<float> candBuf(static_cast<size_t>(numSmp), 0.0f);

    const double subBoost = std::pow(10.0, 5.0 / 20.0); // +5.0 dB in 20..120 Hz
    for (int i = 0; i < numSmp; ++i)
    {
        const double t                 = static_cast<double>(i) / sr;
        const double s65               = 0.25 * std::sin(twoPi * 65.0 * t);
        const double s1k               = 0.25 * std::sin(twoPi * 1000.0 * t);
        refBuf[static_cast<size_t>(i)] = static_cast<float>(s65 + s1k);

        const int j = i - 24; // 24-sample delay in candidate
        if (j >= 0)
        {
            const double tc                 = static_cast<double>(j) / sr;
            candBuf[static_cast<size_t>(i)] = static_cast<float>(
                subBoost * 0.25 * std::sin(twoPi * 65.0 * tc) + 0.25 * std::sin(twoPi * 1000.0 * tc));
        }
    }
    writeWavFile(refFile, sr, refBuf);
    writeWavFile(candFile, sr, candBuf);

    // 1. Exact self-comparison passes cleanly.
    {
        const auto res = runCliArgs({"compare",
                                     "--ref", refFile.getFullPathName().toStdString(),
                                     "--cand", refFile.getFullPathName().toStdString(),
                                     "--fail-on", "warn"});
        REQUIRE(res.exitCode == 0);
        const json hw = json::parse(res.stdoutStr).at("hw");
        REQUIRE(hw.at("verdict") == "pass");
        REQUIRE(hw.at("dominantBandIssue") == "balanced");
        REQUIRE(hw.at("spectral").at("spectralCorrelation").get<double>() > 0.999);
        REQUIRE_THAT(hw.at("spectral").at("bands5Db").at("sub").get<double>(), Catch::Matchers::WithinAbs(0.0, 0.05));
        REQUIRE_THAT(hw.at("spectral").at("bands5Db").at("mid").get<double>(), Catch::Matchers::WithinAbs(0.0, 0.05));
    }

    // 2. +5 dB sub-band excess triggers fail-on gate and is diagnosed in bands5Db.sub.
    {
        const auto res = runCliArgs({"compare",
                                     "--ref", refFile.getFullPathName().toStdString(),
                                     "--cand", candFile.getFullPathName().toStdString(),
                                     "--align",
                                     "--export-null-wav", nullFile.getFullPathName().toStdString(),
                                     "--fail-on", "fail"});
        REQUIRE(res.exitCode == 3);
        const json hw = json::parse(res.stdoutStr).at("hw");
        REQUIRE(hw.at("verdict") == "fail");
        REQUIRE_THAT(hw.at("spectral").at("bands5Db").at("sub").get<double>(), Catch::Matchers::WithinAbs(5.0, 0.6));
        REQUIRE_THAT(hw.at("spectral").at("bands5Db").at("mid").get<double>(), Catch::Matchers::WithinAbs(0.0, 0.4));
        REQUIRE(hw.at("dominantBandIssue").get<std::string>().find("sub") != std::string::npos);
        REQUIRE(nullFile.existsAsFile());
    }
}

TEST_CASE("AudioLabCli stage_diff / wet_extract isolates wet residual and L/R balance", "[cli]")
{
    ScopedTempDir tmp("abd_cli_stage_diff");
    const juce::File dryFile = tmp.child("s3_dry.wav");
    const juce::File outFile = tmp.child("s4_out.wav");
    const juce::File wetFile = tmp.child("s4_wet_isolated.wav");

    constexpr double sr    = 48000.0;
    constexpr int numSmp   = 48000;
    constexpr double twoPi = 6.28318530717958647692;

    std::vector<float> xL(static_cast<size_t>(numSmp), 0.0f);
    std::vector<float> xR(static_cast<size_t>(numSmp), 0.0f);
    std::vector<float> yL(static_cast<size_t>(numSmp), 0.0f);
    std::vector<float> yR(static_cast<size_t>(numSmp), 0.0f);

    // Dry signal: 150 Hz; Wet residual: 550 Hz with +6.02 dB R > L skew; dry feedthrough = 0.25 (-12.04 dB) at +4 samples lag.
    for (int i = 0; i < numSmp; ++i)
    {
        const double t             = static_cast<double>(i) / sr;
        const double dry           = 0.50 * std::sin(twoPi * 150.0 * t);
        xL[static_cast<size_t>(i)] = static_cast<float>(dry);
        xR[static_cast<size_t>(i)] = static_cast<float>(dry);

        const int xi               = std::max(0, i - 4);
        const double drySh         = static_cast<double>(xL[static_cast<size_t>(xi)]);
        const double wetL          = 0.15 * std::sin(twoPi * 550.0 * t);
        const double wetR          = 0.30 * std::sin(twoPi * 550.0 * t);
        yL[static_cast<size_t>(i)] = static_cast<float>(0.25 * drySh + wetL);
        yR[static_cast<size_t>(i)] = static_cast<float>(0.25 * drySh + wetR);
    }
    writeWavFile(dryFile, sr, xL, &xR);
    writeWavFile(outFile, sr, yL, &yR);

    const auto res = runCliArgs({"--mode", "wet_extract",
                                 "--wav", outFile.getFullPathName().toStdString(),
                                 "--ref-wav", dryFile.getFullPathName().toStdString(),
                                 "--max-lag-ms", "2.0",
                                 "--export-wet", wetFile.getFullPathName().toStdString()});
    REQUIRE(res.exitCode == 0);
    const json hw = json::parse(res.stdoutStr).at("hw");
    REQUIRE(hw.at("alignmentLagSamples").get<int>() == 4);
    REQUIRE_THAT(hw.at("dryFeedthroughGain").get<double>(), Catch::Matchers::WithinAbs(0.25, 0.01));
    REQUIRE_THAT(hw.at("dryFeedthroughDb").get<double>(), Catch::Matchers::WithinAbs(-12.0412, 0.3));
    REQUIRE_THAT(hw.at("lrWetBalanceDb").get<double>(), Catch::Matchers::WithinAbs(6.0206, 0.25));
    REQUIRE(std::abs(hw.at("dryWetPhaseCorrelation").get<double>()) < 0.05);
    REQUIRE(wetFile.existsAsFile());
}

TEST_CASE("AudioLabCli knob_law fits exponential and polynomial hardware potentiometer curves", "[cli]")
{
    // Exponential delay time knob: 5.0 * 100^t + 2.0 (t in [0, 1] for knob in [0, 100])
    const std::string expPts =
        "[{\"knob\":0,\"value\":7.0},"
        "{\"knob\":25,\"value\":17.8113883},"
        "{\"knob\":50,\"value\":52.0},"
        "{\"knob\":75,\"value\":160.113883},"
        "{\"knob\":100,\"value\":502.0}]";

    const auto expRes = runCliArgs({"--mode", "knob_law", "--points-json", expPts});
    REQUIRE(expRes.exitCode == 0);
    const json expHw = json::parse(expRes.stdoutStr).at("hw");
    REQUIRE(expHw.at("valid") == true);
    REQUIRE(expHw.at("pointCount").get<size_t>() == 5);
    REQUIRE(expHw.at("bestR2").get<double>() > 0.9999);
    REQUIRE(expHw.at("bestMaxAbsError").get<double>() < 0.05);
    REQUIRE(!expHw.at("bestCppExpression").get<std::string>().empty());

    // Quadratic curve via alias sweep_fit: 10 + 40*t + 50*t^2
    const std::string polyPts =
        "[{\"knob\":0,\"value\":10.0},"
        "{\"knob\":25,\"value\":23.125},"
        "{\"knob\":50,\"value\":42.5},"
        "{\"knob\":75,\"value\":68.125},"
        "{\"knob\":100,\"value\":100.0}]";
    const auto polyRes = runCliArgs({"--mode", "sweep_fit", "--points-json", polyPts});
    REQUIRE(polyRes.exitCode == 0);
    const json polyHw = json::parse(polyRes.stdoutStr).at("hw");
    REQUIRE(polyHw.at("bestR2").get<double>() > 0.99999);
    REQUIRE(polyHw.at("bestMaxAbsError").get<double>() < 1e-3);
}

TEST_CASE("AudioLabCli stimulus, waveshaper, modulation, imd, linear_check and contract validate", "[cli]")
{
    ScopedTempDir tmp("abd_cli_02b_modes");
    const juce::File sweepFile   = tmp.child("sweep.wav");
    const juce::File smpteFile   = tmp.child("smpte.wav");
    const juce::File smpteNlFile = tmp.child("smpte_nl.wav");
    const juce::File wsFile      = tmp.child("waveshaper.wav");
    const juce::File modFile     = tmp.child("modulation.wav");
    const juce::File linOutFile  = tmp.child("linear_out.wav");
    const juce::File goodJson    = tmp.child("good_contract.json");
    const juce::File badJson     = tmp.child("bad_contract.json");

    // 1. Stimulus generation (farina_sweep 32f + smpte_imd 24-bit)
    {
        const auto sRes = runCliArgs({"stimulus",
                                      "--type", "farina_sweep",
                                      "--out", sweepFile.getFullPathName().toStdString(),
                                      "--sr", "48000",
                                      "--dur-sec", "1.0",
                                      "--bits", "32f"});
        REQUIRE(sRes.exitCode == 0);
        REQUIRE(sweepFile.existsAsFile());
        const json hw = json::parse(sRes.stdoutStr).at("hw");
        REQUIRE(hw.at("bitsPerSample").get<int>() == 32);
        REQUIRE(hw.at("numSamples").get<size_t>() == 48000);
    }
    {
        const auto imdStimRes = runCliArgs({"stimulus",
                                            "--type", "smpte_imd",
                                            "--out", smpteFile.getFullPathName().toStdString(),
                                            "--sr", "48000",
                                            "--dur-sec", "1.0",
                                            "--bits", "24"});
        REQUIRE(imdStimRes.exitCode == 0);
        REQUIRE(smpteFile.existsAsFile());
    }

    // 2. IMD on clean vs nonlinear-distorted SMPTE stimulus
    {
        const auto cleanImd = runCliArgs({"--mode", "imd",
                                          "--submode", "smpte",
                                          "--wav", smpteFile.getFullPathName().toStdString()});
        REQUIRE(cleanImd.exitCode == 0);
        const json cleanHw = json::parse(cleanImd.stdoutStr).at("hw");
        REQUIRE(cleanHw.at("totalImdPercent").get<double>() < 0.5);

        juce::AudioFormatManager fm;
        fm.registerBasicFormats();
        std::unique_ptr<juce::AudioFormatReader> rdr(fm.createReaderFor(smpteFile));
        REQUIRE(rdr != nullptr);
        std::vector<float> nlBuf(static_cast<size_t>(rdr->lengthInSamples), 0.0f);
        juce::AudioBuffer<float> jb(1, static_cast<int>(rdr->lengthInSamples));
        rdr->read(&jb, 0, jb.getNumSamples(), 0, true, false);
        const float* src = jb.getReadPointer(0);
        for (size_t i = 0; i < nlBuf.size(); ++i)
        {
            const double x = static_cast<double>(src[i]);
            nlBuf[i]       = static_cast<float>(x + 0.25 * x * x + 0.15 * x * x * x);
        }
        writeWavFile(smpteNlFile, 48000.0, nlBuf);

        const auto nlImd = runCliArgs({"--mode", "imd",
                                       "--submode", "smpte",
                                       "--wav", smpteNlFile.getFullPathName().toStdString()});
        REQUIRE(nlImd.exitCode == 0);
        const json nlHw = json::parse(nlImd.stdoutStr).at("hw");
        REQUIRE(nlHw.at("totalImdPercent").get<double>() > 1.0);
    }

    // 3. Waveshaper (asymmetric tanh)
    constexpr double sr    = 48000.0;
    constexpr double twoPi = 6.28318530717958647692;
    {
        std::vector<float> wsBuf(48000, 0.0f);
        for (int i = 0; i < 48000; ++i)
        {
            const double t                = static_cast<double>(i) / sr;
            const double x                = 0.7 * std::sin(twoPi * 200.0 * t);
            wsBuf[static_cast<size_t>(i)] = static_cast<float>(std::tanh(2.5 * x + 0.35));
        }
        writeWavFile(wsFile, sr, wsBuf);

        const auto wsRes = runCliArgs({"--mode", "waveshaper",
                                       "--wav", wsFile.getFullPathName().toStdString(),
                                       "--nominal-hz", "200",
                                       "--include-curves"});
        REQUIRE(wsRes.exitCode == 0);
        const json wsHw = json::parse(wsRes.stdoutStr).at("hw");
        REQUIRE(wsHw.at("evenThdPercent").get<double>() > 1.0);
        REQUIRE(wsHw.at("curvePointsCount").get<size_t>() > 0);
        REQUIRE(wsHw.contains("transferCurveInput"));
    }

    // 4. Modulation (2.5 Hz AM tremolo on 1 kHz carrier)
    {
        std::vector<float> modBuf(96000, 0.0f);
        for (int i = 0; i < 96000; ++i)
        {
            const double t                 = static_cast<double>(i) / sr;
            const double env               = 0.55 + 0.35 * std::sin(twoPi * 2.5 * t);
            modBuf[static_cast<size_t>(i)] = static_cast<float>(env * std::sin(twoPi * 1000.0 * t));
        }
        writeWavFile(modFile, sr, modBuf);

        const auto modRes = runCliArgs({"--mode", "modulation",
                                        "--wav", modFile.getFullPathName().toStdString()});
        REQUIRE(modRes.exitCode == 0);
        const json modHw = json::parse(modRes.stdoutStr).at("hw");
        REQUIRE_THAT(modHw.at("rateHz").get<double>(), Catch::Matchers::WithinAbs(2.5, 0.5));
        REQUIRE(modHw.at("depthPercent").get<double>() > 20.0);
    }

    // 5. linear_check (clean -6.02 dB bypass vs smpte stimulus)
    {
        juce::AudioFormatManager fm;
        fm.registerBasicFormats();
        std::unique_ptr<juce::AudioFormatReader> rdr(fm.createReaderFor(smpteFile));
        REQUIRE(rdr != nullptr);
        juce::AudioBuffer<float> jb(1, static_cast<int>(rdr->lengthInSamples));
        rdr->read(&jb, 0, jb.getNumSamples(), 0, true, false);
        std::vector<float> linBuf(static_cast<size_t>(jb.getNumSamples()), 0.0f);
        for (int i = 0; i < jb.getNumSamples(); ++i)
            linBuf[static_cast<size_t>(i)] = 0.5f * jb.getReadPointer(0)[i];
        writeWavFile(linOutFile, sr, linBuf);

        const auto linRes = runCliArgs({"--mode", "linear_check",
                                        "--wav", linOutFile.getFullPathName().toStdString(),
                                        "--ref-wav", smpteFile.getFullPathName().toStdString()});
        REQUIRE(linRes.exitCode == 0);
        const json linHw = json::parse(linRes.stdoutStr).at("hw");
        REQUIRE(linHw.at("isLinearBypass") == true);
        REQUIRE_THAT(linHw.at("gainDb").get<double>(), Catch::Matchers::WithinAbs(-6.0206, 0.2));
    }

    // 6. contract validate
    {
        goodJson.replaceWithText("{\"hardwareId\":\"abd_test\",\"name\":\"Test Synth\",\"protocol\":\"midi_cc\",\"controls\":[{\"id\":\"cutoff\"}]}");
        badJson.replaceWithText("{\"name\":\"Missing ID\"}");

        const auto okRes = runCliArgs({"contract", "validate",
                                       "--contract", goodJson.getFullPathName().toStdString()});
        REQUIRE(okRes.exitCode == 0);
        REQUIRE(json::parse(okRes.stdoutStr).at("hw").at("valid") == true);

        const auto failRes = runCliArgs({"contract", "validate",
                                         "--contract", badJson.getFullPathName().toStdString()});
        REQUIRE(failRes.exitCode == 1);
        REQUIRE(json::parse(failRes.stdoutStr).at("hw").at("valid") == false);
    }
}

TEST_CASE("AudioLabCli HITO-CLI-03/04 slice 1: devices list and vst3 inspect/render validation", "[cli]")
{
    // 1. devices list
    {
        const auto devRes = runCliArgs({"devices", "list", "--format", "json"});
        REQUIRE(devRes.exitCode == 0);
        const json report = json::parse(devRes.stdoutStr);
        REQUIRE(report.at("mode") == "devices");
        const json hw = report.at("hw");
        REQUIRE(hw.at("valid") == true);
        REQUIRE(hw.at("audioDeviceTypes").is_array());
        REQUIRE(hw.at("midiInputs").is_array());
        REQUIRE(hw.at("midiOutputs").is_array());
        REQUIRE(hw.at("pairedInterfaces").is_array());
    }

    // 2. devices bad subcommand
    {
        const auto badDev = runCliArgs({"devices", "unknown"});
        REQUIRE(badDev.exitCode == 2);
    }

    // 3. vst3 inspect missing file -> exitCode 1 with error
    {
        const auto missRes = runCliArgs({"vst3", "inspect", "--plugin", "non_existent_plugin_12345.vst3"});
        REQUIRE(missRes.exitCode == 1);
        const json hw = json::parse(missRes.stdoutStr).at("hw");
        REQUIRE(hw.at("valid") == false);
        REQUIRE(hw.contains("error"));
    }

    // 4. vst3 render validation (bad param / missing out / missing plugin)
    {
        const auto badParam = runCliArgs({"vst3", "render", "--plugin", "a.vst3", "--param", "badformat", "--out", "o.wav"});
        REQUIRE(badParam.exitCode == 2);

        const auto missPlugin = runCliArgs({"vst3", "render", "--plugin", "non_existent_plugin_12345.vst3", "--out", "o.wav"});
        REQUIRE(missPlugin.exitCode == 1);
        const json hw = json::parse(missPlugin.stdoutStr).at("hw");
        REQUIRE(hw.at("valid") == false);
    }

    // 5. vst3 audit, compare --cand-vst3, and calibrate noise argument validation
    {
        const auto missAudit = runCliArgs({"vst3", "audit", "--plugin", "non_existent_plugin_12345.vst3"});
        REQUIRE(missAudit.exitCode == 1);
        REQUIRE(json::parse(missAudit.stdoutStr).at("hw").at("valid") == false);

        const auto noRefCmp = runCliArgs({"compare", "--cand-vst3", "a.vst3"});
        REQUIRE(noRefCmp.exitCode == 2);

        const auto badCal = runCliArgs({"calibrate", "unknown"});
        REQUIRE(badCal.exitCode == 2);

        const auto badInCh = runCliArgs({"calibrate", "noise", "--in-ch", "0"});
        REQUIRE(badInCh.exitCode == 2);
    }

    // 6. calibrate loopback & record/capture argument validation
    {
        const auto badCalLoop = runCliArgs({"calibrate", "loopback", "--device", "nonexistent_audio_dev_xyz"});
        REQUIRE(badCalLoop.exitCode == 1);
        REQUIRE(json::parse(badCalLoop.stdoutStr).at("hw").at("valid") == false);

        const auto recNoOut = runCliArgs({"record"});
        REQUIRE(recNoOut.exitCode == 1);
        REQUIRE(json::parse(recNoOut.stdoutStr).at("hw").at("valid") == false);

        const auto capBadMidiCh = runCliArgs({"capture", "--midi-ch", "99", "--out", "cap.wav"});
        REQUIRE(capBadMidiCh.exitCode == 2);

        const auto recBadMidiOut = runCliArgs({"record", "--midi-out", "nonexistent_midi_port_xyz", "--out", "cap.wav"});
        REQUIRE(recBadMidiOut.exitCode == 1);
        REQUIRE(json::parse(recBadMidiOut.stdoutStr).at("hw").at("valid") == false);

        const auto badCc = runCliArgs({"record", "--midi-cc", "badformat", "--out", "cap.wav"});
        REQUIRE(badCc.exitCode == 2);

        const auto badNrpn = runCliArgs({"record", "--midi-nrpn", "1:2", "--out", "cap.wav"});
        REQUIRE(badNrpn.exitCode == 2);

        const auto badCmpVst3 = runCliArgs({"compare", "--ref-vst3", "nonexistent_ref.vst3", "--cand-vst3", "nonexistent_cand.vst3"});
        REQUIRE(badCmpVst3.exitCode == 1);

        const auto badCamp = runCliArgs({"capture-campaign", "--recipe", "nonexistent_recipe.json", "--out-dir", "out_camp"});
        REQUIRE(badCamp.exitCode == 1);
        REQUIRE(json::parse(badCamp.stdoutStr).at("hw").at("valid") == false);
    }
}

TEST_CASE("AudioLabCli HITO-MCP-01: JSON-RPC 2.0 MCP server over stdio streams", "[cli]")
{
    std::istringstream in(
        "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"initialize\",\"params\":{}}\n"
        "{\"jsonrpc\":\"2.0\",\"method\":\"notifications/initialized\"}\n"
        "{\"jsonrpc\":\"2.0\",\"id\":2,\"method\":\"tools/list\"}\n"
        "{\"jsonrpc\":\"2.0\",\"id\":3,\"method\":\"resources/list\"}\n"
        "{\"jsonrpc\":\"2.0\",\"id\":4,\"method\":\"resources/read\",\"params\":{\"uri\":\"abdaudiolab://docs/capture-methodology\"}}\n"
        "{\"jsonrpc\":\"2.0\",\"id\":5,\"method\":\"tools/call\",\"params\":{\"name\":\"audiolab_fit_knob_law\",\"arguments\":{\"points\":[{\"knob\":0.0,\"value\":0.0},{\"knob\":0.5,\"value\":0.5},{\"knob\":1.0,\"value\":1.0}]}}}\n"
        "{\"jsonrpc\":\"2.0\",\"id\":6,\"method\":\"tools/call\",\"params\":{\"name\":\"audiolab_capture_hardware\",\"arguments\":{\"action\":\"calibrate_noise\"}}}\n"
        "{\"jsonrpc\":\"2.0\",\"id\":7,\"method\":\"unknown/method\"}\n");
    std::ostringstream out, err;
    const int rc = abdaudiolab::cli::runAudioLabMcpLoop(in, out, err);
    REQUIRE(rc == 0);

    std::istringstream respStream(out.str());
    std::vector<json> responses;
    std::string line;
    while (std::getline(respStream, line))
    {
        if (!line.empty())
            responses.push_back(json::parse(line));
    }

    // Notification (no id) produces no response -> 7 responses total
    REQUIRE(responses.size() == 7);
    REQUIRE(responses[0].at("id") == 1);
    REQUIRE(responses[0].at("result").at("serverInfo").at("name") == "abdaudiolab-mcp");

    REQUIRE(responses[1].at("id") == 2);
    REQUIRE(responses[1].at("result").at("tools").size() == 15);

    REQUIRE(responses[2].at("id") == 3);
    REQUIRE(responses[2].at("result").at("resources").size() == 3);

    REQUIRE(responses[3].at("id") == 4);
    REQUIRE(responses[3].at("result").at("contents")[0].at("mimeType") == "text/markdown");

    REQUIRE(responses[4].at("id") == 5);
    REQUIRE(responses[4].at("result").at("isError") == false);
    REQUIRE(responses[4].at("result").at("structuredContent").at("hw").at("bestFamily") == "linear");

    REQUIRE(responses[5].at("id") == 6);
    REQUIRE(responses[5].at("result").at("isError") == true);

    REQUIRE(responses[6].at("id") == 7);
    REQUIRE(responses[6].at("error").at("code") == -32601);
}

TEST_CASE("AudioLabCli non-MIDI hardware trigger validation, MCP schema and abd.measurement-recipe campaign", "[cli]")
{
    SECTION("Rejects out-of-range --trigger-threshold-db and --trigger-timeout-sec with exit code 2")
    {
        const char* argvThresh[] = {
            "ABDAudioLab_Cli", "record", "--out", "dummy.wav", "--trigger-threshold-db", "2.0"};
        std::ostringstream out1, err1;
        REQUIRE(abdaudiolab::cli::runAudioLabCli(6, argvThresh, out1, err1) == 2);
        REQUIRE(err1.str().find("trigger-threshold-db") != std::string::npos);

        const char* argvTimeout[] = {
            "ABDAudioLab_Cli", "record", "--out", "dummy.wav", "--trigger-timeout-sec", "0.1"};
        std::ostringstream out2, err2;
        REQUIRE(abdaudiolab::cli::runAudioLabCli(6, argvTimeout, out2, err2) == 2);
        REQUIRE(err2.str().find("trigger-timeout-sec") != std::string::npos);
    }

    SECTION("MCP audiolab_capture_hardware exposes waitForSignal, triggerThresholdDb, triggerTimeoutSec, stimulus and contract")
    {
        const std::string req = R"({"jsonrpc":"2.0","id":99,"method":"tools/list"})";
        const auto resp       = nlohmann::json::parse(abdaudiolab::cli::dispatchMcpJsonRpcLine(req));
        const auto& tools     = resp.at("result").at("tools");

        bool foundCapture = false;
        for (const auto& t : tools)
        {
            if (t.value("name", "") == "audiolab_capture_hardware")
            {
                foundCapture      = true;
                const auto& props = t.at("inputSchema").at("properties");
                REQUIRE(props.contains("waitForSignal"));
                REQUIRE(props.contains("triggerThresholdDb"));
                REQUIRE(props.contains("triggerTimeoutSec"));
                REQUIRE(props.contains("stimulus"));
                REQUIRE(props.contains("contract"));
                break;
            }
        }
        REQUIRE(foundCapture);
    }

    SECTION("capture-campaign normalizes abd.measurement-recipe points into takes")
    {
        const auto tmpDir = juce::File::getSpecialLocation(juce::File::tempDirectory).getChildFile("abd_cli_recipe_test");
        tmpDir.createDirectory();
        const auto recipeFile = tmpDir.getChildFile("manual_recipe.json");
        const auto outDir     = tmpDir.getChildFile("captures");

        const nlohmann::json recipe = {
            {"schemaVersion", "1.0"},
            {"kind", "abd.measurement-recipe"},
            {"recipeId", "org.abd.test.manual"},
            {"targetConstraints", {{"targetKinds", {"ModularDut"}}, {"requiredCapabilities", {"AudioInput"}}}},
            {"measurement", {{"points", {{{"parameter", "dut.dist"}, {"normalizedValue", 0.0}}, {{"parameter", "dut.dist"}, {"normalizedValue", 0.5}}, {{"parameter", "dut.dist"}, {"normalizedValue", 1.0}}}}}}};
        recipeFile.replaceWithText(recipe.dump(2));

        const std::string rPath = recipeFile.getFullPathName().toStdString();
        const std::string oPath = outDir.getFullPathName().toStdString();
        const auto res          = runCliArgs({"capture-campaign",
                                              "--recipe", rPath,
                                              "--out-dir", oPath,
                                              "--device", "__nonexistent_audio_device__",
                                              "--format", "json"});
        REQUIRE(res.exitCode == 1); // Fails at audio device open, NOT at recipe schema!
        const auto report = nlohmann::json::parse(res.stdoutStr);
        REQUIRE(report.at("mode") == "capture-campaign");
        REQUIRE(report.at("hw").at("takeCount") == 3);
        REQUIRE(report.at("hw").at("takes")[0].at("manualInstruction").get<std::string>().find("0%") != std::string::npos);
        REQUIRE(report.at("hw").at("takes")[2].at("manualInstruction").get<std::string>().find("100%") != std::string::npos);

        tmpDir.deleteRecursively();
    }
}
