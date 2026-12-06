"""AQUA Digital Twin & Early Warning Engine (SIMULATED network topology).

Represents a virtual water distribution network with storage tanks, pipeline
segments, monitoring points, and early-warning alert synthesis grounded in
LeakSense AI, AquaPredict AI, and citizen reports.
"""
from __future__ import annotations

import hashlib
from typing import Optional

import pandas as pd

from . import leaksense
from .state import get_state, zone_risk

# Virtual storage reservoirs serving the 6 simulated demonstration zones
TANKS = (
    {"id": "tank-central", "name": "Central Treatment Reservoir", "capacity_m3": 32000, "level_pct": 78, "x": 110, "y": 150},
    {"id": "tank-east", "name": "Eastern Booster Tank", "capacity_m3": 18000, "level_pct": 64, "x": 110, "y": 320},
)

# Virtual pipeline segments connecting tanks -> zones
PIPELINE_DEFS = (
    {"id": "pipe-kora", "from": "tank-central", "zone_id": "koramangala", "diameter_mm": 600, "length_km": 4.2, "install_year": 2012, "x": 420, "y": 95},
    {"id": "pipe-indi", "from": "tank-central", "zone_id": "indiranagar", "diameter_mm": 550, "length_km": 3.8, "install_year": 2016, "x": 420, "y": 175},
    {"id": "pipe-raya", "from": "tank-central", "zone_id": "rajajinagar", "diameter_mm": 500, "length_km": 4.9, "install_year": 2018, "x": 420, "y": 255},
    {"id": "pipe-jaya", "from": "tank-east", "zone_id": "jayanagar", "diameter_mm": 550, "length_km": 3.5, "install_year": 2009, "x": 700, "y": 135},
    {"id": "pipe-whit", "from": "tank-east", "zone_id": "whitefield", "diameter_mm": 650, "length_km": 6.8, "install_year": 2015, "x": 700, "y": 245},
    {"id": "pipe-yela", "from": "tank-east", "zone_id": "yelahanka", "diameter_mm": 450, "length_km": 5.4, "install_year": 2020, "x": 700, "y": 345},
)


def build_digital_twin(overrides: Optional[dict] = None) -> dict:
    """Build the virtual network state; optional per-pipeline overrides simulate live changes."""
    state = get_state()
    overrides = overrides or {}
    segments = []

    for pdef in PIPELINE_DEFS:
        zid = pdef["zone_id"]
        entry = state[zid]
        zone = entry["zone"]
        df = entry["readings"]
        leak = entry["leak"]
        forecast = entry["forecast"]
        rk = zone_risk(zid)

        inlet = leak["recent_inlet_m3"]
        outlet = leak["recent_outlet_m3"]
        pressure = leak["mean_pressure_bar"]
        simulated_override = False

        ov = overrides.get(pdef["id"])
        if ov:
            simulated_override = True
            inlet = float(ov.get("inlet_m3", inlet))
            outlet = float(ov.get("outlet_m3", outlet))
            pressure = float(ov.get("pressure_bar", pressure))

        est_loss = round(max(0.0, inlet - outlet), 1)
        loss_ratio = round((inlet - outlet) / inlet, 4) if inlet > 0 else 0.0
        if simulated_override:
            if loss_ratio >= 0.18 or pressure < 2.55:
                anomaly_status = "high"
            elif loss_ratio >= 0.12 or pressure < 2.75:
                anomaly_status = "watch"
            else:
                anomaly_status = "none"
        else:
            anomaly_status = leak["severity"]

        history = [
            {
                "date": pd.Timestamp(r["date"]).strftime("%Y-%m-%d"),
                "inlet_m3": round(float(r["inlet_m3"]), 1),
                "outlet_m3": round(float(r["outlet_m3"]), 1),
                "pressure_bar": round(float(r["pressure_bar"]), 2),
                "loss_m3": round(max(0.0, float(r["inlet_m3"]) - float(r["outlet_m3"])), 1),
            }
            for _, r in df.tail(14).iterrows()
        ]

        segments.append({
            "segment_id": pdef["id"],
            "source_tank_id": pdef["from"],
            "zone_id": zid,
            "zone_name": zone.name,
            "node_pos": {"x": pdef["x"], "y": pdef["y"]},
            "diameter_mm": pdef["diameter_mm"],
            "length_km": pdef["length_km"],
            "install_year": pdef["install_year"],
            "inlet_m3": round(inlet, 1),
            "outlet_m3": round(outlet, 1),
            "pressure_bar": round(pressure, 2),
            "estimated_loss_m3": est_loss,
            "loss_ratio": loss_ratio,
            "supply_m3_day": zone.supply_m3_day,
            "peak_demand_m3": forecast["peak_demand_m3"],
            "shortage_expected": forecast["shortage_expected"],
            "anomaly_status": anomaly_status,
            "leak_suspected": anomaly_status == "high" or (not simulated_override and leak["leak_suspected"]),
            "risk_score": rk["score"],
            "risk_level": rk["level"],
            "simulated_override": simulated_override,
            "history": history,
        })

    return {
        "data_source": "SIMULATED",
        "network_note": "Virtual prototype water distribution network; does not represent physical municipal pipe routes.",
        "tanks": list(TANKS),
        "segments": segments,
    }


def _alert_id(prefix: str, key: str) -> str:
    digest = hashlib.sha256(f"{prefix}:{key}".encode()).hexdigest()[:6].upper()
    return f"EW-{prefix}-{digest}"


def generate_early_warnings(report_counts_by_zone: Optional[dict[str, int]] = None) -> dict:
    """Synthesize early-warning alerts from ML models, telemetry trends, and citizen reports."""
    state = get_state()
    report_counts_by_zone = report_counts_by_zone or {}
    alerts = []

    for zid, entry in state.items():
        zone = entry["zone"]
        df = entry["readings"]
        leak = entry["leak"]
        forecast = entry["forecast"]
        rk = zone_risk(zid)
        last_date = pd.Timestamp(df["date"].iloc[-1]).strftime("%Y-%m-%d")

        # 1. Pipeline anomaly / pressure change alerts from LeakSense AI
        if leak["leak_suspected"] or leak["severity"] == "watch":
            is_high = leak["leak_suspected"]
            alerts.append({
                "alert_id": _alert_id("LEAK", zid),
                "category": "pipeline_anomaly",
                "zone_id": zid,
                "zone_name": zone.name,
                "risk_level": "high" if is_high else "medium",
                "detection_time": f"{last_date}T18:00:00Z",
                "supporting_data": {
                    "mean_loss_ratio_pct": round(leak["mean_loss_ratio"] * 100, 1),
                    "baseline_loss_ratio_pct": round(leak["baseline_loss_ratio"] * 100, 1),
                    "mean_pressure_bar": leak["mean_pressure_bar"],
                    "anomaly_rate_pct": round(leak["anomaly_rate"] * 100, 1),
                },
                "explanation": (
                    " ".join(leak["reasons"])
                    if leak["reasons"]
                    else f"IsolationForest flagged {round(leak['anomaly_rate'] * 100)}% of recent days in {zone.name}."
                ),
                "recommended_action": leak["recommended_action"],
            })

        # 2. Potential water shortage alerts from AquaPredict AI
        if forecast["shortage_expected"]:
            max_def = max(r["deficit_m3"] for r in forecast["forecast"])
            alerts.append({
                "alert_id": _alert_id("SHORT", zid),
                "category": "potential_shortage",
                "zone_id": zid,
                "zone_name": zone.name,
                "risk_level": "high" if forecast["peak_demand_to_supply_ratio"] >= 1.05 else "medium",
                "detection_time": f"{last_date}T18:05:00Z",
                "supporting_data": {
                    "supply_m3_day": zone.supply_m3_day,
                    "peak_predicted_demand_m3": forecast["peak_demand_m3"],
                    "max_daily_deficit_m3": max_def,
                    "holdout_mape_pct": forecast["model_metrics"]["mape_pct"],
                },
                "explanation": (
                    f"AquaPredict regression projects peak demand of {forecast['peak_demand_m3']} m³/day "
                    f"against {zone.supply_m3_day} m³/day supply (held-out MAPE {forecast['model_metrics']['mape_pct']}%)."
                ),
                "recommended_action": "Run Aqua Optimizer allocation scenarios and prepare demand-side conservation advisories.",
            })

        # 3. Unusual demand growth check (recent 14d vs prior 30d mean outlet)
        recent_14 = float(df["outlet_m3"].tail(14).mean())
        prior_30 = float(df["outlet_m3"].iloc[-44:-14].mean())
        pct_change = ((recent_14 - prior_30) / prior_30 * 100) if prior_30 > 0 else 0.0
        if pct_change >= 3.5:
            alerts.append({
                "alert_id": _alert_id("DEMAND", zid),
                "category": "demand_surge",
                "zone_id": zid,
                "zone_name": zone.name,
                "risk_level": "medium" if rk["level"] != "high" else "high",
                "detection_time": f"{last_date}T18:10:00Z",
                "supporting_data": {
                    "recent_14d_avg_m3": round(recent_14, 1),
                    "prior_30d_avg_m3": round(prior_30, 1),
                    "growth_pct": round(pct_change, 2),
                },
                "explanation": f"14-day average consumption rose {pct_change:.1f}% above the preceding 30-day window.",
                "recommended_action": "Review commercial/residential surge drivers and verify booster tank reserves.",
            })

        # 4. Repeated citizen infrastructure complaints
        rep_count = report_counts_by_zone.get(zid, 0)
        if rep_count >= 2:
            alerts.append({
                "alert_id": _alert_id("CITIZEN", zid),
                "category": "repeated_complaints",
                "zone_id": zid,
                "zone_name": zone.name,
                "risk_level": "high" if rep_count >= 4 else "medium",
                "detection_time": f"{last_date}T18:15:00Z",
                "supporting_data": {"open_or_recent_reports": rep_count},
                "explanation": f"{rep_count} citizen infrastructure reports recorded in {zone.name}.",
                "recommended_action": "Corroborate duplicate citizen tickets and dispatch field team for physical verification.",
            })

    rank = {"high": 0, "medium": 1, "low": 2}
    alerts.sort(key=lambda a: (rank.get(a["risk_level"], 3), a["zone_name"]))
    return {
        "data_source": "SIMULATED",
        "total_alerts": len(alerts),
        "high_count": sum(1 for a in alerts if a["risk_level"] == "high"),
        "medium_count": sum(1 for a in alerts if a["risk_level"] == "medium"),
        "alerts": alerts,
    }
