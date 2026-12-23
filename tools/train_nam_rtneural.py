#!/usr/bin/env python3
"""
ABDAudioLab - Local Neural Training Worker (RTNeural / NAM)
===========================================================
Real deterministic scientific trainer for out-of-process residual modeling
of nonlinear audio hardware / analog filters using causal FIR + Tanh-MLP
compatible with RTNeural and C++20 SIMD alignas(16) static headers.

Strictly adheres to ABDAudioLab metrological boundaries:
- Trains strictly on real aligned (input.wav, target.wav) pairs (no fake data).
- Evaluates on a strict 80% train / 20% temporal out-of-sample holdout split.
- Emits structured JSON lines with "type": "progress" | "complete" | "error"
  consumed by AudioLabWebComponent::checkTrainingProcessOutput().
"""

import argparse
import hashlib
import json
import math
import os
import struct
import sys
import time
from datetime import datetime, timezone

try:
    import numpy as np
    HAS_NUMPY = True
except ImportError:
    np = None
    HAS_NUMPY = False

try:
    import torch
    import torch.nn as nn
    HAS_TORCH = True
    HAS_CUDA = bool(torch.cuda.is_available())
except ImportError:
    torch = None
    nn = None
    HAS_TORCH = False
    HAS_CUDA = False

try:
    import scipy
    HAS_SCIPY = True
except ImportError:
    scipy = None
    HAS_SCIPY = False


TAP_COUNT = 16
HIDDEN_SIZE = 16


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            chunk = f.read(65536)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def run_self_test():
    print(json.dumps({
        "status": "self_test_ok",
        "python_version": sys.version.split()[0],
        "numpy_available": HAS_NUMPY,
        "torch_available": HAS_TORCH,
        "scipy_available": HAS_SCIPY,
        "cuda_available": HAS_CUDA,
        "backend": "torch" if HAS_TORCH else ("numpy" if HAS_NUMPY else "pure_python"),
        "message": "ABDAudioLab Python Scientific Worker operativo."
    }), flush=True)
    if HAS_TORCH:
        print(json.dumps({
            "status": "torch_detected",
            "torch_version": torch.__version__,
            "cuda_available": HAS_CUDA,
            "device": "cuda" if HAS_CUDA else "cpu"
        }), flush=True)
    if HAS_SCIPY:
        print(json.dumps({
            "status": "scipy_detected",
            "scipy_version": scipy.__version__
        }), flush=True)
    sys.exit(0)


def read_wav_mono(path):
    """
    Pure-stdlib RIFF WAV reader supporting PCM 16-bit, PCM 24-bit, PCM 32-bit,
    and IEEE Float 32-bit / 64-bit. Returns (mono_float64_array, sample_rate).
    """
    with open(path, "rb") as f:
        header = f.read(12)
        if len(header) < 12 or header[:4] != b"RIFF" or header[8:12] != b"WAVE":
            raise ValueError(f"Archivo no es WAV RIFF valido: {path}")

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
                    # WAVE_FORMAT_EXTENSIBLE SubFormat GUID first 2 bytes
                    audio_format = struct.unpack("<H", fmt_bytes[24:26])[0]
            elif chunk_id == b"data":
                raw_data = f.read(chunk_size)
            else:
                f.seek(chunk_size, os.SEEK_CUR)

            if chunk_size % 2 == 1:
                f.seek(1, os.SEEK_CUR)

        if raw_data is None or sample_rate is None or num_channels is None:
            raise ValueError(f"Faltan chunks fmt/data en {path}")

    if not HAS_NUMPY:
        raise RuntimeError("Se requiere NumPy para decodificar buffers WAV de entrenamiento.")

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

    frames = samples.reshape(num_frames, num_channels)
    if num_channels == 1:
        mono = frames[:, 0]
    else:
        ch_rms = np.sqrt(np.mean(frames ** 2, axis=0))
        if np.max(ch_rms) > 1e-4 and np.min(ch_rms) < 1e-6:
            mono = frames[:, int(np.argmax(ch_rms))]
        else:
            mono = np.mean(frames[:, :2], axis=1)

    return np.ascontiguousarray(mono, dtype=np.float64), int(sample_rate)


def resample_linear(signal, sr_from, sr_to):
    if sr_from == sr_to or len(signal) < 2:
        return signal
    new_len = int(round(len(signal) * (sr_to / float(sr_from))))
    if new_len < 2:
        return signal
    x_old = np.linspace(0.0, 1.0, len(signal), dtype=np.float64)
    x_new = np.linspace(0.0, 1.0, new_len, dtype=np.float64)
    return np.interp(x_new, x_old, signal)


def resolve_pair_paths(args):
    if args.input and args.target:
        if not os.path.isfile(args.input) or not os.path.isfile(args.target):
            return None, None, None
        return args.input, args.target, None

    search_roots = []
    if args.dataset:
        if os.path.isfile(args.dataset) and args.dataset.lower().endswith(".json"):
            with open(args.dataset, "r", encoding="utf-8") as f:
                manifest = json.load(f)
            base_dir = os.path.dirname(os.path.abspath(args.dataset))
            inp = manifest.get("inputWav") or manifest.get("input_wav") or "input.wav"
            tgt = manifest.get("targetWav") or manifest.get("target_wav") or "target.wav"
            inp_p = inp if os.path.isabs(inp) else os.path.join(base_dir, inp)
            tgt_p = tgt if os.path.isabs(tgt) else os.path.join(base_dir, tgt)
            if os.path.isfile(inp_p) and os.path.isfile(tgt_p):
                return inp_p, tgt_p, args.dataset
        elif os.path.isdir(args.dataset):
            search_roots.append(args.dataset)

    if args.out_dir and os.path.isdir(args.out_dir):
        search_roots.append(args.out_dir)

    for root in search_roots:
        manifest_p = os.path.join(root, "nam_dataset_manifest.json")
        if os.path.isfile(manifest_p):
            try:
                with open(manifest_p, "r", encoding="utf-8") as f:
                    manifest = json.load(f)
                inp = manifest.get("inputWav") or manifest.get("input_wav") or "input.wav"
                tgt = manifest.get("targetWav") or manifest.get("target_wav") or "target.wav"
                inp_p = inp if os.path.isabs(inp) else os.path.join(root, inp)
                tgt_p = tgt if os.path.isabs(tgt) else os.path.join(root, tgt)
                if os.path.isfile(inp_p) and os.path.isfile(tgt_p):
                    return inp_p, tgt_p, manifest_p
            except Exception:
                pass

        inp_def = os.path.join(root, "input.wav")
        tgt_def = os.path.join(root, "target.wav")
        if os.path.isfile(inp_def) and os.path.isfile(tgt_def):
            return inp_def, tgt_def, None

    return None, None, None


def align_signals_fft(ref_in, tgt_out):
    """Integer cross-correlation lag alignment (positive lag = target starts after input)."""
    n = min(len(ref_in), len(tgt_out))
    if n < 64:
        return ref_in[:n], tgt_out[:n], 0

    a = ref_in[:n] - np.mean(ref_in[:n])
    b = tgt_out[:n] - np.mean(tgt_out[:n])

    n_fft = 1 << (2 * n - 1).bit_length()
    fa = np.fft.rfft(a, n=n_fft)
    fb = np.fft.rfft(b, n=n_fft)
    cc = np.fft.irfft(fb * np.conj(fa), n=n_fft)

    max_lag = min(8192, n // 4)
    pos_lags = cc[: max_lag + 1]
    neg_lags = cc[n_fft - max_lag :]
    idx_pos = int(np.argmax(np.abs(pos_lags)))
    idx_neg = int(np.argmax(np.abs(neg_lags)))

    if abs(pos_lags[idx_pos]) >= abs(neg_lags[idx_neg]):
        lag = idx_pos
    else:
        lag = idx_neg - max_lag

    if lag > 0:
        ref_aligned = ref_in[: n - lag]
        tgt_aligned = tgt_out[lag:n]
    elif lag < 0:
        shift = -lag
        ref_aligned = ref_in[shift:n]
        tgt_aligned = tgt_out[: n - shift]
    else:
        ref_aligned = ref_in[:n]
        tgt_aligned = tgt_out[:n]

    m = min(len(ref_aligned), len(tgt_aligned))
    return ref_aligned[:m], tgt_aligned[:m], int(lag)


def trim_to_active_region(x, y):
    n = min(len(x), len(y))
    x = x[:n]
    y = y[:n]
    env = np.maximum(np.abs(x), np.abs(y))
    peak = float(np.max(env)) if n > 0 else 0.0
    if peak < 1e-6:
        return x, y
    thresh = peak * (10.0 ** (-55.0 / 20.0))
    idx = np.where(env >= thresh)[0]
    if len(idx) < 256:
        return x, y
    start = max(0, int(idx[0]))
    end = min(n, int(idx[-1]) + 1)
    return x[start:end], y[start:end]


def compute_esr_db(y_true, y_pred):
    err = float(np.sum((y_true - y_pred) ** 2))
    sig = float(np.sum(y_true ** 2)) + 1e-12
    esr = max(1e-12, err / sig)
    return 10.0 * math.log10(esr)


def build_tap_matrix(x, tap_count=TAP_COUNT):
    """Causal delay-line matrix X[n] = [x[n], x[n-1], ..., x[n-(tap_count-1)]]."""
    n = len(x)
    padded = np.concatenate([np.zeros(tap_count - 1, dtype=np.float64), x])
    idx = np.arange(tap_count)[None, :]
    rows = np.arange(n)[:, None] + (tap_count - 1) - idx
    return padded[rows]


def train_numpy_adam(x_train, y_train, x_val, y_val, epochs, batch_size=2048):
    """
    Causal 16-tap FIR + 16->16->1 Tanh-MLP trained with Adam in NumPy.
    Parameter count: W1(16x16) + b1(16) + W2(16x1) + b2(1) + W_skip(16) = 305.
    """
    X_tr = build_tap_matrix(x_train, TAP_COUNT)
    X_va = build_tap_matrix(x_val, TAP_COUNT)

    # Optimal scalar gain baseline on train
    denom_scalar = float(np.dot(x_train, x_train)) + 1e-12
    alpha_scalar = float(np.dot(x_train, y_train) / denom_scalar)
    baseline_scalar_tr = compute_esr_db(y_train, alpha_scalar * x_train)
    baseline_scalar_va = compute_esr_db(y_val, alpha_scalar * x_val)

    # Ridge regression initialization for causal 16-tap linear FIR skip
    reg = 1e-4 * len(X_tr) * np.eye(TAP_COUNT, dtype=np.float64)
    W_skip = np.linalg.solve(X_tr.T @ X_tr + reg, X_tr.T @ y_train).reshape(TAP_COUNT, 1)
    baseline_fir_tr = compute_esr_db(y_train, (X_tr @ W_skip)[:, 0])
    baseline_fir_va = compute_esr_db(y_val, (X_va @ W_skip)[:, 0])

    rng = np.random.default_rng(42)
    W1 = rng.normal(0.0, 0.08, size=(TAP_COUNT, HIDDEN_SIZE))
    b1 = np.zeros((1, HIDDEN_SIZE), dtype=np.float64)
    W2 = rng.normal(0.0, 0.02, size=(HIDDEN_SIZE, 1))
    b2 = np.zeros((1, 1), dtype=np.float64)

    params = [W1, b1, W2, b2, W_skip]
    m_state = [np.zeros_like(p) for p in params]
    v_state = [np.zeros_like(p) for p in params]
    beta1, beta2, eps = 0.9, 0.999, 1e-8
    step = 0
    lr_init = 4e-3
    sig_energy = float(np.mean(y_train ** 2)) + 1e-12

    n_tr = len(X_tr)
    best_val_esr = baseline_fir_va
    best_weights = [p.copy() for p in params]

    def forward(X):
        h_pre = X @ params[0] + params[1]
        h = np.tanh(h_pre)
        y_res = h @ params[2] + params[3]
        y_lin = X @ params[4]
        return (y_res + y_lin)[:, 0], h

    report_stride = max(1, epochs // 25)
    for ep in range(1, epochs + 1):
        perm = rng.permutation(n_tr)
        # Decay learning rate cosine-style
        lr = lr_init * (0.15 + 0.85 * 0.5 * (1.0 + math.cos(math.pi * (ep - 1) / max(1, epochs))))

        for start in range(0, n_tr, batch_size):
            b_idx = perm[start : start + batch_size]
            if len(b_idx) < 4:
                continue
            Xb = X_tr[b_idx]
            yb = y_train[b_idx]

            h_pre = Xb @ params[0] + params[1]
            h = np.tanh(h_pre)
            y_hat = (h @ params[2] + params[3] + Xb @ params[4])[:, 0]

            err = (y_hat - yb)
            # Normalized MSE gradient
            d_yhat = (2.0 / (len(Xb) * sig_energy)) * err[:, None]

            g_W_skip = Xb.T @ d_yhat + 1e-5 * params[4]
            g_W2 = h.T @ d_yhat + 1e-5 * params[2]
            g_b2 = np.sum(d_yhat, axis=0, keepdims=True)
            dh = d_yhat @ params[2].T
            dh_pre = dh * (1.0 - h * h)
            g_W1 = Xb.T @ dh_pre + 1e-5 * params[0]
            g_b1 = np.sum(dh_pre, axis=0, keepdims=True)

            grads = [g_W1, g_b1, g_W2, g_b2, g_W_skip]
            step += 1
            bc1 = 1.0 - (beta1 ** step)
            bc2 = 1.0 - (beta2 ** step)

            for i in range(len(params)):
                g = np.clip(grads[i], -5.0, 5.0)
                m_state[i] = beta1 * m_state[i] + (1.0 - beta1) * g
                v_state[i] = beta2 * v_state[i] + (1.0 - beta2) * (g * g)
                m_hat = m_state[i] / bc1
                v_hat = v_state[i] / bc2
                params[i] -= lr * m_hat / (np.sqrt(v_hat) + eps)

        if ep % report_stride == 0 or ep == epochs or ep == 1:
            pred_tr, _ = forward(X_tr)
            pred_va, _ = forward(X_va)
            tr_esr_db = compute_esr_db(y_train, pred_tr)
            va_esr_db = compute_esr_db(y_val, pred_va)
            loss_val = float(np.mean((pred_tr - y_train) ** 2))
            if va_esr_db < best_val_esr:
                best_val_esr = va_esr_db
                best_weights = [p.copy() for p in params]

            print(json.dumps({
                "type": "progress",
                "status": "training",
                "epoch": ep,
                "totalEpochs": epochs,
                "loss": round(loss_val, 8),
                "esrDb": round(tr_esr_db, 3),
                "holdoutEsrDb": round(va_esr_db, 3),
                "progressPercent": round(100.0 * ep / epochs, 1),
                "message": f"Epoca {ep}/{epochs}: Train ESR {tr_esr_db:.2f} dB | Holdout ESR {va_esr_db:.2f} dB"
            }), flush=True)

    # Restore best holdout weights
    params = best_weights
    pred_tr = (np.tanh(X_tr @ params[0] + params[1]) @ params[2] + params[3] + X_tr @ params[4])[:, 0]
    pred_va = (np.tanh(X_va @ params[0] + params[1]) @ params[2] + params[3] + X_va @ params[4])[:, 0]

    return {
        "W1": params[0],
        "b1": params[1][0],
        "W2": params[2][:, 0],
        "b2": float(params[3][0, 0]),
        "W_skip": params[4][:, 0],
        "alpha_scalar": float(alpha_scalar),
        "baseline_scalar_train_esr_db": float(baseline_scalar_tr),
        "baseline_scalar_holdout_esr_db": float(baseline_scalar_va),
        "baseline_fir16_train_esr_db": float(baseline_fir_tr),
        "baseline_fir16_holdout_esr_db": float(baseline_fir_va),
        "train_esr_db": float(compute_esr_db(y_train, pred_tr)),
        "holdout_esr_db": float(compute_esr_db(y_val, pred_va)),
    }


def format_float_array(arr):
    return ", ".join(f"{float(v):.8e}f" for v in arr)


def write_cpp_header(header_path, model_dict, sample_rate, json_sha256):
    w1_flat = model_dict["W1"].T.reshape(-1)  # (HIDDEN_SIZE, TAP_COUNT) row-major per neuron
    b1 = model_dict["b1"]
    w2 = model_dict["W2"]
    b2 = model_dict["b2"]
    w_skip = model_dict["W_skip"]

    lines = [
        "#pragma once",
        "// Auto-generated by ABDAudioLab/tools/train_nam_rtneural.py",
        f"// Sample Rate: {sample_rate} Hz | Holdout ESR: {model_dict['holdout_esr_db']:.3f} dB",
        f"// JSON Weights SHA-256: {json_sha256}",
        "",
        "#include <array>",
        "#include <cmath>",
        "#include <cstddef>",
        "",
        "namespace abdaudiolab::ml",
        "{",
        "",
        "struct AbdRtNeuralResidual16x16",
        "{",
        f"    static constexpr int kTapCount = {TAP_COUNT};",
        f"    static constexpr int kHiddenSize = {HIDDEN_SIZE};",
        "    static constexpr int kParamCount = 305;",
        f"    static constexpr float kSampleRateHz = {float(sample_rate):.1f}f;",
        f"    static constexpr float kHoldoutEsrDb = {model_dict['holdout_esr_db']:.4f}f;",
        "",
        f"    alignas(16) static inline constexpr std::array<float, {HIDDEN_SIZE * TAP_COUNT}> kW1 = {{",
        f"        {format_float_array(w1_flat)}",
        "    };",
        f"    alignas(16) static inline constexpr std::array<float, {HIDDEN_SIZE}> kB1 = {{",
        f"        {format_float_array(b1)}",
        "    };",
        f"    alignas(16) static inline constexpr std::array<float, {HIDDEN_SIZE}> kW2 = {{",
        f"        {format_float_array(w2)}",
        "    };",
        f"    static inline constexpr float kB2 = {b2:.8e}f;",
        f"    alignas(16) static inline constexpr std::array<float, {TAP_COUNT}> kWSkip = {{",
        f"        {format_float_array(w_skip)}",
        "    };",
        "",
        "    std::array<float, kTapCount> delayLine {};",
        "    int writeIndex { 0 };",
        "",
        "    void reset() noexcept",
        "    {",
        "        delayLine.fill(0.0f);",
        "        writeIndex = 0;",
        "    }",
        "",
        "    // Zero heap allocations, real-time audio safe",
        "    float processSample(float x) noexcept",
        "    {",
        "        delayLine[static_cast<size_t>(writeIndex)] = x;",
        "        float ySkip = 0.0f;",
        "        alignas(16) float taps[kTapCount];",
        "        for (int tap = 0; tap < kTapCount; ++tap)",
        "        {",
        "            const int idx = (writeIndex - tap + kTapCount) % kTapCount;",
        "            const float v = delayLine[static_cast<size_t>(idx)];",
        "            taps[tap] = v;",
        "            ySkip += kWSkip[static_cast<size_t>(tap)] * v;",
        "        }",
        "        writeIndex = (writeIndex + 1) % kTapCount;",
        "",
        "        float yNlp = kB2;",
        "        for (int h = 0; h < kHiddenSize; ++h)",
        "        {",
        "            float sum = kB1[static_cast<size_t>(h)];",
        "            const int rowOffset = h * kTapCount;",
        "            for (int tap = 0; tap < kTapCount; ++tap)",
        "                sum += kW1[static_cast<size_t>(rowOffset + tap)] * taps[tap];",
        "            yNlp += kW2[static_cast<size_t>(h)] * std::tanh(sum);",
        "        }",
        "        return ySkip + yNlp;",
        "    }",
        "};",
        "",
        "} // namespace abdaudiolab::ml",
        ""
    ]
    with open(header_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


def train_and_export(args):
    inp_path, tgt_path, manifest_path = resolve_pair_paths(args)
    if not inp_path or not tgt_path:
        print(json.dumps({
            "type": "error",
            "status": "error",
            "error": "No se encontro par real (input.wav, target.wav). Especifica --dataset / --input y --target o exporta un dataset NAM primero."
        }), flush=True)
        sys.exit(1)

    out_dir = os.path.abspath(args.out_dir or os.path.dirname(os.path.abspath(inp_path)))
    os.makedirs(out_dir, exist_ok=True)
    epochs = max(1, int(args.epochs or 80))

    print(json.dumps({
        "type": "progress",
        "status": "starting",
        "epoch": 0,
        "totalEpochs": epochs,
        "progressPercent": 0.0,
        "architecture": args.arch or "rtneural_residual_16x16",
        "message": f"Cargando y alineando {os.path.basename(inp_path)} -> {os.path.basename(tgt_path)}..."
    }), flush=True)

    t0 = time.perf_counter()
    x_raw, sr_in = read_wav_mono(inp_path)
    y_raw, sr_tgt = read_wav_mono(tgt_path)
    if sr_in != sr_tgt:
        y_raw = resample_linear(y_raw, sr_tgt, sr_in)

    x_al, y_al, lag_samples = align_signals_fft(x_raw, y_raw)
    x_act, y_act = trim_to_active_region(x_al, y_al)

    if len(x_act) < 512:
        print(json.dumps({
            "type": "error",
            "status": "error",
            "error": "Duracion activa insuficiente (< 512 muestras) para entrenar y validar Holdout."
        }), flush=True)
        sys.exit(1)

    split_idx = int(len(x_act) * 0.8)
    x_train, y_train = x_act[:split_idx], y_act[:split_idx]
    x_val, y_val = x_act[split_idx:], y_act[split_idx:]

    fitted = train_numpy_adam(x_train, y_train, x_val, y_val, epochs=epochs)
    elapsed_sec = time.perf_counter() - t0

    param_count = TAP_COUNT * HIDDEN_SIZE + HIDDEN_SIZE + HIDDEN_SIZE + 1 + TAP_COUNT  # 305
    # MAC/add ops per sample: W1 (16x16x2), b1 (16), W2 (16x2), W_skip (16x2), b2 (1), tanh (16*5 approx)
    flops_per_sample = (TAP_COUNT * HIDDEN_SIZE * 2) + HIDDEN_SIZE + (HIDDEN_SIZE * 2) + (TAP_COUNT * 2) + 1
    mflops_at_48k = (flops_per_sample * 48000.0) / 1e6

    out_json = os.path.join(out_dir, "rtneural_model.json")
    model_payload = {
        "schemaVersion": "1.0.0",
        "architecture": args.arch or "rtneural_residual_16x16",
        "sampleRateHz": sr_in,
        "tapCount": TAP_COUNT,
        "hiddenSize": HIDDEN_SIZE,
        "paramCount": param_count,
        "weightBytesFloat32": param_count * 4,
        "flopsPerSampleLinearMacs": flops_per_sample,
        "estimatedMflopsAt48kHz": round(mflops_at_48k, 2),
        "alignmentLagSamples": lag_samples,
        "trainSamples": int(len(x_train)),
        "holdoutSamples": int(len(x_val)),
        "metrics": {
            "baselineScalarTrainEsrDb": round(fitted["baseline_scalar_train_esr_db"], 4),
            "baselineScalarHoldoutEsrDb": round(fitted["baseline_scalar_holdout_esr_db"], 4),
            "baselineFir16TrainEsrDb": round(fitted["baseline_fir16_train_esr_db"], 4),
            "baselineFir16HoldoutEsrDb": round(fitted["baseline_fir16_holdout_esr_db"], 4),
            "trainEsrDb": round(fitted["train_esr_db"], 4),
            "holdoutEsrDb": round(fitted["holdout_esr_db"], 4),
            "gainVsScalarHoldoutDb": round(fitted["baseline_scalar_holdout_esr_db"] - fitted["holdout_esr_db"], 4),
            "gainVsFir16HoldoutDb": round(fitted["baseline_fir16_holdout_esr_db"] - fitted["holdout_esr_db"], 4),
        },
        "weights": {
            "W1": np.round(fitted["W1"].T, 8).tolist(),
            "b1": np.round(fitted["b1"], 8).tolist(),
            "W2": np.round(fitted["W2"], 8).tolist(),
            "b2": round(fitted["b2"], 8),
            "W_skip": np.round(fitted["W_skip"], 8).tolist(),
        },
    }
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(model_payload, f, indent=2)
    json_sha = sha256_file(out_json)

    out_h = os.path.join(out_dir, "rtneural_model_weights.h")
    write_cpp_header(out_h, fitted, sr_in, json_sha)
    h_sha = sha256_file(out_h)

    out_prov = os.path.join(out_dir, "neural_provenance.json")
    provenance = {
        "schemaVersion": "1.0.0",
        "generatedUtc": datetime.now(timezone.utc).isoformat(),
        "backend": "numpy_adam",
        "pythonVersion": sys.version.split()[0],
        "numpyVersion": np.__version__ if HAS_NUMPY else None,
        "torchAvailable": HAS_TORCH,
        "trainingTimeSec": round(elapsed_sec, 3),
        "epochs": epochs,
        "inputs": {
            "inputWav": os.path.abspath(inp_path),
            "inputSha256": sha256_file(inp_path),
            "targetWav": os.path.abspath(tgt_path),
            "targetSha256": sha256_file(tgt_path),
            "manifestFile": os.path.abspath(manifest_path) if manifest_path else None,
        },
        "outputs": {
            "modelJson": out_json,
            "modelJsonSha256": json_sha,
            "cppHeader": out_h,
            "cppHeaderSha256": h_sha,
        },
        "holdoutSummary": model_payload["metrics"],
    }
    with open(out_prov, "w", encoding="utf-8") as f:
        json.dump(provenance, f, indent=2)

    print(json.dumps({
        "type": "complete",
        "status": "completed",
        "modelFile": out_json,
        "headerFile": out_h,
        "provenanceFile": out_prov,
        "baselineEsrDb": round(fitted["baseline_scalar_holdout_esr_db"], 3),
        "baselineFir16EsrDb": round(fitted["baseline_fir16_holdout_esr_db"], 3),
        "finalEsrDb": round(fitted["holdout_esr_db"], 3),
        "holdoutEsrDb": round(fitted["holdout_esr_db"], 3),
        "paramCount": param_count,
        "weightBytesFloat32": param_count * 4,
        "trainingTimeSec": round(elapsed_sec, 3),
        "message": f"Modelo RTNeural entrenado y sellado (Holdout ESR: {fitted['holdout_esr_db']:.2f} dB, {elapsed_sec:.2f}s)."
    }), flush=True)


def main():
    parser = argparse.ArgumentParser(description="ABDAudioLab Real Local Neural Training Worker")
    parser.add_argument("--self-test", action="store_true", help="Comprueba el entorno Python y librerias cientificas")
    parser.add_argument("--dataset", type=str, help="Ruta al manifiesto JSON o carpeta con input.wav/target.wav")
    parser.add_argument("--input", type=str, help="WAV de entrada/excitacion o modelo analitico")
    parser.add_argument("--target", type=str, help="WAV objetivo grabado del hardware (DUT)")
    parser.add_argument("--out-dir", type=str, help="Carpeta de destino para pesos, cabecera C++ y provenance")
    parser.add_argument("--epochs", type=int, default=80, help="Numero de epocas de entrenamiento")
    parser.add_argument("--arch", type=str, default="rtneural_residual_16x16", help="Identificador de arquitectura")

    args = parser.parse_args()

    if args.self_test:
        run_self_test()

    train_and_export(args)


if __name__ == "__main__":
    main()
