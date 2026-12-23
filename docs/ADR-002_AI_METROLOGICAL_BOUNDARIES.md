# ADR-002: Fronteras Metrológicas de la IA, Sinergia `ABDShared` y Entrenamiento Residual Genérico `RTNeural`

- **Estado:** Aceptado e Implementado (`2026-11-16`)
- **Hito Asociado:** `HITO-AI-STUDY-01` ([ROADMAP.md](ROADMAP.md))
- **Alcance Transversal:** `ABDAudioLab` <-> `ABDShared` <-> `ABDNeuModMakr`

---

## 1. Decisión Arquitectónica: Frontera Metrológica Innegociable y Genericidad

### 1.1 Neutralidad y Genericidad Total frente al DUT
`ABDAudioLab` es un laboratorio de metrología genérico y agnóstico del dispositivo bajo prueba (`DUT`). Ningún módulo de la aplicación (`src/`, `WebUI/`, `tools/`, CLI/MCP) puede introducir particularidades, ramas condicionales, mapas de parámetros o constantes físicas acopladas a una marca, sintetizador o pedal concreto. Toda especificidad de un equipo reside exclusivamente en contratos declarativos externos (`contracts/hardware/*.json`), y cualquier grabación o modelo concreto citado en validaciones se emplea únicamente como caso externo de prueba.

### 1.2 Exclusión de IA Generativa / Restauradora en Ruta de Medición
`ABDAudioLab` actúa como instrumento de medición científica de hardware y síntesis (`DUT`). Por ello queda **prohibida de forma absoluta** la inserción de modelos generativos o restauradores en la ruta de señal medida del DUT:

| Familia / Modelo | Origen Auditado | Regla en `ABDAudioLab` | Justificación Física |
|---|---|---|---|
| `WebNeuralEngine.ts` | `ABDNeuModMakr` | **Bloqueado / No portar** | Heurísticas JS elementales sin inferencia WebGPU/ONNX real; muy inferior a `SynthPitchEstimator` C++ (`±0.005 cents`) y a `AcousticIntelligence.ts`. |
| `AudioSR` (96 kHz) | `ABDNeuModMakr` | **Prohibido en DUT** | Inventa armónicos ultrasónicos por difusión latente, falsificando pendientes reales de filtro (12/24 dB/oct) y aliasing real. |
| `DeepFilterNet 3` / `RNNoise` | `ABDNeuModMakr` | **Prohibido en ruta de medida** | Borra el piso de ruido térmico (`NoiseFloorTracker`), dispersión $\sigma$ (*ACB*) y soplido BBD/analógico. |
| `MusicGen` / `HTDemucs` | `ABDNeuModMakr` | **Prohibido en DUT** | Sustitución generativa incompatible con excitación controlada estímulo-respuesta (`NamDatasetExporter`). |

---

## 2. Arquitectura Transversal Consolidada (`ABDShared`)

Se evita toda duplicación entre aplicaciones consolidando las piezas válidas en `@abdsynths/shared` (`D:\desarrollos\ABDSynths\ABDShared`):

1. **Pre-triaje acústico determinista (`@abdsynths/shared/dsp/acoustic-intelligence`):**
   - Implementado en TypeScript puro en `Code/DspCore/AcousticIntelligence/AcousticIntelligence.ts` (`detectPitchYinMpm`, `hzToMidiAndCents`, `extractAcousticDescriptors`, `classifyAcousticTakeForLab`).
   - Consumido directamente en el comparador A/B (`UniversalABComparatorModal.js`: `inspectWavFileAcoustic`) al cargar archivos WAV en Deck A o Deck B para clasificar tomas externas sin invocar ninguna red neuronal.
2. **Orquestación IA y Honestidad (`@abdsynths/shared/ai` + `CopilotShell`):**
   - `CloudByokClient.ts`, `LocalLlmClient.ts` (Ollama/LM Studio/vLLM validado con `ssrf.ts`), `CopilotOrchestrator.ts`, `aiHonestyCore.ts`, `ModelRegistry.ts` y `abd_model_store.py`.
   - En `ABDAudioLab.exe`, el Copilot opera en memoria sobre WebView2 conectado a las 15 herramientas MCP nativas (`AudioLabMcpServer.cpp` -> `AudioLabWebComponent.cpp` action `mcpJsonRpc` -> `LabGuideAdapter.registerMcpTools()`).
   - La capa IA forense del comparador A/B y el Copilot son **estrictamente de solo lectura (`read-only`) sobre el `EvaluationSnapshot`** (`ARCH-04` / `ARCH-06`); ninguna respuesta textual puede alterar tolerancias (`AudioABTolerancePolicy5D`), métricas ni `ExportReadiness`.
   - Las herramientas MCP con efecto en disco o hardware (`audiolab_capture_hardware` exige `confirmHardwareCapture: true`) requieren confirmación explícita de operador.
3. **Ejecución Python bajo demanda (`juce::ChildProcess`):**
   - En lugar de levantar un demonio HTTP permanente (`:7860` con polling cada 10 s), `ABDAudioLab` invoca los workers científicos (`tools/train_nam_rtneural.py` y `tools/fit_greybox_laws.py`) bajo demanda por `juce::ChildProcess` con lectura línea a línea de JSON por `stdout`.

---

## 3. Ontología de Honestidad y Trazabilidad (`provenance`)

1. **Contratos Hardware (`Grey-Box Contract Drafter`):**
   - El extractor de tablas MIDI/NRPN de manuales en `ContractInspectorModal.js` (determinista por defecto, ampliable con LLM Local/BYOK) etiqueta obligatoriamente cada control extraído con `provenance: "Inferred"`.
   - Ningún control `Inferred` pasa a `UserConfirmed` sin validación empírica HIL y confirmación explícita (`Confirm HIL`) en el inspector.
2. **Modelos Residuales Neurales (`tools/train_nam_rtneural.py`):**
   - Rechaza entrenar si no existe par real `(input.wav, target.wav)` (prohibidas curvas simuladas).
   - Impone alineación por correlación cruzada FFT, división temporal estricta **80% entrenamiento / 20% Holdout (`OutOfSampleHoldout`)**, exportación a cabecera C++20 `alignas(16)` (`rtneural_model_weights.h`) sin asignaciones dinámicas y sellado criptográfico en `neural_provenance.json` (SHA-256 de entradas WAV y salidas `.json` / `.h`).
3. **Ajuste de Leyes Físicas (`fit_greybox_laws.py` / `stage4_export.js`):**
   - Cuando no existe una curva real en disco o el entorno no es Desktop, la UI muestra estado vacío honesto en lugar de presentar resultados de `--self-test` o constantes fijas de demostración.

---

## 4. Validación Empírica del Pipeline Genérico (`NamDatasetExporter -> RTNeural .h`)

Como prueba externa de validación del pipeline genérico en `tools/train_nam_rtneural.py` (`AbdRtNeuralResidual16x16`: línea causal FIR de 16 taps + MLP `16 -> 16 -> 1` con activación `tanh` y optimizador Adam en NumPy, `80` épocas, split Holdout `80/20`), se ejecutó sobre tomas reales de un filtro analógico resonante bajo alta resonancia (dataset externo de validación `VCF_08`, campaña `step2_filters_20261110_074247`) en Python `3.14.7` + NumPy `2.3.3` (CPU):

### Coste de Memoria y Cómputo Real-Time C++20
- **Parámetros escalares:** `305` (`W1`: 256, `b1`: 16, `W2`: 16, `b2`: 1, `W_skip`: 16)
- **Memoria estática (`float32`, `alignas(16)`):** `1220` bytes (`1.19 KiB`)
- **Coste por muestra (operaciones lineales + `tanh` x 16):** `593` MAC/add ops/muestra (`28.46 MFLOPs` a `48 kHz`)

### Resultados Medidos sobre Holdout Out-of-Sample (`20%` final)

| Toma (`step2_filters_20261110_074247`) | SR (Hz) | Lag FFT | Train / Holdout (muestras) | Baseline Escalar Holdout `ESR` | Baseline Lineal FIR-16 Holdout `ESR` | `RTNeural 16x16` Holdout `ESR` | Tiempo CPU (80 ép.) |
|---|---:|---:|---:|---:|---:|---:|---:|
| **`VCF_08_n36.wav`** (MIDI 36) | 44100 | 4557 | 42213 / 10554 | `-1.43 dB` | `-1.83 dB` | **`-1.85 dB`** (`+0.42 dB` vs escalar; `+0.02 dB` vs FIR-16) | `6.66 s` |
| **`VCF_08_n60.wav`** (MIDI 60) | 44100 | 4806 | 42006 / 10502 | `-1.41 dB` | `-3.23 dB` | **`-3.23 dB`** (`+1.82 dB` vs escalar; `+0.00 dB` vs FIR-16) | `4.67 s` |

### Conclusión Técnica del Benchmark
1. El pipeline extremo a extremo en Python/NumPy (`train_nam_rtneural.py` -> `.json` -> `.h` `alignas(16)` -> `neural_provenance.json` SHA-256) es rápido (`4.7 s` a `6.7 s` en CPU sin requerir CUDA ni servidor de 8 GB) y genera una cabecera C++20 con huella mínima (`1.2 KB`, apta para tiempo real sin heap allocation).
2. Sin embargo, cuando los archivos de entrada y salida proceden de **osciladores analógicos free-running no enganchados en fase** (`wav_sw` vs `wav_hw` de un sintetizador completo), la deriva de fase/Q entre osciladores limita cualquier modelador muestra a muestra (~`-1.85 dB` a `-3.23 dB` de ESR temporal).
3. **Criterio operativo adoptado:**
   - Para **circuitos excitados sincrónicamente desde una única fuente** (`NamDatasetExporter`: pedales de saturación, fuzz, stages de filtro aislados donde el hardware recibe exactamente `input.wav`), usar el entrenador residual `RTNeural` (`train_nam_rtneural.py`).
   - Para **sintetizadores completos con osciladores free-running y leyes de control acopladas**, priorizar el **ajuste analítico Grey-Box (`fit_greybox_laws.py` / `knob_law`)** combinado con el veredicto invariante en fase (`AudioABComparator` espectral por bandas de 1/3 de octava + envolvente).
