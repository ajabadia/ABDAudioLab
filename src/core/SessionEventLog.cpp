#include "SessionEventLog.h"

namespace abdaudiolab::core
{

uint64_t SessionEventLog::addEntry(int stage,
                                   const std::string& severity,
                                   const std::string& code,
                                   const std::string& summary,
                                   const std::string& metricsJson)
{
    std::lock_guard<std::mutex> lock(mutex_);

    SessionLogEntry entry;
    entry.seq          = nextSeq_++;
    entry.timestampUtc = juce::Time::getCurrentTime().toISO8601(true).toStdString();
    entry.stage        = juce::jlimit(1, 5, stage);
    entry.severity     = severity.empty() ? "info" : severity;
    entry.code         = code;
    entry.summary      = summary;
    entry.metricsJson  = metricsJson.empty() ? "{}" : metricsJson;

    if (entries_.size() >= kMaxCapacity)
    {
        entries_.pop_front();
    }

    entries_.push_back(entry);
    return entry.seq;
}

std::vector<SessionLogEntry> SessionEventLog::getEntriesSince(uint64_t lastSeq) const
{
    std::lock_guard<std::mutex> lock(mutex_);
    std::vector<SessionLogEntry> result;

    for (const auto& e : entries_)
    {
        if (e.seq > lastSeq)
        {
            result.push_back(e);
        }
    }

    return result;
}

uint64_t SessionEventLog::getLatestSeq() const noexcept
{
    std::lock_guard<std::mutex> lock(mutex_);
    return nextSeq_ > 1 ? (nextSeq_ - 1) : 0;
}

size_t SessionEventLog::size() const
{
    std::lock_guard<std::mutex> lock(mutex_);
    return entries_.size();
}

void SessionEventLog::clear()
{
    std::lock_guard<std::mutex> lock(mutex_);
    entries_.clear();
}

} // namespace abdaudiolab::core
