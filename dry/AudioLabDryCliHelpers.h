#pragma once

#include <filesystem>
#include <string>

#ifdef _WIN32
#include <windows.h>
#endif

namespace abdaudiolab_dry
{

inline std::string getMimeType(const std::filesystem::path& p)
{
    const auto ext = p.extension().string();
    if (ext == ".html" || ext == ".htm") return "text/html; charset=utf-8";
    if (ext == ".js" || ext == ".mjs") return "application/javascript; charset=utf-8";
    if (ext == ".css") return "text/css; charset=utf-8";
    if (ext == ".json") return "application/json; charset=utf-8";
    if (ext == ".svg") return "image/svg+xml";
    if (ext == ".png") return "image/png";
    if (ext == ".jpg" || ext == ".jpeg") return "image/jpeg";
    if (ext == ".woff2") return "font/woff2";
    return "application/octet-stream";
}

inline std::filesystem::path cliExePath()
{
#ifdef _WIN32
    wchar_t exeBuf[MAX_PATH] = {};
    GetModuleFileNameW(nullptr, exeBuf, MAX_PATH);
    return std::filesystem::path(exeBuf).parent_path() / "ABDAudioLab_Cli.exe";
#else
    return "ABDAudioLab_Cli";
#endif
}

inline std::string quoteCliArg(const std::string& s)
{
    std::string out = "\"";
    for (char c : s)
    {
        if (c == '"')
            out += "\\\"";
        else
            out += c;
    }
    out += '"';
    return out;
}

inline std::string runCliCaptureJson(const std::string& args)
{
#ifdef _WIN32
    std::string cmd = "\"" + cliExePath().string() + "\" " + args + " --format json";

    FILE* pipe = _popen(cmd.c_str(), "r");
    if (!pipe)
        return R"({"valid":false,"error":"Failed to launch ABDAudioLab_Cli.exe"})";

    std::string result;
    char buffer[4096];
    while (fgets(buffer, sizeof(buffer), pipe) != nullptr)
        result += buffer;
    _pclose(pipe);
    return result.empty() ? R"({"valid":false,"error":"Empty output from ABDAudioLab_Cli.exe"})" : result;
#else
    (void)args;
    return R"({"valid":false,"error":"Not implemented on this OS"})";
#endif
}

inline std::string runCliMcpJsonRpc(const std::string& jsonRpcLine)
{
#ifdef _WIN32
    SECURITY_ATTRIBUTES sa{};
    sa.nLength        = sizeof(sa);
    sa.bInheritHandle = TRUE;

    HANDLE hStdinRead = nullptr, hStdinWrite = nullptr;
    HANDLE hStdoutRead = nullptr, hStdoutWrite = nullptr;
    if (!CreatePipe(&hStdinRead, &hStdinWrite, &sa, 0) || !CreatePipe(&hStdoutRead, &hStdoutWrite, &sa, 0))
        return R"({"jsonrpc":"2.0","id":null,"error":{"code":-32603,"message":"CreatePipe failed"}})";

    SetHandleInformation(hStdinWrite, HANDLE_FLAG_INHERIT, 0);
    SetHandleInformation(hStdoutRead, HANDLE_FLAG_INHERIT, 0);

    STARTUPINFOW si{};
    si.cb         = sizeof(si);
    si.dwFlags    = STARTF_USESTDHANDLES;
    si.hStdInput  = hStdinRead;
    si.hStdOutput = hStdoutWrite;
    si.hStdError  = hStdoutWrite;

    std::wstring cmdLine = L"\"" + cliExePath().wstring() + L"\" --mcp";
    PROCESS_INFORMATION pi{};
    const BOOL ok = CreateProcessW(
        nullptr, cmdLine.data(), nullptr, nullptr, TRUE, CREATE_NO_WINDOW, nullptr, nullptr, &si, &pi);

    CloseHandle(hStdinRead);
    CloseHandle(hStdoutWrite);

    if (!ok)
    {
        CloseHandle(hStdinWrite);
        CloseHandle(hStdoutRead);
        return R"({"jsonrpc":"2.0","id":null,"error":{"code":-32603,"message":"Failed to launch ABDAudioLab_Cli.exe --mcp"}})";
    }

    const std::string payload = jsonRpcLine + "\n";
    DWORD written             = 0;
    WriteFile(hStdinWrite, payload.data(), static_cast<DWORD>(payload.size()), &written, nullptr);
    CloseHandle(hStdinWrite);

    std::string out;
    char buf[4096];
    DWORD bytesRead = 0;
    while (ReadFile(hStdoutRead, buf, sizeof(buf), &bytesRead, nullptr) && bytesRead > 0)
        out.append(buf, bytesRead);
    CloseHandle(hStdoutRead);

    WaitForSingleObject(pi.hProcess, 30000);
    CloseHandle(pi.hProcess);
    CloseHandle(pi.hThread);

    while (!out.empty() && (out.back() == '\n' || out.back() == '\r'))
        out.pop_back();
    const auto lastNl = out.rfind('\n');
    if (lastNl != std::string::npos)
        out = out.substr(lastNl + 1);
    return out.empty() ? R"({"jsonrpc":"2.0","id":null,"error":{"code":-32603,"message":"Empty MCP response"}})" : out;
#else
    (void)jsonRpcLine;
    return R"({"jsonrpc":"2.0","id":null,"error":{"code":-32603,"message":"Not implemented on this OS"}})";
#endif
}

} // namespace abdaudiolab_dry
