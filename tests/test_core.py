import numpy as np
import pandas as pd
import pytest

from app import aquapredict, leaksense, risk, simulation, simulator
from app.state import get_state, summarize


def df_for(zone_id):
    idx = [z.id for z in simulation.ZONES].index(zone_id)
    return simulation.generate_readings(simulation.ZONE_BY_ID[zone_id], idx)


def test_simulation_is_deterministic_and_labelled():
    assert simulation.DATA_IS_SIMULATED is True
    pd.testing.assert_frame_equal(df_for("jayanagar"), df_for("jayanagar"))


def test_normal_zone_not_flagged():
    assert leaksense.analyze_zone(df_for("rajajinagar"))["leak_suspected"] is False


def test_leaking_zone_flagged_with_reasons():
    res = leaksense.analyze_zone(df_for("jayanagar"))
    assert res["leak_suspected"] is True and res["inspection_priority"] == 1
    assert res["mean_loss_ratio"] > res["baseline_loss_ratio"] + 0.08
    assert res["reasons"]


def test_missing_values_are_dropped_not_crashing():
    df = df_for("indiranagar")
    df.loc[[10, 50, 100], "inlet_m3"] = np.nan
    assert "severity" in leaksense.analyze_zone(df)


def test_invalid_data_rejected():
    df = df_for("indiranagar")
    with pytest.raises(ValueError):
        leaksense.analyze_zone(df.drop(columns=["pressure_bar"]))
    bad = df.copy(); bad.loc[5, "outlet_m3"] = -1
    with pytest.raises(ValueError):
        leaksense.analyze_zone(bad)
    with pytest.raises(ValueError):
        leaksense.analyze_zone(df.head(10))


def test_forecast_metrics_and_shape():
    f = aquapredict.forecast_demand(df_for("indiranagar"), simulation.ZONE_BY_ID["indiranagar"].supply_m3_day)
    assert len(f["forecast"]) == 7
    assert f["model_metrics"]["mape_pct"] < 10
    assert {"mae_m3", "rmse_m3", "mape_pct"} <= set(f["naive_baseline_metrics"])


def test_increasing_demand_causes_shortage_only_where_expected():
    state = get_state()
    assert state["whitefield"]["forecast"]["shortage_expected"] is True
    assert state["indiranagar"]["forecast"]["shortage_expected"] is False


def test_forecast_rejects_bad_inputs():
    df = df_for("indiranagar")
    with pytest.raises(ValueError):
        aquapredict.forecast_demand(df, 0)
    with pytest.raises(ValueError):
        aquapredict.forecast_demand(df, 1000, horizon=0)


def test_risk_scoring_and_weights():
    low = risk.compute_risk(0.08, 0.8, 3.0)
    high = risk.compute_risk(0.25, 1.2, 2.0)
    assert low["level"] == "low" and high["level"] == "high"
    only_leak = risk.compute_risk(0.30, 0.5, 3.0, {"leak": 1, "shortage": 0, "pressure": 0})
    assert only_leak["score"] == 100
    with pytest.raises(ValueError):
        risk.compute_risk(0.1, 1, 3, {"leak": 0, "shortage": 0, "pressure": 0})
    with pytest.raises(ValueError):
        risk.compute_risk(0.1, 1, 3, {"bogus": 1})


def test_ranking_puts_problem_zones_first():
    top = [z["id"] for z in summarize()][:3]
    assert "jayanagar" in top and "whitefield" in top


def test_what_if_simulator():
    r = simulator.what_if(1000, 900, 10)
    assert r["delivered_m3"] == 900 and r["status"] == "surplus"
    assert simulator.what_if(1000, 900, 20)["status"] == "shortage"
    for args in [(-1, 10, 5), (10, 0, 5), (10, 10, 101)]:
        with pytest.raises(ValueError):
            simulator.what_if(*args)
