#include "../core/SessionEventLog.h"
#include <catch2/catch_test_macros.hpp>

using namespace abdaudiolab::core;

TEST_CASE("SessionEventLog monotonic sequence and capacity limits", "[SessionEventLog]")
{
    SessionEventLog log;
    REQUIRE(log.size() == 0);
    REQUIRE(log.getLatestSeq() == 0);

    const auto s1 = log.addEntry(1, "info", "INIT", "Sesión iniciada");
    REQUIRE(s1 == 1);
    REQUIRE(log.getLatestSeq() == 1);
    REQUIRE(log.size() == 1);

    const auto s2 = log.addEntry(2, "success", "CALIB_OK", "Calibración loopback finalizada", "{\"latencyMs\": 4.2}");
    REQUIRE(s2 == 2);
    REQUIRE(log.getLatestSeq() == 2);

    auto delta = log.getEntriesSince(0);
    REQUIRE(delta.size() == 2);
    REQUIRE(delta[0].code == "INIT");
    REQUIRE(delta[1].code == "CALIB_OK");

    auto partial = log.getEntriesSince(1);
    REQUIRE(partial.size() == 1);
    REQUIRE(partial[0].seq == 2);
    REQUIRE(partial[0].code == "CALIB_OK");

    // Overflow test (kMaxCapacity = 256)
    for (int i = 0; i < 300; ++i)
    {
        log.addEntry(4, "info", "TRIAL", "Punto medido");
    }

    REQUIRE(log.size() == SessionEventLog::kMaxCapacity);
    REQUIRE(log.getLatestSeq() == 302);

    log.clear();
    REQUIRE(log.size() == 0);
}
