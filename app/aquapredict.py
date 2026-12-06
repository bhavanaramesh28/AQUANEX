"""AquaPredict AI: demand forecasting and supply-demand comparison."""
from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression

from .leaksense import validate_readings


def _design(dates: pd.DatetimeIndex, t: np.ndarray) -> np.ndarray:
    dow = np.eye(7)[np.asarray(dates.day_of_week)][:, 1:]  # drop one dummy
    return np.column_stack([t, dow])


def _metrics(actual: np.ndarray, predicted: np.ndarray) -> dict:
    err = actual - predicted
    return {
        "mae_m3": round(float(np.mean(np.abs(err))), 1),
        "rmse_m3": round(float(np.sqrt(np.mean(err**2))), 1),
        "mape_pct": round(float(np.mean(np.abs(err) / actual) * 100), 2),
    }


def forecast_demand(df: pd.DataFrame, supply_m3_day: float, horizon: int = 7, holdout: int = 14) -> dict:
    if supply_m3_day <= 0:
        raise ValueError("Supply must be greater than zero.")
    if not 1 <= horizon <= 30:
        raise ValueError("Horizon must be between 1 and 30 days.")
    data = validate_readings(df, holdout + 30)
    dates = pd.DatetimeIndex(data["date"])
    y = data["outlet_m3"].to_numpy()
    t = np.arange(len(y), dtype=float)

    split = len(y) - holdout
    model = LinearRegression().fit(_design(dates[:split], t[:split]), y[:split])
    pred = model.predict(_design(dates[split:], t[split:]))
    model_metrics = _metrics(y[split:], pred)
    naive = y[split - 7 : len(y) - 7]  # same weekday last week
    baseline_metrics = _metrics(y[split:], naive)

    final = LinearRegression().fit(_design(dates, t), y)
    f_dates = pd.date_range(dates[-1] + pd.Timedelta(days=1), periods=horizon, freq="D")
    f_t = np.arange(len(y), len(y) + horizon, dtype=float)
    f_vals = final.predict(_design(f_dates, f_t))
    rows = [
        {
            "date": d.strftime("%Y-%m-%d"),
            "predicted_demand_m3": round(float(v), 1),
            "supply_m3": supply_m3_day,
            "deficit_m3": round(max(0.0, float(v) - supply_m3_day), 1),
            "shortage": bool(v > supply_m3_day),
        }
        for d, v in zip(f_dates, f_vals)
    ]
    history_rows = [
        {
            "date": d.strftime("%Y-%m-%d"),
            "actual_demand_m3": round(float(val), 1),
            "supply_m3": supply_m3_day,
        }
        for d, val in zip(dates[-14:], y[-14:])
    ]
    peak = float(f_vals.max())
    return {
        "horizon_days": horizon,
        "history": history_rows,
        "forecast": rows,
        "peak_demand_m3": round(peak, 1),
        "peak_demand_to_supply_ratio": round(peak / supply_m3_day, 3),
        "shortage_expected": any(r["shortage"] for r in rows),
        "model": "Linear trend + day-of-week effects (scikit-learn LinearRegression)",
        "holdout_days": holdout,
        "model_metrics": model_metrics,
        "naive_baseline_metrics": baseline_metrics,
        "metrics_note": "Evaluated on held-out SIMULATED data; not real-world accuracy.",
    }
