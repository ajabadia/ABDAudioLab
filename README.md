# ABDAudioLab — Universal Black-Box Hardware Profiler & Measurement Robot

[![C++20](https://img.shields.io/badge/C%2B%2B-20-blue.svg)](https://en.cppreference.com/w/cpp/20)
[![JUCE](https://img.shields.io/badge/JUCE-8.0.4-orange.svg)](https://juce.com/)
[![CMake](https://img.shields.io/badge/CMake-3.22%2B-green.svg)](https://cmake.org/)
[![License](https://img.shields.io/badge/License-Proprietary-red.svg)]()

**ABDAudioLab** es una plataforma y banco de pruebas científico para ingeniería inversa y perfilado *Black-Box* y *Grey-Box* de hardware musical (sintetizadores, módulos Eurorack y procesadores de señal).

Automatiza la inyección de estímulos acústicamente calibrados (barridos exponenciales de Farina, impulsos Dirac Delta, rampa lineal y secuencias de sincronización multi-tono), captura la respuesta en un búfer circular *lock-free* y graba en tiempo real archivos `.wav` de 24-bit en disco, calculando mediante análisis estadístico:
1. **La Media ($\mu$)**: Curva de respuesta y comportamiento nominal de control (Hz, ms, dB).
2. **La Desviación Estándar ($\sigma$)**: Factor de deriva térmica, ruido analógico y dispersión (*Analog Circuit Behavior / ACB*).
3. **Tablas de Búsqueda (LUTs)**: Archivos C++ `.h` con estructuras `alignas(16) static const AbdBatchedPoint` optimizadas para SIMD y compatibles con emuladores en tiempo real (`chowdsp_utils`).
4. **Contenedor `.abdlabtest`**: Paquete ZIP autónomo y portable que integra el manifiesto de sesión, matrices binarias, grabaciones raw WAV y sumas de verificación.

---

## 🚀 Características Principales

* **Interfaz Gráfica Moderna (*SoundID Architecture*)**:
  * **Pantalla Splash Flotante Inmediata (< 50ms)**: Telemetría de inicio con sondeo de interfaces de audio y carga de contratos.
  * **Trazador de Curvas Interactivo (`SoundIdCurvePlotter`)**: Renderizado de curvas paramétricas en tiempo real con rejilla logarítmica Hz/dB.
  * **Plan de Sesión y Cola de Pruebas (`SoundIdSuiteList`)**: Gestión interactiva de tests con activación/bypass individual, creación de tests personalizados y visualización de progreso dinámico (`RUNNING X/N` $\rightarrow$ `DONE [OK]`).
  * **Cajón de Hardware & Módulos (`SlideInDrawer`)**: Selección de catálogo basada en contratos JSON dinámicos con fichas visuales de hardware y soporte para los 31 submódulos Roland AIRA.
  * **Tira de Vúmetros Estéreo (`SoundIdMeterStrip`)**: Monitorización de nivel RMS/Pico con calibración de ganancia y botón de inicio/parada maestro.
  * **Diálogo de Calibración de Bucle (`LoopbackCalibrationModal`)**: Medición de latencia de ida y vuelta (RTL) y respuesta en frecuencia del interfaz de audio.
* **Capa de Abstracción de Hardware y Síntesis (`IHardwareController` / `ISynthTarget`)**:
  * **Digital Synth & VST3 Plugin Profiler (Fase 20)**: Motor de perfilado experimental y metrológico de sintetizadores digitales hardware y plugins VST3/AU mediante arquitectura de tres capas (`Receta -> TargetContract -> ISynthTarget`). Cero hardcodeo de marcas o CCs; descubrimiento dinámico de parámetros y capacidades (`PluginContractDiscovery`) vs contratos declarativos hardware (`HardwareContractRegistry`).
  * **Mock Virtual-Analog DSP**: Modelo interno de filtro resonante de 4 polos con saturación $\tanh$ y ruido térmico simulado para auto-tests y CI/CD.
  * **Roland AIRA Modular (SysEx/CC)**: Soporte completo de tramas `RQ1`/`DT1`, los 31 submódulos internos y matriz de ruteo virtual.
  * **Generic MIDI CC**: Controlador parametrizable para sintetizadores hardware estándar.
  * **Manual Eurorack (Operator-Assisted)**: Modo guiado para módulos analógicos puros con confirmación interactiva por teclado (**Barra Espaciadora**).
* **Generador y Grabador de Audio en Tiempo Real**:
  * Silencio de calibración de ruido térmico, Dirac Delta, Ruido Blanco determinista (LCG), Ruido Rosa (Voss-McCartney), Tono 1 kHz, Onda Cuadrada 1 kHz, Rampa Lineal y Barrido Logarítmico de **Farina (2000)**.
  * **Grabación Directa a Disco**: Guardado automático de archivos de audio `.wav` PCM de 24-bit sin pérdida por cada punto medido en la carpeta de sesión.
* **Persistencia y Seguridad de Datos**:
  * Empaquetador `.abdlabtest` ([SessionSerializer](src/core/SessionSerializer.h)) con compresión ZIP.
  * Flujos de `Save`, `Save As...` y autoguardado periódico en segundo plano.
  * Diálogos de salvaguarda de 3 opciones (*Purgar* vs *Invalidar* vs *Cancelar*) al editar o borrar pruebas con datos grabados.

---

## 🛠️ Requisitos del Sistema y Compilación

### Requisitos
* **Sistema Operativo**: Windows 10 / 11 (64-bit).
* **Compilador**: Microsoft Visual Studio 2022 o 2026 (MSVC con soporte C++20).
* **CMake**: 3.22 o superior.

### Compilación Rápida (Script Automatizado)
```cmd
./build.bat
```

Para compilar y ejecutar inmediatamente:
```cmd
./build.bat run
```

El ejecutable resultante se genera en:
```
build/ABDAudioLab_artefacts/Release/ABDAudioLab.exe
```

---

## 📁 Estructura del Repositorio

```
ABDAudioLab/
├── CMakeLists.txt              # Configuración CMake, JUCE 8.0.4 y C++20
├── build.bat                   # Script de compilación automática MSVC
├── contracts/                  # Especificaciones JSON de hardware
│   └── hardware/               # Contratos por modelo (Mock, AIRA, MIDI CC, Eurorack...)
├── assets/                     # Recursos gráficos, logotipos e imágenes de hardware
├── docs/                       # Documentación técnica y arquitectura
│   ├── ROADMAP.md              # Mapa de ruta y fases del proyecto
│   ├── ARCHITECTURE.md         # Arquitectura detallada y reglas de tiempo real
│   ├── HARDWARE_PROTOCOLS.md   # Especificaciones SysEx Roland, MIDI CC y FSK
│   ├── MATHEMATICAL_MODELS.md  # Fórmulas Farina, Wiener-Hammerstein y estadísticas
│   └── QA_TEST_PLAN.md         # Plan de calidad y pruebas de laboratorio
├── src/
│   ├── main.cpp                # Ventana principal, navegación SoundID y secuenciador
│   ├── audio/                  # Motor de audio, generador y receptor lock-free
│   ├── core/                   # Secuenciador, sesiones, registro de contratos y serializador .abdlabtest
│   ├── synth/                  # Motor de perfilado de sintetizadores digitales, contratos y fixtures
│   ├── gui/                    # Componentes GUI estilo SoundID Reference (Gráficos, Cajones, Vúmetros, Modales)
│   ├── hardware/               # Controladores de hardware (Mock, SysEx, CC, Manual)
│   ├── math/                   # Motor analítico, desconvolución Farina, interpolador 2D y calibrador loopback
│   └── export/                 # Exportador de LUTs C++ alignas(16) y reportes JSON
└── exported_luts/              # Carpeta de salida de sesiones, audios WAV y paquetes .abdlabtest
```

---

## ⚙️ CLI Headless (`ABDAudioLab_Cli.exe`) y Servidor MCP (`--mcp`)

Además de la aplicación de escritorio, el proyecto incluye `ABDAudioLab_Cli.exe` (C++20 nativo sin dependencias externas) para automatización, CI/CD, análisis de WAVs, renderizado VST3 y operación mediante agentes de IA.

### Compilación rápida
```powershell
.\build.bat cli    # Compila únicamente ABDAudioLab_Cli.exe (modo rápido)
.\build.bat app    # Compila ABDAudioLab.exe, PluginWorker y ABDAudioLab_Cli.exe
```

### Comandos principales del CLI
* `ABDAudioLab_Cli --help` (o sin argumentos): muestra la guía de arranque rápido; `--help <modo>` detalla las flags de un subcomando y `--schema` emite el esquema JSON completo.
* `ABDAudioLab_Cli compare`: verificación A/B (`WAV vs WAV`, `WAV vs VST3` o `VST3 vs VST3`) con veredicto 5D y exportación de residual `--export-null-wav`.
* `ABDAudioLab_Cli vst3 <inspect|audit|render>`: inspección de parámetros, auditoría determinista y renderizado offline de plugins `.vst3`.
* `ABDAudioLab_Cli devices list` / `calibrate <noise|loopback>`: descubrimiento de interfaces de audio/MIDI, suelo de ruido y latencia de loopback (`--profile`).
* `ABDAudioLab_Cli record`: grabación física con disparo MIDI (`--midi-out`, `--midi-note`, `--midi-cc`, `--midi-nrpn`), estímulo por audio (`--stimulus farina_sweep|white_noise|...`) o **equipos sin MIDI** mediante disparo por umbral de audio y pre-roll de 30 ms (`--wait-for-signal --trigger-threshold-db -45 --trigger-timeout-sec 15`, con auto-detección de pitch en el `.meta.json`).
* `ABDAudioLab_Cli capture-campaign`: campañas multi-toma desde JSON (`takes[]` o recetas estándar `abd.measurement-recipe` de `presets/profiling/`). Con `--interactive --contract <hw.json>` guía paso a paso al operador en consola leyendo `routingGuide` y `preSessionSetup`.
* `ABDAudioLab_Cli --mode <modo> --wav <audio.wav>` / `--manifest <manifest.json>`: motores DSP offline (`filter`, `self_osc`, `pitch`, `keytrack`, `envelope`, `waveshaper`, `delay`, `reverb`, `modulation`, `gain_snr`, `wiener_hammerstein`, `stage_diff`, `knob_law`, `imd`, `linear_check`).

### Instalación y uso del Servidor MCP (`--mcp`)
`ABDAudioLab_Cli.exe --mcp` levanta un servidor **Model Context Protocol (JSON-RPC 2.0 sobre `stdio`)** con **15 herramientas** y **3 recursos** (`abdaudiolab://docs/capture-methodology`, `abdaudiolab://docs/hardware-datasheet-schema`, `abdaudiolab://cli/schema`). Para conectarlo en Claude Desktop, Cursor o Antigravity, añade esta entrada a tu `mcp_config.json`:

```json
{
  "mcpServers": {
    "abdaudiolab": {
      "command": "D:\\desarrollos\\ABDSynths\\ABDAudioLab\\build\\ABDAudioLab_artefacts\\Release\\ABDAudioLab_Cli.exe",
      "args": ["--mcp"]
    }
  }
}
```
* **Seguridad MCP:** `audiolab_capture_hardware` exige `confirmHardwareCapture: true` antes de abrir hardware físico y soporta `waitForSignal` / `triggerThresholdDb` / `stimulus` / `contract` para guiar equipos sin MIDI toma a toma desde el chat.

---

## 📚 Documentación Técnica Detallada

* [Roadmap de Desarrollo](docs/ROADMAP.md)
* [Arquitectura del Sistema](docs/ARCHITECTURE.md)
* [Protocolos de Hardware](docs/HARDWARE_PROTOCOLS.md)
* [Fundamentos Matemáticos y Modelos DSP](docs/MATHEMATICAL_MODELS.md)
* [Plan de Calidad y Pruebas (QA)](docs/QA_TEST_PLAN.md)
* [Manual Técnico de `ABDAudioLab_Cli` y Servidor MCP (`--mcp`)](docs/cli_reference.md)
* [Roadmap de CLI Offline y Servidor MCP](docs/ROADMAP_CLI_AND_MCP.md)
* [Documento de Traspaso Técnico (Handoff)](docs/HANDOFF.md)

---

## 🔬 Estudio pendiente: integrar las nuevas funciones de ABDShared (grabación + IA)

> Origen: utilidad Rec Recorder de ABDNeuModMakr (roadmap §34, adelanto 2026-11-02).
> La base ya vive en `@abdsynths/shared` y es reutilizable desde ABDAudioLab (WebUI vía TS,
> C++ vía port de los algoritmos puros). Estudiar antes del próximo hito de captura/análisis.

### 1. DSP de takes + núcleo grabador (`@abdsynths/shared/dsp/take`, puro TS, cero dependencias)
- ✅ `recordingEngine.ts` (2026-11-02): máquina de estados + `pushSamples()` + WAV 16-bit
  sobre interfaz `AudioInputSource` inyectada — la WebUI puede usarlo tal cual implementando
  el adaptador; el motor C++ necesitaría port del algoritmo, no del código.
- `normalizePeak` / `normalizeRms` (con tope `maxGainDb`) / `dcBlock` — candidatos a espejo C++
  en `src/math/` junto a `NoiseFloorTracker` (misma familia funcional: acondicionamiento previo
  a la medición; el normalizador de exportación ya existe en `RawSamplerExporter`).
- `detectSilenceRanges` (puerta RMS + hangover) / `trimSilence` — contrasta con el *Adaptive
  Auto-Tail Cutoff* (Fase 1.7.5): misma necesidad, dos implementaciones; estudiar convergencia
  en un único detector con parámetros declarativos.
- `computeNoiseProfile` (nivel dBFS + bandas log + hum 50/60 Hz) — alimenta el mismo caso de uso
  que `NoiseFloorTracker.h` (`Noise_RMS`, FFT 32 bandas); el `TakeNoiseProfile` puede viajar en el
  manifiesto `.abdlabtest` como huella de ruido de la sesión.
- `classifyTake` (router chromatic/drums desde descriptores acústicos) — útil para clasificar
  automáticamente la excitación capturada (tono musical vs golpe de percusión) antes del análisis.

### 2. Contratos (`Contracts/recordingSession.ts` + `recording_session.schema.json` v1.0.0)
- `RecordingSession` / `RecordingTake` / `TransportBinding` / `TakeNoiseProfile` — estudiar mapear
  `ExperimentPlan`/`ProfilingSession` a este contrato para interoperar sesiones grabadas entre
  ABDAudioLab y ABDNeuModMakr (import de takes clasificados como estímulo de referencia A/B).

### 3. MIDI transporte (`midiLearnStore.js`: `NOTE` + `SYSEX_TRANSPORT`/MMC)
- `parseMmcCommand()` (SysEx universal `F0 7F … 06 cmd F7`) + badges `MMC PLAY/STOP/…` — reutilizable
  para control de superficies Mackie/HUI sobre el secuenciador (`ProfilingSequencer` play/stop/record).
- Los bindings discretos NOTE/MMC conviven con la matriz N:M existente (CC/NRPN/AT/PB).

### 4. Componentes WebUI compartidos (ya en `Components/`, vanilla ES)
- `VuMeter` (IN/OUT, pico + clip), `SpectrumPlotter`, `ledLadder`, `peakLED` — evaluar para la
  WebUI (`WebUI/src/`): monitorización de captura sin duplicar vúmetros (`SoundIdMeterStrip`).

### 5. IA a llevar a ABDShared (`HITO-AI-STUDY-01` completado - ver [docs/ADR-002_AI_METROLOGICAL_BOUNDARIES.md](docs/ADR-002_AI_METROLOGICAL_BOUNDARIES.md))
- `WebNeuralEngine`: **BLOQUEADO preventivamente en [ADR-002](docs/ADR-002_AI_METROLOGICAL_BOUNDARIES.md)**. La auditoría técnica confirmó que no ejecuta inferencia WebGPU/WASM real sino heurísticas JS elementales, muy inferiores al estimador NSDF parabólico de C++ (`SynthPitchEstimator.h`, ±0.005 cents). No se portará a ABDShared.
- `AcousticIntelligence.ts` y núcleo IA (`AiCore`): **Integrados en `ABDShared` y `ABDAudioLab`** (`@abdsynths/shared/dsp/acoustic-intelligence` para clasificación determinista de tomas WAV en `UniversalABComparatorModal`, `@abdsynths/shared/ai` para Copilot + MCP en memoria, `Grey-Box Contract Drafter` y worker `tools/train_nam_rtneural.py`).
- `MasterWaveEnhancer` / `AudioSlicerEngine`: NO portables hoy (dependen de UI/decoders de app); solo extraer sus núcleos DSP puros si ABDAudioLab los necesita (NCC de `LoopEditorTools`, anclaje a zero-crossing).
- Frontera metrológica estricta: prohibido el uso de modelos generativos o restauradores de audio (AudioSR, DeepFilterNet, MusicGen, HTDemucs) sobre la ruta de señal del DUT para no falsear mediciones de hardware ni datasets de `NamDatasetExporter`. Ver `docs/ROADMAP.md` (§ HITO-AI-STUDY-01).
