#!/usr/bin/env python3
"""
Unit tests for tools/parity_calibrator_ci.py covering P1, P2, P3, and P4
with generic synthetic waveforms (no external hardware/brand dependencies).
"""

import json
import math
import os
import shutil
import struct
import subprocess
import sys
import tempfile
import unittest
import wave

import numpy as np


TOOLS_DIR = os.path.dirname(os.path.abspath(__file__))
RUNNER = os.path.join(TOOLS_DIR, "parity_calibrator_ci.py")


def write_pcm16_wav(path: str, samples: np.ndarray, sr: int = 48000) -> None:
    clipped = np.clip(samples, -1.0, 0.999969)
    pcm = (clipped * 32767.0).astype("<i2")
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def write_f32_wav(path: str, samples: np.ndarray, sr: int = 48000) -> None:
    arr = samples.astype("<f4")
    data_bytes = arr.tobytes()
    with open(path, "wb") as f:
        f.write(b"RIFF")
        f.write(struct.pack("<I", 36 + len(data_bytes)))
        f.write(b"WAVEfmt ")
        f.write(struct.pack("<IHHIIHH", 16, 3, 1, sr, sr * 4, 4, 32))
        f.write(b"data")
        f.write(struct.pack("<I", len(data_bytes)))
        f.write(data_bytes)


class ParityCalibratorCiTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="abd_cal_parity_")
        self.sr = 48000
        t = np.arange(self.sr, dtype=np.float64) / self.sr
        env = np.exp(-2.5 * t)
        self.t = t
        self.sig_clean = 0.5 * env * (
            np.sin(2.0 * math.pi * 220.0 * t)
            + 0.35 * np.sin(2.0 * math.pi * 440.0 * t)
            + 0.15 * np.sin(2.0 * math.pi * 880.0 * t)
        )
        self.sig_bright_err = 0.5 * env * (
            np.sin(2.0 * math.pi * 220.0 * t)
            + 0.05 * np.sin(2.0 * math.pi * 440.0 * t)
            + 0.85 * np.sin(2.0 * math.pi * 4000.0 * t)
        )

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_p1_bisection_identifies_first_culprit_block(self):
        ref1 = os.path.join(self.tmp, "p1_ref.wav")
        cand1 = os.path.join(self.tmp, "p1_cand.wav")
        cand_bad = os.path.join(self.tmp, "p2_cand_bad.wav")
        write_pcm16_wav(ref1, self.sig_clean, self.sr)
        write_pcm16_wav(cand1, self.sig_clean, self.sr)
        write_pcm16_wav(cand_bad, self.sig_bright_err, self.sr)

        camp_path = os.path.join(self.tmp, "campaign.json")
        out_json = os.path.join(self.tmp, "bisect.json")
        with open(camp_path, "w", encoding="utf-8") as f:
            json.dump({
                "steps": [
                    {"stepId": "P1.1", "subsystem": "Oscillator", "refWav": ref1, "candWav": cand1, "thresholds": {"maxEsrDb": -20.0}},
                    {"stepId": "P1.2", "subsystem": "FilterCutoff", "refWav": ref1, "candWav": cand_bad, "thresholds": {"maxEsrDb": -20.0}},
                    {"stepId": "P1.5", "subsystem": "GainStaging", "refWav": ref1, "candWav": cand_bad, "thresholds": {"maxEsrDb": -20.0}},
                ]
            }, f)

        proc = subprocess.run([sys.executable, RUNNER, "bisect", "--campaign", camp_path, "--engine", "numpy", "--out-json", out_json], capture_output=True, text=True)
        self.assertEqual(proc.returncode, 0, proc.stderr)
        with open(out_json, encoding="utf-8") as rf:
            res = json.loads(rf.read())
        self.assertFalse(res["passed"])
        self.assertEqual(res["firstCulpritStep"], "P1.2")
        self.assertEqual(res["firstCulpritSubsystem"], "FilterCutoff")
        self.assertEqual(res["steps"][0]["status"], "PASS")
        self.assertEqual(res["steps"][1]["status"], "FAIL_ROOT_CULPRIT")
        self.assertEqual(res["steps"][2]["status"], "FAIL_DOWNSTREAM_PROPAGATED")

    def test_p2_greybox_mapping_validation_and_r2(self):
        good_map = os.path.join(self.tmp, "good_dsp_words.json")
        with open(good_map, "w", encoding="utf-8") as f:
            json.dump({
                "schemaVersion": "1.0.0",
                "targetInfo": {"modelId": "generic_synth_v1", "displayName": "Generic Synth DUT", "sampleRateHz": 48000},
                "tables": [{
                    "id": "vcf_cutoff_exp",
                    "entries": 128,
                    "wordFormat": "Q23",
                    "analyticalLaw": "exp2",
                    "minR2": 0.995,
                    "monotonicity": "increasing",
                    "empiricalAnchors": [
                        {"inputNormalized": x, "expectedPhysicalValue": 20.0 * (2.0 ** (9.0 * x)), "unit": "Hz"}
                        for x in [0.0, 0.25, 0.5, 0.75, 1.0]
                    ]
                }]
            }, f)

        p_ok = subprocess.run([sys.executable, RUNNER, "validate-greybox", "--mapping", good_map], capture_output=True, text=True)
        self.assertEqual(p_ok.returncode, 0, p_ok.stderr)
        r_ok = json.loads(p_ok.stdout)
        self.assertTrue(r_ok["passed"])
        self.assertGreater(r_ok["tables"][0]["rSquared"], 0.9999)

        bad_map = os.path.join(self.tmp, "bad_dsp_words.json")
        with open(bad_map, "w", encoding="utf-8") as f:
            json.dump({
                "schemaVersion": "1.0.0",
                "targetInfo": {"modelId": "generic_synth_v1", "displayName": "Generic Synth DUT", "sampleRateHz": 48000},
                "tables": [{
                    "id": "broken_lut",
                    "entries": 128,
                    "wordFormat": "Q23",
                    "monotonicity": "increasing",
                    "empiricalAnchors": [
                        {"inputNormalized": 0.0, "expectedPhysicalValue": 100.0, "unit": "Hz"},
                        {"inputNormalized": 0.5, "expectedPhysicalValue": 500.0, "unit": "Hz"},
                        {"inputNormalized": 1.0, "expectedPhysicalValue": 200.0, "unit": "Hz"},
                    ]
                }]
            }, f)

        p_bad = subprocess.run([sys.executable, RUNNER, "validate-greybox", "--mapping", bad_map], capture_output=True, text=True)
        self.assertEqual(p_bad.returncode, 1)

    def test_p3_three_level_suite_detects_clipping_dc_and_laws(self):
        tone = 0.5 * np.sin(2.0 * math.pi * 1000.0 * self.t)
        healthy_wav = os.path.join(self.tmp, "healthy.wav")
        clipped_wav = os.path.join(self.tmp, "clipped.wav")
        write_pcm16_wav(healthy_wav, tone, self.sr)
        write_f32_wav(clipped_wav, 1.35 * np.sin(2.0 * math.pi * 440.0 * self.t) + 0.15, self.sr)

        suite_ok = os.path.join(self.tmp, "suite_ok.json")
        with open(suite_ok, "w", encoding="utf-8") as f:
            json.dump({
                "level1_laws": [{
                    "id": "cutoff_exp",
                    "law": "exp2",
                    "points": [[x, 20.0 * (2.0 ** (8.0 * x))] for x in [0.0, 0.25, 0.5, 0.75, 1.0]]
                }],
                "level2_probes": [{
                    "id": "pure_sine_thd",
                    "kind": "self_osc_thd_pct",
                    "wavPath": healthy_wav,
                    "maxValue": 1.0
                }],
                "level3_bank_audit": {
                    "wavPaths": [healthy_wav]
                }
            }, f)

        p_ok = subprocess.run([sys.executable, RUNNER, "suite-3levels", "--suite", suite_ok], capture_output=True, text=True)
        self.assertEqual(p_ok.returncode, 0, p_ok.stderr)

        suite_bad = os.path.join(self.tmp, "suite_bad.json")
        with open(suite_bad, "w", encoding="utf-8") as f:
            json.dump({
                "level1_laws": [],
                "level2_probes": [],
                "level3_bank_audit": {"wavPaths": [clipped_wav]}
            }, f)
        p_bad = subprocess.run([sys.executable, RUNNER, "suite-3levels", "--suite", suite_bad], capture_output=True, text=True)
        self.assertEqual(p_bad.returncode, 1)
        rep_bad = json.loads(p_bad.stdout)
        self.assertFalse(rep_bad["level3Passed"])

    def test_p4_parity_ci_gate_hashes_and_regression_block(self):
        ref_w = os.path.join(self.tmp, "p01_ref.wav")
        cand_good_w = os.path.join(self.tmp, "p01_cand.wav")
        cand_bad_w = os.path.join(self.tmp, "p01_bad.wav")
        write_pcm16_wav(ref_w, self.sig_clean, self.sr)
        write_pcm16_wav(cand_good_w, self.sig_clean * 0.98, self.sr)
        write_pcm16_wav(cand_bad_w, self.sig_bright_err * 0.15, self.sr)

        corpus_path = os.path.join(self.tmp, "corpus.json")
        out_dir = os.path.join(self.tmp, "p4_out")

        # 1. Freeze baseline
        with open(corpus_path, "w", encoding="utf-8") as f:
            json.dump({"presets": [{"id": "P01", "name": "Generic Lead", "refWav": ref_w, "candWav": cand_good_w}]}, f)
        p_init = subprocess.run([sys.executable, RUNNER, "parity-gate", "--corpus", corpus_path, "--out-dir", out_dir, "--engine", "numpy", "--update-baseline"], capture_output=True, text=True)
        self.assertEqual(p_init.returncode, 0, p_init.stderr)
        self.assertTrue(os.path.isfile(os.path.join(out_dir, "hashes.json")))
        self.assertTrue(os.path.isfile(os.path.join(out_dir, "baseline_scores.json")))
        self.assertTrue(os.path.isfile(os.path.join(out_dir, "metrics.csv")))

        # 2. Gate passes on intact candidate
        p_pass = subprocess.run([sys.executable, RUNNER, "parity-gate", "--corpus", corpus_path, "--out-dir", out_dir, "--engine", "numpy"], capture_output=True, text=True)
        self.assertEqual(p_pass.returncode, 0, p_pass.stderr)

        # 3. Gate blocks > 10% regression
        with open(corpus_path, "w", encoding="utf-8") as f:
            json.dump({"presets": [{"id": "P01", "name": "Generic Lead", "refWav": ref_w, "candWav": cand_bad_w}]}, f)
        p_reg = subprocess.run([sys.executable, RUNNER, "parity-gate", "--corpus", corpus_path, "--out-dir", out_dir, "--engine", "numpy"], capture_output=True, text=True)
        self.assertEqual(p_reg.returncode, 1)

        # 4. Gate blocks tampered reference SHA-256
        write_pcm16_wav(ref_w, self.sig_bright_err, self.sr)
        with open(corpus_path, "w", encoding="utf-8") as f:
            json.dump({"presets": [{"id": "P01", "name": "Generic Lead", "refWav": ref_w, "candWav": cand_good_w}]}, f)
        p_hash = subprocess.run([sys.executable, RUNNER, "parity-gate", "--corpus", corpus_path, "--out-dir", out_dir, "--engine", "numpy"], capture_output=True, text=True)
        self.assertEqual(p_hash.returncode, 1)


if __name__ == "__main__":
    unittest.main()
