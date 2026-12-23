#pragma once

#include <iosfwd>
#include <string>

namespace abdaudiolab::cli
{

/**
 * @brief Executes the ABDAudioLab CLI pipeline using explicit output/error streams.
 *
 * Exit codes:
 *   0 = success (all checks/analyses completed without errors, or --allow-partial enabled)
 *   1 = runtime / I/O / metrological error
 *   2 = invalid CLI syntax, missing argument values, or out-of-range parameters
 */
int runAudioLabCli(int argc, const char* const* argv, std::ostream& outStream, std::ostream& errStream);

/**
 * @brief Dispatches a single JSON-RPC 2.0 MCP request line in-memory (empty string for notifications).
 */
std::string dispatchMcpJsonRpcLine(const std::string& jsonRpcLine);

/**
 * @brief Runs the native JSON-RPC 2.0 MCP server loop over explicit streams (stdio).
 */
int runAudioLabMcpLoop(std::istream& inStream, std::ostream& outStream, std::ostream& errStream);

} // namespace abdaudiolab::cli
