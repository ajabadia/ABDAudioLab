#pragma once

#include <cstdint>
#include <deque>
#include <juce_core/juce_core.h>
#include <mutex>
#include <string>
#include <vector>

namespace abdaudiolab::core
{

/**
 * @brief Registro estructurado de un evento significativo de la sesión.
 */
struct SessionLogEntry
{
    uint64_t seq{0};
    std::string timestampUtc;
    int stage{1};
    std::string severity; // "info" | "success" | "warn" | "error"
    std::string code;     // Ej: "AUDIO_DEVICE_READY", "CALIB_LATENCY_DONE", "PREFLIGHT_OK"
    std::string summary;
    std::string metricsJson;
};

/**
 * @brief Buffer circular thread-safe en memoria (capacidad 256) de eventos de la sesión.
 *
 * IMPORTANTE:
 * Este buffer está protegido por std::mutex y está diseñado EXCLUSIVAMENTE para
 * los hilos de control, GUI e IPC. PROHIBIDO llamar a addEntry() desde el hilo
 * de audio de tiempo real (audioDeviceIOCallbackWithContext).
 */
class SessionEventLog
{
public:
    static constexpr size_t kMaxCapacity = 256;

    SessionEventLog()  = default;
    ~SessionEventLog() = default;

    // No copiable
    SessionEventLog(const SessionEventLog&)            = delete;
    SessionEventLog& operator=(const SessionEventLog&) = delete;

    /**
     * @brief Registra un nuevo evento. Se le asigna un número de secuencia monótono.
     */
    uint64_t addEntry(int stage,
                      const std::string& severity,
                      const std::string& code,
                      const std::string& summary,
                      const std::string& metricsJson = "{}");

    /**
     * @brief Obtiene todas las entradas con secuencia estrictamente mayor que lastSeq.
     */
    [[nodiscard]] std::vector<SessionLogEntry> getEntriesSince(uint64_t lastSeq) const;

    /**
     * @brief Obtiene la última secuencia emitida.
     */
    [[nodiscard]] uint64_t getLatestSeq() const noexcept;

    /**
     * @brief Retorna el número de eventos almacenados actualmente.
     */
    [[nodiscard]] size_t size() const;

    /**
     * @brief Limpia el historial de eventos (reinicia la secuencia a 0).
     */
    void clear();

private:
    mutable std::mutex mutex_;
    std::deque<SessionLogEntry> entries_;
    uint64_t nextSeq_{1};
};

} // namespace abdaudiolab::core
