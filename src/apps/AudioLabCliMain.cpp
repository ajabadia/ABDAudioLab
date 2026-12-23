#if !defined(ABDAUDIOLAB_NO_JUCE) && __has_include(<juce_events/juce_events.h>)
#include <juce_events/juce_events.h>
#define ABDAUDIOLAB_CLI_HAS_JUCE 1
#else
#define ABDAUDIOLAB_CLI_HAS_JUCE 0
#endif

#include "cli/AudioLabCliRunner.h"

#include <iostream>

int main(int argc, char* argv[])
{
#if ABDAUDIOLAB_CLI_HAS_JUCE
    juce::ScopedJuceInitialiser_GUI juceInit;
#endif
    return abdaudiolab::cli::runAudioLabCli(argc, argv, std::cout, std::cerr);
}
