cmake_minimum_required(VERSION 3.22)
cmake_policy(SET CMP0091 NEW)
if(MSVC)
    set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
endif()

project(ABDAudioLab_Dry VERSION 2.1.0 LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

if(MSVC)
    set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
    foreach(_flag_var CMAKE_CXX_FLAGS CMAKE_CXX_FLAGS_DEBUG CMAKE_CXX_FLAGS_RELEASE CMAKE_CXX_FLAGS_RELWITHDEBINFO CMAKE_CXX_FLAGS_MINSIZEREL CMAKE_C_FLAGS CMAKE_C_FLAGS_DEBUG CMAKE_C_FLAGS_RELEASE CMAKE_C_FLAGS_RELWITHDEBINFO CMAKE_C_FLAGS_MINSIZEREL)
        if(DEFINED ${_flag_var})
            string(REPLACE "/MDd" "/MTd" ${_flag_var} "${${_flag_var}}")
            string(REPLACE "/MD" "/MT" ${_flag_var} "${${_flag_var}}")
        endif()
    endforeach()
endif()

set(LAB_ROOT "${CMAKE_CURRENT_LIST_DIR}/..")

# 1. ABDShared (100% JUCE-free modules + CHOC + miniaudio + libremidi)
set(ABDSHARED_BUILD_AUTOUPDATER OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_HARDWAREDRIVERS OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_BANKMANAGER OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_AUDIOCOMPARATOR OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_PLUGINWRAPPER ON CACHE BOOL "" FORCE)

add_subdirectory("${CMAKE_CURRENT_LIST_DIR}/../../ABDShared/Code" "${CMAKE_BINARY_DIR}/ABDShared_build")

# 2. nlohmann_json (offline from cached _deps if available)
if(EXISTS "${LAB_ROOT}/build/_deps/nlohmann_json-src/CMakeLists.txt")
    set(JSON_BuildTests OFF CACHE INTERNAL "")
    add_subdirectory("${LAB_ROOT}/build/_deps/nlohmann_json-src" "${CMAKE_BINARY_DIR}/nlohmann_json_build" EXCLUDE_FROM_ALL)
else()
    include(FetchContent)
    FetchContent_Declare(
        nlohmann_json
        GIT_REPOSITORY https://github.com/nlohmann/json.git
        GIT_TAG v3.11.3
    )
    FetchContent_MakeAvailable(nlohmann_json)
endif()

# 2b. VST3 SDK include path (for JUCE-free VST3 hosting in ABDAudioLab_Cli)
set(VST3_SDK_ROOT "${CMAKE_CURRENT_LIST_DIR}/../../ABDShared/SDKs/vst3sdk")

# 3. Pista A: MetrologicalCore 100% JUCE-free
add_library(ABDAudioLab_MetrologicalCore STATIC
    "${LAB_ROOT}/src/audio/LabStimulusGenerator.cpp"
    "${LAB_ROOT}/src/math/FarinaDeconvolver.cpp"
    "${LAB_ROOT}/src/math/LabEnvelopeCurveAnalyzer.cpp"
    "${LAB_ROOT}/src/math/WienerHammersteinFitter.cpp"
    "${LAB_ROOT}/src/math/LabAnalyticEngine.cpp"
    "${LAB_ROOT}/src/math/IntermodulationAnalyzer.cpp"
    "${LAB_ROOT}/src/math/PreflightPingProbe.cpp"
    "${LAB_ROOT}/src/math/analytics/FilterAnalytics.cpp"
    "${LAB_ROOT}/src/math/analytics/EnvelopeAnalytics.cpp"
    "${LAB_ROOT}/src/math/analytics/DynamicsAnalytics.cpp"
    "${LAB_ROOT}/src/math/analytics/ModulationAnalytics.cpp"
    "${LAB_ROOT}/src/math/analytics/SpectralEnvelopeAnalyzer.cpp"
    "${LAB_ROOT}/src/math/analytics/GlideTrackingAnalyzer.cpp"
    "${LAB_ROOT}/src/measurement/ComplexEnvelopeAnalyzer.cpp"
    "${LAB_ROOT}/src/synth/SynthPitchEstimator.cpp"
    "${LAB_ROOT}/src/synth/SynthEnvelopeAnalyzer.cpp"
)

target_include_directories(ABDAudioLab_MetrologicalCore PUBLIC
    "${LAB_ROOT}/src"
    "${CMAKE_CURRENT_LIST_DIR}/../../ABDShared/Code"
    "${CMAKE_CURRENT_LIST_DIR}/../../ABDShared/SDKs/choc"
    "${CMAKE_CURRENT_LIST_DIR}/../../ABDShared/SDKs/miniaudio"
)

target_compile_definitions(ABDAudioLab_MetrologicalCore PUBLIC
    ABDAUDIOLAB_NO_JUCE=1
    _CRT_SECURE_NO_WARNINGS
    NOMINMAX
)

target_link_libraries(ABDAudioLab_MetrologicalCore PUBLIC
    ABDShared::DspCore
    nlohmann_json::nlohmann_json
)

# 4. ABDAudioLab_Cli (CLI + MCP Server, 100% JUCE-free)
set(VST3_HOSTING_SRCS
    "${VST3_SDK_ROOT}/public.sdk/source/vst/hosting/module.cpp"
    "${VST3_SDK_ROOT}/public.sdk/source/vst/hosting/plugprovider.cpp"
    "${VST3_SDK_ROOT}/public.sdk/source/vst/hosting/hostclasses.cpp"
    "${VST3_SDK_ROOT}/public.sdk/source/vst/hosting/parameterchanges.cpp"
    "${VST3_SDK_ROOT}/public.sdk/source/vst/hosting/eventlist.cpp"
    "${VST3_SDK_ROOT}/public.sdk/source/vst/hosting/processdata.cpp"
    "${VST3_SDK_ROOT}/public.sdk/source/vst/utility/stringconvert.cpp"
    "${VST3_SDK_ROOT}/public.sdk/source/vst/hosting/connectionproxy.cpp"
    "${VST3_SDK_ROOT}/public.sdk/source/vst/hosting/pluginterfacesupport.cpp"
    "${VST3_SDK_ROOT}/public.sdk/source/vst/vstinitiids.cpp"
    "${VST3_SDK_ROOT}/public.sdk/source/common/memorystream.cpp"
    "${VST3_SDK_ROOT}/base/source/fobject.cpp"
    "${VST3_SDK_ROOT}/base/source/fstring.cpp"
    "${VST3_SDK_ROOT}/base/source/baseiids.cpp"
    "${VST3_SDK_ROOT}/base/thread/source/flock.cpp"
    "${VST3_SDK_ROOT}/pluginterfaces/base/funknown.cpp"
    "${VST3_SDK_ROOT}/pluginterfaces/base/ustring.cpp"
    "${VST3_SDK_ROOT}/pluginterfaces/base/conststringtable.cpp"
    "${VST3_SDK_ROOT}/pluginterfaces/base/coreiids.cpp"
)
if(WIN32)
    list(APPEND VST3_HOSTING_SRCS
        "${VST3_SDK_ROOT}/public.sdk/source/vst/hosting/module_win32.cpp"
    )
endif()

add_executable(ABDAudioLab_Cli
    "${LAB_ROOT}/src/apps/AudioLabCliMain.cpp"
    "${LAB_ROOT}/src/cli/AudioLabMcpServer.cpp"
    "${LAB_ROOT}/src/cli/AudioLabCliRunner.cpp"
    ${VST3_HOSTING_SRCS}
)

target_include_directories(ABDAudioLab_Cli PRIVATE
    "${VST3_SDK_ROOT}"
)

target_link_libraries(ABDAudioLab_Cli PRIVATE
    ABDAudioLab_MetrologicalCore
    ABDShared::DspCore
    nlohmann_json::nlohmann_json
    libremidi
)

# 5. ABDAudioLab_DryApp (JUCE-free WebView2 Desktop App)
add_executable(ABDAudioLab_DryApp WIN32
    "${CMAKE_CURRENT_LIST_DIR}/AudioLabDryMain.cpp"
)

target_include_directories(ABDAudioLab_DryApp PRIVATE
    "${CMAKE_CURRENT_LIST_DIR}/../../ABDShared/SDKs/choc"
)

target_compile_definitions(ABDAudioLab_DryApp PRIVATE
    ABDAUDIOLAB_DRY_UI_DIR="${CMAKE_CURRENT_LIST_DIR}/ui"
    ABDAUDIOLAB_WEBUI_DIST_DIR="${LAB_ROOT}/WebUI/dist"
    NOMINMAX
)

target_link_libraries(ABDAudioLab_DryApp PRIVATE
    nlohmann_json::nlohmann_json
)
if(WIN32 AND EXISTS "${LAB_ROOT}/assets/icons/abdaudiolab.rc")
    target_sources(ABDAudioLab_DryApp PRIVATE "${LAB_ROOT}/assets/icons/abdaudiolab.rc")
endif()
