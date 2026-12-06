"""What-If Simulator: recalculate the water balance."""
from __future__ import annotations


def what_if(supply_m3: float, demand_m3: float, loss_percent: float) -> dict:
    if supply_m3 < 0 or demand_m3 <= 0:
        raise ValueError("Supply must be >= 0 and demand must be > 0.")
    if not 0 <= loss_percent <= 100:
        raise ValueError("Loss percent must be between 0 and 100.")
    lost = supply_m3 * loss_percent / 100
    delivered = supply_m3 - lost
    balance = delivered - demand_m3
    coverage = delivered / demand_m3
    status = "surplus" if balance >= 0 else "shortage"
    return {
        "supply_m3": round(supply_m3, 1),
        "lost_m3": round(lost, 1),
        "delivered_m3": round(delivered, 1),
        "demand_m3": round(demand_m3, 1),
        "balance_m3": round(balance, 1),
        "coverage_pct": round(coverage * 100, 1),
        "status": status,
        "note": "Simulation only; inputs are user-provided scenarios.",
    }


def _eval_scenario(
    name: str,
    supply_m3: float,
    demand_m3: float,
    pipeline_efficiency_pct: float,
    loss_percent: float,
    storage_capacity_m3: float,
    demand_growth_pct: float,
) -> dict:
    adjusted_demand = demand_m3 * (1.0 + demand_growth_pct / 100.0)
    # Effective distribution efficiency scales pipeline efficiency minus leakage loss
    dist_efficiency = max(0.0, min(100.0, pipeline_efficiency_pct * (1.0 - loss_percent / 100.0)))
    lost_m3 = supply_m3 * (1.0 - dist_efficiency / 100.0)
    delivered_m3 = supply_m3 - lost_m3
    available_with_storage = delivered_m3 + storage_capacity_m3
    gap_m3 = available_with_storage - adjusted_demand
    coverage_pct = (available_with_storage / adjusted_demand * 100.0) if adjusted_demand > 0 else 100.0
    shortage_risk = "low" if coverage_pct >= 100 else "medium" if coverage_pct >= 85 else "high"
    return {
        "scenario": name,
        "supply_m3": round(supply_m3, 1),
        "adjusted_demand_m3": round(adjusted_demand, 1),
        "distribution_efficiency_pct": round(dist_efficiency, 1),
        "estimated_loss_m3": round(lost_m3, 1),
        "water_available_m3": round(available_with_storage, 1),
        "supply_demand_gap_m3": round(gap_m3, 1),
        "coverage_pct": round(coverage_pct, 1),
        "shortage_risk": shortage_risk,
    }


def advanced_scenarios(
    supply_m3: float,
    demand_m3: float,
    pipeline_efficiency_pct: float = 92.0,
    loss_percent: float = 12.0,
    storage_capacity_m3: float = 1500.0,
    demand_growth_pct: float = 0.0,
) -> dict:
    """Compare custom user scenario against 4 reference what-if scenarios."""
    if supply_m3 < 0 or demand_m3 <= 0 or storage_capacity_m3 < 0:
        raise ValueError("Supply and storage must be >= 0, and demand must be > 0.")
    if not 1 <= pipeline_efficiency_pct <= 100 or not 0 <= loss_percent <= 100:
        raise ValueError("Efficiency (1-100) and loss percent (0-100) must be valid percentages.")
    if not -50 <= demand_growth_pct <= 200:
        raise ValueError("Demand growth must be between -50% and 200%.")

    custom = _eval_scenario(
        "Custom Scenario", supply_m3, demand_m3, pipeline_efficiency_pct, loss_percent, storage_capacity_m3, demand_growth_pct
    )
    comparisons = [
        _eval_scenario("Scenario A: Normal Supply", supply_m3, demand_m3, 92.0, 10.0, storage_capacity_m3, 0.0),
        _eval_scenario("Scenario B: Increased Demand (+20%)", supply_m3, demand_m3, pipeline_efficiency_pct, loss_percent, storage_capacity_m3, 20.0),
        _eval_scenario("Scenario C: Reduced Supply (-20%)", supply_m3 * 0.8, demand_m3, pipeline_efficiency_pct, loss_percent, storage_capacity_m3, demand_growth_pct),
        _eval_scenario("Scenario D: Improved Efficiency", supply_m3, demand_m3, min(99.0, pipeline_efficiency_pct + 7.0), max(2.0, loss_percent * 0.5), storage_capacity_m3, demand_growth_pct),
    ]
    return {
        "mode": "SCENARIO_SIMULATION",
        "disclaimer": "Transparent scenario simulation using user inputs; distinct from AquaPredict ML forecasts.",
        "formula": "Available = Supply * (PipelineEfficiency% * (1 - Leakage%)) + StorageBuffer; Gap = Available - Demand * (1 + Growth%)",
        "custom": custom,
        "comparisons": comparisons,
    }
