"""LeakSense AI: explainable leak detection with Isolation Forest."""
from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest

REQUIRED_COLUMNS = ("date", "inlet_m3", "outlet_m3", "pressure_bar")
FEATURES = ("loss_ratio", "pressure_bar", "flow_dev")
FEATURE_LABELS = {
    "loss_ratio": "Water loss (inlet minus outlet)",
    "pressure_bar": "Network pressure",
    "flow_dev": "Outlet flow vs previous 7-day average",
}


def validate_readings(df: pd.DataFrame, min_rows: int = 30) -> pd.DataFrame:
    """Check columns and values; drop rows with missing data."""
    missing = [c for c in REQUIRED_COLUMNS if c not in df.columns]
    if missing:
        raise ValueError(f"Missing required columns: {', '.join(missing)}")
    clean = df.loc[:, list(REQUIRED_COLUMNS)].copy()
    for col in REQUIRED_COLUMNS[1:]:
        clean[col] = pd.to_numeric(clean[col], errors="coerce")
    clean["date"] = pd.to_datetime(clean["date"], errors="coerce")
    clean = clean.dropna().sort_values("date").reset_index(drop=True)
    if (clean[list(REQUIRED_COLUMNS[1:])] < 0).any().any():
        raise ValueError("Readings must not be negative.")
    if (clean["inlet_m3"] == 0).any():
        raise ValueError("Inlet readings must be greater than zero.")
    if len(clean) < min_rows:
        raise ValueError(f"At least {min_rows} valid readings are required.")
    return clean


def build_features(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()
    out["loss_ratio"] = (out["inlet_m3"] - out["outlet_m3"]) / out["inlet_m3"]
    prev_mean = out["outlet_m3"].shift(1).rolling(7).mean()
    out["flow_dev"] = out["outlet_m3"] / prev_mean - 1
    return out.dropna().reset_index(drop=True)


def analyze_zone(
    df: pd.DataFrame,
    baseline_days: int = 60,
    recent_days: int = 7,
    contamination: float = 0.02,
    seed: int = 42,
) -> dict:
    """Fit on the baseline period, then score the most recent days."""
    feats = build_features(validate_readings(df, baseline_days + recent_days + 8))
    baseline, recent = feats.iloc[:baseline_days], feats.iloc[-recent_days:]
    model = IsolationForest(n_estimators=200, contamination=contamination, random_state=seed)
    model.fit(baseline[list(FEATURES)])
    flags = model.predict(recent[list(FEATURES)]) == -1
    anomaly_rate = float(flags.mean())

    mean, std = baseline[list(FEATURES)].mean(), baseline[list(FEATURES)].std().clip(lower=1e-6)
    recent_mean = recent[list(FEATURES)].mean()
    z = ((recent_mean - mean) / std).to_dict()

    reasons = []
    if z["loss_ratio"] >= 3:
        reasons.append(
            f"{FEATURE_LABELS['loss_ratio']} averaged {recent_mean['loss_ratio']:.1%} "
            f"versus a baseline of {mean['loss_ratio']:.1%}."
        )
    if z["pressure_bar"] <= -3:
        reasons.append(
            f"{FEATURE_LABELS['pressure_bar']} averaged {recent_mean['pressure_bar']:.2f} bar "
            f"versus a baseline of {mean['pressure_bar']:.2f} bar."
        )
    if abs(z["flow_dev"]) >= 3:
        reasons.append(f"{FEATURE_LABELS['flow_dev']} deviated unusually ({z['flow_dev']:+.1f} std devs).")

    suspected = anomaly_rate >= 0.5 and z["loss_ratio"] >= 3
    if suspected:
        severity, priority = "high", 1
        action = "Dispatch field inspection crew; isolate sub-main for acoustic leak check while verifying meter calibration."
    elif anomaly_rate > 0.2 or reasons:
        severity, priority = "watch", 2
        action = "Monitor next 48h readings and check reservoir storage/sensor drift before dispatching crew."
    else:
        severity, priority = "none", 3
        action = "Normal variance within baseline; continue routine automated monitoring."
    return {
        "leak_suspected": bool(suspected),
        "severity": severity,
        "inspection_priority": priority,
        "anomaly_rate": round(anomaly_rate, 3),
        "anomaly_dates": [d.strftime("%Y-%m-%d") for d in recent.loc[flags, "date"]],
        "recent_inlet_m3": round(float(recent["inlet_m3"].mean()), 1),
        "recent_outlet_m3": round(float(recent["outlet_m3"].mean()), 1),
        "mean_loss_ratio": round(float(recent_mean["loss_ratio"]), 4),
        "baseline_loss_ratio": round(float(mean["loss_ratio"]), 4),
        "mean_pressure_bar": round(float(recent_mean["pressure_bar"]), 2),
        "baseline_pressure_bar": round(float(mean["pressure_bar"]), 2),
        "reasons": reasons,
        "recommended_action": action,
        "uncertainty_note": "Inlet-outlet differences may reflect tank storage changes, unmetered usage, or sensor calibration drift; anomalies require field verification.",
        "method": "IsolationForest on loss ratio, pressure, flow deviation; z-scores vs baseline for explanations",
    }
