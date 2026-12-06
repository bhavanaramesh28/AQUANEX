"""Configurable water-management risk score.

Method (documented): each component is scaled to 0..1, then combined with
weights (default leak 0.4, shortage 0.4, pressure 0.2):
  leak     = clip((loss_ratio - 0.10) / 0.20, 0, 1)
  shortage = clip((peak_demand / supply - 0.85) / 0.30, 0, 1)
  pressure = clip((2.5 - pressure_bar) / 1.0, 0, 1)
  score    = 100 * sum(weight * component) / sum(weight)
Levels: <30 low, 30-59 medium, >=60 high.
"""
from __future__ import annotations

DEFAULT_WEIGHTS = {"leak": 0.4, "shortage": 0.4, "pressure": 0.2}


def _clip(x: float) -> float:
    return max(0.0, min(1.0, x))


def validate_weights(weights: dict | None) -> dict:
    merged = {**DEFAULT_WEIGHTS, **(weights or {})}
    if set(merged) != set(DEFAULT_WEIGHTS):
        raise ValueError("Weights must only include: leak, shortage, pressure.")
    if any(w < 0 for w in merged.values()) or sum(merged.values()) <= 0:
        raise ValueError("Weights must be non-negative with a positive sum.")
    return merged


def compute_risk(loss_ratio: float, peak_ratio: float, pressure_bar: float, weights: dict | None = None) -> dict:
    w = validate_weights(weights)
    comps = {
        "leak": _clip((loss_ratio - 0.10) / 0.20),
        "shortage": _clip((peak_ratio - 0.85) / 0.30),
        "pressure": _clip((2.5 - pressure_bar) / 1.0),
    }
    total = sum(w.values())
    score = 100 * sum(w[k] * comps[k] for k in comps) / total
    level = "high" if score >= 60 else "medium" if score >= 30 else "low"
    factors = [
        {"factor": k, "component": round(comps[k], 3), "weight": w[k],
         "contribution_points": round(100 * w[k] * comps[k] / total, 1)}
        for k in comps
    ]
    factors.sort(key=lambda f: f["contribution_points"], reverse=True)
    return {"score": round(score, 1), "level": level, "factors": factors, "weights": w}
