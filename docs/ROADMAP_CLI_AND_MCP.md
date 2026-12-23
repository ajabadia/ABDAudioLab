# Roadmap Específico de CLI, Captura Headless y Servidor MCP (`ABDAudioLab_Cli`)

**Proyecto:** ABDAudioLab (Universal Black-Box Musical Hardware Profiler)
**Documento:** `docs/ROADMAP_CLI_AND_MCP.md`
**Versión del Documento:** 1.1.0
**Fecha de Actualización:** 2026-11-15
**Manual Técnico Asociado:** [docs/cli_reference.md](cli_reference.md)

---

## 1. Misión y Principios Rectores

El ejecutable `ABDAudioLab_Cli` lleva el motor metrológico científico de `ABDAudioLab` fuera de la interfaz gráfica para operar en tres escenarios sin fricción:
1. **Línea de comandos e integración CI/CD** (análisis reproducible de WAVs, descomposición por etapas, ajuste de leyes de potenciómetros, generación de estímulos, captura física headless, renderizado VST3 y comparación A/B por bandas con códigos de salida estrictos).
2. **Servidor MCP nativo (`--mcp`)** por `JSON-RPC 2.0` sobre `stdio` para la comunidad de audio abierto y agentes de IA externos.
3. **Puente compartido en memoria para el Copilot de Escritorio (`CopilotShell` en `ABDAudioLab.exe`)**.

### Reglas Arquitectónicas (Cero Duplicación)

1. **Un único motor metrológico compartido (`ABDShared` + `ABDAudioLab_MetrologicalCore`):** Toda la matemática DSP (Farina/Kirkeby, Schroeder EDC y detección modal, NSDF/YIN Pitch, paridad armónica H2..H8 y duty cycle en `DspMetrologicalProbes.h`, aislamiento por etapas, Wiener-Hammerstein, IMD SMPTE/CCIF, ajuste de curvas de potenciómetros y `AudioABComparator` por 5 bandas en `ABDShared`) reside en módulos C++ comunes compilados una sola vez y enlazados por `ABDAudioLab`, `ABDAudioLab_Tests` y `ABDAudioLab_Cli`. Queda prohibido copiar fórmulas o mantener variantes paralelas entre escritorio y CLI.
2. **Fuente única de verdad declarativa (`CliModeDescriptor` + `--schema`):** Cada modo y subcomando se describe una sola vez en C++ con sus flags, claves JSON de manifest, esquema de salida y ejemplos. A partir de ese registro único se generan en paralelo:
   - la ayuda contextual en consola (`--list-modes`, `--help <modo>`),
   - el esquema introspeccionable (`--schema`),
   - el contrato `tools/list` del servidor MCP (`--mcp`),
   - el catálogo de herramientas invocables desde `CopilotOrchestrator` en la app de escritorio, y
   - la verificación documental de [docs/cli_reference.md](cli_reference.md).
3. **Códigos de salida deterministas para automatización:**
   - `0`: ejecución completa y verificaciones superadas.
   - `1`: error de E/S, archivo WAV inválido/faltante o fallo metrológico.
   - `2`: error de sintaxis, argumentos incompletos, rangos inválidos o JSON malformado.
   - `3`: umbral A/B (`--fail-on warn|fail` en `compare`) incumplido.
4. **Regla Gate de Cierre por Fase (Paridad Funcional e Interactiva en Escritorio, Cero Forks):**
   - Ninguna fase (`HITO-CLI-02B`, `03`, `04`) se considera cerrada si sus capacidades existen solo en el binario CLI.
   - Toda nueva función matemática/DSP creada para el CLI (`stage_diff`, `analyzeReverbTailModes`, `knob_law`, 5 bandas con signo, etc.) **debe promoverse** a `ABDShared` / `ABDAudioLab_MetrologicalCore` (enlazado por `ABDAudioLab`, `ABDAudioLab_Tests` y `ABDAudioLab_Cli`) y **quedar implementada con funcionalidad completa e interactividad UI** en la versión de escritorio (`ABDAudioLab.exe`, IPC C++ + React WebView2), además de actualizar [docs/cli_reference.md](cli_reference.md).

---

## 2. Arquitectura de Convergencia: Escritorio, CLI, MCP y Copilot

Desplegar CLI, Servidor MCP (`HITO-MCP-01`) y Documentación (`HITO-CLI-DOC-01`) **en paralelo sobre el mismo despachador C++** garantiza que cualquier capacidad nueva quede disponible inmediatamente en cuatro consumidores sin duplicar código:

```mermaid
flowchart LR
    Core["ABDShared + ABDAudioLab_MetrologicalCore + Audio/MIDI/VST3 Services"] --> Dispatch["CliCommandDispatcher (JSON Request -> JSON Result)"]
    Dispatch --> Cli["ABDAudioLab_Cli (Terminal / Manifest / Anclaje / CI)"]
    Dispatch --> Mcp["ABDAudioLab_Cli --mcp (JSON-RPC 2.0 stdio para Agentes Externos)"]
    Dispatch --> Desktop["AudioLabWebComponent IPC -> CopilotOrchestrator (ABDAudioLab.exe)"]
    Dispatch --> Tests["ABDAudioLab_Tests (Catch2 [cli] / Regresión)"]
```

### ¿Cómo aprovecha el Copilot de Escritorio (`ABDAudioLab.exe`) el Servidor MCP?

La versión de escritorio con `CopilotShell` y `CopilotOrchestrator` (`@abdsynths/shared/ai`) se beneficia directamente sin duplicar herramientas ni levantar subprocesos innecesarios:

1. **Canal principal en proceso (Desktop Native Tool Bridge):** `AudioLabWebComponent.cpp` enlaza el mismo registro de herramientas JSON que expone el servidor MCP. Cuando el usuario pide en `CopilotShell` (dentro de `ABDAudioLab.exe`) analizar una toma fuera de sesión, aislar señal húmeda, ajustar una curva de potenciómetro o lanzar una comparativa A/B por bandas, `CopilotOrchestrator` invoca la herramienta con los mismos esquemas JSON Schema validados y bajo las reglas de honestidad de `AiActionDeclaration` (solo lectura o confirmación explícita antes de escribir en disco o disparar hardware).
2. **Interoperabilidad externa por `stdio` (`ABDAudioLab_Cli --mcp`):** Agentes externos (Claude Desktop, Cursor, Antigravity o scripts propios) consumen exactamente el mismo catálogo desde el binario CLI autocontenido, sin necesitar GUI, Node.js ni Python instalado.

---

## 3. Cuadro Resumen de Hitos del Ecosistema CLI y MCP

| Hito | Alcance Principal | Estado | Dependencias / Artefactos |
|---|---|---|---|
| **HITO-CLI-01** | Reparación de bugs actuales, códigos de salida `0`/`1`/`2`, parseo seguro, selector `--channel`, `--help <modo>`, `--list-modes`, `--schema`, `--include-curves`, `--export-ir`, `--format` y tests `[cli]` | **Completado (71/71 assertions `[cli]`)** | [AudioLabCliRunner.h](../src/cli/AudioLabCliRunner.h), [AudioLabCliRunner.cpp](../src/cli/AudioLabCliRunner.cpp), [test_AudioLabCli.cpp](../src/tests/test_AudioLabCli.cpp) |
| **HITO-CLI-02A** | **Prioridad Inmediata (Metrología Estéreo y Anclaje):** `stereoMetrics` globales + `gain_snr`, `anchorJobId` en `manifest.json`, `taps[]` en `delay`, `tailToDirectDb` + *Comb Ringing* + sesgo modal L/R en `reverb`, y paridad armónica `even`/`odd`/`h2..h8` + `dutyCyclePercent` en `ABDShared` | **Completado (183/183 assertions `[cli]`)** | `HITO-CLI-01`, [DspMetrologicalProbes.h](../../ABDShared/Code/AudioAnalytics/DspMetrologicalProbes.h), [AudioLabCliRunner.cpp](../src/cli/AudioLabCliRunner.cpp) |
| **HITO-CLI-02B** | **Expansión Analítica Offline y A/B por Bandas:** `ABDAudioLab_MetrologicalCore` + `CliCommandDispatcher`, `compare` (`AudioABComparator` 5 bandas con signo), `stage_diff` (`wet_extract`), `knob_law` (`sweep_fit`), `waveshaper`, `modulation`, `imd`, `linear_check`, generador `stimulus` y `contract validate` + paridad funcional e interactiva en Desktop (`ABDAudioLab`) | **Completado (269/269 `[cli]`, 67/67 `[audioab]`)** | `HITO-CLI-02A`, `AudioABComparator` (`ABDShared`), `DspMetrologicalProbes.h`, `UniversalABComparatorModal.js`, `AudioLabWebComponent.cpp` |
| **HITO-CLI-03** | Grabación física desde consola (`devices list`, `calibrate noise`, `calibrate loopback`, `record`/`capture` con audio + MIDI Note/PC/CC/NRPN/contrato, `capture-campaign`) y sidecars JSON metrológicos | **Completado (300/300 assertions `[cli]`)** | `HITO-CLI-02B`, `AudioMidiInterfaceDetector`, `PreflightPingProbe`, `AudioLabCliRunner.cpp` |
| **HITO-CLI-04** | Subcomando `vst3` headless (`inspect`, `audit`, `render`) y extensión de `compare` para comparativa cruzada directa contra plugins VST3 (`HW grabado vs VST3`, `VST3 vs VST3`, `AudioABVerdictEngine`) | **Completado (300/300 assertions `[cli]`)** | `HITO-CLI-02B`, `HITO-CLI-03`, `ExternalPluginFixture`, `ABDShared/AudioComparator` |
| **HITO-CLI-DOC-01** | Manual técnico vivo y casos particulares (anclaje, descomposición `stage_diff`, curvas `knob_law`, *Comb Ringing*, paridad armónica, VST3 y MCP) en [docs/cli_reference.md](cli_reference.md), validado contra `--schema` en paralelo a cada fase | **Completado (sincronizado con HITO-CLI-01..04 y HITO-MCP-01)** | [docs/cli_reference.md](cli_reference.md), `--schema` |
| **HITO-MCP-01** | Servidor MCP nativo (`ABDAudioLab_Cli --mcp` por `JSON-RPC 2.0` sobre `stdio`), catálogo unificado de `Tools` y `Resources` (*Hardware Datasheets*) + puente en memoria para Copilot de Escritorio | **Completado (317/317 [cli] + puente en memoria ABDAudioLab)** | `HITO-CLI-01`..`04`, `nlohmann::json`, `AudioLabWebComponent`, `CopilotOrchestrator` |

---

## 4. Detalle Técnico por Hito

### HITO-CLI-01: Endurecimiento, Corrección de Bugs y Observabilidad Base (Fase 1)

**Objetivo:** Hacer fiable `ABDAudioLab_Cli` para uso real inmediato corrigiendo fallos detectados en auditoría sin romper compatibilidad con los manifests existentes.

**Entregables clave:**
1. **Refactorización testable (`AudioLabCliRunner`):** Extraer la lógica de [AudioLabCliMain.cpp](../src/apps/AudioLabCliMain.cpp) a `src/cli/AudioLabCliRunner.h/.cpp` y añadir cobertura unitaria automática en `src/tests/test_AudioLabCli.cpp` (`[cli]`).
2. **Corrección de errores críticos:**
   - Propagar exit code `1` cuando una sonda suelta o cualquier job del manifest devuelve `"error"` (manteniendo la escritura del reporte JSON para diagnóstico; añadir `--allow-partial` cuando se desee continuar el lote devolviendo `0`).
   - Eliminar crashes por excepciones no capturadas en `std::stod`/`std::stoi` cuando faltan argumentos o son no numéricos; validar rangos y tipos devolviendo exit code `2`.
3. **Selector de canal (`--channel mono|left|right|mid|side`):** Evitar cancelaciones de fase al sumar L+R en señales estéreo invertidas, chorus o cabinets estéreo, tanto en CLI como por campo `"channel"` en `manifest.json`.
4. **Simetría CLI/Manifest e introspección:**
   - Añadir `--midi-note <0..127>` (y alias `--note`), documentar `--notes-json`, aceptar aliases `"holdSec"`/`"hold"`, `"minFreqHz"`/`"minF"` y `"maxFreqHz"`/`"maxF"`.
   - Implementar `--list-modes`, `--help <modo>` y `--schema` (fuente única para documentación y futuro MCP).
5. **Exportación rica y legible:**
   - `--include-curves`: adjunta espectro `(Hz, dB)` / fase en `filter` y taps `h1Taps` / `h2Taps` en `wiener_hammerstein`.
   - `--export-ir <ruta.wav>`: vuelca a WAV PCM 24-bit la respuesta impulsional deconvolucionada con Kirkeby (`filter --submode kirkeby`).
   - `--format pretty|json|summary|markdown`: salida legible por humano o CI.

---

### HITO-CLI-02A: Metrología Estéreo Real, Anclaje de Campaña y Sondas Enriquecidas (Fase 2A - Prioridad Inmediata)

**Objetivo:** Eliminar puntos ciegos detectados en campañas reales de validación hardware vs software (RackAmp / A007 / Chorus / tcDeepVerb) sin dependencias de hardware en vivo ni reestructuración CMake bloqueante, dejando usable el CLI de inmediato para comparar cadenas completas por etapas y barridos de nivel.

**Entregables clave:**
1. **Bloque común `stereoMetrics` + modo `gain_snr`:**
   - Emitir el bloque `stereoMetrics` en todos los modos (y como núcleo de `--mode gain_snr`): `rmsStereoDbfs` (energía conjunta $0.5 \cdot (RMS_L^2 + RMS_R^2)$ inmune a cancelación de fase), `rmsLeftDbfs`, `rmsRightDbfs`, `rmsMonoSumDbfs`, `phaseCancellationDb`, `lrBalanceDb` y `stereoCorrelation`.
   - Evita errores críticos como la cancelación de fase al sumar mono `0.5*(L+R)` en chorus o en cadenas con *allpass* en serie en graves (`N36`) y detecta de inmediato desequilibrios resonantes entre L y R.
   - El modo `gain_snr` integra además suelo de ruido, SNR y detección de clipping digital mediante `DynamicsAnalytics::analyzeGainTones`.
2. **Sonda de anclaje en `manifest.json` (`anchorJobId`):**
   - Permitir declarar `"anchorJobId": "<id>"` en la raíz de `manifest.json` apuntando a un job de referencia o *bypass*.
   - El CLI evalúa primero ese job ancla y añade a todos los demás jobs métricas relativas al ancla (`hwRmsRelAnchorDb`, `swRmsRelAnchorDb`, `deltaRelAnchorDb`), haciendo toda la campaña inmune a pequeños cambios físicos de ganancia del previo de la interfaz de audio entre días o tomas.
3. **Enriquecimiento de `delay` (multi-tap) y `reverb` (`tailToDirectDb` + *Comb Ringing* + sesgo modal L/R):**
   - En `--mode delay`: además de `firstEchoDelayMs`, devolver array `taps[]` con los primeros 3 a 5 ecos (`delayMs`, `levelDbfs`, `decayFromPrevDb`) y roll-off de agudos por repetición para calibrar Time, Feedback y LPF de amortiguación en una sola pasada.
   - En `--mode reverb`: además de $T_{60}/T_{30}/T_{20}$ (Schroeder EDC), devolver `tailToDirectDb` (diferencia en dB entre RMS de la cola `[trimStartSec .. trimEndSec]` y RMS del impulso inicial `[0 .. trimStartSec]`), más detector de resonancias metálicas (*Comb Ringing*) y asimetría estéreo modal (`spectralCrestDb`, top-3 `dominantModesHz[]` con frecuencia y prominencia en dB, y `lrTailBalanceDb`) sobre notas tenidas o impulsos.
4. **Paridad armónica (`even`/`odd`/`h2..h8`) y ciclo de trabajo en `ABDShared`:**
   - Ampliar `ABDShared/Code/AudioAnalytics/DspMetrologicalProbes.h` (que actualmente calcula THD sobre `H2..H5` y `estimatePulseDutyCycle`) para exponer `evenThdPercent`, `oddThdPercent`, `evenToOddDb`, `dcOffset`, `dutyCyclePercent` y los armónicos individuales `h2Db..h8Db` relativos a $f_0$.
   - Exponer estos campos en `self_osc`, `pitch` y el futuro `waveshaper` para distinguir saturación asimétrica de válvulas/diodos (armónicos pares y desplazamiento DC) frente a compresión simétrica de tipo `tanh` (impares), además del ancho de pulso real en osciladores.

---

### HITO-CLI-02B: Consolidación CMake, Comparador por 5 Bandas (`compare`), Aislamiento de Etapa (`stage_diff`), Ajuste de Knobs (`knob_law`) y Estímulos (Fase 2B)

**Objetivo:** Unificar la matemática compartida bajo `ABDAudioLab_MetrologicalCore` y completar el conjunto de analizadores offline diferenciales, generador de estímulos y comparador espectral A/B sin salir de consola.

**Plan técnico:**
1. **Consolidación CMake (`ABDAudioLab_MetrologicalCore`) y despachador único:**
   - Extraer los `.cpp` puros de `src/math/`, `src/synth/` (sin plugin hosting GUI), `src/core/HardwareContractQuarantine*` y `ABDShared/Code/AudioComparator/` a una librería estática única en [CMakeLists.txt](../CMakeLists.txt). Enlazarla desde `ABDAudioLab`, `ABDAudioLab_Tests` y `ABDAudioLab_Cli`, separando además un único despachador JSON (`CliCommandDispatcher`).
2. **Subcomando/modo `compare` conectado a `AudioABComparator` por 5 bandas con signo:**
   - Evolucionar `ABDShared/Code/AudioComparator/AudioABComparator` (actualmente `fftSize = 1024` y agregación absoluta sin signo en 3 bandas en `AudioABComparator_Spectral.cpp`) para soportar alta resolución espectral (`fftSize >= 4096`) y deltas firmados (`candDb - refDb`) en 5 bandas (`sub: 20..120 Hz`, `low: 120..400 Hz`, `mid: 400..2500 Hz`, `high: 2500..8000 Hz`, `air: 8000..20000 Hz`) más correlación espectral.
   - Exponerlo tanto por subcomando `ABDAudioLab_Cli compare --ref <hw.wav> --cand <sw.wav> [--fail-on warn|fail]` como por `--mode compare` en `manifest.json`, señalando desequilibrios inmediatos (ej. `+4.9 dB` en banda `sub < 120 Hz` por falta de HPF de cabinet).
3. **Aislamiento de señal húmeda y descomposición por etapas (`--mode stage_diff` / `wet_extract`):**
   - Dado `--wav <con_efecto.wav> --ref-wav <etapa_anterior.wav>`, estima por mínimos cuadrados el factor de paso directo ($\alpha$) y micro-alineación temporal, extrae el residuo húmedo puro $w(t) = y(t) - \alpha x(t)$ (con `--export-wet <wet.wav>`) y devuelve `dryFeedthroughDb`, `wetIsolatedRmsDbfs`, `wetToDryDb`, `dryWetPhaseCorrelation` (alerta temprana de cancelación de fase al mezclar paralelo/50%) y `lrWetBalanceDb`.
4. **Ajustador determinista de leyes de potenciómetros (`--mode knob_law` / `sweep_fit`):**
   - Recibe una serie de pares `(knobPosition, wav_or_metric)` en `manifest.json` o CLI y ajusta automáticamente múltiples familias de hardware: lineal, polinómica Horner (grados 2, 3 y 4), exponencial ($a \cdot b^x + c$), potenciómetro *Audio Taper* (`A`, `C`, `W`) y *piecewise* por tramos.
   - Devuelve $R^2$ de cada familia, `maxAbsError` y la expresión lista para copiar en C++20 o tabla de interpolación.
5. **Resto de modos offline (`waveshaper`, `modulation`, `imd`, `linear_check`):**
   - `waveshaper`: conecta `DynamicsAnalytics::analyzeWaveShaperRamps` (curva estática I/O entrada/salida, útil cuando el clipping duro satura ajustes polinómicos de orden 3) combinado con paridad armónica `even`/`odd`/`h2..h8` de `DspMetrologicalProbes.h`.
   - `modulation`: conecta `ModulationAnalytics::analyzeCyclicModulator` (`rateHz`, `depthPercent`, `asymmetry` para LFO, Chorus, Flanger, Phaser).
   - `imd`: conecta `IntermodulationAnalyzer` para ensayos SMPTE (`60 Hz + 7 kHz`) y CCIF (`19 kHz + 20 kHz`) con `totalImdPercent`, `d2Percent` y `d3Percent`.
   - `linear_check`: conecta `DynamicsAnalytics::evaluateLinearBypass` para verificar linealidad frente a saturación.
6. **Subcomando `stimulus` y `contract validate`:**
   - `stimulus`: reutiliza `LabStimulusGenerator`, `FarinaDeconvolver` e `IntermodulationAnalyzer` para generar excitaciones deterministas WAV (24-bit PCM o 32-bit float) con metadatos JSON opcionales:
     `ABDAudioLab_Cli stimulus --type <farina_sweep|pilot_sweep|white_noise|pink_noise|sine|amp_ramp|smpte_imd|ccif_imd|sync_pulses|nam_calibration> --out <stim.wav> [--sr 48000] [--dur-sec 4] [--min-f 20] [--max-f 20000] [--bits 24|32f]`.
   - `contract validate`: valida perfiles JSON de hardware contra el esquema oficial y reporta advertencias o cuarentenas sin abrir GUI.
7. **Gate Obligatorio de Cierre (`02B` -> Escritorio):**
   - Enlazar también `ABDAudioLab` (escritorio) y `ABDAudioLab_Tests` contra `ABDAudioLab_MetrologicalCore` (cero `.cpp` duplicados en `CMakeLists.txt`).
   - Promover `analyzeReverbTailModes` (`tailToDirectDb`, *Comb Ringing*, sesgo L/R), `stage_diff` (`wet_extract`) y `knob_law` a `DspMetrologicalProbes.h` / `ABDAudioLab_MetrologicalCore`.
   - Implementar la funcionalidad y la interactividad UI en la app de escritorio (`ABDAudioLab.exe`): comparador A/B por 5 bandas con signo en `AudioABVerificationModal` / vista A/B, extractor de etapa húmeda `stage_diff`, ajustador interactivo de leyes de potenciómetro `knob_law` y métricas `reverb`/`delay` ampliadas.

---

### HITO-CLI-03: Grabación de Equipos Físicos y Calibración desde Consola (Fase 3)

**Objetivo:** Permitir capturar equipos analógicos, pedales, módulos Eurorack y sintetizadores hardware directamente desde línea de comandos o automatización nocturna, aplicando los mismos controles de seguridad y calibración que la versión de escritorio.

**Subcomandos y capacidades planificadas:**
1. **Descubrimiento hardware (`devices list`):**
   - Enumera dispositivos de audio WASAPI/ASIO disponibles (nombre, canales E/S, frecuencias soportadas) y puertos MIDI In/Out con autoidentificación mediante `AudioMidiInterfaceDetector` y `MidiIdentityDetector`.
2. **Calibración previa headless (`calibrate noise` y `calibrate loopback`):**
   - `calibrate noise`: mide suelo de ruido (Fase 2A) sobre el canal seleccionado y advierte si supera el umbral recomendado (`> -55 dBFS`).
   - `calibrate loopback`: ejecuta la sonda de latencia de bucle cerrado (Fase 2B) con `LoopbackCalibrator`, detecta posible `Direct Monitoring` activo y guarda el perfil reutilizable en `LoopbackProfileStore` (`--profile <id>`).
3. **Grabación unitaria y disparo MIDI (`record` / `capture`):**
   - `ABDAudioLab_Cli record --device "<in/out>" --in-ch 1 --out-ch 1 [--midi-out "<port>" --contract <hardware.json>] [--midi-note 60 --velocity 100 --note-off-sec 1.5] --stimulus <farina_sweep|wav:ruta.wav|...> --out <capture.wav> [--ref-out <ref.wav>]`.
   - Ejecuta pre-triaje con `PreflightPingProbe` para abortar antes de grabar si hay silencio total o clipping digital (`>= -0.5 dBFS`).
   - Compensa la latencia medida en `calibrate loopback`, aplica opcionalmente el envío controlado de Program Change / CC / NRPN / SysEx definido en el contrato, y graba el `.wav` limpio junto con un archivo hermano `.meta.json` (sample rate, canales, latencia compensada, contrato aplicado, estado MIDI, nivel pico/RMS y flags de integridad).
4. **Campañas por lotes (`capture-campaign --recipe <campaign.json> --out-dir <dir>`):**
   - Barrido automatizado de una matriz de parámetros MIDI (cutoff, resonancia, drive, envolvente) o notas clave (`keytrack`) generando un `manifest.json` ya alineado para encadenar inmediatamente `--manifest` o comparativa contra VST3.

---

### HITO-CLI-04: Hosting VST3 Headless y Comparación Cruzada Universal (Fase 4)

**Objetivo:** Poder comparar en igualdad de condiciones: (a) **equipo físico grabado vs otra grabación de audio**, (b) **equipo físico grabado vs plugin VST3** (ya sea WAV contra WAV o renderizando el VST3 en el acto con exactamente la misma excitación y eventos MIDI), y (c) **VST3 vs VST3** en pruebas de regresión.

**Plan técnico:**
1. **Subcomando `vst3` (`inspect`, `audit`, `render`):**
   - Absorbe las capacidades de [Vst3ValidationMain.cpp](../src/apps/Vst3ValidationMain.cpp) (`ExternalPluginFixture`, `TargetContractDiscovery`, `TargetAuditor`, `ParameterExcitationEngine`) manteniendo binario compacto mediante enlace modular o plugin-host bajo demanda.
   - `vst3 inspect --plugin <ruta.vst3>`: extrae parámetros, rangos normalizados y mapa MIDI/contrato.
   - `vst3 audit --plugin <ruta.vst3>`: comprueba determinismo, limpieza de estado al reiniciar (`reset`) y presencia de NaNs/denormals.
   - `vst3 render --plugin <ruta.vst3> [--stimulus <stim.wav>] [--midi-note 60 --dur-sec 2.0] [--param id=val ...] --out <sw.wav>`: renderiza el plugin offline (o con el mismo estímulo usado al grabar el hardware en `HITO-CLI-03`) dejando el audio listo para comparar o medir.
2. **Extensión de `compare` con hosting VST3 (`AudioABComparator` + `AudioABVerdictEngine` de `ABDShared`):**
   - Amplía el subcomando `compare` introducido en `HITO-CLI-02B` (donde ya operan **Audio vs Audio** y el desglose por 5 bandas con signo) con renderizado VST3 directo e inspección de veredicto 5D:
     - **Audio vs Audio:** `ABDAudioLab_Cli compare --ref <hw_o_toma1.wav> --cand <toma2_o_sw.wav> [--align] [--normalize-gain] [--fail-on warn|fail] [--export-null-wav <residuo.wav>]`.
     - **Audio Grabado vs Plugin VST3 directo:** `ABDAudioLab_Cli compare --ref <hw_grabado.wav> --cand-vst3 <emulacion.vst3> --stimulus <excitacion.wav> [--vst3-preset <state.json>] [--align] [--fail-on warn|fail]`. El CLI renderiza automáticamente el VST3 con el mismo estímulo y compara al vuelo contra la toma física grabada.
   - Expone el veredicto científico unificado (`PASS` / `WARN` / `FAIL`), alineación sub-muestra, `ESR dB`, residuo `MAE` / `RMSE`, correlación espectral y delta firmado por 5 bandas (`sub/low/mid/high/air`) o 24 bandas / tercios de octava de `AudioABComparator`.

---

### HITO-CLI-DOC-01: Documentación Técnica Viva y Casos Particulares (Migrado de `ROADMAP.md`)

**Objetivo:** Elaborar y mantener al día el manual canónico ([docs/cli_reference.md](cli_reference.md)) para el uso de `ABDAudioLab_Cli.exe` tanto en pipelines de CI/CD como en análisis interactivo, captura física y comparación A/B desde terminal.

**Evolución en paralelo al código:**
Cada nuevo modo o subcomando introducido en `HITO-CLI-01`..`04` exige actualizar en el mismo lote su descriptor en C++ (`--schema`) y su ficha en [docs/cli_reference.md](cli_reference.md). En CI o scripts de verificación (`tools/`), se contrastarán los modos y flags de `ABDAudioLab_Cli --schema` frente a la documentación para evitar guías obsoletas.

#### Casos Particulares Cubiertos (Nucleo Original + Expansión):
1. **Modo Manifest por Lote (`--manifest <json>`) y Sonda de Anclaje (`anchorJobId`):**
   - Estructura del contrato JSON de entrada (`manifest.json` con array de `jobs` y `"anchorJobId"` opcional en raíz para invarianza respecto al previo de la interfaz de audio).
   - Campos de contexto metrológico: `mode`, `wav`, `compareWav`, `channel`, `startSec`, `durSec`, `nominalHz`, `midiNote`, `pivotNote`.
   - Generación del informe comparativo (`--out report.json`) con bloque `stereoMetrics`, métricas relativas al ancla (`hwRmsRelAnchorDb`, `swRmsRelAnchorDb`, `deltaRelAnchorDb`) y política de salida (`--allow-partial`).
2. **Auto-oscilación, Paridad Armónica y Ciclo de Trabajo (`--mode self_osc` / `pitch`):**
   - Estimación de pico sub-bin con interpolación parabólica sobre FFT con ventana Blackman-Harris, NSDF y cruces por cero.
   - Desglose de paridad armónica (`evenThdPercent`, `oddThdPercent`, `evenToOddDb`, `h2Db..h8Db`, `dcOffset`, `dutyCyclePercent`) para distinguir asimetría de válvulas/diodos y ancho de pulso real.
   - Parámetros clave: `--start-sec`, `--dur-sec`, `--nominal-hz`, `--midi-note`, `--channel`.
3. **Seguimiento de Teclado VCF (`--mode keytrack`):**
   - Regresión lineal robusta ($R^2$) sobre estimaciones de frecuencia a lo largo de múltiples notas MIDI.
   - Mapeo de pendiente (octavas por octava) y pivote espectral (`--pivot-note`, `--notes-json`).
4. **Análisis de Envolventes ADSR (`--mode envelope`):**
   - Detección de umbrales 10%-90% para tiempo de ataque, decaimiento exponencial, ratio de sostenimiento y tiempo de liberación.
   - Parámetros: `--note-on-sec`, `--note-off-sec`, `--hold-sec`.
5. **Detección de Ecos y Delay Multi-Tap (`--mode delay`):**
   - Extracción de retardo temporal absoluto y relativo por correlación cruzada de envolvente.
   - Array `taps[]` (primeros 3 a 5 ecos con `delayMs`, `levelDbfs`, `decayFromPrevDb`), balance `echoToDirectDb`, atenuación LPF y correlación estéreo.
6. **Caracterización de Reverberación, `tailToDirectDb` y *Comb Ringing* (`--mode reverb`):**
   - Curva de decaimiento Schroeder (Energy Decay Curve - EDC).
   - Cálculo de $T_{60}$, $T_{30}$, $T_{20}$, `tailToDirectDb` (`[trimStartSec .. trimEndSec]` vs `[0 .. trimStartSec]`), detección de resonancias metálicas (*Comb Ringing*: `spectralCrestDb`, top-3 `dominantModesHz[]`) y `lrTailBalanceDb`.
7. **Respuesta en Frecuencia y Transferencia VCF/HPF (`--mode filter`):**
   - Deconvolución con regularización Kirkeby (`--export-ir <ir.wav>`) o estimación PSD Welch contra señal de excitación de referencia (`--ref-wav`).
   - Extracción de punto de corte a -3 dB, resonancia, factor Q y pendiente de caída (dB/oct).
8. **Identificación No Lineal (`--mode wiener_hammerstein` y `--mode waveshaper`):**
   - Ajuste polinómico estático desacoplado de las etapas LTI de entrada (`h1`) y salida (`h2`), más curva estática de transferencia I/O en `waveshaper` con paridad armónica para saturaciones fuertes o clipping asimétrico, con exportación opcional de taps (`--include-curves`).
9. **Descomposición por Etapas (`stage_diff`), Ajuste de Knobs (`knob_law`) y Comparativa A/B (`compare`) (`HITO-CLI-02B..04`):**
   - Aislamiento de señal húmeda $w(t) = y(t) - \alpha x(t)$ con detección de inversión de fase, ajuste automático de leyes de potenciómetros (Lineal, Horner, Exponencial, Audio Taper `A`/`C`/`W`, *piecewise*), generación de estímulos replicables, captura física y comparativa cruzada por 5 bandas con signo (`WAV vs WAV` y `HW vs VST3`).

---

### HITO-MCP-01: Servidor MCP Nativo para Comunidad, Agentes y Copilot de Escritorio (Migrado de `ROADMAP.md`)

**Objetivo:** Exponer las capacidades metrológicas de `ABDAudioLab_Cli` como un servidor **MCP (Model Context Protocol)** autocontenido y agnóstico de lenguaje/framework, orientado a la comunidad de audio (constructores DIY, desarrolladores en Rust/FAUST/WebAudio/Max/Python/NAM y entusiastas que documentan hardware físico real), al mismo tiempo que comparte contrato con el Copilot interno de `ABDAudioLab.exe`.

#### 1. Principio Comunitario (Cero Dependencia de JUCE / C++)
* El servidor MCP permite medir, analizar, capturar y documentar **pedales analógicos/digitales, cabinets e IRs acústicas, multiefectos rack, módulos Eurorack, sintetizadores y plugins VST3** trabajando sobre archivos WAV estándar o hardware conectado.
* Distribución como binario nativo único (`ABDAudioLab_Cli --mcp` hablando **JSON-RPC 2.0 sobre `stdio`** con `nlohmann::json`), evitando obligar al usuario final de la comunidad a instalar Python, Node.js, toolchains C++ ni librerías externas.

#### 2. Catálogo de Herramientas Metrológicas por Dominio Físico (`Tools`)
* **Pedales de Overdrive / Fuzz / Distorsión / Amplificadores:** `audiolab_measure_nonlinear` (`wiener_hammerstein`, `waveshaper`, `imd`, paridad armónica `even`/`odd`/`h2..h8`, compresión estática entrada/salida y evaluación de aliasing).
* **Cabinets, Altavoces e Impulsos (IRs) / EQ Analógicos:** `audiolab_measure_transfer` (`filter` con inversión de Kirkeby o PSD de Welch, respuesta en frecuencia $H(f)$, fase mínima/exceso, frecuencias de resonancia, exportación IR y corte a -3 dB / pendiente dB/oct).
* **Multiefectos, Delays, Modulación y Reverbs Externas:** `audiolab_measure_delay` (`taps[]`, retardo en ms, `echoToDirectDb`), `audiolab_measure_reverb` (EDC Schroeder, $T_{60}/T_{30}/T_{20}$, `tailToDirectDb`, *Comb Ringing* `spectralCrestDb`, `dominantModesHz[]`, `lrTailBalanceDb`) y `audiolab_measure_modulation` (rate/depth/asimetría LFO, Chorus, Phaser).
* **Eurorack, Sintetizadores y Calibración de Etapas/Controles:** `audiolab_measure_pitch_tracking` (`self_osc`, `pitch`, `keytrack` en V/Oct o Hz/V con $R^2$, nota pivote y `dutyCyclePercent`), `audiolab_measure_envelope` (`envelope` ADSR 10%-90%), `audiolab_extract_wet_stage` (`stage_diff` con $\alpha$, `dryWetPhaseCorrelation` y residuo húmedo) y `audiolab_fit_knob_law` (`knob_law` con ajuste Lineal/Horner/Exponencial/Audio Taper y expresión C++20).
* **Estímulos, Captura Física y Comparativa / Validación A-B Cruzada:**
  - `audiolab_run_manifest` para lotes reproducibles con `stereoMetrics` y sonda `anchorJobId` (HW real vs pedal clonado, IR capturada, plugin FAUST/Rust/JUCE o red neuronal).
  - `audiolab_generate_stimulus` (`HITO-CLI-02B`).
  - `audiolab_capture_hardware` con verificación preflight de seguridad y consentimiento explícito del operador (`HITO-CLI-03`).
  - `audiolab_compare_audio` con error global de ganancia y deltas firmados por 5 bandas (`sub/low/mid/high/air`) en `HITO-CLI-02B`, más `audiolab_render_vst3` y `AudioABVerdictEngine` en `HITO-CLI-04`.

#### 3. Exportación de "Hardware Datasheets" Abiertos (`Resources` y Contrato Documental)
* Emisión estandarizada de fichas metrológicas reproducibles (**JSON Schema + informe Markdown legibles por humanos e IAs**), incluyendo condiciones de medida (sample rate, headroom, excitación empleada, ventanas temporales), pensadas para publicarse y compararse en repositorios comunitarios abiertos de hardware documentado.
* Incluir en los `Resources` del servidor la documentación de metodología de captura (niveles recomendados, pre-roll, barridos logarítmicos/ruido blanco para Kirkeby/Welch, desconexión de *Direct Monitoring*) para que cualquier usuario pueda replicar mediciones limpias desde su interfaz de audio.

#### 4. Integración Directa en Escritorio (`CopilotShell` / `CopilotOrchestrator`)
* En `ABDAudioLab.exe`, las herramientas MCP de solo lectura (`audiolab_measure_*`, `audiolab_fit_knob_law`, `audiolab_compare_audio`) se exponen mediante el puente nativo de WebView2 sin arrancar otro proceso.
* Las herramientas con efecto en hardware o disco (`audiolab_capture_hardware`, `audiolab_generate_stimulus`, exportación de IRs o `--export-wet` en `audiolab_extract_wet_stage`) quedan marcadas con confirmación explícita de operador conforme a la política de honestidad de `ABDShared`.
