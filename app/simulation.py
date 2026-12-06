"""Simulated zone data for AQUANEX AI.

IMPORTANT: every reading produced here is SIMULATED. The prototype has no
access to real IoT sensors. Data is seeded so results are reproducible.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

import numpy as np
import pandas as pd

DATA_IS_SIMULATED = True
START_DATE = "2026-06-08"
DAYS = 180
PER_CAPITA_M3_DAY = 0.135  # 135 litres per person per day


@dataclass(frozen=True)
class Zone:
    id: str
    name: str
    lat: float
    lng: float
    population: int
    supply_factor: float  # supply capacity relative to baseline demand
    demand_trend_per_day: float
    leak_start_day: Optional[int] = None

    @property
    def baseline_demand(self) -> float:
        return self.population * PER_CAPITA_M3_DAY * 0.9

    @property
    def supply_m3_day(self) -> float:
        return round(self.population * PER_CAPITA_M3_DAY * self.supply_factor, 1)


ZONES: tuple[Zone, ...] = (
    Zone("koramangala", "Koramangala", 12.9352, 77.6245, 60000, 1.12, 0.0005, 172),
    Zone("indiranagar", "Indiranagar", 12.9784, 77.6408, 55000, 1.12, 0.0005),
    Zone("whitefield", "Whitefield", 12.9698, 77.7500, 70000, 1.12, 0.0012),
    Zone("jayanagar", "Jayanagar", 12.9250, 77.5938, 50000, 1.12, 0.0005, 165),
    Zone("yelahanka", "Yelahanka", 13.1007, 77.5963, 45000, 1.12, 0.0005),
    Zone("rajajinagar", "Rajajinagar", 12.9910, 77.5550, 52000, 1.12, 0.0005),
)
ZONE_BY_ID = {z.id: z for z in ZONES}


def generate_readings(zone: Zone, index: int, days: int = DAYS, seed: int = 2026) -> pd.DataFrame:
    """Return daily simulated readings: date, inlet_m3, outlet_m3, pressure_bar."""
    rng = np.random.default_rng(seed + index)
    t = np.arange(days)
    dates = pd.date_range(START_DATE, periods=days, freq="D")
    weekend = 1 + 0.08 * (dates.day_of_week.to_numpy() >= 5)
    outlet = zone.baseline_demand * (1 + zone.demand_trend_per_day * t) * weekend
    outlet = outlet * (1 + rng.normal(0, 0.03, days))

    loss = 0.08 + rng.normal(0, 0.008, days)
    pressure = 3.0 + rng.normal(0, 0.08, days)
    if zone.leak_start_day is not None:
        since = np.clip(t - zone.leak_start_day + 1, 0, 3) / 3  # 3-day ramp-up
        loss = loss + 0.14 * since
        pressure = pressure - 0.6 * since
    inlet = outlet / (1 - loss)
    return pd.DataFrame(
        {
            "date": dates,
            "inlet_m3": inlet.round(1),
            "outlet_m3": outlet.round(1),
            "pressure_bar": pressure.round(2),
        }
    )
