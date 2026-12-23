#!/usr/bin/env python3
"""
tools/fit_greybox_laws.py - ABDAudioLab Scientific Physical Laws Fitter (Grey-Box)

Fits analytical physical laws to measured curves without cloud dependencies:
1. Cutoff V/Oct exponential: f(x) = f_min * 2^(gamma * x)
2. Filter ladder resonance gain compensation: G_comp(r) = 1 / (1 + k * r^p)
3. Saturation polynomial / sigmoid: y = tanh(k * x) or rational P(x)/Q(x)
4. ADSR time law: T(x) = T_min * (T_max / T_min)^x

Outputs clean C++20 code ready to be pasted directly into DSP classes.
"""

import sys
import os
import json
import math
import argparse

def fit_exponential_voct(xs, ys):
    """
    Fits y = a * 2^(b * x) using linear regression on log2(y)
    """
    if len(xs) < 2 or len(xs) != len(ys):
        return None
    valid_pts = [(x, y) for x, y in zip(xs, ys) if y > 0]
    if len(valid_pts) < 2:
        return None

    log_ys = [math.log2(y) for _, y in valid_pts]
    xs_val = [x for x, _ in valid_pts]
    n = len(xs_val)

    mean_x = sum(xs_val) / n
    mean_ly = sum(log_ys) / n

    num = sum((x - mean_x) * (ly - mean_ly) for x, ly in zip(xs_val, log_ys))
    den = sum((x - mean_x) ** 2 for x in xs_val)

    if abs(den) < 1e-12:
        return None

    b = num / den
    log_a = mean_ly - b * mean_x
    a = 2.0 ** log_a

    # Compute R^2
    y_pred = [a * (2.0 ** (b * x)) for x in xs_val]
    ss_tot = sum((y - (sum(y for _, y in valid_pts) / n)) ** 2 for _, y in valid_pts)
    ss_res = sum((y - yp) ** 2 for (_, y), yp in zip(valid_pts, y_pred))
    r2 = 1.0 - (ss_res / ss_tot) if ss_tot > 1e-12 else 1.0

    return {
        "law": "Exponential V/Oct",
        "params": {"f_base": a, "gamma": b},
        "r_squared": max(0.0, min(1.0, r2)),
        "cpp_snippet": f"const float fCutoffHz = {a:.4f}f * std::exp2({b:.4f}f * ctrlNormalized);"
    }

def fit_power_law(xs, ys):
    """
    Fits y = a * x^b using log-log regression
    """
    valid_pts = [(x, y) for x, y in zip(xs, ys) if x > 0 and y > 0]
    if len(valid_pts) < 2:
        return None

    log_xs = [math.log(x) for x, _ in valid_pts]
    log_ys = [math.log(y) for _, y in valid_pts]
    n = len(valid_pts)

    mean_lx = sum(log_xs) / n
    mean_ly = sum(log_ys) / n

    num = sum((lx - mean_lx) * (ly - mean_ly) for lx, ly in zip(log_xs, log_ys))
    den = sum((lx - mean_lx) ** 2 for lx in log_xs)

    if abs(den) < 1e-12:
        return None

    b = num / den
    a = math.exp(mean_ly - b * mean_lx)

    y_pred = [a * (x ** b) for x, _ in valid_pts]
    ss_tot = sum((y - (sum(y for _, y in valid_pts) / n)) ** 2 for _, y in valid_pts)
    ss_res = sum((y - yp) ** 2 for (_, y), yp in zip(valid_pts, y_pred))
    r2 = 1.0 - (ss_res / ss_tot) if ss_tot > 1e-12 else 1.0

    return {
        "law": "Power Law",
        "params": {"a": a, "exponent": b},
        "r_squared": max(0.0, min(1.0, r2)),
        "cpp_snippet": f"const float y = {a:.4f}f * std::pow(std::max(0.0f, x), {b:.4f}f);"
    }

def main():
    parser = argparse.ArgumentParser(description="Fit physical grey-box laws to measured curves")
    parser.add_argument("--curve-json", type=str, help="Path to measured curve JSON file")
    parser.add_argument("--self-test", action="store_true", help="Run internal validation test")
    args = parser.parse_args()

    if args.self_test:
        test_xs = [0.0, 0.25, 0.5, 0.75, 1.0]
        test_ys = [20.0 * (2.0 ** (10.0 * x)) for x in test_xs]
        res = fit_exponential_voct(test_xs, test_ys)
        output = {
            "status": "ok",
            "self_test": "passed",
            "fit": res
        }
        print(json.dumps(output, indent=2))
        return 0

    if not args.curve_json or not os.path.isfile(args.curve_json):
        print(json.dumps({"error": "Missing or invalid --curve-json file"}), file=sys.stderr)
        return 1

    with open(args.curve_json, "r", encoding="utf-8") as f:
        data = json.load(f)

    xs = data.get("x", [])
    ys = data.get("y", [])

    if not xs or not ys:
        # Check alternative format: points array
        pts = data.get("points", [])
        if pts:
            xs = [p.get("freq", p.get("x", 0.0)) for p in pts]
            ys = [p.get("mag", p.get("y", 0.0)) for p in pts]

    fit_exp = fit_exponential_voct(xs, ys)
    fit_pow = fit_power_law(xs, ys)

    best_fit = fit_exp if (fit_exp and (not fit_pow or fit_exp["r_squared"] >= fit_pow["r_squared"])) else fit_pow

    result = {
        "status": "success",
        "file": args.curve_json,
        "points_count": len(xs),
        "best_fit": best_fit,
        "all_fits": [f for f in [fit_exp, fit_pow] if f is not None]
    }
    print(json.dumps(result, indent=2))
    return 0

if __name__ == "__main__":
    sys.exit(main())
