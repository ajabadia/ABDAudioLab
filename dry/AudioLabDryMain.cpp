#include <choc/gui/choc_DesktopWindow.h>
#include <choc/gui/choc_MessageLoop.h>
#include <choc/gui/choc_WebView.h>
#include <choc/text/choc_JSON.h>
#include <nlohmann/json.hpp>

#include "AudioLabDryCliHelpers.h"

#include <filesystem>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

#ifdef _WIN32
#include <commdlg.h>
#include <windows.h>
#endif

using namespace abdaudiolab_dry;

#ifdef _WIN32
int WINAPI WinMain(HINSTANCE, HINSTANCE, LPSTR, int)
#else
int main()
#endif
{
    choc::ui::setWindowsDPIAwareness();

    choc::ui::DesktopWindow window({80, 60, 1280, 820});
    window.setWindowTitle("ABDAudioLab (Dry)");
    window.setResizable(true);
    window.setMinimumSize(800, 560);
    window.windowClosed = [] {
        choc::messageloop::stop();
    };

    const std::filesystem::path distDir(ABDAUDIOLAB_WEBUI_DIST_DIR);

    choc::ui::WebView::Options opts;
    opts.enableDebugInspector = true;
    opts.fetchResource        = [distDir](const std::string& path) -> std::optional<choc::ui::WebView::Options::Resource> {
        std::string rel = path;
        if (rel.empty() || rel == "/")
            rel = "index.html";
        else if (rel.front() == '/')
            rel.erase(rel.begin());

        const auto qPos = rel.find('?');
        if (qPos != std::string::npos)
            rel.resize(qPos);

        const std::filesystem::path fullPath = distDir / std::filesystem::u8path(rel);
        std::ifstream ifs(fullPath, std::ios::binary);
        if (!ifs)
            return std::nullopt;

        std::string bytes((std::istreambuf_iterator<char>(ifs)), std::istreambuf_iterator<char>());
        return choc::ui::WebView::Options::Resource(bytes, getMimeType(fullPath));
    };

    choc::ui::WebView webview(opts);

    // Inject window.__JUCE__.backend compatibility shim for WebUI/dist
    webview.addInitScript(R"(
        (function() {
            const listeners = {};
            window.__abdDispatchEvent = function(name, payload) {
                const list = listeners[name] || [];
                for (const fn of list) {
                    try { fn(payload); } catch (e) { console.error(e); }
                }
            };
            window.__JUCE__ = window.__JUCE__ || {
                backend: {
                    emitEvent: function(name, payload) {
                        if (window.__abdEmitEvent) {
                            window.__abdEmitEvent({ name: name, payload: payload || {} });
                        }
                    },
                    addEventListener: function(name, fn) {
                        listeners[name] = listeners[name] || [];
                        listeners[name].push(fn);
                        return function() {
                            listeners[name] = (listeners[name] || []).filter(f => f !== fn);
                        };
                    }
                }
            };
        })();
    )");

    webview.bind("abdRunCli", [](const choc::value::ValueView& args) -> choc::value::Value {
        if (!args.isArray() || args.size() == 0 || !args[0].isObject())
            return choc::value::createString(R"({"valid":false,"error":"Invalid arguments"})");
        const auto rawArgs = args[0].hasObjectMember("args") ? args[0]["args"].getWithDefault<std::string>("") : "";
        return choc::value::createString(runCliCaptureJson(rawArgs));
    });

    webview.bind("__abdEmitEvent", [&webview](const choc::value::ValueView& args) -> choc::value::Value {
        if (!args.isArray() || args.size() == 0 || !args[0].isObject())
            return {};
        const auto obj    = args[0];
        const auto evName = obj.hasObjectMember("name") ? obj["name"].getWithDefault<std::string>("") : "";
        if (evName == "nativeEvent" && obj.hasObjectMember("payload") && obj["payload"].isObject())
        {
            const auto payload = obj["payload"];
            const auto action  = payload.hasObjectMember("action") ? payload["action"].getWithDefault<std::string>("") : "";
            if (action == "devicesList")
            {
                const std::string res = runCliCaptureJson("devices list");
                webview.evaluateJavascript("window.__abdDispatchEvent('devicesListResult', " + res + ");");
            }
            else if (action == "calibrateNoise")
            {
                const std::string res = runCliCaptureJson("calibrate noise --dur-sec 0.5");
                webview.evaluateJavascript("window.__abdDispatchEvent('calibrateNoiseResult', " + res + ");");
            }
            else if (action == "calibrateLoopback")
            {
                const std::string res = runCliCaptureJson("calibrate loopback");
                webview.evaluateJavascript("window.__abdDispatchEvent('calibrateLoopbackResult', " + res + ");");
            }
            else if (action == "mcpJsonRpc")
            {
                const auto pJson = nlohmann::json::parse(choc::json::toString(payload), nullptr, false);
                nlohmann::json req;
                if (pJson.contains("jsonRpc") && pJson["jsonRpc"].is_string())
                {
                    const std::string resp = runCliMcpJsonRpc(pJson["jsonRpc"].get<std::string>());
                    webview.evaluateJavascript("window.__abdDispatchEvent('mcpJsonRpcResponse', " + resp + ");");
                }
                else
                {
                    if (pJson.contains("request") && pJson["request"].is_object())
                    {
                        req = pJson["request"];
                    }
                    else
                    {
                        req = {
                            {"jsonrpc", "2.0"},
                            {"id", pJson.contains("id") ? pJson["id"] : nlohmann::json(1)},
                            {"method", pJson.value("method", std::string())}};
                        if (pJson.contains("params"))
                            req["params"] = pJson["params"];
                    }
                    const std::string resp = runCliMcpJsonRpc(req.dump());
                    webview.evaluateJavascript("window.__abdDispatchEvent('mcpJsonRpcResponse', " + resp + ");");
                }
            }
            else if (action == "runMetrologicalStageDiff")
            {
                const auto pJson     = nlohmann::json::parse(choc::json::toString(payload), nullptr, false);
                const std::string wp = pJson.value("wavPath", std::string());
                const std::string rp = pJson.value("refWavPath", std::string());
                const std::string ep = pJson.value("exportWetPath", std::string());
                const double maxLag  = pJson.value("maxLagMs", 10.0);
                std::string cmd      = "--mode stage_diff --wav " + quoteCliArg(wp) + " --ref-wav " + quoteCliArg(rp) + " --max-lag-ms " + std::to_string(maxLag);
                if (!ep.empty())
                    cmd += " --export-wet " + quoteCliArg(ep);
                const auto raw  = nlohmann::json::parse(runCliCaptureJson(cmd), nullptr, false);
                const auto data = (raw.is_object() && raw.contains("hw")) ? raw["hw"] : raw;
                webview.evaluateJavascript("window.__abdDispatchEvent('metrologicalStageDiffComplete', " + data.dump() + ");");
            }
            else if (action == "runMetrologicalKnobLaw")
            {
                const auto pJson   = nlohmann::json::parse(choc::json::toString(payload), nullptr, false);
                nlohmann::json req = {
                    {"jsonrpc", "2.0"},
                    {"id", 1},
                    {"method", "tools/call"},
                    {"params", {{"name", "audiolab_fit_knob_law"}, {"arguments", {{"points", pJson.value("points", nlohmann::json::array())}}}}}};
                const auto resp    = nlohmann::json::parse(runCliMcpJsonRpc(req.dump()), nullptr, false);
                nlohmann::json out = {{"valid", false}, {"error", "Knob law fit failed"}};
                if (resp.is_object() && resp.contains("result") && resp["result"].contains("structuredContent"))
                {
                    const auto& sc = resp["result"]["structuredContent"];
                    out            = sc.contains("hw") ? sc["hw"] : sc;
                }
                webview.evaluateJavascript("window.__abdDispatchEvent('metrologicalKnobLawComplete', " + out.dump() + ");");
            }
            else if (action == "newSession")
            {
                webview.evaluateJavascript("window.__abdDispatchEvent('sessionReset', {});");
            }
            else if (action == "loadPluginFromFile")
            {
#ifdef _WIN32
                wchar_t fileBuf[MAX_PATH] = {};
                OPENFILENAMEW ofn{};
                ofn.lStructSize = sizeof(ofn);
                ofn.lpstrFilter = L"VST3 Plugins (*.vst3)\0*.vst3\0All Files (*.*)\0*.*\0";
                ofn.lpstrFile   = fileBuf;
                ofn.nMaxFile    = MAX_PATH;
                ofn.Flags       = OFN_FILEMUSTEXIST | OFN_PATHMUSTEXIST;
                if (GetOpenFileNameW(&ofn))
                {
                    const std::string p   = std::filesystem::path(fileBuf).string();
                    const std::string res = runCliCaptureJson("vst3 inspect --plugin \"" + p + "\"");
                    webview.evaluateJavascript("window.__abdDispatchEvent('pluginLoaded', " + res + ");");
                }
#endif
            }
            else if (action == "loadSession")
            {
#ifdef _WIN32
                wchar_t fileBuf[MAX_PATH] = {};
                OPENFILENAMEW ofn{};
                ofn.lStructSize = sizeof(ofn);
                ofn.lpstrFilter = L"AudioLab Session (*.json)\0*.json\0All Files (*.*)\0*.*\0";
                ofn.lpstrFile   = fileBuf;
                ofn.nMaxFile    = MAX_PATH;
                ofn.Flags       = OFN_FILEMUSTEXIST | OFN_PATHMUSTEXIST;
                if (GetOpenFileNameW(&ofn))
                {
                    std::ifstream ifs(fileBuf, std::ios::binary);
                    if (ifs)
                    {
                        std::string content((std::istreambuf_iterator<char>(ifs)), std::istreambuf_iterator<char>());
                        webview.evaluateJavascript("window.__abdDispatchEvent('sessionLoaded', " + content + ");");
                    }
                }
#endif
            }
            else if (action == "saveSessionAs" || action == "saveSession")
            {
#ifdef _WIN32
                wchar_t fileBuf[MAX_PATH] = L"session.json";
                OPENFILENAMEW ofn{};
                ofn.lStructSize = sizeof(ofn);
                ofn.lpstrFilter = L"AudioLab Session (*.json)\0*.json\0All Files (*.*)\0*.*\0";
                ofn.lpstrFile   = fileBuf;
                ofn.nMaxFile    = MAX_PATH;
                ofn.Flags       = OFN_OVERWRITEPROMPT;
                if (GetSaveFileNameW(&ofn))
                {
                    const std::string p = nlohmann::json(std::filesystem::path(fileBuf).string()).dump();
                    webview.evaluateJavascript("window.__abdDispatchEvent('sessionSaved', { path: " + p + " });");
                }
#endif
            }
        }
        return {};
    });

    webview.navigate({});
    window.setContent(webview.getViewHandle());
    window.toFront();

    choc::messageloop::run();
    return 0;
}
