# Manual Técnico de `ABDAudioLab_Cli` (`HITO-CLI-DOC-01`)

**Herramienta:** `ABDAudioLab_Cli.exe` (Motor Metrológico Offline, Hosting VST3 y Servidor MCP de ABDSynths)
**Versión de CLI Documentada:** `v2.1.0` (`HITO-CLI-01..04` + `HITO-MCP-01` / Schema `1.2.0` / MCP `2024-11-05`)
**Fecha de Actualización:** 2026-11-15
**Hoja de Ruta Asociada:** [docs/ROADMAP_CLI_AND_MCP.md](ROADMAP_CLI_AND_MCP.md)

---

## 1. Compilación y Ubicación del Binario

`ABDAudioLab_Cli.exe` comparte exactamente los mismos módulos matemáticos C++ de `ABDAudioLab.exe`. Se compila automáticamente junto a la aplicación o de forma aislada desde la raíz del repositorio:

```powershell
# Compilación rápida solo del CLI (~unos segundos)
.\build.bat cli

# Compilación completa de escritorio + WebUI + CLI
.\build.bat app
```

Ruta de salida por defecto en Windows (`Release`):

```text
.\build\ABDAudioLab_artefacts\Release\ABDAudioLab_Cli.exe
```

---

## 2. Códigos de Salida (CI/CD y Scripts)

| Código | Significado | Comportamiento típico |
|---|---|---|
| `0` | Éxito completo | Todos los análisis superados sin error (o activado `--allow-partial`). |
| `1` | Error de ejecución o metrológico | Falta un WAV, el archivo está vacío, la ventana es muy corta o falla `--export-ir` / `--out`. Si ya se había procesado un reporte, se escribe igualmente para inspección forense. |
| `2` | Error de sintaxis o dominio | Argumento desconocido, falta valor en un flag, número inválido, ejecución sin parámetros, `--min-f >= --max-f` o JSON malformado. |
| `3` | Verdict Gate Disparado | Condición de corte activada por `--fail-on warn` o `--fail-on fail` en modo `compare`. |

---

## 3. Introspección y Opciones Globales

```powershell
ABDAudioLab_Cli                     # Guía de inicio rápido y comandos esenciales (sin parámetros)
ABDAudioLab_Cli --help              # Manual técnico completo con todas las banderas y sintaxis
ABDAudioLab_Cli --help filter       # Ayuda detallada y ejemplo de un modo concreto
ABDAudioLab_Cli --version           # Versión, número de build y timestamp ISO
ABDAudioLab_Cli --list-modes        # Directorio de los 16 motores DSP y 7 comandos agrupados por dominio
ABDAudioLab_Cli --schema            # Contrato JSON completo (fuente para docs y machine discovery)
ABDAudioLab_Cli --mcp               # Servidor nativo JSON-RPC 2.0 MCP sobre stdio
```

### Flags Globales y Comunes

| Flag | Valores / Tipo | Por defecto | Descripción |
|---|---|---|---|
| `--channel <ch>` | `mono\|left\|right\|mid\|side` | `mono` | Canal extraído antes de medir (evita cancelaciones de fase en capturas estéreo). `delay` y `reverb` conservan `L/R` para calcular correlación cruzada de cola. |
| `--format <fmt>` | `pretty\|json\|summary\|markdown` | `pretty` | Formato del informe (`pretty` JSON identado, `json` compacto, `summary` texto humano o `markdown` con tablas). |
| `--out <ruta>` | Ruta de archivo | stdout | Escribe el informe resultante creando directorios padre si no existen. |
| `--include-curves` | Flag booleano | `false` | Adjunta curvas completas (`frequenciesHz`/`magnitudeDb`/`phaseRad` en `filter`, `h1Taps`/`h2Taps` en `wiener_hammerstein`). |
| `--export-ir <wav>` | Ruta `.wav` | vacío | Solo válido con `--mode filter --submode kirkeby`. Exporta la respuesta impulsional a WAV PCM 24-bit mono (registrando `irGainScaleApplied` si el pico supera `1.0`). |
| `--allow-partial` | Flag booleano | `false` | Devuelve código `0` aunque algún job de un `--manifest` contenga `"error"` (útil en auditorías exploratorias). |
| `--anchor-job <id>` | String | vacío | Declara o sobrescribe `"anchorJobId"` del `manifest.json` para calcular `rmsRelAnchorDb` y `deltaRelAnchorDb` inmunes al previo de la interfaz. |
| `--start-sec <S>` | Segundos >= 0 | `0.0` | Desplazamiento inicial de recorte sobre el WAV. |
| `--dur-sec <D>` | Segundos >= 0 | `0.0` | Duración de la ventana de análisis (`0` = hasta el final del WAV). |
| `--trim-start-sec <S>` | Segundos >= 0 | `0.08` | Inicio de la cola tras el pico directo en `--mode reverb`. |
| `--trim-end-sec <S>` | Segundos >= 0 | `0.0` | Fin de ventana tras el pico directo en `--mode reverb` (`0` = hasta el final; si > 0 debe superar `--trim-start-sec`). |
| `--noise-floor-db <DB>` | Negativo < 0 | auto (`-85`) | Suelo de ruido manual en dBFS para `--mode gain_snr`. |

### Bloque Común `stereoMetrics`

Todos los modos (por nota en `keytrack` y por job/sonda en el resto) emiten automáticamente el objeto `stereoMetrics` calculado sobre la energía L y R reales sin sufrir cancelación de fase al sumar en mono `0.5 * (L + R)`:
* `rmsStereoDbfs`: potencia conjunta $10 \log_{10}(0.5 \cdot (E_L + E_R))$ en dBFS.
* `rmsLeftDbfs`, `rmsRightDbfs`, `rmsMonoSumDbfs`, `rmsSideDbfs`.
* `phaseCancellationDb`: `rmsMonoSumDbfs - rmsStereoDbfs` (negativo cuando hay inversión o *allpass* en contrafase).
* `lrBalanceDb`: `rmsRightDbfs - rmsLeftDbfs` (`> 0` si domina R, `< 0` si domina L).
* `stereoCorrelation`: coeficiente normalizado L/R en `[-1, +1]`.
* `peakStereoDbfs`, `peakLeftDbfs`, `peakRightDbfs`.

---

## 4. Casos Particulares y Modos de Análisis (`--mode`)

### 4.1 Modo Lote / Comparativa (`--manifest <manifest.json>`) y Sonda de Anclaje (`anchorJobId`)

Ejecuta múltiples ensayos reproducibles definidos en un array `jobs[]`. Si un job declara `compareWav` (y `compareRefWav` cuando aplica), `ABDAudioLab_Cli` analiza ambos y calcula automáticamente `deltaSwMinusHw`.

Si el manifest incluye `"anchorJobId": "<id>"` (o se pasa `--anchor-job <id>`), el CLI toma ese job como referencia de campaña (usando `rmsStereoDbfs`, o `rmsLeftDbfs`/`rmsRightDbfs`/`rmsSideDbfs` según el canal activo) y anota cada job con:
* `hw.rmsRelAnchorDb` y `sw.rmsRelAnchorDb` (nivel en dB relativo al ancla de su propia cadena),
* `anchorMetrics.deltaRelAnchorDb` (`sw.rmsRelAnchorDb - hw.rmsRelAnchorDb`), invariante frente a variaciones físicas de ganancia analógica de la tarjeta de sonido entre sesiones, y
* bloque raíz `anchor` con `anchorGainOffsetSwMinusHwDb`.

**Ejemplo de `manifest.json`:**

```json
{
  "sampleRate": 48000,
  "anchorJobId": "anchor_bypass",
  "jobs": [
    {
      "id": "anchor_bypass",
      "group": "anchor",
      "mode": "gain_snr",
      "wav": "captures/hw_bypass.wav",
      "compareWav": "captures/sw_bypass.wav"
    },
    {
      "id": "vcf_lpf_1k",
      "group": "filter",
      "mode": "filter",
      "submode": "kirkeby",
      "topology": "lowPass",
      "channel": "left",
      "wav": "captures/hw_sweep.wav",
      "refWav": "stimuli/farina_sweep.wav",
      "compareWav": "captures/sw_sweep.wav",
      "compareRefWav": "stimuli/farina_sweep.wav",
      "minFreqHz": 20,
      "maxFreqHz": 20000,
      "includeCurves": false
    },
    {
      "id": "adsr_fast",
      "group": "envelope",
      "mode": "envelope",
      "wav": "captures/hw_adsr.wav",
      "noteOnSec": 0.05,
      "noteOffSec": 1.50
    },
    {
      "id": "vcf_keytrack",
      "group": "keytrack",
      "mode": "keytrack",
      "pivotNote": 60,
      "channel": "left",
      "notes": [
        { "midiNote": 48, "wav": "captures/kt_c3.wav" },
        { "midiNote": 60, "wav": "captures/kt_c4.wav" },
        { "midiNote": 72, "wav": "captures/kt_c5.wav" }
      ]
    }
  ]
}
```

```powershell
ABDAudioLab_Cli --manifest manifest.json --format markdown --out reports/bench.md
```

*(Claves simétricas aceptadas en JSON: `midiNote` o `note`, `holdSec` o `hold`, `minFreqHz` o `minF`, `maxFreqHz` o `maxF`, `trimStartSec`, `trimEndSec`, `noiseFloorDbfs`, `channel`, `includeCurves`, `exportIrWav`.)*

---

### 4.2 Auto-oscilación y Fundamental (`self_osc`, `pitch`)

Mide frecuencia fundamental mediante pico FFT Blackman-Harris con interpolación parabólica, NSDF (`SynthPitchEstimator`) y cruces por cero, desviación en cents respecto a la referencia (`--nominal-hz` o `--midi-note`), RMS/pico en dBFS y desglose completo de paridad armónica y forma de onda sobre `H2..H8`:
* `thdPercent`, `evenThdPercent` (`H2,H4,H6,H8`), `oddThdPercent` (`H3,H5,H7`), `evenToOddDb`,
* `dcOffset` (asimetría de onda/rectificación), `dutyCyclePercent` (PWM 0%-100%) y armónicos individuales `h2Db`..`h8Db` relativos a `H1`.

```powershell
ABDAudioLab_Cli --mode pitch --wav toma_a4.wav --midi-note 69 --channel left --start-sec 0.1 --dur-sec 1.0
ABDAudioLab_Cli --mode self_osc --wav filter_res.wav --nominal-hz 440 --format summary
```

---

### 4.3 Seguimiento de Teclado VCF (`keytrack`)

Calcula la pendiente lineal OLS (ratio V/Oct, porcentaje, $R^2$, frecuencia pivote y errores máx/RMS en semitonos) a partir de varias notas MIDI grabadas.

```powershell
ABDAudioLab_Cli --mode keytrack --pivot-note 60 --channel left --notes-json "[{\"midiNote\":48,\"wav\":\"c3.wav\"},{\"midiNote\":60,\"wav\":\"c4.wav\"},{\"midiNote\":72,\"wav\":\"c5.wav\"}]"
```

---

### 4.4 Transferencia de Filtros y Deconvolución (`filter`)

Compara `--wav` frente a `--ref-wav` usando:
* **`--submode psd`:** estimación PSD Welch con suavizado 1/6 de octava (ideal para ruido blanco/rosa).
* **`--submode kirkeby`:** deconvolución de barrido exponencial Farina con regularización dependiente de frecuencia (permite exportar la IR a WAV con `--export-ir` y evaluar topologías `lowPass`, `highPass`, `bandPass`, `bandStop`, `allPass` o `comb`).

```powershell
ABDAudioLab_Cli --mode filter --submode kirkeby --topology lowPass --wav dut_sweep.wav --ref-wav ref_sweep.wav --min-f 20 --max-f 20000 --include-curves --export-ir out/dut_ir.wav --out out/filter.json
```

---

### 4.5 Envolventes ADSR (`envelope`)

Localiza el ataque alrededor de `--note-on-sec`, calcula tiempos 10%-90% (`attackMs`, `decayMs`, `releaseMs`) con `--note-off-sec` y publica `sustainDb` más promedios estadísticos `analyticsAdsr`.

```powershell
ABDAudioLab_Cli --mode envelope --wav env.wav --note-on-sec 0.05 --note-off-sec 1.50
```

---

### 4.6 Eco y Delay Multi-Tap (`delay`)

Detecta el pulso directo $p_0$, ignora la ventana inicial `--hold-sec` y mide `firstEchoDelayMs`, `echoToDirectDb`, `tailStereoCrossCorrelation` y hasta 5 taps reales en `taps[]` (`tap`, `delayMs`, `levelDbfs`, `relToDirectDb`, `decayFromPrevDb`, `spectralCentroidHz`), junto a `tapCount`, `meanDecayPerTapDb` y `dampingCentroidSlopeHzPerTap` para calibrar Time, Feedback y amortiguación LPF en una sola pasada.

```powershell
ABDAudioLab_Cli --mode delay --wav delay_impulse.wav --hold-sec 0.04
```

---

### 4.7 Reverberación, `tailToDirectDb` y *Comb Ringing* (`reverb`)

Recorta el transitorio inicial `--trim-start-sec` tras el pico directo $p_0$ hasta `--trim-end-sec` (opcional) y ejecuta la integración de Schroeder adaptativa (`T30` / `T20` / `T10`), devolviendo además:
* `directRmsDbfs`, `tailRmsDbfs` y `tailToDirectDb` (balance energético cola vs impulso directo),
* `tailLeftRmsDbfs`, `tailRightRmsDbfs`, `tailStereoRmsDbfs`, `lrTailBalanceDb` y `tailStereoCrossCorrelation`,
* **Detector modal (*Comb Ringing*):** `spectralCrestDb`, `dominantMode1Hz`, `dominantMode1ProminenceDb` y array `dominantModesHz[]` (hasta 3 modos resonantes dominantes con `freqHz`, `levelDb`, `prominenceDb`) calculado por Welch FFT sobre energía estéreo incoherente cuando `--channel mono`.

```powershell
ABDAudioLab_Cli --mode reverb --wav chamber.wav --trim-start-sec 0.08 --trim-end-sec 1.50
```

---

### 4.8 Cajas Grises No Lineales (`wiener_hammerstein`)

Alinea automáticamente `--wav` respecto a `--ref-wav` por correlación cruzada y ajusta el modelo $H_1 \rightarrow (u + a u^3) \rightarrow H_2$ devolviendo `nonLinearCoeffA`, centroides espectrales, `goodnessOfFitR2` y taps FIR (`--include-curves`).

```powershell
ABDAudioLab_Cli --mode wiener_hammerstein --wav fuzz_out.wav --ref-wav fuzz_in.wav --include-curves --out out/wh.json
```

---

### 4.9 Ganancia, SNR y Salud Estéreo (`gain_snr`)

Cuantifica niveles de canal y energía estéreo conjunta sin cancelación de fase (`rmsDbfs`, `peakDbfs`, `crestFactorDb`, `rmsStereoDbfs`, `rmsLeftDbfs`, `rmsRightDbfs`, `rmsMonoSumDbfs`, `phaseCancellationDb`, `lrBalanceDb`, `stereoCorrelation`), `dcOffset`, detección de clipping (`isClipping`, `clippedSamples`) y relación señal-ruido (`noiseFloorDbfs`, `snrDb`, `analyticsSnrDb`). Si se aporta `--ref-wav`, añade `rmsRefDbfs`, `rmsRefStereoDbfs`, `overallGainDb` y `stereoGainDb`.

```powershell
ABDAudioLab_Cli --mode gain_snr --wav stage_out.wav --ref-wav stage_in.wav --noise-floor-db -90
```

---

### 4.10 Comparación A/B por 5 Bandas con Signo (`compare`)

Compara un candidato (`--cand` / `--wav`) frente a una referencia (`--ref` / `--ref-wav`) mediante `AudioABComparator` (`fftSize >= 4096`) y `AudioABVerdictEngine`, devolviendo alineación temporal (`alignment`), residuales (`time`, `esrDb`), correlación espectral (`spectralCorrelation`), deltas firmados `candDb - refDb` en 5 bandas (`bands5Db`: `sub 20-120 Hz`, `low 120-400 Hz`, `mid 400-2500 Hz`, `high 2500-8000 Hz`, `air 8000-20000 Hz`) y diagnóstico `dominantBandIssue`. Admite `--export-null-wav <residuo.wav>` y puerta CI `--fail-on warn|fail` (código de salida `3`).

```powershell
ABDAudioLab_Cli compare --ref hw.wav --cand sw.wav --align --export-null-wav residual.wav --fail-on fail
```

---

### 4.11 Aislamiento de Señal Húmeda por Etapas (`stage_diff` / `wet_extract`)

Estima la microalineación (`--max-lag-ms`, por defecto `5.0 ms`) y el factor de paso directo $\alpha$ por mínimos cuadrados entre `--wav` (salida con efecto) y `--ref-wav` (etapa previa), extrae $w(t) = y(t) - \alpha x(t - \text{lag})$ y reporta `dryFeedthroughGain`, `dryFeedthroughDb`, `wetIsolatedRmsDbfs`, `lrWetBalanceDb`, `wetToDryDb`, `dryWetPhaseCorrelation` y `phaseCancellationWarning`. Con `--export-wet <wet.wav>` exporta el residuo húmedo en WAV float32.

```powershell
ABDAudioLab_Cli --mode stage_diff --wav s4_reverb.wav --ref-wav s3_chorus.wav --export-wet wet_only.wav
```

---

### 4.12 Ajuste de Leyes de Potenciómetros (`knob_law` / `sweep_fit`)

Ajusta pares `(knob, value)` o `(knob, wav, mode, metric)` recibidos por `--points-json` o `points[]` en `manifest.json` sobre múltiples familias (`linear`, `poly2`, `poly3`, `poly4` Horner, `exponential` $a \cdot b^t + c$, `audio_taper_A`, `audio_taper_C`, `audio_taper_W` y `piecewiseKnots`), devolviendo `bestFamily`, `bestR2`, `bestMaxAbsError` y `bestCppExpression`.

```powershell
ABDAudioLab_Cli --mode knob_law --points-json "[{\"knob\":0,\"value\":7},{\"knob\":50,\"value\":52},{\"knob\":100,\"value\":502}]"
```

---

### 4.13 Waveshaper y Saturación Estática (`waveshaper`)

Extrae la curva de transferencia estática I/O (`DynamicsAnalytics::analyzeWaveShaperRamps`, opcionalmente con `--include-curves`), el THD% y el desglose de paridad armónica (`evenThdPercent`, `oddThdPercent`, `evenToOddDb`, `dcOffset`, `h2Db..h8Db`).

```powershell
ABDAudioLab_Cli --mode waveshaper --wav crunch.wav --nominal-hz 200 --include-curves
```

---

### 4.14 Modulación Cíclica (`modulation`)

Mide frecuencia de modulación (`rateHz`), profundidad (`depthPercent`) y asimetría (`asymmetry`) en LFO, Chorus, Flanger y Phaser.

```powershell
ABDAudioLab_Cli --mode modulation --wav chorus_sweep.wav
```

---

### 4.15 Distorsión por Intermodulación (`imd`)

Analiza señales de prueba SMPTE (`--submode smpte`, 60 Hz + 7 kHz) o CCIF (`--submode ccif`, 19 kHz + 20 kHz) devolviendo `totalImdPercent`, `d2Percent` y `d3Percent`.

```powershell
ABDAudioLab_Cli --mode imd --submode smpte --wav imd_dut.wav
```

---

### 4.16 Verificación de Bypass Lineal (`linear_check`)

Compara `--wav` frente al estímulo `--ref-wav` mediante `DynamicsAnalytics::evaluateLinearBypass`, reportando `isLinearBypass`, `residualRmsDb`, `maxDerivative` y `gainDb`.

```powershell
ABDAudioLab_Cli --mode linear_check --wav bypass.wav --ref-wav stim.wav --noise-floor-db -90
```

---

### 4.17 Generador de Estímulos Deterministas (`stimulus`) y Validación de Contratos (`contract validate`)

- **`stimulus`:** Genera WAV determinista (24-bit PCM o 32-bit float) de tipo `farina_sweep`, `white_noise`, `pink_noise`, `sine`, `amp_ramp`, `smpte_imd`, `ccif_imd`, `sync_pulses`, `nam_calibration` o `dirac`.
- **`contract validate`:** Valida perfiles JSON de hardware sin abrir GUI (código `0` válido, `1` inválido).

```powershell
ABDAudioLab_Cli stimulus --type farina_sweep --out sweep.wav --sr 48000 --dur-sec 4.0 --bits 32f
ABDAudioLab_Cli contract validate --contract hardware_profile.json
```

---

### 4.18 Descubrimiento de Dispositivos (`devices list`) y Calibración Física (`calibrate`)

- **`devices list`:** Enumera dispositivos de entrada/salida de audio (`audioDeviceTypes`), puertos MIDI (`midiInputs`, `midiOutputs`) e interfaces emparejadas (`pairedInterfaces`). Por defecto imprime una tabla numerada (`summary`); admite `--format json|pretty|markdown`.
- **`calibrate noise`:** Mide el suelo de ruido de la entrada seleccionada (`rmsDbfs`, `peakDbfs`, `dcOffset`, `passesNoiseThreshold <= -55 dBFS`).
- **`calibrate loopback`:** Emite un barrido de calibración en bucle cerrado (`DAC -> ADC`), mide latencia round-trip (`latencySamples`, `latencyMs`), detecta posible *Direct Monitoring* (`directMonitoringSuspected`) y guarda el perfil reutilizable (`--profile <id>` o `--profile-out <ruta.json>`).
- **Selección simplificada (`--device`, `--out-device`, `--midi-out`):** Acepta el **índice numérico** de `devices list` (`0`, `1`, ...), una **subcadena** sin distinguir mayúsculas (`"AudioBox"`) o el nombre exacto.

```powershell
ABDAudioLab_Cli devices list
ABDAudioLab_Cli calibrate noise --device 0 --in-ch 1 --dur-sec 1.5
ABDAudioLab_Cli calibrate loopback --device 0 --out-device 0 --profile my_rig
```

---

### 4.19 Grabación Física Headless (`record` / `capture`) y Campañas (`capture-campaign`)

- **`record` / `capture`:** Graba audio hardware con disparo MIDI opcional (`--midi-out`, `--midi-ch`, `--midi-note`, `--midi-pc`, `--midi-cc cc=val`, `--midi-nrpn msb:lsb=val`, `--contract <hw.json>`, `--velocity`, `--note-off-sec`), o bien para **equipos sin MIDI**:
  - **Estímulo por audio (`--stimulus farina_sweep|white_noise|pink_noise|sine|wav:<ruta.wav>|silence`):** ideal para pedales, filtros o efectos externos.
  - **Disparo por umbral de audio con pre-roll de 30 ms (`--wait-for-signal`, `--trigger-threshold-db -45`, `--trigger-timeout-sec 15`):** ideal para sintes vintage pre-MIDI o modulares; espera en silencio y captura desde el ataque exacto sin recortar el transitorio.
  - **Auto-etiquetado de tono:** cuando no se pasa `--midi-note`, el sidecar `<capture.wav>.meta.json` añade automáticamente `detectedF0Hz` y `detectedMidiNote`.
  - Incluye pre-triaje `PreflightPingProbe` (desactivable con `--skip-preflight`) y compensación automática de latencia (`--latency-samples N` o `--profile <id>`), exportando WAV (`24` o `32f`).
- **`capture-campaign`:** Ejecuta una matriz completa de tomas definida en `--recipe <recipe.json>`, aceptando tanto recetas `takes[]` como recetas estándar **`abd.measurement-recipe`** (`presets/profiling/*.json`), guardando los WAVs alineados y generando `<out-dir>/manifest.json` listo para `ABDAudioLab_Cli --manifest`.
  - Con **`--interactive`** y **`--contract <hw.json>`**, imprime en consola `routingGuide` y `preSessionSetup` del contrato y pausa con `[ENTER]` antes de cada toma mostrando qué control ajustar.

```powershell
# Sinte MIDI automatizado
ABDAudioLab_Cli record --device 0 --midi-out 0 --midi-note 60 --midi-cc 74=100 --dur-sec 2.5 --profile my_rig --out take.wav

# Sinte sin MIDI disparado por ataque de audio (-45 dBFS, 30 ms pre-roll)
ABDAudioLab_Cli record --device 0 --stimulus silence --wait-for-signal --trigger-threshold-db -45 --trigger-timeout-sec 20 --dur-sec 2.5 --out juno6_c3.wav

# Campaña manual guiada sobre pedal analógico usando receta abd.measurement-recipe y contrato
ABDAudioLab_Cli capture-campaign --recipe presets/profiling/manual_analogue_basic.json --contract contracts/hardware/boss_ds1_distortion.json --device 0 --out-device 0 --profile my_rig --interactive --out-dir captures/
```

---

### 4.20 Hosting VST3 Headless (`vst3`) y Comparativa Cruzada (`compare --cand-vst3` / `--ref-vst3`)

- **`vst3 inspect`:** Extrae SHA-256 del binario, buses y catálogo completo de parámetros (`parameters[]` con `index`, `id`, `title`, `normalizedValue`, `plainValue`, `unit`, `stepCount`, `isDiscrete`).
- **`vst3 audit`:** Ejecuta doble renderizado con `resetState()`, comprobando determinismo bit-exacto (`deterministic`), ausencia de `NaN/Inf` y roundtrip de estado binario (`stateRoundtripOk`).
- **`vst3 render`:** Renderiza offline el `.vst3` con `--stimulus`, `--midi-note` y overrides repetibles `--param <clave=valor>` a WAV (`24` o `32f`).
- **Selección de parámetros (`--param` / `--ref-param`):** `<clave>` acepta el **`index`** numérico (`0=0.5`), el **`id`** (`cutoff=0.75`) o el **`title`** visible (`"Filter Cutoff"=0.75`) sin distinguir mayúsculas; `<valor>` es el valor normalizado en `[0.0 .. 1.0]`.
- **`compare --cand-vst3` / `--ref-vst3`:** Compara `Audio vs VST3` (`--ref` + `--cand-vst3`) o `VST3 vs VST3` (`--ref-vst3` + `--cand-vst3`, con `--ref-param` y `--param`) al vuelo mediante `AudioABComparator` y `AudioABVerdictEngine`.

```powershell
ABDAudioLab_Cli vst3 inspect --plugin MySynth.vst3
ABDAudioLab_Cli vst3 audit --plugin MySynth.vst3 --midi-note 60
ABDAudioLab_Cli vst3 render --plugin MySynth.vst3 --midi-note 60 --param cutoff=0.5 --out sw.wav
ABDAudioLab_Cli compare --ref hw.wav --cand-vst3 MySynth.vst3 --midi-note 60 --align --fail-on fail
ABDAudioLab_Cli compare --ref-vst3 RefSynth.vst3 --cand-vst3 CandSynth.vst3 --midi-note 60 --ref-param cutoff=0.5 --param cutoff=0.5
```

---

### 4.21 Servidor MCP Nativo (`--mcp`) y Puente en Memoria de Escritorio

`ABDAudioLab_Cli --mcp` inicia un servidor **Model Context Protocol (MCP)** autocontenido hablando **JSON-RPC 2.0 sobre `stdio`** (una línea JSON por mensaje), sin dependencias de Python ni Node.js:

- **Protocolo y Handshake:** `protocolVersion: "2024-11-05"`, `serverInfo.name: "abdaudiolab-mcp"`. Métodos soportados: `initialize`, `notifications/initialized` (notificación sin respuesta), `ping`, `tools/list`, `tools/call`, `resources/list` y `resources/read`.
- **15 herramientas (`tools/list` / `tools/call`):**
  - **Medición offline:** `audiolab_measure_nonlinear`, `audiolab_measure_transfer`, `audiolab_measure_delay`, `audiolab_measure_reverb`, `audiolab_measure_modulation`, `audiolab_measure_pitch_tracking`, `audiolab_measure_envelope`, `audiolab_extract_wet_stage` (`stage_diff`), `audiolab_fit_knob_law` (`knob_law`), `audiolab_run_manifest`.
  - **Síntesis de estímulos y comparativa A/B:** `audiolab_generate_stimulus`, `audiolab_compare_audio` (`Audio vs Audio` o `Audio/VST3 vs VST3`).
  - **VST3 y Hardware:** `audiolab_render_vst3`, `audiolab_list_devices`, `audiolab_capture_hardware` (exige explícitamente `confirmHardwareCapture: true` como barrera de seguridad antes de abrir hardware físico; admite `stimulus`, `contract`, `waitForSignal`, `triggerThresholdDb` y `triggerTimeoutSec` para operar caso a caso con equipos sin MIDI tras confirmación del operador en el chat).
- **3 recursos (`resources/list` / `resources/read`):**
  - `abdaudiolab://docs/capture-methodology` (guía de flujo de captura y calibración).
  - `abdaudiolab://docs/hardware-datasheet-schema` (esquema JSON para redactar *Hardware Datasheets*).
  - `abdaudiolab://cli/schema` (introspección completa equivalente a `--schema`).

Ejemplo de configuración para clientes MCP externos (`mcp_config.json` / Claude Desktop / Cursor / Antigravity):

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

#### Puente MCP en Memoria para Copilot de Escritorio (`ABDAudioLab.exe`)

La aplicación de escritorio comparte exactamente el mismo despachador C++ (`dispatchMcpJsonRpcLine` en [AudioLabMcpServer.cpp](../src/cli/AudioLabMcpServer.cpp)) sin lanzar subprocesos ni abrir sockets:
- **Backend C++ (`AudioLabWebComponent.cpp`):** recibe la acción IPC `mcpJsonRpc` desde WebView2, invoca `dispatchMcpJsonRpcLine(...)` en memoria y devuelve la respuesta JSON-RPC 2.0 mediante el evento `mcpJsonRpcResponse`.
- **Frontend JS (`WebUI/src/ai/labGuideAdapter.js`):** expone `callMcp(method, params)`, `listMcpTools()`, `callMcpTool(name, args)` y `readMcpResource(uri)` sobre `window.__ABDAudioLab`.

---

## 5. Estado de Sincronización

Este manual está sincronizado con `HITO-CLI-01`..`04`, `HITO-MCP-01` (`317/317` aserciones `[cli]`) y la integración en memoria dentro de `ABDAudioLab.exe`. Para consultar el detalle de cada hito y futuras extensiones, véase [docs/ROADMAP_CLI_AND_MCP.md](ROADMAP_CLI_AND_MCP.md).
