#pragma once

#include "../BuildVersion.h"
#include <AutoUpdater/AutoUpdaterConfig.h>
#include <juce_core/juce_core.h>

namespace abdaudiolab::config
{

/**
 * @brief Returns the default configuration for the ABDShared AutoUpdater.
 */
inline ABDShared::AutoUpdaterConfig getAutoUpdaterConfig()
{
    ABDShared::AutoUpdaterConfig cfg;
    cfg.currentVersion     = version::kAppVersion;
    cfg.repoOwner          = "ajabadia";
    cfg.repoName           = "ABDAudioLab";
    cfg.appName            = "ABDAudioLab";
    cfg.userAgent          = std::string("ABDAudioLab-AutoUpdater/") + version::kAppVersion;
    cfg.checkIntervalHours = 24;
    cfg.checkOnStartup     = true;
    cfg.allowPrerelease    = false;

    cfg.assetNames.windows = "ABDAudioLab_Setup_x64.exe";
    cfg.assetNames.macos   = "ABDAudioLab_macos_universal.dmg";
    cfg.assetNames.linux   = "ABDAudioLab_linux_x86_64.AppImage";

    cfg.logCallback = [](const std::string& msg) {
        juce::Logger::writeToLog(juce::String("[AutoUpdater] ") + msg);
    };

    return cfg;
}

} // namespace abdaudiolab::config
