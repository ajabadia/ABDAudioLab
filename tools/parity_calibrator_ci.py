#!/usr/bin/env python3
"""
ABDAudioLab - Generic Calibration by Bisection (P1), Grey-Box Traceability (P2),
3-Level Metrological Suite (P3), and Corpus Parity CI Gate (P4).

100% generic across any hardware synthesizer, module, pedal, or VST3 plugin.
No hardcoded brand/model names, parameters, or fallback synthetic data.
"""

from __future__ import annotations

import argparse
import csv
import glob
import hashlib
import json
import math
import os
import shutil
import struct
import subprocess
import sys
from typing import Any, Dict, List, Optional, Tuple

import numpy as np


VALID_WORD_FORMATS = {"Q7", "Q15", "Q23", "Q31", "U8", "U16", "Float32", "CustomStruct"}

CSV_FIELDS = [
    "preset_id",
    "preset_name",
    "spec_24band_score",
    "env_corr_score",
    "level_balance_score",
    "centroid_match_score",
    "rms_delta_db",
    "peak_delta_db",
    "centroid_oct_err",
    "esr_db",
    "composite_score",
    "headroom_ok",
]


def sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            chunk = f.read(65536)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def read_wav_raw_and_mono(path: str) -> Tuple[np.ndarray, int, Dict[str, Any]]:
    """
    Pure RIFF WAV reader supporting PCM 16/24/32-bit and IEEE Float 32/64-bit.
    Returns (mono_f64, sample_rate, stats_dict).
    """
    with open(path, "rb") as f:
        header = f.read(12)
        if len(header) < 12 or header[:4] != b"RIFF" or header[8:12] != b"WAVE":
            raise ValueError(f"Archivo WAV RIFF invalido: {path}")

        audio_format = None
        num_channels = None
        sample_rate = None
        bits_per_sample = None
        raw_data = None

        while True:
            chunk_hdr = f.read(8)
            if len(chunk_hdr) < 8:
                break
            chunk_id = chunk_hdr[:4]
            chunk_size = struct.unpack("<I", chunk_hdr[4:8])[0]
            if chunk_id == b"fmt ":
                fmt_bytes = f.read(chunk_size)
                if len(fmt_bytes) < 16:
                    raise ValueError(f"Chunk fmt corrupto en {path}")
                audio_format, num_channels, sample_rate, _, _, bits_per_sample = struct.unpack(
                    "<HHIIHH", fmt_bytes[:16]
                )
                if audio_format == 0xFFFE and len(fmt_bytes) >= 40:
                    audio_format = struct.unpack("<H", fmt_bytes[24:26])[0]
            elif chunk_id == b"data":
                raw_data = f.read(chunk_size)
            else:
                f.seek(chunk_size, os.SEEK_CUR)

            if chunk_size % 2 == 1:
                f.seek(1, os.SEEK_CUR)

        if raw_data is None or sample_rate is None or num_channels is None:
            raise ValueError(f"Faltan chunks fmt/data en {path}")

    bytes_per_sample = bits_per_sample // 8
    frame_stride = bytes_per_sample * num_channels
    num_frames = len(raw_data) // frame_stride
    raw_data = raw_data[: num_frames * frame_stride]

    if audio_format == 3 and bits_per_sample == 32:
        samples = np.frombuffer(raw_data, dtype="<f4").astype(np.float64)
    elif audio_format == 3 and bits_per_sample == 64:
        samples = np.frombuffer(raw_data, dtype="<f8").astype(np.float64)
    elif audio_format == 1 and bits_per_sample == 16:
        samples = np.frombuffer(raw_data, dtype="<i2").astype(np.float64) / 32768.0
    elif audio_format == 1 and bits_per_sample == 32:
        samples = np.frombuffer(raw_data, dtype="<i4").astype(np.float64) / 2147483648.0
    elif audio_format == 1 and bits_per_sample == 24:
        raw_u8 = np.frombuffer(raw_data, dtype=np.uint8).reshape(-1, 3)
        packed = (
            raw_u8[:, 0].astype(np.int32)
            | (raw_u8[:, 1].astype(np.int32) << 8)
            | (raw_u8[:, 2].astype(np.int32) << 16)
        )
        signed = np.where((packed & 0x800000) != 0, packed - 0x1000000, packed)
        samples = signed.astype(np.float64) / 8388608.0
    else:
        raise ValueError(f"Formato WAV no soportado (fmt={audio_format}, bits={bits_per_sample}) en {path}")

    has_non_finite = bool(not np.all(np.isfinite(samples)))
    safe_samples = np.nan_to_num(samples, nan=0.0, posinf=0.0, neginf=0.0)
    frames = safe_samples.reshape(num_frames, num_channels) if num_frames > 0 else np.zeros((0, num_channels))

    if num_channels == 1:
        mono = frames[:, 0] if num_frames > 0 else np.zeros(0, dtype=np.float64)
    else:
        ch_rms = np.sqrt(np.mean(frames ** 2, axis=0)) if num_frames > 0 else np.zeros(num_channels)
        if np.max(ch_rms) > 1e-4 and np.min(ch_rms) < 1e-6:
            mono = frames[:, int(np.argmax(ch_rms))]
        else:
            mono = np.mean(frames[:, :2], axis=1)

    peak_lin = float(np.max(np.abs(frames))) if frames.size > 0 else 0.0
    dc_abs = float(np.max(np.abs(np.mean(frames, axis=0)))) if frames.size > 0 else 0.0
    rms_lin = float(np.sqrt(np.mean(mono ** 2))) if mono.size > 0 else 0.0
    rms_dbfs = 20.0 * math.log10(max(rms_lin, 1e-12))

    stats = {
        "sampleRateHz": int(sample_rate),
        "channels": int(num_channels),
        "numFrames": int(num_frames),
        "hasNonFinite": has_non_finite,
        "peakLinear": peak_lin,
        "dcOffsetAbs": dc_abs,
        "rmsDbfs": rms_dbfs,
    }
    return np.ascontiguousarray(mono, dtype=np.float64), int(sample_rate), stats


def align_integer_fft(ref: np.ndarray, cand: np.ndarray) -> Tuple[np.ndarray, np.ndarray, int]:
    n = min(len(ref), len(cand))
    if n < 64:
        return ref[:n], cand[:n], 0
    a = ref[:n] - np.mean(ref[:n])
    b = cand[:n] - np.mean(cand[:n])
    n_fft = 1 << (2 * n - 1).bit_length()
    cc = np.fft.irfft(np.fft.rfft(b, n=n_fft) * np.conj(np.fft.rfft(a, n=n_fft)), n=n_fft)
    max_lag = min(4096, n // 4)
    pos = cc[: max_lag + 1]
    neg = cc[n_fft - max_lag :]
    ip = int(np.argmax(np.abs(pos)))
    ineg = int(np.argmax(np.abs(neg)))
    lag = ip if abs(pos[ip]) >= abs(neg[ineg]) else (ineg - max_lag)

    if lag > 0:
        r_al, c_al = ref[: n - lag], cand[lag:n]
    elif lag < 0:
        sh = -lag
        r_al, c_al = ref[sh:n], cand[: n - sh]
    else:
        r_al, c_al = ref[:n], cand[:n]
    m = min(len(r_al), len(c_al))
    return r_al[:m], c_al[:m], int(lag)


def compute_spectrum_24bands(sig: np.ndarray, sr: int) -> Tuple[np.ndarray, np.ndarray, float]:
    n = len(sig)
    if n < 64:
        return np.zeros(24), np.zeros(1), 0.0
    win = np.hanning(n)
    spec = np.abs(np.fft.rfft(sig * win)) ** 2
    freqs = np.fft.rfftfreq(n, 1.0 / sr)

    bands = np.zeros(24, dtype=np.float64)
    for b in range(24):
        fc = 63.0 * (2.0 ** (b / 3.0))
        fl = fc / (2.0 ** (1.0 / 6.0))
        fh = fc * (2.0 ** (1.0 / 6.0))
        mask = (freqs >= fl) & (freqs <= fh)
        if np.any(mask):
            bands[b] = float(np.sum(spec[mask]))
        else:
            idx = int(np.argmin(np.abs(freqs - fc)))
            bands[b] = float(spec[idx])

    band_db = 10.0 * np.log10(np.maximum(bands, 1e-18))
    total_e = float(np.sum(spec)) + 1e-18
    centroid_hz = float(np.sum(freqs * spec) / total_e)
    return band_db, bands, max(1.0, centroid_hz)


def compute_envelope_windows(sig: np.ndarray, sr: int, win_ms: float = 20.0) -> np.ndarray:
    step = max(1, int(round(sr * (win_ms / 1000.0))))
    num_w = max(1, len(sig) // step)
    env = np.zeros(num_w, dtype=np.float64)
    for i in range(num_w):
        seg = sig[i * step : (i + 1) * step]
        env[i] = math.sqrt(float(np.mean(seg ** 2)) + 1e-18) if seg.size > 0 else 0.0
    return env


def compare_pair_numpy(ref_wav: str, cand_wav: str) -> Dict[str, Any]:
    ref, sr_r, st_r = read_wav_raw_and_mono(ref_wav)
    cand, sr_c, st_c = read_wav_raw_and_mono(cand_wav)
    if sr_r != sr_c and len(cand) > 1:
        new_len = int(round(len(cand) * (sr_r / float(sr_c))))
        cand = np.interp(np.linspace(0.0, 1.0, new_len), np.linspace(0.0, 1.0, len(cand)), cand)

    r_al, c_al, lag = align_integer_fft(ref, cand)
    sig_e = float(np.sum(r_al ** 2)) + 1e-12
    err_e = float(np.sum((r_al - c_al) ** 2))
    esr_db = 10.0 * math.log10(max(1e-12, err_e / sig_e))

    db_r, pow_r, cent_r = compute_spectrum_24bands(r_al, sr_r)
    db_c, pow_c, cent_c = compute_spectrum_24bands(c_al, sr_r)
    max_band_delta_db = float(np.max(np.abs(db_c - db_r)))
    mean_band_delta_db = float(np.mean(np.abs(db_c - db_r)))

    # Spectral correlation on 24 1/3-octave log-energy profile + normalized linear power cosine
    if np.std(db_r) > 1e-6 and np.std(db_c) > 1e-6:
        spec_corr = float(np.corrcoef(db_r, db_c)[0, 1])
    else:
        spec_corr = 1.0 if np.max(np.abs(db_r - db_c)) < 0.5 else 0.0
    norm_r = math.sqrt(float(np.sum(pow_r ** 2))) + 1e-18
    norm_c = math.sqrt(float(np.sum(pow_c ** 2))) + 1e-18
    spec_cos_pct = 100.0 * max(0.0, min(1.0, float(np.dot(pow_r, pow_c) / (norm_r * norm_c))))
    spec_24band_score = max(0.0, min(100.0, 100.0 * math.exp(-mean_band_delta_db / 12.0) * 0.5 + spec_cos_pct * 0.5))

    env_r = compute_envelope_windows(r_al, sr_r)
    env_c = compute_envelope_windows(c_al, sr_r)
    m_env = min(len(env_r), len(env_c))
    env_r, env_c = env_r[:m_env], env_c[:m_env]
    if m_env >= 2 and np.std(env_r) > 1e-9 and np.std(env_c) > 1e-9:
        env_corr = float(np.corrcoef(env_r, env_c)[0, 1])
    else:
        env_corr = float(np.dot(env_r, env_c) / ((np.linalg.norm(env_r) * np.linalg.norm(env_c)) + 1e-18))
    env_corr_score = max(0.0, min(100.0, env_corr * 100.0))

    rms_r_db = st_r["rmsDbfs"]
    rms_c_db = st_c["rmsDbfs"]
    rms_delta_db = rms_c_db - rms_r_db
    peak_r_db = 20.0 * math.log10(max(st_r["peakLinear"], 1e-12))
    peak_c_db = 20.0 * math.log10(max(st_c["peakLinear"], 1e-12))
    peak_delta_db = peak_c_db - peak_r_db
    headroom_ok = (not st_c["hasNonFinite"]) and (st_c["peakLinear"] <= 1.0001)
    level_penalty = abs(rms_delta_db) * 4.0 + abs(peak_delta_db) * 2.0 + (0.0 if headroom_ok else 35.0)
    level_balance_score = max(0.0, min(100.0, 100.0 - level_penalty))

    centroid_oct_err = abs(math.log2(max(cent_c, 1.0) / max(cent_r, 1.0)))
    centroid_match_score = max(0.0, min(100.0, 100.0 * math.exp(-centroid_oct_err / 0.75)))

    composite_score = (
        0.40 * spec_24band_score
        + 0.25 * env_corr_score
        + 0.20 * level_balance_score
        + 0.15 * centroid_match_score
    )

    return {
        "alignmentLagSamples": lag,
        "esrDb": round(esr_db, 4),
        "spectralCorrelation": round(spec_corr, 6),
        "maxBandDeltaDb": round(max_band_delta_db, 4),
        "meanBandDeltaDb": round(mean_band_delta_db, 4),
        "spec24BandScore": round(spec_24band_score, 3),
        "envCorrScore": round(env_corr_score, 3),
        "levelBalanceScore": round(level_balance_score, 3),
        "centroidMatchScore": round(centroid_match_score, 3),
        "rmsDeltaDb": round(rms_delta_db, 4),
        "peakDeltaDb": round(peak_delta_db, 4),
        "centroidOctErr": round(centroid_oct_err, 4),
        "headroomOk": bool(headroom_ok),
        "compositeScore": round(composite_score, 3),
    }


def compare_pair(ref_wav: str, cand_wav: str, engine: str, cli_bin: Optional[str]) -> Dict[str, Any]:
    metrics = compare_pair_numpy(ref_wav, cand_wav)
    use_cli = (engine == "cli") or (engine == "auto" and cli_bin and os.path.isfile(cli_bin))
    if use_cli:
        if not cli_bin or not os.path.isfile(cli_bin):
            raise FileNotFoundError(f"Binario ABDAudioLab_Cli no encontrado: {cli_bin}")
        cmd = [cli_bin, "compare", "--ref", ref_wav, "--cand", cand_wav, "--align", "--format", "json"]
        proc = subprocess.run(cmd, capture_output=True, text=True)
        if proc.returncode not in (0, 1):
            raise RuntimeError(f"Error ejecutando ABDAudioLab_Cli compare: {proc.stderr}")
        parsed = json.loads(proc.stdout)
        comp = parsed.get("comparison", parsed)
        if "esrDb" in comp:
            metrics["esrDb"] = round(float(comp["esrDb"]), 4)
        if "spectralCorrelation" in comp:
            metrics["spectralCorrelation"] = round(float(comp["spectralCorrelation"]), 6)
        metrics["cliEngineUsed"] = True
    else:
        metrics["cliEngineUsed"] = False
    return metrics


def eval_regression_r2(xs: List[float], ys: List[float], law_hint: str) -> Tuple[float, str]:
    if len(xs) < 2 or len(xs) != len(ys):
        return 0.0, "insufficient_points"
    x_arr = np.asarray(xs, dtype=np.float64)
    y_arr = np.asarray(ys, dtype=np.float64)
    law = (law_hint or "linear").lower()

    def r2(y_true: np.ndarray, y_pred: np.ndarray) -> float:
        ss_tot = float(np.sum((y_true - np.mean(y_true)) ** 2))
        ss_res = float(np.sum((y_true - y_pred) ** 2))
        if ss_tot < 1e-18:
            return 1.0 if ss_res < 1e-12 else 0.0
        return max(0.0, min(1.0, 1.0 - ss_res / ss_tot))

    best_r2 = -1.0
    best_name = "linear"

    # Linear candidate: y = a*x + b
    if np.std(x_arr) > 1e-12:
        coef = np.polyfit(x_arr, y_arr, 1)
        lin_r2 = r2(y_arr, coef[0] * x_arr + coef[1])
        best_r2, best_name = lin_r2, "linear"

    # Exponential V/Oct candidate: log2(y) = a*x + b
    if np.all(y_arr > 0) and np.std(x_arr) > 1e-12:
        log2_y = np.log2(y_arr)
        coef_e = np.polyfit(x_arr, log2_y, 1)
        pred_e = np.power(2.0, coef_e[0] * x_arr + coef_e[1])
        exp_r2 = r2(y_arr, pred_e)
        if "exp" in law or "voct" in law or "hz" in law or exp_r2 > best_r2:
            best_r2, best_name = exp_r2, "exp2"

    # Power law candidate: log(y) = b*log(x) + log(a)
    if np.all(x_arr > 0) and np.all(y_arr > 0) and np.std(np.log(x_arr)) > 1e-12:
        coef_p = np.polyfit(np.log(x_arr), np.log(y_arr), 1)
        pred_p = np.exp(coef_p[1]) * np.power(x_arr, coef_p[0])
        pow_r2 = r2(y_arr, pred_p)
        if "pow" in law or pow_r2 > best_r2:
            best_r2, best_name = pow_r2, "power"

    return max(0.0, best_r2), best_name


def check_monotonicity(ys: List[float], mode: str) -> bool:
    if mode == "none" or len(ys) < 2:
        return True
    eps = 1e-9
    if mode == "increasing":
        return all(ys[i + 1] >= ys[i] - eps for i in range(len(ys) - 1)) and (ys[-1] > ys[0] + eps)
    if mode == "decreasing":
        return all(ys[i + 1] <= ys[i] + eps for i in range(len(ys) - 1)) and (ys[-1] < ys[0] - eps)
    return True


def cmd_bisect(args: argparse.Namespace) -> int:
    with open(args.campaign, "r", encoding="utf-8") as f:
        camp = json.load(f)

    steps = camp.get("steps", [])
    if not steps:
        print(json.dumps({"error": "La campana de biseccion no contiene steps[]"}), file=sys.stderr)
        return 2

    results = []
    first_culprit: Optional[Dict[str, Any]] = None

    for idx, step in enumerate(steps):
        step_id = str(step.get("stepId", f"P1.{idx + 1}"))
        subsystem = str(step.get("subsystem", "Custom"))
        ref_wav = step["refWav"]
        cand_wav = step["candWav"]
        th = step.get("thresholds", {})

        metrics = compare_pair(ref_wav, cand_wav, args.engine, args.cli_bin)
        reasons = []
        if "maxEsrDb" in th and metrics["esrDb"] > float(th["maxEsrDb"]):
            reasons.append(f"esrDb {metrics['esrDb']} > {th['maxEsrDb']}")
        if "minSpectralCorr" in th and metrics["spectralCorrelation"] < float(th["minSpectralCorr"]):
            reasons.append(f"spectralCorrelation {metrics['spectralCorrelation']} < {th['minSpectralCorr']}")
        if "maxBandDeltaDb" in th and metrics["maxBandDeltaDb"] > float(th["maxBandDeltaDb"]):
            reasons.append(f"maxBandDeltaDb {metrics['maxBandDeltaDb']} > {th['maxBandDeltaDb']}")
        if "minCompositeScore" in th and metrics["compositeScore"] < float(th["minCompositeScore"]):
            reasons.append(f"compositeScore {metrics['compositeScore']} < {th['minCompositeScore']}")

        failed = len(reasons) > 0
        if failed and first_culprit is None:
            status = "FAIL_ROOT_CULPRIT"
            first_culprit = {
                "stepId": step_id,
                "subsystem": subsystem,
                "reasons": reasons,
                "metrics": metrics,
            }
        elif failed:
            status = "FAIL_DOWNSTREAM_PROPAGATED"
        else:
            status = "PASS"

        results.append({
            "order": idx + 1,
            "stepId": step_id,
            "subsystem": subsystem,
            "status": status,
            "reasons": reasons,
            "metrics": metrics,
        })

    report = {
        "schemaVersion": "1.0.0",
        "mode": "bisect",
        "passed": first_culprit is None,
        "firstCulpritStep": first_culprit["stepId"] if first_culprit else None,
        "firstCulpritSubsystem": first_culprit["subsystem"] if first_culprit else None,
        "steps": results,
    }

    if args.out_json:
        os.makedirs(os.path.dirname(os.path.abspath(args.out_json)), exist_ok=True)
        with open(args.out_json, "w", encoding="utf-8") as f:
            json.dump(report, f, indent=2)

    if args.out_md:
        os.makedirs(os.path.dirname(os.path.abspath(args.out_md)), exist_ok=True)
        md = ["# Reporte de Atribucion por Biseccion (P1)", ""]
        md.append(f"- **Veredicto Global:** {'PASS' if report['passed'] else 'FAIL'}")
        md.append(f"- **Primer Bloque Culpable:** `{report['firstCulpritStep']}` ({report['firstCulpritSubsystem']})")
        md.append("")
        md.append("| Orden | Step | Subsistema | Estado | ESR (dB) | Corr Espectral | Composite (%) | Motivo |")
        md.append("|---:|---|---|---|---:|---:|---:|---|")
        for r in results:
            m = r["metrics"]
            md.append(
                f"| {r['order']} | `{r['stepId']}` | {r['subsystem']} | **{r['status']}** | {m['esrDb']:.2f} | {m['spectralCorrelation']:.4f} | {m['compositeScore']:.1f}% | {'; '.join(r['reasons']) or 'OK'} |"
            )
        with open(args.out_md, "w", encoding="utf-8") as f:
            f.write("\n".join(md) + "\n")

    print(json.dumps(report, indent=2))
    if args.fail_on_culprit and not report["passed"]:
        return 1
    return 0


def cmd_validate_greybox(args: argparse.Namespace) -> int:
    with open(args.mapping, "r", encoding="utf-8") as f:
        doc = json.load(f)

    errors: List[str] = []
    for req_k in ("schemaVersion", "targetInfo", "tables"):
        if req_k not in doc:
            errors.append(f"Falta campo raiz obligatorio: {req_k}")

    ti = doc.get("targetInfo", {})
    if not isinstance(ti, dict) or not ti.get("modelId") or not ti.get("displayName") or float(ti.get("sampleRateHz", 0)) <= 0:
        errors.append("targetInfo invalido: requiere modelId, displayName y sampleRateHz > 0")

    tables = doc.get("tables", [])
    if not isinstance(tables, list) or len(tables) == 0:
        errors.append("tables debe ser un array no vacio")

    table_reports = []
    for tbl in tables if isinstance(tables, list) else []:
        tid = str(tbl.get("id", "<sin_id>"))
        wfmt = tbl.get("wordFormat")
        entries = int(tbl.get("entries", 0))
        if not tbl.get("id") or entries < 1:
            errors.append(f"Tabla '{tid}': requiere id y entries >= 1")
        if wfmt not in VALID_WORD_FORMATS:
            errors.append(f"Tabla '{tid}': wordFormat '{wfmt}' invalido")

        anchors = tbl.get("empiricalAnchors", [])
        min_r2 = float(tbl.get("minR2", 0.99))
        mono_mode = str(tbl.get("monotonicity", "increasing"))
        law_hint = str(tbl.get("analyticalLaw", "linear"))

        tbl_ok = True
        r2_val = None
        mono_ok = True
        fit_used = None
        if isinstance(anchors, list) and len(anchors) >= 2:
            xs = [float(a["inputNormalized"]) for a in anchors]
            ys = [float(a["expectedPhysicalValue"]) for a in anchors]
            mono_ok = check_monotonicity(ys, mono_mode)
            r2_val, fit_used = eval_regression_r2(xs, ys, law_hint)
            if not mono_ok:
                errors.append(f"Tabla '{tid}': viola monotonia '{mono_mode}'")
                tbl_ok = False
            if r2_val < min_r2:
                errors.append(f"Tabla '{tid}': R^2={r2_val:.5f} < minR2={min_r2}")
                tbl_ok = False

        table_reports.append({
            "id": tid,
            "wordFormat": wfmt,
            "entries": entries,
            "monotonicOk": mono_ok,
            "rSquared": round(r2_val, 6) if r2_val is not None else None,
            "fitLawEvaluated": fit_used,
            "passed": tbl_ok and (wfmt in VALID_WORD_FORMATS) and entries >= 1,
        })

    report = {
        "schemaVersion": "1.0.0",
        "mode": "validate-greybox",
        "passed": len(errors) == 0,
        "errors": errors,
        "tables": table_reports,
    }
    if args.out_json:
        os.makedirs(os.path.dirname(os.path.abspath(args.out_json)), exist_ok=True)
        with open(args.out_json, "w", encoding="utf-8") as f:
            json.dump(report, f, indent=2)

    print(json.dumps(report, indent=2))
    return 0 if report["passed"] else 1


def run_single_dsp_probe(probe: Dict[str, Any]) -> Dict[str, Any]:
    kind = str(probe.get("kind", ""))
    wav_path = probe["wavPath"]
    sig, sr, stats = read_wav_raw_and_mono(wav_path)
    out: Dict[str, Any] = {"id": probe.get("id", kind), "kind": kind, "passed": True}

    if kind == "self_osc_thd_pct" or kind == "waveshaper_thd_pct":
        win = np.hanning(len(sig)) if len(sig) > 32 else np.ones(len(sig))
        spec = np.abs(np.fft.rfft(sig * win))
        freqs = np.fft.rfftfreq(len(sig), 1.0 / sr)
        fund_idx = int(np.argmax(spec[1:])) + 1 if len(spec) > 2 else 0
        f0 = float(freqs[fund_idx])
        f_mag = float(spec[fund_idx]) + 1e-18
        harm_e = 0.0
        for h in range(2, 9):
            target_f = f0 * h
            if target_f >= sr * 0.49:
                break
            hi = int(np.argmin(np.abs(freqs - target_f)))
            harm_e += float(spec[hi]) ** 2
        thd_pct = 100.0 * math.sqrt(harm_e) / f_mag
        out["measuredValue"] = round(thd_pct, 4)
        out["fundamentalHz"] = round(f0, 2)
    elif kind == "filter_cutoff_hz":
        win = np.hanning(len(sig)) if len(sig) > 32 else np.ones(len(sig))
        spec = np.abs(np.fft.rfft(sig * win))
        freqs = np.fft.rfftfreq(len(sig), 1.0 / sr)
        ref_level = float(np.max(spec[(freqs >= 40.0) & (freqs <= 250.0)])) if np.any((freqs >= 40.0) & (freqs <= 250.0)) else float(np.max(spec))
        target = ref_level * (10.0 ** (-3.0 / 20.0))
        above = np.where((freqs >= 40.0) & (spec >= target))[0]
        fc = float(freqs[above[-1]]) if len(above) > 0 else 0.0
        out["measuredValue"] = round(fc, 2)
    elif kind == "envelope_attack_ms":
        abs_s = np.abs(sig)
        pk = float(np.max(abs_s)) if len(abs_s) > 0 else 0.0
        if pk < 1e-6:
            out["measuredValue"] = 0.0
        else:
            idx10 = int(np.argmax(abs_s >= 0.10 * pk))
            idx90 = int(np.argmax(abs_s >= 0.90 * pk))
            out["measuredValue"] = round(max(0.0, (idx90 - idx10) * 1000.0 / sr), 3)
    elif kind == "delay_first_tap_ms":
        ac = np.correlate(sig, sig, mode="full")[len(sig) - 1 :]
        min_samp = max(1, int(sr * 0.005))
        if len(ac) > min_samp + 8:
            tap_idx = int(np.argmax(ac[min_samp:])) + min_samp
            out["measuredValue"] = round(tap_idx * 1000.0 / sr, 3)
        else:
            out["measuredValue"] = 0.0
    else:
        out["measuredValue"] = round(stats["rmsDbfs"], 3)

    val = float(out["measuredValue"])
    if "minValue" in probe and val < float(probe["minValue"]):
        out["passed"] = False
    if "maxValue" in probe and val > float(probe["maxValue"]):
        out["passed"] = False
    if "expectedValue" in probe and "tolerancePct" in probe:
        exp_v = float(probe["expectedValue"])
        tol = abs(exp_v) * (float(probe["tolerancePct"]) / 100.0)
        if abs(val - exp_v) > tol:
            out["passed"] = False
    return out


def cmd_suite_3levels(args: argparse.Namespace) -> int:
    with open(args.suite, "r", encoding="utf-8") as f:
        suite = json.load(f)

    l1_results = []
    l1_passed = True
    for law in suite.get("level1_laws", []):
        pts = law.get("points", [])
        xs = [float(p[0]) for p in pts]
        ys = [float(p[1]) for p in pts]
        mono_ok = check_monotonicity(ys, str(law.get("monotonicity", "increasing")))
        r2_val, fit_used = eval_regression_r2(xs, ys, str(law.get("law", "linear")))
        min_r2 = float(law.get("minR2", 0.99))
        ok = mono_ok and (r2_val >= min_r2)
        if not ok:
            l1_passed = False
        l1_results.append({
            "id": law.get("id", "law"),
            "monotonicOk": mono_ok,
            "rSquared": round(r2_val, 6),
            "fitLaw": fit_used,
            "passed": ok,
        })

    l2_results = []
    l2_passed = True
    for probe in suite.get("level2_probes", []):
        res = run_single_dsp_probe(probe)
        if not res["passed"]:
            l2_passed = False
        l2_results.append(res)

    l3_cfg = suite.get("level3_bank_audit", {})
    wav_list = list(l3_cfg.get("wavPaths", []))
    wav_dir = l3_cfg.get("wavDir")
    if wav_dir and os.path.isdir(wav_dir):
        wav_list.extend(sorted(glob.glob(os.path.join(wav_dir, "*.wav"))))

    max_peak = float(l3_cfg.get("maxPeakLinear", 1.0001))
    max_dc = float(l3_cfg.get("maxDcAbs", 0.05))
    min_rms = float(l3_cfg.get("minRmsDbfs", -75.0))

    l3_results = []
    l3_passed = True
    for wp in wav_list:
        _, _, st = read_wav_raw_and_mono(wp)
        reasons = []
        if st["hasNonFinite"]:
            reasons.append("non_finite_NaN_Inf")
        if st["peakLinear"] > max_peak:
            reasons.append(f"clipping_peak={st['peakLinear']:.4f}")
        if st["dcOffsetAbs"] > max_dc:
            reasons.append(f"dc_offset={st['dcOffsetAbs']:.4f}")
        if st["rmsDbfs"] < min_rms:
            reasons.append(f"anomalous_silence={st['rmsDbfs']:.2f}dBFS")
        ok = len(reasons) == 0
        if not ok:
            l3_passed = False
        l3_results.append({
            "wav": os.path.basename(wp),
            "peakLinear": round(st["peakLinear"], 5),
            "dcOffsetAbs": round(st["dcOffsetAbs"], 5),
            "rmsDbfs": round(st["rmsDbfs"], 2),
            "reasons": reasons,
            "passed": ok,
        })

    report = {
        "schemaVersion": "1.0.0",
        "mode": "suite-3levels",
        "passed": l1_passed and l2_passed and l3_passed,
        "level1Passed": l1_passed,
        "level2Passed": l2_passed,
        "level3Passed": l3_passed,
        "level1": l1_results,
        "level2": l2_results,
        "level3": l3_results,
    }
    if args.out_json:
        os.makedirs(os.path.dirname(os.path.abspath(args.out_json)), exist_ok=True)
        with open(args.out_json, "w", encoding="utf-8") as f:
            json.dump(report, f, indent=2)

    print(json.dumps(report, indent=2))
    return 0 if report["passed"] else 1


def cmd_parity_gate(args: argparse.Namespace) -> int:
    with open(args.corpus, "r", encoding="utf-8") as f:
        corpus = json.load(f)

    presets = corpus.get("presets", [])
    if not presets:
        print(json.dumps({"error": "El corpus de paridad no contiene presets[]"}), file=sys.stderr)
        return 2

    out_dir = os.path.abspath(args.out_dir or os.path.dirname(os.path.abspath(args.corpus)))
    os.makedirs(out_dir, exist_ok=True)
    hashes_path = os.path.abspath(args.hashes or os.path.join(out_dir, "hashes.json"))
    baseline_path = os.path.abspath(args.baseline or os.path.join(out_dir, "baseline_scores.json"))

    current_hashes: Dict[str, str] = {}
    rows: List[Dict[str, Any]] = []

    for item in presets:
        pid = str(item["id"])
        pname = str(item.get("name", pid))
        ref_wav = item["refWav"]
        cand_wav = item["candWav"]
        current_hashes[pid] = sha256_file(ref_wav)

        m = compare_pair(ref_wav, cand_wav, args.engine, args.cli_bin)
        rows.append({
            "preset_id": pid,
            "preset_name": pname,
            "spec_24band_score": m["spec24BandScore"],
            "env_corr_score": m["envCorrScore"],
            "level_balance_score": m["levelBalanceScore"],
            "centroid_match_score": m["centroidMatchScore"],
            "rms_delta_db": m["rmsDeltaDb"],
            "peak_delta_db": m["peakDeltaDb"],
            "centroid_oct_err": m["centroidOctErr"],
            "esr_db": m["esrDb"],
            "composite_score": m["compositeScore"],
            "headroom_ok": m["headroomOk"],
        })

    csv_path = os.path.join(out_dir, "metrics.csv")
    with open(csv_path, "w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=CSV_FIELDS)
        writer.writeheader()
        for r in rows:
            writer.writerow(r)

    mean_score = sum(r["composite_score"] for r in rows) / len(rows)

    hash_failures: List[str] = []
    regression_failures: List[str] = []

    if args.update_baseline:
        with open(hashes_path, "w", encoding="utf-8") as f:
            json.dump(current_hashes, f, indent=2)
        baseline_payload = {
            "schemaVersion": "1.0.0",
            "meanCompositeScore": round(mean_score, 3),
            "scores": {r["preset_id"]: r["composite_score"] for r in rows},
        }
        with open(baseline_path, "w", encoding="utf-8") as f:
            json.dump(baseline_payload, f, indent=2)
    else:
        if os.path.isfile(hashes_path):
            with open(hashes_path, "r", encoding="utf-8") as f:
                expected_hashes = json.load(f)
            for pid, h in current_hashes.items():
                exp_h = expected_hashes.get(pid)
                if exp_h and exp_h != h:
                    hash_failures.append(f"{pid}: ref SHA-256 mismatch ({h[:10]} != {exp_h[:10]})")

        if os.path.isfile(baseline_path):
            with open(baseline_path, "r", encoding="utf-8") as f:
                base_doc = json.load(f)
            base_scores = base_doc.get("scores", {})
            max_reg = float(args.max_regression)
            for r in rows:
                pid = r["preset_id"]
                if pid in base_scores:
                    drop = float(base_scores[pid]) - float(r["composite_score"])
                    if drop > max_reg:
                        regression_failures.append(f"{pid}: drop {drop:.2f} > {max_reg:.2f}")

    passed = (len(hash_failures) == 0) and (len(regression_failures) == 0)

    md_path = os.path.join(out_dir, "parity_report.md")
    md_lines = [
        "# Reporte de Gate CI de Paridad Acustica (P4)",
        "",
        f"- **Veredicto:** {'PASS' if passed else 'FAIL'}",
        f"- **Corpus evaluado:** {len(rows)} presets | **Score Compuesto Medio:** {mean_score:.2f}%",
        "",
        "| ID | Preset | Spec 24B (%) | Env Corr (%) | Level (%) | Centroid (%) | ESR (dB) | Composite (%) | Headroom |",
        "|:---|:---|---:|---:|---:|---:|---:|---:|:---:|",
    ]
    for r in rows:
        md_lines.append(
            f"| `{r['preset_id']}` | {r['preset_name']} | {r['spec_24band_score']:.1f} | {r['env_corr_score']:.1f} | {r['level_balance_score']:.1f} | {r['centroid_match_score']:.1f} | {r['esr_db']:.2f} | **{r['composite_score']:.2f}** | {'OK' if r['headroom_ok'] else 'FAIL'} |"
        )
    if hash_failures or regression_failures:
        md_lines.append("")
        md_lines.append("## Fallos Detectados")
        for hf in hash_failures:
            md_lines.append(f"- SHA-256: {hf}")
        for rf in regression_failures:
            md_lines.append(f"- Regresion: {rf}")

    with open(md_path, "w", encoding="utf-8") as f:
        f.write("\n".join(md_lines) + "\n")

    summary = {
        "schemaVersion": "1.0.0",
        "mode": "parity-gate",
        "passed": passed,
        "meanCompositeScore": round(mean_score, 3),
        "hashFailures": hash_failures,
        "regressionFailures": regression_failures,
        "metricsCsv": csv_path,
        "parityReportMd": md_path,
        "hashesJson": hashes_path,
        "baselineJson": baseline_path,
        "presets": rows,
    }
    print(json.dumps(summary, indent=2))
    return 0 if passed else 1


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="ABDAudioLab Calibration & Parity CI Runner (P1..P4)")
    sub = parser.add_subparsers(dest="subcommand", required=True)

    p1 = sub.add_parser("bisect", help="P1 Orthogonal Bisection Attribution")
    p1.add_argument("--campaign", required=True)
    p1.add_argument("--out-json", default=None)
    p1.add_argument("--out-md", default=None)
    p1.add_argument("--fail-on-culprit", action="store_true")
    p1.add_argument("--engine", choices=["auto", "cli", "numpy"], default="auto")
    p1.add_argument("--cli-bin", default=None)

    p2 = sub.add_parser("validate-greybox", help="P2 Grey-Box DSP Words Schema & R^2 Validator")
    p2.add_argument("--mapping", required=True)
    p2.add_argument("--out-json", default=None)

    p3 = sub.add_parser("suite-3levels", help="P3 Three-Level Metrological Suite Runner")
    p3.add_argument("--suite", required=True)
    p3.add_argument("--out-json", default=None)

    p4 = sub.add_parser("parity-gate", help="P4 Corpus Parity Composite Score & CI Gate")
    p4.add_argument("--corpus", required=True)
    p4.add_argument("--out-dir", default=None)
    p4.add_argument("--hashes", default=None)
    p4.add_argument("--baseline", default=None)
    p4.add_argument("--update-baseline", action="store_true")
    p4.add_argument("--max-regression", type=float, default=10.0)
    p4.add_argument("--engine", choices=["auto", "cli", "numpy"], default="auto")
    p4.add_argument("--cli-bin", default=None)

    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()
    if args.subcommand == "bisect":
        return cmd_bisect(args)
    if args.subcommand == "validate-greybox":
        return cmd_validate_greybox(args)
    if args.subcommand == "suite-3levels":
        return cmd_suite_3levels(args)
    if args.subcommand == "parity-gate":
        return cmd_parity_gate(args)
    return 2


if __name__ == "__main__":
    sys.exit(main())
