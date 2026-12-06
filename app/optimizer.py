"""AQUA Optimizer: Human-in-the-loop water distribution recommendation engine."""
from __future__ import annotations

from typing import Optional

from .state import get_state

DEFAULT_PRIORITY_TIER = {
    "jayanagar": "essential",     # hospitals / civic hub in prototype
    "whitefield": "vulnerable",   # high-growth shortage-prone zone
    "koramangala": "vulnerable",
    "indiranagar": "standard",
    "rajajinagar": "standard",
    "yelahanka": "standard",
}

TIER_WEIGHTS = {"essential": 3.0, "vulnerable": 2.0, "standard": 1.0}


def _allocate_priority_first(demands: dict[str, float], caps: dict[str, float], tiers: dict[str, str], supply: float) -> dict[str, float]:
    alloc = {z: 0.0 for z in demands}
    remaining = max(0.0, supply)
    for tier in ("essential", "vulnerable", "standard"):
        group = [z for z in demands if tiers.get(z, "standard") == tier]
        if not group or remaining <= 0:
            continue
        group_cap_need = sum(min(demands[z], caps[z]) for z in group)
        if group_cap_need <= 0:
            continue
        ratio = min(1.0, remaining / group_cap_need)
        for z in group:
            amt = min(demands[z], caps[z]) * ratio
            alloc[z] = round(amt, 1)
            remaining -= amt
    return alloc


def _allocate_proportional(demands: dict[str, float], caps: dict[str, float], supply: float) -> dict[str, float]:
    capped_needs = {z: min(demands[z], caps[z]) for z in demands}
    total_need = sum(capped_needs.values())
    if total_need <= 0:
        return {z: 0.0 for z in demands}
    ratio = min(1.0, max(0.0, supply) / total_need)
    return {z: round(capped_needs[z] * ratio, 1) for z in demands}


def _allocate_weighted_floor(demands: dict[str, float], caps: dict[str, float], tiers: dict[str, str], supply: float) -> dict[str, float]:
    # Give every zone an equal baseline floor (up to 65% of need), then distribute remaining by tier weight
    alloc = {z: 0.0 for z in demands}
    remaining = max(0.0, supply)
    floors = {z: min(demands[z], caps[z]) * 0.65 for z in demands}
    total_floor = sum(floors.values())
    if total_floor > 0:
        floor_ratio = min(1.0, remaining / total_floor)
        for z in demands:
            amt = floors[z] * floor_ratio
            alloc[z] = amt
            remaining -= amt
    if remaining > 0:
        weighted_rem = {z: max(0.0, min(demands[z], caps[z]) - alloc[z]) * TIER_WEIGHTS.get(tiers.get(z, "standard"), 1.0) for z in demands}
        tot_w = sum(weighted_rem.values())
        if tot_w > 0:
            for z in demands:
                headroom = max(0.0, min(demands[z], caps[z]) - alloc[z])
                share = min(headroom, remaining * (weighted_rem[z] / tot_w))
                alloc[z] += share
    return {z: round(v, 1) for z, v in alloc.items()}


def recommend_allocations(
    total_supply_m3: Optional[float] = None,
    zone_demands: Optional[dict[str, float]] = None,
    zone_priorities: Optional[dict[str, str]] = None,
    storage_limits: Optional[dict[str, float]] = None,
) -> dict:
    """Compare allocation strategies across monitored zones for human approval."""
    state = get_state()
    demands: dict[str, float] = {}
    caps: dict[str, float] = {}
    tiers: dict[str, str] = {}
    default_supply = 0.0

    for zid, entry in state.items():
        z = entry["zone"]
        default_supply += z.supply_m3_day
        d_val = float(zone_demands[zid]) if zone_demands and zid in zone_demands else float(entry["forecast"]["peak_demand_m3"])
        if d_val < 0:
            raise ValueError(f"Demand for {zid} must be non-negative.")
        demands[zid] = round(d_val, 1)

        default_cap = round(z.supply_m3_day * 1.25, 1)
        c_val = float(storage_limits[zid]) if storage_limits and zid in storage_limits else default_cap
        if c_val <= 0:
            raise ValueError(f"Storage limit for {zid} must be greater than zero.")
        caps[zid] = round(c_val, 1)

        t_val = (zone_priorities or {}).get(zid, DEFAULT_PRIORITY_TIER.get(zid, "standard"))
        tiers[zid] = t_val if t_val in TIER_WEIGHTS else "standard"

    supply = round(float(total_supply_m3), 1) if total_supply_m3 is not None else round(default_supply, 1)
    if supply < 0:
        raise ValueError("Total available supply must be non-negative.")

    total_demand = round(sum(demands.values()), 1)
    gap = round(supply - total_demand, 1)

    raw_strategies = [
        (
            "priority_first",
            "Essential & Vulnerable First",
            "Satisfies Essential Services first, then Vulnerable Communities, then Standard zones within storage caps.",
            _allocate_priority_first(demands, caps, tiers, supply),
        ),
        (
            "weighted_floor",
            "Equitable Floor + Priority Weighted",
            "Guarantees up to 65% baseline floor per zone before allocating remaining supply by priority tier.",
            _allocate_weighted_floor(demands, caps, tiers, supply),
        ),
        (
            "proportional",
            "Proportional Fair-Share",
            "Scales every zone uniformly based on available supply divided by storage-capped demand.",
            _allocate_proportional(demands, caps, supply),
        ),
    ]

    scenarios = []
    for key, title, summary, alloc_map in raw_strategies:
        rows = []
        total_alloc = 0.0
        total_unmet = 0.0
        for zid, entry in state.items():
            dem = demands[zid]
            al = alloc_map[zid]
            unmet = round(max(0.0, dem - al), 1)
            cov = round((al / dem * 100.0), 1) if dem > 0 else 100.0
            tier = tiers[zid]
            reason = (
                f"Tier '{tier}' allocation capped by storage ({caps[zid]} m³); "
                + ("meets full estimated demand." if unmet == 0 else f"leaves {unmet} m³ unmet due to system supply constraint.")
            )
            total_alloc += al
            total_unmet += unmet
            rows.append({
                "zone_id": zid,
                "zone_name": entry["zone"].name,
                "priority_tier": tier,
                "demand_m3": dem,
                "storage_limit_m3": caps[zid],
                "recommended_m3": al,
                "unmet_demand_m3": unmet,
                "coverage_pct": cov,
                "reason": reason,
            })
        scenarios.append({
            "id": key,
            "name": title,
            "summary": summary,
            "total_allocated_m3": round(total_alloc, 1),
            "total_unmet_m3": round(total_unmet, 1),
            "allocations": rows,
        })

    return {
        "data_source": "SIMULATED",
        "human_approval_required": True,
        "safety_notice": "Advisory recommendations only. Requires human operator approval; never automatically controls valves or pumps.",
        "total_supply_m3": supply,
        "total_demand_m3": total_demand,
        "system_balance_m3": gap,
        "scenarios": scenarios,
    }
