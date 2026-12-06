"""Builds the analysis state used by the API (computed once, cached)."""
from __future__ import annotations

from functools import lru_cache

from . import aquapredict, leaksense, risk, simulation


@lru_cache(maxsize=1)
def get_state() -> dict:
    zones = {}
    for i, zone in enumerate(simulation.ZONES):
        df = simulation.generate_readings(zone, i)
        zones[zone.id] = {
            "zone": zone,
            "readings": df,
            "leak": leaksense.analyze_zone(df),
            "forecast": aquapredict.forecast_demand(df, zone.supply_m3_day),
        }
    return zones


def zone_risk(zone_id: str, weights: dict | None = None) -> dict:
    z = get_state()[zone_id]
    return risk.compute_risk(
        z["leak"]["mean_loss_ratio"],
        z["forecast"]["peak_demand_to_supply_ratio"],
        z["leak"]["mean_pressure_bar"],
        weights,
    )


def summarize(weights: dict | None = None) -> list[dict]:
    out = []
    for zone_id, z in get_state().items():
        zone = z["zone"]
        r = zone_risk(zone_id, weights)
        out.append({
            "id": zone.id, "name": zone.name, "lat": zone.lat, "lng": zone.lng,
            "population": zone.population, "supply_m3_day": zone.supply_m3_day,
            "leak_severity": z["leak"]["severity"],
            "leak_suspected": z["leak"]["leak_suspected"],
            "shortage_expected": z["forecast"]["shortage_expected"],
            "risk_score": r["score"], "risk_level": r["level"],
            "data_source": "SIMULATED",
        })
    return sorted(out, key=lambda s: s["risk_score"], reverse=True)
