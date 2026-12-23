# Estudio de Generalización e Integración del Framework de Calibración por Bisección, Trazabilidad Grey-Box y Gate CI de Paridad Acústica en `ABDAudioLab`

- **Documento:** `docs/CALIBRATION_AND_PARITY_FRAMEWORK_STUDY.md`
- **Hito Asociado:** `HITO-CAL-PARITY-01` (Fase 25 — Calibración Cerrada por Bisección, Trazabilidad Firmware/DSP y Gate CI de Paridad)
- **Origen Experimental:** Proyecto hermano [`ABDMS2000`](file:///d:/desarrollos/ABDSynths/ABDMS2000/ROADMAP.md#L583-L716) (Fases `P0` a `P4`, `CalibrationTests.cpp`, `parity_ci.py`, `dsp_words_v107.json`)
- **Estado:** Implementado y Verificado (`2026-11-16`, 100% Generico): esquema [greybox_dsp_words.schema.json](contracts/greybox_dsp_words.schema.json) (`P2`), bloque opcional `bisectionCampaign` y `greyBoxMappingRef` en [hardware_profile.schema.json](../contracts/hardware/hardware_profile.schema.json) (`P1`/`P2`), runner CLI/CI [parity_calibrator_ci.py](../tools/parity_calibrator_ci.py) + suite [test_parity_calibrator_ci.py](../tools/test_parity_calibrator_ci.py) (`P1..P4`) y panel interactivo `Bisection (P1) & Parity Gate (P4)` conectado por MCP C++ en memoria en [UniversalABComparatorModal.js](../WebUI/src/components/UniversalABComparatorModal.js).

---

## 1. Resumen Ejecutivo

Durante la campaña de calibración y cierre de paridad del sintetizador **Korg MS2000** (`ABDMS2000`), nos enfrentamos a un problema clásico de los emuladores DSP complejos: **comparar presets completos (con múltiples osciladores, filtros no lineales, envolventes exponenciales, matriz de modulación y efectos en cadena) produce métricas ambiguas donde los errores de distintos bloques se enmascaran o compensan entre sí**.

Para resolverlo, desarrollamos e implementamos una metodología estructurada en **5 fases (`P0` a `P4`)** apoyada en primitivas compartidas de `ABDShared/Code/AudioAnalytics`:

1. **`P0` — Arnés Determinista de Doble Render y Oráculo Congelado**: Renderizado headless reproducible (`RenderCLI` + `run_oracle.py`) con estímulo idéntico (`.syx`, nota/acorde MIDI, velocidad, duración gate/release, `48 kHz`) e integridad verificada por SHA-256 (`hashes.json`).
2. **`P1` — Protocolo de Bisección Ortogonal de Una Sola Variable sobre `INIT Program`**: Descomposición del sintetizador en 7 experimentos ortogonales (`P1.1` a `P1.7`), activando un único subsistema cada vez sobre un parche neutro para atribuir matemáticamente cada discrepancia antes de tocar el código DSP.
3. **`P2` — Contrato Grey-Box de Trazabilidad Parámetro $\leftrightarrow$ Palabra DSP/ROM (`dsp_words.json`)**: Esquema declarativo JSON que vincula cada parámetro de usuario (`0..127`) con su dirección de tabla ROM, registro de memoria DSP (`X:`/`Y:`), formato de punto fijo (`Q23`) y ley de transferencia analítica ($R^2 > 0.9999$).
4. **`P3` — Batería de Sondas Metrológicas por Bloques (`32/32` Tests en 3 Niveles)**: Pruebas unitarias deterministas (`CalibrationTests`) que auditan leyes de transferencia (Nivel 1), sondas DSP aisladas de corte -3 dB, pendiente en dB/oct, Q, tiempos ADSR, THD%, PWM/FM/Sync y ecos (Nivel 2), y estabilidad/headroom de los 128 presets de fábrica (Nivel 3).
5. **`P4` — Score Compuesto de Paridad y Gate de No-Regresión en CI (`parity_ci.py`)**: Evaluación automatizada de un corpus representativo de presets calculando distancia espectral en 24 bandas de 1/3 de octava, correlación de envolvente RMS, balance de nivel y techo de seguridad (`0 dBFS`), bloqueando regresiones superiores al `10%` respecto a `baseline_scores.json`.

### Conclusión del Estudio de Viabilidad
**¿Es aplicable de forma general en `ABDAudioLab`?**
**Sí, al 100%.** De hecho, `ABDAudioLab` ya posee el 70% de los cimientos físicos y de interfaz (`HITO-CONTRACT-01` para Init Patch por contrato, `HITO-DSP-25` con `DspMetrologicalProbes.h` y `PresetAudit5DEngine.h`, y `HITO-AB-DIFF-01` para comparación A/B universal). Lo que se ha desarrollado en `ABDMS2000` aporta el **eslabón metodológico y de automatización que faltaba**: convertir a `ABDAudioLab` no solo en un instrumento de medición y comparación puntual, sino en un **motor automatizado de atribución de errores por bisección (`P1`), validación de contratos de firmware/LUT (`P2`/`P3`) y certificación continua CI/CD de paridad multi-preset (`P4`)** para cualquier sintetizador hardware, módulo Eurorack o plugin VST3/CLAP.

---

## 2. Inventario de Activos Desarrollados en `ABDMS2000` y Grado de Generalización

| Componente en `ABDMS2000` | Función Técnica | Grado de Reutilización en `ABDAudioLab` | Destino Canónico Propuesto |
| :--- | :--- | :--- | :--- |
| [`DspMetrologicalProbes.h`](file:///d:/desarrollos/ABDSynths/ABDShared/Code/AudioAnalytics/DspMetrologicalProbes.h) | Regresión OLS ($R^2$), sonda Goertzel, estimación -3 dB en ruido blanco, THD%, PWM duty, FM Bessel ratio, centroide armónico, detección de eco sub-ms (`detectFirstEchoTapMs`) y seguimiento KeyTrack/EG. | **100% Compartido** (ya en `ABDShared/Code/AudioAnalytics/` y re-exportado en `ABDAudioLab/src/math/analytics/`). | Mantener en `ABDShared/Code/AudioAnalytics/DspMetrologicalProbes.h` como núcleo común. |
| [`PresetAudit5DEngine.h`](file:///d:/desarrollos/ABDSynths/ABDShared/Code/AudioComparator/PresetAudit5DEngine.h) | Auditoría por lotes de bancos de 128 presets (clipping, silencio, centroide espectral, alineación de fase). | **100% Compartido** (ya en `ABDShared/Code/AudioComparator/`). | Conectar con el runner de corpus multi-preset de `ABDAudioLab`. |
| Protocolo de Bisección `P1.1`–`P1.7` ([`ROADMAP.md`](file:///d:/desarrollos/ABDSynths/ABDMS2000/ROADMAP.md#L604-L624)) | Árbol de atribución secuencial sobre `INIT Program`: Oscilador puro $\to$ VCF en ruido blanco $\to$ Resonancia/Auto-oscilación $\to$ EG A/D/R $\to$ Gain staging/THD $\to$ FX $\to$ Polifonía. | **95% Generalizable** a cualquier sintetizador sustractivo, híbrido, FM o modular mediante contratos `HITO-CONTRACT-01`. | Nuevo motor `BisectionAttributionCampaign` en `ABDAudioLab/src/profiling/`. |
| Esquema Grey-Box [`dsp_words_v107.json`](file:///d:/desarrollos/ABDSynths/ABDMS2000/DOCS/calibration/dsp_words_v107.json) | Mapeo formal de parámetro MIDI/SysEx $\to$ dirección ROM / registro DSP / formato de punto fijo / fórmula matemática y anclas empíricas. | **90% Generalizable** para emulaciones con firmware/ROM (DSP563xx, SHARC, ROMplers, tablas DCO/VCF) o componentes SPICE. | Esquema universal `contracts/schemas/greybox_dsp_words.schema.json` en `ABDShared/Assets/contracts/`. |
| Arnés de 3 Niveles [`CalibrationTests.cpp`](file:///d:/desarrollos/ABDSynths/ABDMS2000/tests/CalibrationTests.cpp) | Nivel 1 (Leyes matemáticas $R^2$), Nivel 2 (Sondas acústicas por bloque), Nivel 3 (Estabilidad 128 presets + ortogonalidad de controles). | **90% Generalizable** como plantilla de certificación ejecutable sobre cualquier `ITargetContract` (VST3 o Hardware). | `TargetCalibrationSuiteRunner` en `ABDAudioLab/src/calibration/`. |
| Gate de Paridad y CI [`parity_ci.py`](file:///d:/desarrollos/ABDSynths/ABDMS2000/Scripts/calibration/parity_ci.py) | Métrica compuesta por preset (24 bandas 1/3 oct, correlación de envolvente, RMS/Peak delta, centroide), verificación SHA-256 de referencias y gate de regresión $\le 10\%$. | **100% Generalizable** en C++ nativo dentro de `ABDAudioLab` y como modo CLI headless para pipelines CI. | Integrar en `AudioABVerdictEngine` + ejecutable CLI headless `ABDAudioLab_ParityCI`. |

---

## 3. Arquitectura de Generalización Propuesta para `ABDAudioLab`

### 3.1. Pilar 1: Campaña Guiada de Atribución por Bisección Ortogonal (`P1` $\to$ `BisectionAttributionEngine`)

En `ABDAudioLab`, el usuario actualmente puede medir curvas individuales (Paso 3) o comparar dos archivos WAV / plugins en el comparador A/B (`UniversalABComparatorModal`). Sin embargo, cuando un desarrollador está calibrando un plugin VST3 contra un sintetizador físico (o contra un emulador oráculo), necesita saber **qué bloque exacto del motor DSP es culpable de la divergencia**.

Inspirado en la Fase `P1` de `ABDMS2000`, `ABDAudioLab` puede automatizar la **Campaña de Bisección en 7 Pasos Ortogonales** partiendo del `preSessionSetup` (`Init Patch`) definido en `HITO-CONTRACT-01`:

```mermaid
flowchart TD
    Init["P0: Init Patch Determinista (HITO-CONTRACT-01)"] --> S1["Paso 1 (P1.1): Oscilador Crudo + Post-LPF (VCF abierto, Res=0, VCA Gate)"]
    S1 --> S2["Paso 2 (P1.2): VCF Cutoff Sweep sobre Ruido Blanco (Osc OFF, Noise ON)"]
    S2 --> S3["Paso 3 (P1.3): VCF Resonancia Q y Umbral de Auto-Oscilación"]
    S3 --> S4["Paso 4 (P1.4): Ley Temporal de Envolventes ADSR sobre Tono 1 kHz"]
    S4 --> S5["Paso 5 (P1.5): Escalera de Nivel y Gain Staging / THD Pre-Filtro vs Post-VCA"]
    S5 --> S6["Paso 6 (P1.6): Impulso / Barrido en Efectos Aislados (ModFX, Delay, EQ)"]
    S6 --> S7["Paso 7 (P1.7): Acorde Polifónico de 4 Notas (Headroom de Suma de Voces)"]
    S7 --> Report[" Árbol de Atribución de Discrepancias (Culprit Block Report)"]
```

- **Valor diferencial en `ABDAudioLab`**:
  - Cada paso emite un dictamen específico (p. ej.: *"Paso 1 PASS: Oscilador y antialiasing alineados ($\Delta < 0.8\text{ dB}$). Paso 2 FAIL: Pendiente de filtro medida $-12.1\text{ dB/oct}$ vs referencia $-23.8\text{ dB/oct}$ $\to$ Revisar topología de polos del VCF"*).
  - Evita ajustar ganancias o efectos para compensar un error que en realidad nacía en la ley de frecuencia de corte o en el escalado de salida del filtro.

---

### 3.2. Pilar 2: Esquema Universal de Trazabilidad Grey-Box (`P2` $\to$ `greybox_dsp_words.schema.json`)

En `ABDMS2000`, documentar formalmente en [`DOCS/calibration/dsp_words_v107.json`](file:///d:/desarrollos/ABDSynths/ABDMS2000/DOCS/calibration/dsp_words_v107.json) la relación entre el byte SysEx, la dirección ROM de la tabla del firmware (`0x26154` para cutoff, `0x25E54` para envolvente exponencial, `0x229C6` para LFO) y la instrucción exacta del DSP56362 permitió descubrir:
- Que la modulación dinámica del filtro no re-indexaba la tabla ROM con compresión `asin`, sino que el incremento de fase base se escalaba por `exp2(modOctaves)` mientras el seguimiento de teclado (`kbdOctaves`) sí entraba en la tabla.
- Que el DSP56362 aplicaba una atenuación de bus de `0.5` (`asr a`) al mezclar voces y un retorno húmedo de delay escalado por `$300000` (`0.375`).

**Generalización en `ABDAudioLab`**:
- Añadir soporte en los contratos de `ABDShared/Assets/contracts/` para una sección opcional `greyBoxMapping` (o archivo compañero `*_dsp_words.json`).
- Permitir que el motor de validación de `ABDAudioLab` contraste directamente las **curvas medidas en el dominio acústico** (en Hz, ms o dBFS) contra la **ley matemática o LUT extraída del firmware/esquemático**, reportando automáticamente el coeficiente de determinación $R^2$ y los puntos de divergencia (Nivel 1 de `CalibrationTests`).

---

### 3.3. Pilar 3: Suite de Certificación en 3 Niveles (`P3` $\to$ `TargetCalibrationSuite`)

La estructura de [`tests/CalibrationTests.cpp`](file:///d:/desarrollos/ABDSynths/ABDMS2000/tests/CalibrationTests.cpp) demostró que las pruebas de un sintetizador deben dividirse en tres niveles jerárquicos que `ABDAudioLab` puede ejecutar sobre cualquier plugin VST3 o hardware conectado:

1. **Nivel 1 — Verificación de Leyes de Transferencia y Monotonicidad**:
   - Comprueba que los barridos de parámetros clave (Pitch, Cutoff, Resonance, Attack/Decay/Release, LFO Rate, Mix de FX) son estrictamente monótonos y se ajustan a la ley declarada en el contrato con $R^2 > 0.99$.
2. **Nivel 2 — Sondas Acústicas por Bloque (`DspMetrologicalProbes`)**:
   - **2.1 Filtro Estático**: Medición de $-3\text{ dB}$ y pendiente en $\text{dB/oct}$ sobre ruido blanco interno o inyectado.
   - **2.2 Envolventes**: Cruces de umbral $10\% \to 90\%$ (Attack) y $90\% \to 10\%$ (Decay/Release) sobre portadora senoidal de $1\text{ kHz}$.
   - **2.3 Osciladores y Shaping**: Ciclo de trabajo PWM (`estimatePulseDutyCycle`), bandas laterales FM (`estimateFmSidebandToCarrierRatio`) y centroide armónico en Sync/Wavetable (`computeHarmonicCentroidHz`).
   - **2.4 No-Linealidad y Saturación**: Progresión monótona de $\text{THD}\%$ frente a drive/wavebullying y verificación de techo anti-clipping.
   - **2.5 Efectos Temporales y de Modulación**: Detección sub-milisegundo del primer eco (`detectFirstEchoTapMs`), decaimiento de feedback (`estimateFeedbackGainRatio`), separación estéreo L/R en Chorus/Ensemble y barrido de notches en Phaser.
   - **2.6 Interacción Dinámica de Filtro**: Seguimiento de teclado en semitonos/octava (`estimateKeyTrackSlope`), excursión bipolar de envolvente (`estimateEnvelopeExcursion`) y pureza de auto-oscilación (`analyzeSelfOscillation`).
3. **Nivel 3 — Auditoría Masiva de Bancos de Presets y Ortogonalidad**:
   - Renderizado automatizado de los 128 programas de fábrica (vía `PresetAudit5DEngine`) verificando ausencia total de `NaN`/`Inf`, ausencia de silencios anómalos, offset DC $< 0.05$ y techo de pico estricto $\le 0.0\text{ dBFS}$ (`peak <= 1.0f`) tanto en nota simple como en acordes polifónicos.

---

### 3.4. Pilar 4: Score Compuesto de Paridad y Gate CI de No-Regresión (`P4` $\to$ `ParityCiGateEngine`)

En la Fase `P4` de `ABDMS2000` ([`Scripts/calibration/parity_ci.py`](file:///d:/desarrollos/ABDSynths/ABDMS2000/Scripts/calibration/parity_ci.py)), definimos un **Score Compuesto de Paridad ($0\text{–}100\%$)** para un corpus congelado de presets representativos (bajos, leads, pads, arpegios, modulación secuenciada, efectos):

$$\text{CompositeScore} = 0.40 \cdot S_{\text{Spectral24Bands}} + 0.25 \cdot S_{\text{EnvelopeCorr}} + 0.20 \cdot S_{\text{LevelBalance}} + 0.15 \cdot S_{\text{CentroidMatch}}$$

Donde:
- $S_{\text{Spectral24Bands}}$: Similitud espectral en 24 bandas de 1/3 de octava ($63\text{ Hz} - 12.5\text{ kHz}$) tras normalización de sonoridad (invariante a fase libre de osciladores).
- $S_{\text{EnvelopeCorr}}$: Correlación de Pearson + similitud coseno de la envolvente RMS en ventanas de $20\text{ ms}$.
- $S_{\text{LevelBalance}}$: Penalización por desviación de RMS y pico respecto a la referencia u ocurrencia de clipping ($> 0.0\text{ dBFS}$).
- $S_{\text{CentroidMatch}}$: Concordancia del centroide espectral en octavas ($\log_2(f_{\text{cand}} / f_{\text{ref}})$).

**Integración directa en `ABDAudioLab`**:
1. **En la GUI (`UniversalABComparatorModal` y Paso 4)**:
   - Añadir el modo **"Corpus Multi-Preset Parity Campaign"**, capaz de cargar un banco `.syx` (o carpeta de presets) y comparar automáticamente un corpus de $N$ presets entre el Deck A (Hardware / Oráculo congelado con verificación SHA-256) y el Deck B (Plugin VST3 / Motor DSP).
2. **En CLI Headless para CI/CD (`ABDAudioLab_ParityRunner`)**:
   - Exportar `metrics.csv`, `parity_report.md` y `baseline_scores.json`.
   - Fallar con código de salida distinto de cero si cualquier preset retrocede más del umbral permitido (por defecto `10%`) o si un archivo de referencia viola su hash SHA-256 en `hashes.json`.

---

## 4. Plan de Implementación Propuesto en `ABDAudioLab` (`HITO-CAL-PARITY-01`)

Se propone estructurar esta incorporación en **4 Sub-Hitos incrementales** dentro del Roadmap de `ABDAudioLab`:

### Sub-Hito 1: Especificación de Campañas de Bisección (`P1`) y Trazabilidad Grey-Box (`P2`) en Contratos
- Extender `hardware_profile.schema.json` con el bloque declarativo `bisectionCampaign` (definición de los 7 pasos ortogonales sobre `Init Patch`) y el esquema `greybox_dsp_words.schema.json` para enlazar parámetros con LUTs de firmware o ecuaciones de referencia.
- Portar [`DOCS/calibration/dsp_words_v107.json`](file:///d:/desarrollos/ABDSynths/ABDMS2000/DOCS/calibration/dsp_words_v107.json) como primer contrato grey-box de referencia para Korg MS2000.

### Sub-Hito 2: Motor C++ de Atribución por Bisección (`BisectionAttributionEngine`)
- Implementar en `ABDAudioLab/src/calibration/BisectionAttributionEngine.h/.cpp` el ejecutor secuencial de los pasos `P1.1` a `P1.7` consumiendo `DspMetrologicalProbes.h`.
- Generar el informe diagnóstico automático de atribución de bloque (*Oscillator / VCF Slope / VCF Resonance / ADSR Timing / Gain Staging / FX / Polyphony Headroom*).

### Sub-Hito 3: Runner Unificado de Suite Metrológica de 3 Niveles (`TargetCalibrationSuite`)
- Generalizar la arquitectura de [`ABDMS2000/tests/CalibrationTests.cpp`](file:///d:/desarrollos/ABDSynths/ABDMS2000/tests/CalibrationTests.cpp) dentro de `ABDAudioLab` para que cualquier plugin VST3 alojado en `ABDAudioLab_PluginWorker` pueda someterse a los Niveles 1 (Leyes $R^2$), 2 (Sondas DSP por bloque) y 3 (Auditoría 5D de 128 presets + ortogonalidad).

### Sub-Hito 4: Corpus Parity Gate y Modo CI Headless (`ParityCorpusEvaluator`)
- Portar la lógica de [`Scripts/calibration/parity_ci.py`](file:///d:/desarrollos/ABDSynths/ABDMS2000/Scripts/calibration/parity_ci.py) a C++ (`ABDShared/Code/AudioComparator/ParityCorpusEvaluator.h`) manteniendo compatibilidad con el formato `hashes.json`, `baseline_scores.json` y `metrics.csv`.
- Integrar la vista de tabla multi-preset y semáforo de regresión en `UniversalABComparatorModal.js`.
