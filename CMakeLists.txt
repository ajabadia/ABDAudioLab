cmake_minimum_required(VERSION 3.22)

project(ABDAudioLab VERSION 2.1.0 LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

# Enable MSVC optimizations & UTF-8
if(MSVC)
    add_compile_options("$<$<C_COMPILER_ID:MSVC>:/utf-8>" "$<$<CXX_COMPILER_ID:MSVC>:/utf-8>")
    add_compile_options(/W4 /permissive- /Zc:__cplusplus /bigobj)
    add_compile_definitions(_CRT_SECURE_NO_WARNINGS NOMINMAX WIN32_LEAN_AND_MEAN)
endif()

option(ABDAUDIOLAB_BUILD_LEGACY_CPP_GUI "Compilar antiguo ejecutable GUI C++ nativo (deprecado)" OFF)

set(JUCE_USE_WIN_WEBVIEW2 ON CACHE BOOL "Use WebView2 on Windows" FORCE)

include(FetchContent)

# ------------------------------------------------------------------------------
# Fetch JUCE 8
# ------------------------------------------------------------------------------
message(STATUS "Fetching JUCE 8.0.4...")
FetchContent_Declare(
    JUCE
    GIT_REPOSITORY https://github.com/juce-framework/JUCE.git
    GIT_TAG 8.0.4
    GIT_SHALLOW TRUE
)
FetchContent_MakeAvailable(JUCE)

# ------------------------------------------------------------------------------
# Fetch nlohmann_json for strict JSON parsing
# ------------------------------------------------------------------------------
message(STATUS "Fetching nlohmann_json...")
FetchContent_Declare(
    nlohmann_json
    GIT_REPOSITORY https://github.com/nlohmann/json.git
    GIT_TAG v3.11.3
    GIT_SHALLOW TRUE
)
FetchContent_MakeAvailable(nlohmann_json)

# ------------------------------------------------------------------------------
# Fetch Catch2 v3 for unit testing
# ------------------------------------------------------------------------------
message(STATUS "Fetching Catch2 v3.5.2...")
FetchContent_Declare(
    Catch2
    GIT_REPOSITORY https://github.com/catchorg/Catch2.git
    GIT_TAG v3.5.2
    GIT_SHALLOW TRUE
)
FetchContent_MakeAvailable(Catch2)

# ------------------------------------------------------------------------------
# Fetch Celemony ARA_SDK (Audio Random Access 2.0 API & Library)
# ------------------------------------------------------------------------------
message(STATUS "Fetching Celemony ARA_SDK...")
FetchContent_Declare(
    ARA_SDK
    GIT_REPOSITORY https://github.com/Celemony/ARA_SDK.git
    GIT_TAG releases/2.2.0
    GIT_SHALLOW TRUE
)
FetchContent_MakeAvailable(ARA_SDK)

# ------------------------------------------------------------------------------
# ABDShared (Shared Libraries: DspCore, SynthCore, AutoUpdater, Scope, etc.)
# ------------------------------------------------------------------------------
# Consumo canonico del repositorio consolidado ABDShared.
#
# Preferencias de origen del codigo compartido:
#  1. Arbol consolidado local: ${CMAKE_CURRENT_SOURCE_DIR}/../ABDShared/Code
#  2. Legacy local viejo (repositivo hermano pre-consolidacion): ...
#     ${CMAKE_CURRENT_SOURCE_DIR}/../ABDSharedCode
#  3. Descarga remota legacy como ultimo recurso (repo/hermano viejo).
#
# La rama legacy local y la descarga remota legacy existen solo por compatibilidad
# transitoria durante la migracion desde ABDSharedCode/ABDSharedAssets a
# la estructura consolidada en ${ABDSHARED_DIR}.
# ------------------------------------------------------------------------------
set(ABDSHARED_DIR "${CMAKE_CURRENT_SOURCE_DIR}/../ABDShared")
set(ABDSHARED_CODE_DIR "${ABDSHARED_DIR}/Code")

if(EXISTS "${ABDSHARED_CODE_DIR}/CMakeLists.txt")
    message(STATUS "ABDShared: Using local consolidated tree at ${ABDSHARED_CODE_DIR}")
    add_subdirectory("${ABDSHARED_CODE_DIR}" "${CMAKE_BINARY_DIR}/ABDShared_Code")
elseif(EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/../ABDSharedCode/CMakeLists.txt")
    set(ABDSHARED_CODE_DIR "${CMAKE_CURRENT_SOURCE_DIR}/../ABDSharedCode")
    message(STATUS "ABDSharedCode: Using legacy local fallback at ${ABDSHARED_CODE_DIR} (legacy, during migration)")
    add_subdirectory("${ABDSHARED_CODE_DIR}" "${CMAKE_BINARY_DIR}/ABDSharedCode")
else()
    include(FetchContent)
    FetchContent_Declare(
      ABDShared
      GIT_REPOSITORY https://github.com/ajabadia/ABDShared.git
      GIT_TAG        main
      SOURCE_SUBDIR  Code
    )
    FetchContent_MakeAvailable(ABDShared)
    set(ABDSHARED_DIR "${abdshared_SOURCE_DIR}")
    set(ABDSHARED_CODE_DIR "${abdshared_SOURCE_DIR}/Code")
    message(STATUS "ABDShared: Using FetchContent at ${ABDSHARED_CODE_DIR}")
endif()

# ------------------------------------------------------------------------------
# ABDScope -> consolidated tree (historically subtree under ABDSharedCode/Scope)
# ------------------------------------------------------------------------------
# El modulo Scope se consume desde el arbol consolidado de codigo compartido,
# y se registra al anadir ese arbol: targets ABDShared::ScopeCore y
# ABDShared::ScopeCoreHeaders).
#
# Este bloque se borraba: mantener un segundo add_subdirectory del mismo
# modulo haria duplicar los targets ABDScopeCore y romper la configuracion
# con "add_library cannot create target ABDScopeCore...".
#
# NOTA: El pin de FetchContent consolidado de arriba rastrea la rama/etiqueta
# que ya contiene la absorcion del modulo Scope.

# ------------------------------------------------------------------------------
# Target: ABDAudioLab (Official Standalone Executable - WebView2 Architecture)
# ------------------------------------------------------------------------------
juce_add_gui_app(ABDAudioLab
    PRODUCT_NAME "ABDAudioLab"
    VERSION "1.1.0"
    COMPANY_NAME "ABDSynths"
    BUNDLE_ID "com.abdsynths.abdaudiolab"
    NEEDS_WEBVIEW2 TRUE
)

# Core & Host sources used by official WebView2 application and test infrastructure
set(ABDAUDIOLAB_CORE_AND_HOST_SOURCES
    src/BuildVersion.h
        
        # Core Architecture
        src/core/ProfilingSession.h
        src/core/ProfilingSession.cpp
        src/core/ProfilingSessionBuilder.h
        src/core/ProfilingSessionBuilder.cpp
        src/core/ProfilingHardwareDispatcher.h
        src/core/ProfilingHardwareDispatcher.cpp
        src/core/ProfilingAudioCapture.h
        src/core/ProfilingAudioCapture.cpp
        src/core/ProfilingSequencer.h
        src/core/ProfilingSequencer.cpp
        src/core/SessionEventLog.h
        src/core/SessionEventLog.cpp
        src/core/HardwareContractRegistry.h
        src/core/HardwareContractRegistry.cpp
        # GENERADO desde ABDSharedAssets/contracts/hardware_profile.schema.json.
        # Se escribe con generate-cuarentena-cpp y lo vigila el --check del
        # preflight. Esta en la lista por una razon sola: que CMake lo vea para
        # recompilar lo que lo incluye cuando cambia, sin esperar a que el
        # error de compilacion lo diga.
        src/core/HardwareContractQuarantine.generado.h
    src/core/HardwareContractQuarantine.cpp
        src/core/SessionSerializer.h
        src/core/SessionSerializer.cpp
        src/core/SessionPersistenceService.h
        src/core/SessionPersistenceService.cpp
        src/core/ExperimentRecord.h
        src/core/ExperimentStorage.h
        src/core/ExperimentStorage.cpp
        src/core/LabDataDirectories.h
        src/core/LabDataDirectories.cpp
        src/core/LabResourcePaths.h
        src/core/LabResourcePaths.cpp
        src/core/GeneratedAcousticModel.h
        src/core/GeneratedAcousticModel.cpp
        src/core/HoldoutSequence.h
        src/core/HoldoutSequence.cpp
        src/core/ModelHoldoutValidator.h
        src/core/ModelHoldoutValidator.cpp
        src/core/ValidationUiSummary.h
        src/core/ValidationUiSummary.cpp
        src/core/SessionManager.h
        src/core/SessionManager.cpp
        src/core/HardwareManager.h
        src/core/HardwareManager.cpp
        src/core/SharedHardwareContractAdapter.h
        src/core/SharedHardwareContractAdapter.cpp
        src/core/AutoTestPresetEngine.h
        src/core/AutoTestPresetEngine.cpp
        src/core/presets/FilterPresetCatalog.h
        src/core/presets/FilterPresetCatalog.cpp
        src/core/presets/ModulationPresetCatalog.h
        src/core/presets/ModulationPresetCatalog.cpp
        src/core/presets/DynamicsPresetCatalog.h
        src/core/presets/DynamicsPresetCatalog.cpp
        src/core/presets/TimeAcousticPresetCatalog.h
        src/core/presets/TimeAcousticPresetCatalog.cpp
        src/core/presets/CasioCzPresetCatalog.h
        src/core/presets/CasioCzPresetCatalog.cpp

        # Audio Engine & DSP
        src/audio/LabStimulusGenerator.h
        src/audio/LabStimulusGenerator.cpp
        src/audio/LabAudioReceiver.h
        src/audio/LabAudioReceiver.cpp
        src/audio/LabAudioEngine.h
        src/audio/LabAudioEngine.cpp
        
        # Mathematical & Statistical Processing
        src/math/LabAnalyticEngine.h
        src/math/LabAnalyticEngine.cpp
    src/math/LabEnvelopeCurveAnalyzer.cpp
        src/math/analytics/FilterAnalytics.h
        src/math/analytics/FilterAnalytics.cpp
        src/math/analytics/EnvelopeAnalytics.h
        src/math/analytics/EnvelopeAnalytics.cpp
        src/math/analytics/DynamicsAnalytics.h
        src/math/analytics/DynamicsAnalytics.cpp
        src/math/analytics/ModulationAnalytics.h
        src/math/analytics/ModulationAnalytics.cpp
        src/math/FarinaDeconvolver.h
        src/math/FarinaDeconvolver.cpp
        src/math/IntermodulationAnalyzer.h
        src/math/IntermodulationAnalyzer.cpp
        src/math/WienerHammersteinFitter.h
        src/math/WienerHammersteinFitter.cpp
        src/math/NoiseFloorTracker.h
        src/math/NoiseFloorTracker.cpp
        src/math/SplineInterpolator2D.h
        src/math/LoopbackCalibrator.h
        src/math/LoopbackCalibrator.cpp
        src/calibration/CalibrationRecord.h
        src/calibration/CalibrationProfileStore.h
        src/calibration/CalibrationProfileStore.cpp
        src/calibration/CalibrationMatchEvaluator.h
        src/calibration/CalibrationMatchEvaluator.cpp
        src/calibration/CalibrationSnapshot.h
        src/calibration/CalibrationSnapshot.cpp
        src/calibration/CalibrationNoiseBaselineRunner.h
        src/calibration/CalibrationNoiseBaselineRunner.cpp
        src/calibration/CalibrationCompatibilityEvaluator.h
        src/calibration/CalibrationCompatibilityEvaluator.cpp
        src/calibration/ActiveCalibrationContext.h
        src/calibration/ActiveCalibrationContext.cpp
        src/calibration/LoopbackProfile.h
        src/calibration/LoopbackProfile.cpp
        src/calibration/LoopbackProfileStore.h
        src/calibration/LoopbackProfileStore.cpp
        src/calibration/AsyncLoopbackProfileLoader.h
        src/calibration/AsyncLoopbackProfileLoader.cpp
        src/math/PreScanSpectrumAnalyzer.h
        src/math/PreScanSpectrumAnalyzer.cpp
        src/math/PreflightPingProbe.h
        src/math/PreflightPingProbe.cpp
        src/math/PresetAudit5DEngine.h
        src/math/ModulationMatrixProfile.h
        src/math/ModulationMatrixProfile.cpp
        src/math/ModulationEstimator.h
        src/math/ModulationEstimator.cpp
        src/dsp/LutEvaluatorSimd.h
        
        # Hardware Control Contracts & Validation
        src/hardware/HardwareController.h
        src/hardware/MidiCcController.h
        src/hardware/AiraSysExController.h
        src/hardware/FskAudioModem.h
        src/hardware/MidiIdentityDetector.h
        src/hardware/MidiIdentityDetector.cpp
        src/hardware/AudioMidiInterfaceDetector.h
        src/hardware/AudioLabMidiBackend.h
        src/hardware/AudioLabMidiBackend.cpp
        src/hardware/ManualAnalogueController.h
        src/hardware/MockHardwareController.h
        src/hardware/CasioCzVirtualController.h
        src/hardware/RoutingValidator.h
        src/hardware/transport/MidiTransportTypes.h
        src/hardware/transport/IMidiTransport.h
        src/hardware/preflight/HardwareTransportPreflightTypes.h
        src/hardware/preflight/IMidiIdentityProbe.h
        src/hardware/preflight/HardwareTransportPreflightService.h
        src/hardware/preflight/HardwareTransportPreflightService.cpp
        src/hardware/consent/OperatorConsentRequest.h
        src/hardware/consent/OperatorConsentService.h
        src/hardware/consent/OperatorConsentService.cpp
        src/hardware/transport/IMonotonicClock.h
        src/hardware/transport/IMidiResponseAwaiter.h
        src/hardware/transport/HardwareDispatchEvidenceRecord.h
        src/hardware/transport/HardwareDispatchScheduler.h
        src/hardware/transport/HardwareDispatchScheduler.cpp
        src/hardware/transport/JuceMidiTransport.h
        src/hardware/transport/JuceMidiTransport.cpp
        src/hardware/adapter/SharedMidiHardwareAdapter.h
        src/hardware/adapter/SharedMidiHardwareAdapter.cpp
        ${ABDSHARED_CODE_DIR}/HardwareDrivers/CasioCzVirtualController.cpp
        ${ABDSHARED_CODE_DIR}/HardwareDrivers/CasioNibbleCodec.cpp
        ${ABDSHARED_CODE_DIR}/HardwareDrivers/FskAudioModem.cpp
        ${ABDSHARED_CODE_DIR}/HardwareDrivers/JunoTapeModem.cpp
        ${ABDSHARED_CODE_DIR}/HardwareDrivers/SysExCodec.cpp
        ${ABDSHARED_CODE_DIR}/HardwareDrivers/NRPNParser.cpp
        ${ABDSHARED_CODE_DIR}/AudioComparator/AudioABComparator.cpp
        ${ABDSHARED_CODE_DIR}/AudioComparator/AudioABComparator_Alignment.cpp
        ${ABDSHARED_CODE_DIR}/AudioComparator/AudioABComparator_Spectral.cpp
        ${ABDSHARED_CODE_DIR}/AudioComparator/AudioABVerdictEngine.cpp
        ${ABDSHARED_CODE_DIR}/HardwareMidiDetect/JuceMidiHardwareBackend.cpp
        ${ABDSHARED_CODE_DIR}/WebView2Bridge/WebView2ResourceProvider.cpp
        
        # Plugin Hosting & Software Target (VST3, AU, LV2, ARA)
        src/core/plugins/PluginHostManager.h
        src/core/plugins/PluginHostManager.cpp
        src/core/plugins/PluginHardwareContractAdapter.h
        src/core/plugins/PluginHardwareContractAdapter.cpp
        src/gui/plugins/PluginWindowController.h
        src/gui/plugins/PluginWindowController.cpp
        src/gui/plugins/PluginScanDirectoriesModal.h
        src/gui/plugins/PluginScanDirectoriesModal.cpp
        # Measurement Framework (Phase 20.10)
        src/measurement/MeasurementContracts.h
        src/measurement/MeasurementSerialization.h
        src/measurement/MeasurementSerialization.cpp
        src/measurement/MeasurementExportKeys.generado.h
        src/measurement/MeasurementExportKeys.h
        src/measurement/MeasurementStimulusCoordinator.h
        src/measurement/MeasurementStimulusCoordinator.cpp
        src/measurement/MeasurementCaptureCoordinator.h
        src/measurement/MeasurementCaptureCoordinator.cpp
        src/measurement/LoopbackCalibrator.h
        src/measurement/LoopbackCalibrator.cpp
        src/measurement/PhysicalLoopbackAdapter.h
        src/measurement/PhysicalLoopbackAdapter.cpp
        src/measurement/DexedVerticalCampaign.h
        src/measurement/DexedVerticalCampaign.cpp
        src/measurement/DexedParametricCampaignContracts.h
        src/measurement/DexedParametricCampaignCoordinator.h
        src/measurement/DexedParametricCampaignCoordinator.cpp
        src/measurement/ComplexEnvelopeContracts.h
        src/measurement/ComplexEnvelopeAnalyzer.h
        src/measurement/ComplexEnvelopeAnalyzer.cpp
        src/measurement/ComplexEnvelopeOrchestratorContracts.h
        src/measurement/ComplexEnvelopeCaptureSession.h
        src/measurement/ComplexEnvelopeCaptureSession.cpp
        src/measurement/TimingReferenceResolver.h
        src/measurement/TimingReferenceResolver.cpp
        src/measurement/ObservableComparisonEngine.h
        src/measurement/ObservableComparisonEngine.cpp
        src/measurement/ComplexEnvelopeOrchestrator.h
        src/measurement/ComplexEnvelopeOrchestrator.cpp
        src/measurement/ComplexEnvelopeExportContracts.h
        src/measurement/ComplexEnvelopeSvgRenderer.h
        src/measurement/ComplexEnvelopeSvgRenderer.cpp
        src/measurement/ComplexEnvelopeHtmlReportGenerator.h
        src/measurement/ComplexEnvelopeHtmlReportGenerator.cpp
        src/measurement/ComplexEnvelopeFairExporter.h
        src/measurement/ComplexEnvelopeFairExporter.cpp
        src/measurement/FineLatencyContracts.h
        src/measurement/FineLatencyAnalyzer.h
        src/measurement/FineLatencyAnalyzer.cpp
        src/measurement/MeasurementDspUtils.h
        src/measurement/MeasurementDspUtils.cpp
        src/measurement/AnalogDutCharacterizationContracts.h
        src/measurement/AnalogDutCharacterizer.h
        src/measurement/AnalogDutCharacterizer.cpp
        src/measurement/AnalogChainCompensationContracts.h
        src/measurement/AnalogChainReversibleCompensator.h
        src/measurement/AnalogChainReversibleCompensator.cpp
        src/measurement/MeasurementSessionContracts.h
        src/measurement/MeasurementSessionContracts.cpp
        src/measurement/CoordinatorStateMachine.h
        src/measurement/CoordinatorStateMachine.cpp
        src/measurement/MeasurementContainerExporter.h
        src/measurement/MeasurementContainerExporter.cpp
        src/measurement/MeasurementSvgGenerator.h
        src/measurement/MeasurementSvgGenerator.cpp
        src/measurement/MeasurementReportGenerator.h
        src/measurement/MeasurementReportGenerator.cpp
        src/measurement/MeasurementComparisonReportGenerator.h
        src/measurement/MeasurementComparisonReportGenerator.cpp
        src/measurement/adapters/EnvelopeMeasurementAdapter.h
        src/measurement/adapters/EnvelopeMeasurementAdapter.cpp
        src/measurement/adapters/FilterMeasurementAdapter.h
        src/measurement/adapters/FilterMeasurementAdapter.cpp
        src/measurement/adapters/DynamicsMeasurementAdapter.h
        src/measurement/adapters/DynamicsMeasurementAdapter.cpp
        src/measurement/adapters/ModulationMeasurementAdapter.h
        src/measurement/adapters/ModulationMeasurementAdapter.cpp
        # Casio CZ-101 Target Adapter (Phase 20.11.7)
        src/measurement/adapters/casio/CasioCz101SysExContracts.h
        src/measurement/adapters/casio/CasioCz101SysExFrameValidator.h
        src/measurement/adapters/casio/CasioCz101SysExFrameValidator.cpp
        src/measurement/adapters/casio/CasioCz101PatchDecoder.h
        src/measurement/adapters/casio/CasioCz101PatchDecoder.cpp
        src/measurement/adapters/casio/CasioCz101PatchEncoder.h
        src/measurement/adapters/casio/CasioCz101PatchEncoder.cpp
        src/measurement/adapters/casio/CasioCz101ObservableBinding.h
        src/measurement/adapters/casio/CasioCz101ObservableBinding.cpp
        src/measurement/adapters/casio/CasioCz101NativeStateProvider.h
        src/measurement/adapters/casio/CasioCz101NativeStateProvider.cpp
        # Measurement GUI (Phase 20.10.1 & Phase 20.11.1)
        src/gui/measurement/MeasurementViewModel.h
        src/gui/measurement/MeasurementViewModelLoader.h
        src/gui/measurement/MeasurementViewModelLoader.cpp
        src/gui/measurement/MeasurementTemporalCurveComponent.h
        src/gui/measurement/MeasurementTemporalCurveComponent.cpp
        src/gui/measurement/MeasurementFrequencyCurveComponent.h
        src/gui/measurement/MeasurementFrequencyCurveComponent.cpp
        src/gui/measurement/MeasurementAudioPlayerComponent.h
        src/gui/measurement/MeasurementAudioPlayerComponent.cpp
        src/gui/measurement/MeasurementThemedPanel.h
        src/gui/measurement/MeasurementViewerPanel.h
        src/gui/measurement/MeasurementViewerPanel.cpp
        src/gui/measurement/MeasurementComparisonSession.h
        src/gui/measurement/MeasurementComparisonSession.cpp
        src/gui/measurement/MeasurementContainerListPanel.h
        src/gui/measurement/MeasurementContainerListPanel.cpp
        src/gui/measurement/MeasurementDynamicsComparisonComponent.h
        src/gui/measurement/MeasurementDynamicsComparisonComponent.cpp
        src/gui/measurement/MeasurementStateEquivalenceCard.h
        src/gui/measurement/MeasurementStateEquivalenceCard.cpp
        src/gui/measurement/MeasurementComparisonPanel.h
        src/gui/measurement/MeasurementComparisonPanel.cpp
        src/gui/MeasurementFloatingWindow.h
        src/gui/MeasurementFloatingWindow.cpp
        src/gui/SessionReportManager.h
        src/gui/SessionReportManager.cpp
        src/gui/NativeCalibrationPanel.h
        src/gui/NativeCalibrationPanel.cpp
        src/gui/NativeCalibrationPanelLayout.cpp
        src/gui/NativeCalibrationPanelProfiles.cpp
        src/gui/NativeCalibrationPanelUiState.cpp
        src/gui/NativeCalibrationPanelWorkflow.cpp
        src/gui/calibration/CalibrationPanelPainterInstructions.cpp
        src/gui/calibration/CalibrationPanelPainterPrimitives.cpp
        src/gui/calibration/CalibrationPanelPainterReports.cpp
        src/gui/calibration/CalibrationPanelPainterStepper.cpp
        
        # Digital Synth Profiler (Phase 20)
        src/synth/Sha256.h
        src/synth/SynthPresetState.h
        src/synth/MidiExcitationSequence.h
        src/synth/SynthObservation.h
        src/synth/ISynthTarget.h
        src/synth/ISynthTargetLifecycleAdapter.h
        src/synth/SynthTargetLifecycleAdapters.h
        src/synth/SynthTargetLifecycleAdapters.cpp
        src/synth/OutOfProcessVst3LifecycleAdapter.h
        src/synth/OutOfProcessVst3LifecycleAdapter.cpp
        src/synth/SyntheticSynthFixture.h
        src/synth/SyntheticSynthTarget.h
        src/synth/SynthPitchEstimator.h
        src/synth/SynthPitchEstimator.cpp

        # IPC & Out-Of-Process Worker (Phase 20.8.3)
        src/ipc/IpcProtocol.h
        src/ipc/Win32NamedPipe.h
        src/ipc/Win32NamedPipe.cpp
        src/ipc/WorkerProcessHost.h
        src/ipc/WorkerProcessHost.cpp
        src/synth/SynthEnvelopeAnalyzer.h
        src/synth/SynthEnvelopeAnalyzer.cpp
        src/synth/MidiAudioSynchronizer.h
        src/synth/MidiAudioSynchronizer.cpp
        src/synth/DigitalSynthMvpProfiler.h
        src/synth/DigitalSynthMvpProfiler.cpp
        src/synth/TargetAuditor.h
        src/synth/TargetAuditor.cpp
        src/synth/TargetContract.h
        src/synth/ExperimentPlan.h
        src/synth/ExperimentRecipe.h
        src/synth/AcousticObserver.h
        src/synth/AcousticObserver.cpp
        src/synth/TargetEventDispatcher.h
        src/synth/TargetEventDispatcher.cpp
        src/synth/ParameterExcitationEngine.h
        src/synth/ParameterExcitationEngine.cpp
        src/synth/ExternalPluginTypes.h
        src/synth/SysExContracts.h
        src/synth/TargetContractDiscovery.h
        src/synth/TargetContractDiscovery.cpp
        src/synth/ExternalPluginFixture.h
        src/synth/ExternalPluginFixture.cpp
        src/synth/ModelEvaluationTypes.h
        src/synth/ModelEvaluationBuilder.h
        src/synth/ModelEvaluationBuilder.cpp
        src/synth/CandidateEvaluators.h
        src/synth/MultiObjectiveModelSelector.h
        src/synth/MultiObjectiveModelSelector.cpp
        src/synth/SyntheticGroundTruthFixtures.h
        src/synth/HoldoutStimulusGenerator.h
        src/synth/HoldoutStimulusGenerator.cpp
        src/synth/OutOfSampleHoldoutEngine.h
        src/synth/OutOfSampleHoldoutEngine.cpp
        src/synth/AdaptiveExperimentPlanner.h
        src/synth/AdaptiveExperimentPlanner.cpp

        # Profiling Declarative Recipes & Execution Plans (HITO-09A)
        src/profiling/MeasurementRecipe.h
        src/profiling/MeasurementRecipeService.h
        src/profiling/MeasurementRecipeService.cpp
        src/profiling/ExperimentPlanCompiler.h
        src/profiling/ExperimentPlanCompiler.cpp
        src/profiling/RecipePromotionService.h
        src/profiling/RecipePromotionService.cpp

        # Target Profiles (HITO-10A, HITO-10C)
        src/profiling/TargetProfile.h
        src/profiling/TargetProfileDraft.h
        src/profiling/TargetProfileService.h
        src/profiling/TargetProfileService.cpp
        src/profiling/TargetProfileLegacyAdapter.h
        src/profiling/TargetProfileLegacyAdapter.cpp

        # Session Domain Controller & Contracts (Phase 16 / UX Simplification)
        src/gui/session/ProfilingSessionContracts.h
        src/gui/session/ProfilingSessionCoordinator.h
        src/gui/session/ProfilingSessionCoordinator.cpp
        src/gui/session/ProfilingSessionController.h
        src/gui/session/ProfilingSessionController.cpp

        # Exporting & Code Generation
        src/export/LutExporter.h
        src/export/LutExporter.cpp
        src/export/CertificationReportExporter.h
        src/export/CertificationReportExporter.cpp
        src/export/ProfileValidationScopeReportExporter.h
        src/export/ProfileValidationScopeReportExporter.cpp
        src/export/ExportReadinessEvaluator.h
        src/export/ExportReadinessEvaluator.cpp
        src/export/CurveReportExporter.cpp
        src/export/ReportExportService.h
        src/export/ReportExportService.cpp
        src/export/NamDatasetExporter.h
        src/export/NamDatasetExporter.cpp
        src/export/ModulationPresetExporter.h
        src/export/ModulationPresetExporter.cpp
        src/export/ModelExportNaming.h
        src/export/ModelExportNaming.cpp
        src/config/AutoUpdaterConfig.h
)

# Legacy C++ JUCE GUI components (deprecated, only compiled if ABDAUDIOLAB_BUILD_LEGACY_CPP_GUI=ON or in legacy tests)
set(ABDAUDIOLAB_LEGACY_CPP_GUI_SOURCES
        src/gui/recipes/RecipeCatalogModel.h
        src/gui/recipes/RecipeCatalogModel.cpp
        src/gui/recipes/RecipeSummaryCardComponent.h
        src/gui/recipes/RecipeSummaryCardComponent.cpp
        src/gui/recipes/RecipeCatalogComponent.h
        src/gui/recipes/RecipeCatalogComponent.cpp
        src/gui/recipes/RecipeExecutionController.h
        src/gui/recipes/RecipeExecutionController.cpp
        src/gui/recipes/RecipeAssistanceLevelSelectorComponent.h
        src/gui/recipes/RecipeAssistanceLevelSelectorComponent.cpp
        src/gui/recipes/RecipeEditorComponent.h
        src/gui/recipes/RecipeEditorComponent.cpp

        # GUI & Interactive Visualizers (SoundID Architecture)
        src/gui/SoundIdCurvePlotter.h
        src/gui/SoundIdCurvePlotter.cpp
        src/gui/SoundIdMeterStrip.h
        src/gui/SoundIdMeterStrip.cpp
        src/gui/SoundIdSuiteList.h
        src/gui/SoundIdSuiteList.cpp
        src/gui/suite/SuiteDataModels.h
        src/gui/suite/SuiteQueueModelManager.h
        src/gui/suite/SuiteQueueModelManager.cpp
        src/gui/suite/SuiteListEventHandler.h
        src/gui/suite/SuiteListEventHandler.cpp
        src/gui/suite/SuiteIcons.h
        src/gui/suite/SuiteRowLayout.h
        src/gui/suite/SuiteRowLayout.cpp
        src/gui/suite/SuiteRowRenderer.h
        src/gui/suite/SuiteRowRenderer.cpp
        src/gui/CenterSplitterBar.h
        src/gui/TopHeaderWidgets.h
        src/gui/presentation/SessionStatusPresenter.h
        src/gui/presentation/SessionStatusPresenter.cpp
        src/gui/MainContentComponent.h
        src/gui/MainContentComponent.cpp
        src/gui/MainContentComponentUiGovernance.cpp
        src/gui/MainContentComponentHardware.cpp
        src/gui/MainContentComponentProfilingSession.cpp
        src/gui/MainContentComponentReport.cpp
        src/gui/MainContentComponentPersistence.cpp
        src/gui/MainContentComponentPluginUiHost.cpp
        src/gui/MainContentComponentWorkflowMode.cpp
        src/gui/StartupWarningsPanel.h
        src/gui/StartupWarningsPanel.cpp
        src/gui/LabApplication.h
        src/gui/SlideInDrawer.h
        src/gui/SlideInDrawer.cpp
        src/gui/drawers/AssetLocator.h
        src/gui/drawers/DrawerDataModels.h
        src/gui/drawers/DrawerFileSessionTab.h
        src/gui/drawers/DrawerFileSessionTab.cpp
        src/gui/drawers/DrawerHardwareTab.h
        src/gui/drawers/DrawerHardwareTab.cpp
        src/gui/drawers/DrawerSetupTab.h
        src/gui/drawers/DrawerSetupTab.cpp
        src/gui/InfoDrawer.h
        src/gui/InfoDrawer.cpp
        src/gui/AboutModalDialog.h
        src/gui/AboutModalDialog.cpp
        src/gui/HardwareWiringDiagramComponent.h
        src/gui/HardwareWiringDiagramComponent.cpp
        src/gui/HardwareDeviceDisplayCardComponent.h
        src/gui/HardwareDeviceDisplayCardComponent.cpp
        src/gui/TestConfigModal.h
        src/gui/TestConfigModal.cpp
        src/gui/MatrixResolutionTableComponent.h
        src/gui/MatrixResolutionTableComponent.cpp
        src/gui/TestPlanEstimationCardComponent.h
        src/gui/TestPlanEstimationCardComponent.cpp
        src/gui/TestEditorPanel.h
        src/gui/TestEditorPanel.cpp
        src/gui/HardwareControlRenderer.h
        src/gui/HardwareControlRenderer.cpp
        src/gui/HardwareSelectorPill.h
        src/gui/WorkflowStepperBar.h
        src/gui/soundid/SoundIdSidebarStepper.h
        src/gui/soundid/SoundIdSidebarStepper.cpp
        src/gui/soundid/SoundIdHardwareCatalogSelector.h
        src/gui/soundid/SoundIdHardwareCatalogSelector.cpp
        src/gui/soundid/SoundIdTopHeaderStrip.h
        src/gui/soundid/SoundIdTopHeaderStrip.cpp
        src/gui/soundid/SoundIdTargetView.h
        src/gui/soundid/SoundIdTargetView.cpp
        src/gui/soundid/SoundIdExcitationConfigPanel.h
        src/gui/soundid/SoundIdExcitationConfigPanel.cpp
        src/gui/soundid/SoundIdProfilingRunView.h
        src/gui/soundid/SoundIdProfilingRunView.cpp
        src/gui/soundid/SoundIdResultsSummaryView.h
        src/gui/soundid/SoundIdResultsSummaryView.cpp
        src/gui/MeasurementHealthPanel.h
        src/gui/OperatorCardsContainerComponent.h
        src/gui/OperatorCardsContainerComponent.cpp
        src/gui/OperatorStepModalDialog.h
        src/gui/OperatorStepModalDialog.cpp
        src/gui/ConfirmationModalDialog.h
        src/gui/MainHeaderController.h
        src/gui/MainHeaderController.cpp
        src/gui/SessionExecutionCoordinator.h
        src/gui/SessionExecutionCoordinator.cpp
        src/gui/controllers/SessionIoController.h
        src/gui/controllers/SessionIoController.cpp
        src/gui/controllers/LoadedSessionApplier.h
        src/gui/controllers/LoadedSessionApplier.cpp
        src/gui/controllers/WorkflowNavigationController.h
        src/gui/controllers/WorkflowNavigationController.cpp
        src/gui/AudioABVerificationModal.h
        src/gui/AudioABVerificationModal.cpp
        src/gui/Waterfall3DComponent.h
        src/gui/Waterfall3DComponent.cpp
        src/gui/PlotterModulationTableRenderer.h
        src/gui/PlotterModulationTableRenderer.cpp
        src/gui/PlotterHeatmapRenderer.h
        src/gui/PlotterHeatmapRenderer.cpp
        src/gui/PlotterFrequencyCurveRenderer.h
        src/gui/PlotterFrequencyCurveRenderer.cpp
        src/gui/ControlIcon.h
)

set(ABDAUDIOLAB_COMMON_SOURCES
    ${ABDAUDIOLAB_CORE_AND_HOST_SOURCES}
    ${ABDAUDIOLAB_LEGACY_CPP_GUI_SOURCES}
)

target_sources(ABDAudioLab
    PRIVATE
        src/main_web.cpp
        src/gui/web/AudioLabWebComponent.h
        src/gui/web/AudioLabWebComponent.cpp
        src/gui/web/LabWebApplication.h
        src/cli/AudioLabCliRunner.h
        src/cli/AudioLabCliRunner.cpp
        src/cli/AudioLabMcpServer.cpp
        ${ABDAUDIOLAB_CORE_AND_HOST_SOURCES}
)

target_include_directories(ABDAudioLab
    PRIVATE
        ${CMAKE_CURRENT_SOURCE_DIR}/src
        ${ABDSHARED_CODE_DIR}
        ${ara_sdk_SOURCE_DIR}
)

target_compile_definitions(ABDAudioLab
    PRIVATE
        JUCE_WEB_BROWSER=1
        JUCE_USE_WIN_WEBVIEW2=1
        JUCE_USE_WIN_WEBVIEW2_WITH_STATIC_LINKING=1
        JUCE_USE_CURL=0
        JUCE_ASIO=0
        JUCE_WASAPI=1
        JUCE_DIRECTSOUND=1
        JUCE_ALSA=0
        JUCE_JACK=0
        JUCE_REPORT_APP_USAGE=0
        JUCE_SILENCE_XCODE_15_LINKER_WARNING=1
        JUCE_PLUGINHOST_VST3=1
        JUCE_PLUGINHOST_AU=$<IF:$<PLATFORM_ID:Darwin>,1,0>
        JUCE_PLUGINHOST_LV2=1
        JUCE_PLUGINHOST_ARA=1
)

if(MSVC)
    target_compile_options(ABDAudioLab PRIVATE /bigobj)
endif()

target_link_libraries(ABDAudioLab
    PRIVATE
        juce::juce_core
        juce::juce_events
        juce::juce_data_structures
        juce::juce_audio_basics
        juce::juce_audio_devices
        juce::juce_audio_formats
        juce::juce_audio_processors
        juce::juce_dsp
        juce::juce_audio_utils
        juce::juce_gui_basics
        juce::juce_gui_extra
        nlohmann_json::nlohmann_json
        ABDShared::ScopeCore
        ABDShared::AutoUpdater
        ABDShared::HardwareMidiDetect
        ABDShared::StudioTopologyAssets
        ABDShared::WebView2Bridge
)

if (WIN32)
    target_link_libraries(ABDAudioLab PRIVATE dwmapi)
endif()

# Optional legacy C++ GUI executable (deprecated)
if (ABDAUDIOLAB_BUILD_LEGACY_CPP_GUI)
    juce_add_gui_app(ABDAudioLab_LegacyCpp
        PRODUCT_NAME "ABDAudioLab_LegacyCpp"
        VERSION "1.1.0"
        COMPANY_NAME "ABDSynths"
        BUNDLE_ID "com.abdsynths.abdaudiolab.legacy"
        NEEDS_WEBVIEW2 FALSE
    )
    target_sources(ABDAudioLab_LegacyCpp
        PRIVATE
            src/main.cpp
            ${ABDAUDIOLAB_COMMON_SOURCES}
    )
    target_include_directories(ABDAudioLab_LegacyCpp
        PRIVATE
            ${CMAKE_CURRENT_SOURCE_DIR}/src
            ${ABDSHARED_CODE_DIR}
            ${ara_sdk_SOURCE_DIR}
    )
    target_compile_definitions(ABDAudioLab_LegacyCpp
        PRIVATE
            JUCE_WEB_BROWSER=0
            JUCE_USE_CURL=0
            JUCE_ASIO=0
            JUCE_WASAPI=1
            JUCE_DIRECTSOUND=1
            JUCE_ALSA=0
            JUCE_JACK=0
            JUCE_REPORT_APP_USAGE=0
            JUCE_SILENCE_XCODE_15_LINKER_WARNING=1
            JUCE_PLUGINHOST_VST3=1
            JUCE_PLUGINHOST_AU=$<IF:$<PLATFORM_ID:Darwin>,1,0>
            JUCE_PLUGINHOST_LV2=1
            JUCE_PLUGINHOST_ARA=1
    )
    target_link_libraries(ABDAudioLab_LegacyCpp
        PRIVATE
            juce::juce_core
            juce::juce_events
            juce::juce_data_structures
            juce::juce_audio_basics
            juce::juce_audio_devices
            juce::juce_audio_formats
            juce::juce_audio_processors
            juce::juce_dsp
            juce::juce_audio_utils
            juce::juce_gui_basics
            juce::juce_gui_extra
            nlohmann_json::nlohmann_json
            ABDShared::ScopeCore
            ABDShared::AutoUpdater
            ABDShared::HardwareMidiDetect
            ABDShared::StudioTopologyAssets
    )
    if (WIN32)
        target_link_libraries(ABDAudioLab_LegacyCpp PRIVATE dwmapi)
    endif()
endif()

# ------------------------------------------------------------------------------
# Target: ABDAudioLab_Tests (Unit Test Suite with Catch2 / CTest)
# ------------------------------------------------------------------------------
enable_testing()

add_executable(ABDAudioLab_Tests
    src/tests/test_FarinaDeconvolver.cpp
    src/tests/test_SplineInterpolator2D.cpp
    src/tests/test_SessionSerializer.cpp
    src/tests/test_LabAnalyticEngine.cpp
    src/tests/test_CertificationReportExporter.cpp
    src/tests/test_WienerHammerstein.cpp
    src/tests/test_MidiIdentityDetector.cpp
    src/tests/test_NamDatasetExporter.cpp
    src/tests/test_AudioEngineBounds.cpp
    src/tests/test_LutEvaluatorSimd.cpp
    src/tests/test_AnalogLutFilterModule.cpp
    src/tests/test_HardwareLifecycle.cpp
    src/tests/test_HardwareProfileValidation.cpp
    src/tests/test_PlateauCollapseFilter.cpp
    src/tests/test_MidiDeviceHotplugMonitor.cpp
    src/tests/test_MidiSynthAutomation.cpp
    src/tests/test_MidiAutomatedExcitation_ST11_ST13.cpp
    src/tests/test_OfflineReanalysis.cpp
    src/tests/test_PointRangePatching.cpp
    src/tests/test_MeasurementPresetRecipes.cpp
    src/tests/test_FskAudioModem.cpp
    src/tests/test_HardwareProtocols.cpp
    src/tests/test_AudioABComparator.cpp
    src/tests/test_OfficialLutGeneration.cpp
    src/tests/test_VoiceDispersionAndBBD.cpp
    src/tests/test_PhaseGroupDelay.cpp
    src/tests/test_LoopbackDiagnostics.cpp
    src/tests/test_LoopbackSampleRateAdaptation.cpp
    src/tests/test_AudioReceiverLifecycle.cpp
    src/tests/test_CalibrationSnapshotProvenance.cpp
    src/tests/test_CalibrationNoiseBaseline.cpp
    src/gui/NativeCalibrationPanel.cpp
    src/gui/NativeCalibrationPanelLayout.cpp
    src/gui/NativeCalibrationPanelProfiles.cpp
    src/gui/NativeCalibrationPanelUiState.cpp
    src/gui/NativeCalibrationPanelWorkflow.cpp
    src/gui/calibration/CalibrationPanelPainterPrimitives.cpp
    src/gui/calibration/CalibrationPanelPainterStepper.cpp
    src/gui/calibration/CalibrationPanelPainterInstructions.cpp
    src/gui/calibration/CalibrationPanelPainterReports.cpp
    src/tests/test_NativeCalibrationPanelInteraction.cpp
    src/tests/test_CalibrationPanelPainters.cpp
    src/tests/test_LnlManifestExport.cpp
    src/tests/test_DeColoringCompensation.cpp
    src/tests/test_AudioMidiInterfaceDetector.cpp
    src/tests/test_SysexPresetGenerator.cpp
    src/tests/test_JsLutExport.cpp
    src/tests/test_ThermalDriftAnalyzer.cpp
    src/tests/test_AutoTestPresetEngine.cpp
    src/tests/test_PreScanSpectrumAnalyzer.cpp
    src/tests/test_ModulationEstimator.cpp
    src/tests/test_ModulationPresetExporter.cpp
    src/tests/test_ProfilingSequencerModulation.cpp
    src/tests/test_SoundIdCurvePlotterModulation.cpp
    src/tests/test_ProfilingArchitectureRefactor.cpp
    src/tests/test_PresetEngineDecomposition.cpp
    src/tests/test_SessionReportManager.cpp
    src/tests/test_SessionIoController.cpp
    src/tests/test_MainHeaderController.cpp
    src/tests/test_SessionExecutionCoordinator.cpp
    src/tests/test_UiCompositionSeam6.cpp
    src/tests/test_ProfilingSessionBuilder.cpp
    src/core/ProfilingSessionBuilder.cpp
    src/tests/test_SessionEventLog.cpp
    src/tests/test_SessionPersistenceService.cpp
    src/core/SessionPersistenceService.cpp
    src/tests/test_ExportReadiness.cpp
    src/tests/test_ExportIO.cpp
    src/tests/test_ModeToExportIntegration.cpp
    src/tests/test_SmokeStep4UI.cpp
    src/tests/test_E2E_HermeticWorkflows.cpp
    src/tests/test_LoadedSessionApplier.cpp
    src/gui/controllers/LoadedSessionApplier.cpp
    src/tests/test_ReportExportService.cpp
    src/export/ReportExportService.cpp
    src/gui/controllers/ReportExportUiController.cpp
    src/tests/test_ReportExportUiController.cpp
    src/gui/controllers/PluginUiCoordinator.cpp
    src/tests/test_PluginUiCoordinator.cpp
    src/gui/controllers/DiagnosticsTelemetryPoller.cpp
    src/gui/controllers/MainContentTelemetrySource.cpp
    src/tests/test_DiagnosticsTelemetryPoller.cpp
    src/tests/test_AudioABValidationRuns.cpp
    src/tests/test_Waterfall3DComponent.cpp
    src/tests/test_PlotterModulationTableRenderer.cpp
    src/tests/test_PlotterRenderers.cpp
    src/tests/test_OperatorCardsContainerComponent.cpp
    src/tests/test_MatrixResolutionTableComponent.cpp
    src/tests/test_HardwareRoutingComponents.cpp
    src/tests/test_CasioCzVirtualController.cpp
    src/tests/test_CasioCzProfilingRecipes.cpp
    src/tests/test_CasioCzLiveScanSuite.cpp
    src/tests/test_SoundIdSuiteListRefactor.cpp
    src/tests/test_SoundIdSidebarStepper.cpp
    src/tests/test_SoundIdHardwareCatalogSelector.cpp
    src/tests/test_SoundIdThemeMode.cpp
    src/tests/test_PauseResume.cpp
    src/tests/test_HarmonicAndImdAnalysis.cpp
    src/tests/test_PluginHostManager.cpp
    src/tests/test_PluginCalibrationSafety.cpp
    src/tests/test_DigitalSynthMvpProfiler.cpp
    src/tests/test_TargetAuditor.cpp
    src/tests/test_ParameterExcitationEngine.cpp
    src/tests/test_Vst3Validation.cpp
    src/tests/test_DexedValidation.cpp
    src/tests/test_GuidedPluginLoad_Dexed.cpp
    src/tests/test_Vst3DexedRealHosting_T2.cpp
    src/tests/test_MidiAndSysExContracts_T3.cpp
    src/tests/test_CaptureAutomationAndFair_T3.cpp
    src/tests/test_LoopbackCalibration_T4.cpp
    src/tests/test_PhysicalLoopback_T4_2.cpp
    src/tests/test_MeasurementContracts.cpp
    src/tests/test_DynamicsAndModulationContracts.cpp
    src/tests/test_EnvelopeMeasurementAdapter.cpp
    src/tests/test_FilterMeasurementAdapter.cpp
    src/tests/test_FilterDynamicModulationAnalytics.cpp
    src/tests/test_DynamicsMeasurementAdapter.cpp
    src/tests/test_ModulationMeasurementAdapter.cpp
    src/tests/test_DynamicsAndModulationExport.cpp
    src/math/UnitTests/EnvelopeAnalysisTests.cpp
    src/tests/test_MeasurementStimulusCapture.cpp
    src/tests/test_MeasurementAudioThroughCapture.cpp
    src/tests/test_MeasurementPersistenceAndReport.cpp
    src/tests/test_FilterMeasurementPersistenceAndReport.cpp
    src/tests/test_DexedEnvelopeMeasurement_T5.cpp
    src/tests/test_Phase20_11_VerticalDexedAndFair_T5.cpp
    src/tests/test_Phase20_11_1_InteractiveViewerComparison.cpp
    src/tests/test_Phase20_11_2_SessionRobustnessAndA11y.cpp
    src/tests/test_Phase20_11_3_DigitalExpansion.cpp
    src/tests/test_Phase20_11_4_AdvancedDigitalCampaigns.cpp
    src/tests/test_Phase20_11_5_PhysicalEstimatorsAndRelease.cpp
    src/tests/test_Phase20_11_7_ComplexEnvelopes_T1.cpp
    src/tests/test_Phase20_11_7_ComplexEnvelopes_T2.cpp
    src/tests/test_Phase20_11_7_ComplexEnvelopes_T3.cpp
    src/tests/test_Phase20_11_7_ComplexEnvelopes_T4.cpp
    src/tests/test_Phase20_11_7_ComplexEnvelopes_T5.cpp
    src/tests/test_Phase20_11_7_ComplexEnvelopes_T6.cpp
    src/tests/test_Phase20_12_FineLatency_T1.cpp
    src/tests/test_Phase20_12_AnalogDutCharacterization_T2.cpp
    src/tests/test_Phase20_12_ReversibleCompensation_T3.cpp
    src/tests/test_Integration_SmokeTest_SessionWorkflow.cpp
    src/tests/test_CalibrationProfileStore.cpp
    src/tests/test_CalibrationCompatibility.cpp
    src/tests/test_CoordinatorStateMachine.cpp
    src/tests/test_MeasurementDspUtils.cpp
    src/tests/test_MeasurementViewModelAndUI.cpp
    src/tests/test_FilterViewerPanelAndUI.cpp
    src/measurement/MeasurementSerialization.cpp
    src/measurement/MeasurementStimulusCoordinator.cpp
    src/measurement/MeasurementCaptureCoordinator.cpp
    src/measurement/LoopbackCalibrator.cpp
    src/measurement/PhysicalLoopbackAdapter.cpp
    src/measurement/DexedVerticalCampaign.cpp
    src/measurement/DexedParametricCampaignCoordinator.cpp
    src/measurement/ComplexEnvelopeAnalyzer.cpp
    src/measurement/ComplexEnvelopeCaptureSession.cpp
    src/measurement/TimingReferenceResolver.cpp
    src/measurement/ObservableComparisonEngine.cpp
    src/measurement/ComplexEnvelopeOrchestrator.cpp
    src/measurement/ComplexEnvelopeSvgRenderer.cpp
    src/measurement/ComplexEnvelopeHtmlReportGenerator.cpp
    src/measurement/ComplexEnvelopeFairExporter.cpp
    src/measurement/FineLatencyAnalyzer.cpp
    src/measurement/MeasurementDspUtils.cpp
    src/measurement/AnalogDutCharacterizer.cpp
    src/measurement/AnalogChainReversibleCompensator.cpp
    src/measurement/MeasurementSessionContracts.cpp
    src/measurement/CoordinatorStateMachine.cpp
    src/measurement/MeasurementContainerExporter.cpp
    src/measurement/MeasurementSvgGenerator.cpp
    src/measurement/MeasurementReportGenerator.cpp
    src/measurement/MeasurementComparisonReportGenerator.cpp
    src/measurement/adapters/EnvelopeMeasurementAdapter.cpp
    src/measurement/adapters/FilterMeasurementAdapter.cpp
    src/measurement/adapters/DynamicsMeasurementAdapter.cpp
    src/measurement/adapters/ModulationMeasurementAdapter.cpp
    src/measurement/adapters/casio/CasioCz101SysExFrameValidator.cpp
    src/measurement/adapters/casio/CasioCz101PatchDecoder.cpp
    src/measurement/adapters/casio/CasioCz101PatchEncoder.cpp
    src/measurement/adapters/casio/CasioCz101ObservableBinding.cpp
    src/measurement/adapters/casio/CasioCz101NativeStateProvider.cpp
    src/gui/measurement/MeasurementViewModelLoader.cpp
    src/gui/measurement/MeasurementTemporalCurveComponent.cpp
    src/gui/measurement/MeasurementFrequencyCurveComponent.cpp
    src/gui/measurement/MeasurementAudioPlayerComponent.cpp
    src/gui/measurement/MeasurementViewerPanel.cpp
    src/gui/measurement/MeasurementComparisonSession.cpp
    src/gui/measurement/MeasurementContainerListPanel.cpp
    src/gui/measurement/MeasurementDynamicsComparisonComponent.cpp
    src/gui/measurement/MeasurementStateEquivalenceCard.cpp
    src/gui/measurement/MeasurementComparisonPanel.cpp
    src/tests/test_ModelEvaluation.cpp
    src/tests/test_AdaptiveExperimentPlanner.cpp
    src/tests/test_ProfilingSessionController.cpp
    src/tests/test_ProfilingSessionCoordinator.cpp
    src/tests/test_SynthTargetLifecycleAdapter.cpp
    src/tests/test_SoundIdViews.cpp
    src/tests/test_MidiStepperIntegration_ST21_ST46.cpp
    src/tests/test_StepperCoherence_ST47_ST68.cpp
    src/tests/test_AudioLabCli.cpp
    src/cli/AudioLabCliRunner.cpp
    src/cli/AudioLabMcpServer.cpp
    src/tests/TestMain.cpp

    src/fixtures/reference_vst3/ReferenceSynthProcessor.cpp
    src/synth/SynthPitchEstimator.cpp
    src/synth/SynthEnvelopeAnalyzer.cpp
    src/synth/MidiAudioSynchronizer.cpp
    src/synth/DigitalSynthMvpProfiler.cpp
    src/synth/TargetAuditor.cpp
    src/synth/AcousticObserver.cpp
    src/synth/TargetEventDispatcher.cpp
    src/synth/ParameterExcitationEngine.cpp
    src/synth/TargetContractDiscovery.cpp
    src/synth/ExternalPluginFixture.cpp
    src/synth/SynthTargetLifecycleAdapters.cpp
    src/synth/ModelEvaluationBuilder.cpp
    src/synth/MultiObjectiveModelSelector.cpp
    src/synth/HoldoutStimulusGenerator.cpp
    src/synth/OutOfSampleHoldoutEngine.cpp
    src/synth/AdaptiveExperimentPlanner.cpp
    src/gui/session/ProfilingSessionCoordinator.cpp
    src/gui/session/ProfilingSessionController.cpp
    src/gui/soundid/SoundIdTopHeaderStrip.cpp
    src/gui/soundid/SoundIdTargetView.cpp
    src/gui/soundid/SoundIdExcitationConfigPanel.cpp
    src/gui/soundid/SoundIdProfilingRunView.cpp
    src/gui/soundid/SoundIdResultsSummaryView.cpp
    src/audio/LabAudioEngine.cpp
    src/audio/LabAudioReceiver.cpp
    src/audio/LabStimulusGenerator.cpp
    src/export/NamDatasetExporter.cpp
    src/export/LutExporter.cpp
    src/export/ModulationPresetExporter.cpp
    src/math/FarinaDeconvolver.cpp
    src/math/IntermodulationAnalyzer.cpp
    src/math/LabAnalyticEngine.cpp
    src/math/LabEnvelopeCurveAnalyzer.cpp
    src/math/analytics/FilterAnalytics.cpp
    src/math/analytics/EnvelopeAnalytics.cpp
    src/math/analytics/DynamicsAnalytics.cpp
    src/math/analytics/ModulationAnalytics.cpp
    src/math/PreScanSpectrumAnalyzer.cpp
    src/math/PreflightPingProbe.cpp
    src/math/ModulationMatrixProfile.cpp
    src/math/ModulationEstimator.cpp
    src/math/WienerHammersteinFitter.cpp
    src/math/NoiseFloorTracker.cpp
    src/math/LoopbackCalibrator.cpp
    src/calibration/CalibrationProfileStore.cpp
    src/calibration/CalibrationMatchEvaluator.cpp
    src/calibration/CalibrationSnapshot.cpp
    src/calibration/CalibrationNoiseBaselineRunner.cpp
    src/calibration/CalibrationCompatibilityEvaluator.cpp
    src/calibration/ActiveCalibrationContext.cpp
    src/calibration/LoopbackProfile.cpp
    src/calibration/LoopbackProfileStore.cpp
    src/calibration/AsyncLoopbackProfileLoader.cpp
    src/hardware/MidiIdentityDetector.cpp
    ${ABDSHARED_CODE_DIR}/HardwareDrivers/CasioCzVirtualController.cpp
    ${ABDSHARED_CODE_DIR}/HardwareDrivers/CasioNibbleCodec.cpp
    ${ABDSHARED_CODE_DIR}/HardwareDrivers/FskAudioModem.cpp
    ${ABDSHARED_CODE_DIR}/HardwareDrivers/JunoTapeModem.cpp
    ${ABDSHARED_CODE_DIR}/HardwareDrivers/SysExCodec.cpp
    ${ABDSHARED_CODE_DIR}/HardwareDrivers/NRPNParser.cpp
    ${ABDSHARED_CODE_DIR}/AudioComparator/AudioABComparator.cpp
    ${ABDSHARED_CODE_DIR}/AudioComparator/AudioABComparator_Alignment.cpp
    ${ABDSHARED_CODE_DIR}/AudioComparator/AudioABComparator_Spectral.cpp
    ${ABDSHARED_CODE_DIR}/AudioComparator/AudioABVerdictEngine.cpp
    ${ABDSHARED_CODE_DIR}/HardwareMidiDetect/JuceMidiHardwareBackend.cpp
    ${ABDSHARED_CODE_DIR}/WebView2Bridge/WebView2ResourceProvider.cpp
    ${ABDSHARED_CODE_DIR}/StudioTopology/StudioTopologyResourceProvider.cpp
    ${ABDSHARED_CODE_DIR}/StudioTopology/StudioTopologyController.cpp
    src/core/AutoTestPresetEngine.cpp
    src/core/presets/FilterPresetCatalog.cpp
    src/core/presets/ModulationPresetCatalog.cpp
    src/core/presets/DynamicsPresetCatalog.cpp
    src/core/presets/TimeAcousticPresetCatalog.cpp
    src/core/presets/CasioCzPresetCatalog.cpp
    src/core/SessionSerializer.cpp
    src/core/ProfilingSession.cpp
    src/core/ProfilingHardwareDispatcher.cpp
    src/core/ProfilingAudioCapture.cpp
    src/core/ProfilingSequencer.cpp
    src/core/SessionEventLog.cpp
    src/core/SessionManager.cpp
    src/core/HardwareContractRegistry.cpp
    src/core/HardwareContractQuarantine.cpp
    src/core/HardwareManager.cpp
    src/core/SharedHardwareContractAdapter.cpp
    src/core/plugins/PluginHostManager.cpp
    src/core/plugins/PluginHardwareContractAdapter.cpp
    src/gui/plugins/PluginWindowController.cpp
    src/gui/HardwareControlRenderer.cpp
    src/gui/SoundIdCurvePlotter.cpp
    src/gui/SoundIdMeterStrip.cpp
    src/gui/SoundIdSuiteList.cpp
    src/gui/suite/SuiteQueueModelManager.cpp
    src/gui/suite/SuiteListEventHandler.cpp
    src/gui/suite/SuiteRowLayout.cpp
    src/gui/suite/SuiteRowRenderer.cpp
    src/gui/MatrixResolutionTableComponent.cpp
    src/gui/TestPlanEstimationCardComponent.cpp
    src/gui/OperatorCardsContainerComponent.cpp
    src/gui/OperatorStepModalDialog.cpp
    src/gui/HardwareWiringDiagramComponent.cpp
    src/gui/HardwareDeviceDisplayCardComponent.cpp
    src/gui/AudioABVerificationModal.cpp
    src/gui/SessionReportManager.cpp
    src/gui/controllers/SessionIoController.cpp
    src/gui/MainHeaderController.cpp
    src/gui/SessionExecutionCoordinator.cpp
    src/gui/presentation/SessionStatusPresenter.cpp
    src/gui/Waterfall3DComponent.cpp
    src/gui/PlotterModulationTableRenderer.cpp
    src/gui/PlotterHeatmapRenderer.cpp
    src/gui/PlotterFrequencyCurveRenderer.cpp
    src/gui/soundid/SoundIdSidebarStepper.cpp
    src/gui/soundid/SoundIdHardwareCatalogSelector.cpp
    src/export/CertificationReportExporter.cpp
    src/export/CurveReportExporter.cpp
    src/export/ModelExportNaming.cpp
    src/ipc/Win32NamedPipe.cpp
    src/ipc/WorkerProcessHost.cpp
    src/synth/OutOfProcessVst3LifecycleAdapter.cpp
    src/core/ExperimentStorage.cpp
    src/core/LabDataDirectories.cpp
    src/core/LabResourcePaths.cpp
    src/core/GeneratedAcousticModel.cpp
    src/core/HoldoutSequence.cpp
    src/core/ModelHoldoutValidator.cpp
    src/core/ValidationUiSummary.cpp
    src/tests/test_WorkerProcessHost.cpp
    src/tests/test_OutOfProcessVst3LifecycleAdapter.cpp
    src/tests/test_ModelExportNaming.cpp
    src/tests/test_ExperimentStorage.cpp
    src/tests/test_LabDataDirectories.cpp
    src/tests/test_LabResourcePaths.cpp
    src/tests/test_ResourcePathHygiene.cpp
    src/tests/support/LabTestScratch.cpp
    src/tests/support/TestTelemetry.cpp
    src/tests/test_HardwareContractRangeFieldNames.cpp
    src/tests/test_HardwareContractQuarantine.cpp
    src/tests/test_DrawerHardwareQuarantineSection.cpp
    src/tests/test_StartupWarningsPanel.cpp
    # Su implementacion. Sin esta linea el target.Tests no enlaza: el test llama a
    # StartupWarningsPanel::addNotice / getNoticeText / clearNotices, y un test sin
    # su sujeto no es un test que se pueda dejar de enlazar. Son 7 externos sin
    # resolver (LNK2019) mas LNK1120. SoundIdTheme es header-only, asi que no arrastra
    # nada mas.
    src/gui/StartupWarningsPanel.cpp
    src/tests/test_MeasurementFloatingWindow.cpp
    # Su implementacion, por el mismo motivo que arriba y con la misma
    # consecuencia: el test llama a MeasurementFloatingWindow::updateTheme y a
    # closeButtonPressed. Antes vivia dentro de MainContentComponent.cpp, que este
    # target no compila, asi que sin esta linea el test no tendria sujeto y el
    # target.Tests no enlazaria (LNK2019 + LNK1120). Los dos paneles que
    # updateTheme() distingue ya estan mas arriba en esta misma lista.
    src/gui/MeasurementFloatingWindow.cpp
    src/tests/test_ContractsSnapshotDrift.cpp
    src/tests/test_ContractsCiContract.cpp
    src/tests/test_GeneratedAcousticModel.cpp
    src/tests/test_HoldoutSequence.cpp
    src/tests/test_ModelHoldoutValidation.cpp
    src/tests/test_CertificationReportExport.cpp
    src/tests/test_UiCoordinatorGovernance.cpp
    src/tests/test_Parity01GuidedVsClassic.cpp
    src/tests/test_Convergence01ExperimentClassification.cpp
    src/tests/test_Integration01GuidedVsClassicAudio.cpp
    src/profiling/MeasurementRecipeService.cpp
    src/profiling/ExperimentPlanCompiler.cpp
    src/tests/test_MeasurementRecipeParsing.cpp
    src/tests/test_MeasurementRecipeValidation.cpp
    src/tests/test_ExperimentPlanCompilation.cpp
    src/tests/test_MeasurementRecipeCanonicalHash.cpp
    src/tests/test_MeasurementRecipeRegression.cpp
    src/gui/recipes/RecipeCatalogModel.cpp
    src/gui/recipes/RecipeSummaryCardComponent.cpp
    src/gui/recipes/RecipeCatalogComponent.cpp
    src/gui/recipes/RecipeExecutionController.cpp
    src/gui/recipes/RecipeAssistanceLevelSelectorComponent.cpp
    src/gui/recipes/RecipeEditorComponent.cpp
    src/tests/test_UnifiedWorkbenchRecipeAdapter.cpp
    src/tests/test_AssistanceLevelsRecipeViews.cpp
    src/profiling/RecipePromotionService.cpp
    src/tests/test_FreeCaptureRecipePromotion.cpp
    src/profiling/TargetProfileService.cpp
    src/tests/test_TargetProfileParsing.cpp
    src/tests/test_TargetProfileValidation.cpp
    src/tests/test_TargetProfileResolution.cpp
    src/tests/test_TargetProfileNoBypass.cpp
    src/tests/support/ResolvedExecutionPlanParity.cpp
    src/tests/test_TargetProfileLegacyCharacterization.cpp
    src/tests/test_TargetProfileLegacyParity.cpp
    src/profiling/TargetProfileDraft.h
    src/tests/test_TargetProfileDexedProfile.cpp
    src/tests/test_TargetProfileDraftGeneration.cpp
    src/tests/test_TargetProfileBinaryFixity.cpp
    src/tests/test_TargetProfileDexedHosting.cpp
    src/tests/test_TargetProfileDexedBehavior.cpp
    src/tests/test_TargetProfileMidiCc.cpp
    src/tests/test_TargetProfileMidiSysEx.cpp
    src/tests/test_TargetProfileManualOperator.cpp
    src/tests/test_TargetProfileTransportSafety.cpp
    src/tests/test_TargetProfileTransportPolicy.cpp
    src/tests/support/MockMidiTransport.cpp
    src/tests/test_MidiTransportContracts.cpp
    src/hardware/preflight/HardwareTransportPreflightService.cpp
    src/tests/test_TargetProfileHardwarePreflight.cpp
    src/hardware/consent/OperatorConsentService.cpp
    src/tests/test_TargetProfileOperatorConsent.cpp
    src/hardware/transport/HardwareDispatchScheduler.cpp
    src/hardware/transport/JuceMidiTransport.cpp
    src/tests/test_TargetProfileHardwareScheduler.cpp
    src/tests/test_TargetProfilePhysicalDispatch.cpp
    src/tests/test_TargetProfileTransportFailureRecovery.cpp
    src/tests/test_VesCz101Feasibility.cpp
    src/tests/test_VesCz101SemanticControl.cpp
    src/tests/test_TargetProfileLegacyInventory.cpp
    src/profiling/TargetProfileLegacyAdapter.cpp
    src/tests/test_TargetProfileLegacyAdapter.cpp
    src/tests/test_HardwareContractRegistryCanonicalResolution.cpp
    src/tests/test_TargetProfileLegacyEndToEndParity.cpp
    src/tests/test_TargetProfileLegacyControlledAbsence.cpp
    src/tests/test_TargetProfileLegacyConsumerParity.cpp
    src/tests/test_TargetProfileLegacyHotplugParity.cpp
    src/tests/test_TargetProfilePhysicalPreflightBench.cpp
    ${ABDSHARED_CODE_DIR}/tests/test_JuceMidiHardwareBackendStrictOpen.cpp
    ${ABDSHARED_CODE_DIR}/tests/test_HardwareMidiDetectorIdentityState.cpp
    ${ABDSHARED_CODE_DIR}/HardwareMidiDetect/MidiEndpointSafetyPolicy.cpp
    ${ABDSHARED_CODE_DIR}/tests/test_MidiEndpointSafetyPolicy.cpp
    ${ABDSHARED_CODE_DIR}/tests/test_MidiEndpointSafetyPolicyWiring.cpp
    src/hardware/adapter/SharedMidiHardwareAdapter.cpp
    src/tests/test_SharedMidiHardwareIntegrationContract.cpp
    src/tests/test_AudioABCanonicalPresetRuns5D.cpp
    src/tests/test_AudioABMetricsAndDiagnostics5D.cpp
    src/math/AudioABTolerancePolicy5D.cpp
    src/tests/test_AudioABTolerancePolicy5D.cpp
    src/tests/test_AudioABComparatorAndVerdict5D.cpp
    src/tests/test_AudioABBaselineManifestValidation5D.cpp
    src/tests/test_PinkNoiseGenerator.cpp
    src/tests/test_ScopeContractsAndLifetime.cpp
    src/tests/test_ScopeBundleAndThemeParity.cpp
    src/tests/test_LoopbackProfileStore.cpp
    src/tests/test_SyntheticGroundTruthFixtures.cpp
    src/tests/test_MultiObjectiveModelSelector.cpp
    src/tests/test_OutOfSampleHoldoutEngine.cpp
    src/export/ProfileValidationScopeReportExporter.cpp
    src/tests/test_ProfileValidationScopeReportExporter.cpp
    src/export/ExportReadinessEvaluator.cpp
    src/tests/test_ConditionalExportWithMetadata.cpp
    src/tests/test_PreflightPingProbe.cpp
    src/tests/test_HardwareHookupPreflightIntegration.cpp
    src/tests/test_PresetAudit5DEngine.cpp
    src/tests/test_UniversalABComparatorIntegration.cpp

    # Guard del cuelgue sin CPU: frena los ScopedJuceInitialiser_GUI anidados en
    # TEST_CASEs y prohibe SystemClipboard en los tests. Es la causa del proceso
    # vivo con 0 % de CPU que cerró 8a19dd9, y no era una avería del entorno.
    src/tests/test_JuceInitialiserDiscipline.cpp
)

# ------------------------------------------------------------------------------
# Target: ABDAudioLab_PluginWorker (Isolated Out-of-Process VST3 Worker)
# ------------------------------------------------------------------------------
add_executable(ABDAudioLab_PluginWorker
    src/worker/PluginWorkerMain.cpp
    src/ipc/Win32NamedPipe.cpp
    src/synth/ExternalPluginFixture.cpp
    src/synth/TargetContractDiscovery.cpp
)

target_include_directories(ABDAudioLab_PluginWorker PRIVATE ${CMAKE_CURRENT_SOURCE_DIR}/src)
target_compile_definitions(ABDAudioLab_PluginWorker PRIVATE
    _CRT_SECURE_NO_WARNINGS
    NOMINMAX
    JUCE_PLUGINHOST_VST3=1
    JUCE_PLUGINHOST_AU=$<IF:$<PLATFORM_ID:Darwin>,1,0>
)
target_link_libraries(ABDAudioLab_PluginWorker PRIVATE
    juce::juce_core
    juce::juce_events
    juce::juce_data_structures
    juce::juce_graphics
    juce::juce_gui_basics
    juce::juce_audio_basics
    juce::juce_audio_processors
    juce::juce_audio_formats
    nlohmann_json::nlohmann_json
)
if(WIN32)
    target_link_libraries(ABDAudioLab_PluginWorker PRIVATE advapi32)
endif()

add_custom_command(TARGET ABDAudioLab_PluginWorker POST_BUILD
    COMMAND ${CMAKE_COMMAND} -E make_directory "${CMAKE_BINARY_DIR}/ABDAudioLab_artefacts/$<CONFIG>"
    COMMAND ${CMAKE_COMMAND} -E copy_if_different
        $<TARGET_FILE:ABDAudioLab_PluginWorker>
        "${CMAKE_BINARY_DIR}/ABDAudioLab_artefacts/$<CONFIG>/$<TARGET_FILE_NAME:ABDAudioLab_PluginWorker>"
    COMMENT "Copying ABDAudioLab_PluginWorker alongside ABDAudioLab executable"
)

target_include_directories(ABDAudioLab_Tests
    PRIVATE
        ${CMAKE_CURRENT_SOURCE_DIR}/src
        ${ABDSHARED_CODE_DIR}
)

target_compile_definitions(ABDAudioLab_Tests
    PRIVATE
        _CRT_SECURE_NO_WARNINGS
        NOMINMAX
        JUCE_PLUGINHOST_VST3=1
        JUCE_PLUGINHOST_AU=$<IF:$<PLATFORM_ID:Darwin>,1,0>
        JUCE_USE_WIN_WEBVIEW2=1
        JUCE_USE_WIN_WEBVIEW2_WITH_STATIC_LINKING=1
        ABD_TESTING=1
        # Necesario para MessageManager::runDispatchLoopUntil(): el runner Catch2 es
        # headless y debe bombear el message loop de JUCE para materializar las
        # transiciones de estado que ProfilingSessionController difiere vía callAsync.
        JUCE_MODAL_LOOPS_PERMITTED=1
)

target_link_libraries(ABDAudioLab_Tests
    PRIVATE
        Catch2::Catch2
        juce::juce_core
        juce::juce_events
        juce::juce_data_structures
        juce::juce_graphics
        juce::juce_gui_basics
        juce::juce_audio_basics
        juce::juce_audio_devices
        juce::juce_audio_formats
        juce::juce_audio_processors
        juce::juce_audio_utils
        juce::juce_dsp
        nlohmann_json::nlohmann_json
        ABDShared::ScopeCore
        ABDShared::HardwareMidiDetect
        ABDShared::StudioTopologyAssets
)

if(WIN32)
    target_link_libraries(ABDAudioLab_Tests PRIVATE dbghelp)
    if(TARGET juce::juce_webview2)
        target_link_libraries(ABDAudioLab_Tests PRIVATE juce::juce_webview2)
    endif()
endif()

if(MSVC)
    target_compile_options(ABDAudioLab PRIVATE /utf-8)
    target_compile_options(ABDAudioLab_Tests PRIVATE /utf-8)
endif()

include(CTest)
include(Catch)
catch_discover_tests(ABDAudioLab_Tests)

# ==============================================================================
# VST3 Validation Targets (Phase 20.3.B)
# ==============================================================================

juce_add_plugin(ReferenceSynth
    FORMATS VST3
    PLUGIN_MANUFACTURER_CODE "ABDS"
    PLUGIN_CODE "RefS"
    IS_SYNTH TRUE
    NEEDS_MIDI_INPUT TRUE
    NEEDS_MIDI_OUTPUT FALSE
    IS_MIDI_EFFECT FALSE
    EDITOR_WANTS_KEYBOARD_FOCUS FALSE
    COPY_PLUGIN_AFTER_BUILD FALSE
    PRODUCT_NAME "ReferenceSynth"
)

target_sources(ReferenceSynth PRIVATE
    src/fixtures/reference_vst3/ReferenceSynthProcessor.h
    src/fixtures/reference_vst3/ReferenceSynthProcessor.cpp
    src/fixtures/reference_vst3/ReferenceSynthGroundTruth.h
)

target_compile_definitions(ReferenceSynth PRIVATE
    JUCE_WEB_BROWSER=0
    JUCE_USE_CURL=0
    JUCE_VST3_CAN_REPLACE_VST2=0
)

target_link_libraries(ReferenceSynth PRIVATE
    juce::juce_audio_processors
    juce::juce_audio_utils
    juce::juce_dsp
    juce::juce_recommended_config_flags
    juce::juce_recommended_warning_flags
)

juce_add_console_app(ABDAudioLab_Vst3Validation
    PRODUCT_NAME "ABDAudioLab_Vst3Validation"
)

target_sources(ABDAudioLab_Vst3Validation PRIVATE
    src/apps/Vst3ValidationMain.cpp
    src/synth/ExternalPluginFixture.h
    src/synth/ExternalPluginFixture.cpp
    src/synth/TargetContractDiscovery.h
    src/synth/TargetContractDiscovery.cpp
    src/synth/TargetAuditor.cpp
    src/synth/AcousticObserver.cpp
    src/synth/TargetEventDispatcher.cpp
    src/synth/ParameterExcitationEngine.cpp
    src/synth/SynthPitchEstimator.cpp
    src/synth/SynthEnvelopeAnalyzer.cpp
    src/synth/MidiAudioSynchronizer.cpp
)

target_include_directories(ABDAudioLab_Vst3Validation PRIVATE
    ${CMAKE_CURRENT_SOURCE_DIR}/src
)

target_compile_definitions(ABDAudioLab_Vst3Validation PRIVATE
    JUCE_PLUGINHOST_VST3=1
    JUCE_PLUGINHOST_AU=$<IF:$<PLATFORM_ID:Darwin>,1,0>
)

target_link_libraries(ABDAudioLab_Vst3Validation PRIVATE
    juce::juce_audio_processors
    juce::juce_audio_formats
    juce::juce_audio_utils
    juce::juce_dsp
    nlohmann_json::nlohmann_json
    juce::juce_recommended_config_flags
    juce::juce_recommended_warning_flags
)

# ==============================================================================
# ABDAudioLab_MetrologicalCore — Pure C++20 / JUCE-core Metrology Static Library
# ==============================================================================

add_library(ABDAudioLab_MetrologicalCore STATIC
    src/audio/LabStimulusGenerator.cpp
    src/math/FarinaDeconvolver.cpp
    src/math/LabEnvelopeCurveAnalyzer.cpp
    src/math/WienerHammersteinFitter.cpp
    src/math/LabAnalyticEngine.cpp
    src/math/IntermodulationAnalyzer.cpp
    src/math/PreflightPingProbe.cpp
    src/math/analytics/FilterAnalytics.cpp
    src/math/analytics/EnvelopeAnalytics.cpp
    src/math/analytics/DynamicsAnalytics.cpp
    src/math/analytics/ModulationAnalytics.cpp
    src/synth/SynthPitchEstimator.cpp
    src/synth/SynthEnvelopeAnalyzer.cpp
    ${ABDSHARED_CODE_DIR}/AudioComparator/AudioABComparator.cpp
    ${ABDSHARED_CODE_DIR}/AudioComparator/AudioABComparator_Alignment.cpp
    ${ABDSHARED_CODE_DIR}/AudioComparator/AudioABComparator_Spectral.cpp
    ${ABDSHARED_CODE_DIR}/AudioComparator/AudioABVerdictEngine.cpp
)

target_include_directories(ABDAudioLab_MetrologicalCore PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/src
    ${ABDSHARED_CODE_DIR}
)

target_compile_definitions(ABDAudioLab_MetrologicalCore PUBLIC
    _CRT_SECURE_NO_WARNINGS
    NOMINMAX
)

target_link_libraries(ABDAudioLab_MetrologicalCore PUBLIC
    juce::juce_core
    juce::juce_audio_basics
    juce::juce_audio_formats
    juce::juce_dsp
    nlohmann_json::nlohmann_json
)

if(MSVC)
    target_compile_options(ABDAudioLab_MetrologicalCore PRIVATE /utf-8)
endif()

# ==============================================================================
# ABDAudioLab_Cli — Offline Theoretical Metrology Analyzer
# ==============================================================================

juce_add_console_app(ABDAudioLab_Cli
    PRODUCT_NAME "ABDAudioLab_Cli"
    VERSION "2.1.0"
    COMPANY_NAME "ABDSynths"
)

target_sources(ABDAudioLab_Cli PRIVATE
    src/BuildVersion.h
    src/cli/AudioLabCliRunner.h
    src/cli/AudioLabCliRunner.cpp
    src/cli/AudioLabMcpServer.cpp
    src/apps/AudioLabCliMain.cpp
    src/synth/ExternalPluginFixture.h
    src/synth/ExternalPluginFixture.cpp
    src/synth/TargetContractDiscovery.h
    src/synth/TargetContractDiscovery.cpp
)

target_include_directories(ABDAudioLab_Cli PRIVATE
    ${CMAKE_CURRENT_SOURCE_DIR}/src
    ${ABDSHARED_CODE_DIR}
)

target_compile_definitions(ABDAudioLab_Cli PRIVATE
    _CRT_SECURE_NO_WARNINGS
    NOMINMAX
    JUCE_ASIO=0
    JUCE_WASAPI=1
    JUCE_DIRECTSOUND=1
    JUCE_ALSA=0
    JUCE_JACK=0
    JUCE_PLUGINHOST_VST3=1
    JUCE_PLUGINHOST_AU=$<IF:$<PLATFORM_ID:Darwin>,1,0>
)

target_link_libraries(ABDAudioLab_Cli PRIVATE
    ABDAudioLab_MetrologicalCore
    juce::juce_events
    juce::juce_audio_devices
    juce::juce_audio_processors
    juce::juce_audio_utils
    juce::juce_recommended_config_flags
    juce::juce_recommended_warning_flags
)

if(MSVC)
    target_compile_options(ABDAudioLab_Cli PRIVATE /utf-8)
endif()

add_custom_command(TARGET ABDAudioLab_Cli POST_BUILD
    COMMAND ${CMAKE_COMMAND} -E make_directory "${CMAKE_BINARY_DIR}/ABDAudioLab_artefacts/$<CONFIG>"
    COMMAND ${CMAKE_COMMAND} -E copy_if_different
        $<TARGET_FILE:ABDAudioLab_Cli>
        "${CMAKE_BINARY_DIR}/ABDAudioLab_artefacts/$<CONFIG>/$<TARGET_FILE_NAME:ABDAudioLab_Cli>"
    COMMENT "Copying ABDAudioLab_Cli alongside ABDAudioLab executable"
)

