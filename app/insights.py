"""AQUA Quality Insights, AQUA Carbon, AQUA Language, and AQUA Maintenance services."""
from __future__ import annotations

from typing import Optional

from .digital_twin import PIPELINE_DEFS
from .state import get_state, summarize

DEFAULT_WQ_LIMITS = {
    "ph_min": 6.5,
    "ph_max": 8.5,
    "turbidity_max_ntu": 5.0,
    "tds_max_mg_l": 500.0,
    "temperature_max_c": 30.0,
    "conductivity_max_us_cm": 750.0,
    "reference_standard": "Configurable Reference Guidance (modeled after BIS IS 10500 / WHO guidelines)",
}

# Seed demonstration water-test logs (explicitly marked as simulated sample lab logs)
SEED_QUALITY_READINGS = [
    {"zone_id": "koramangala", "sample_date": "2026-11-28", "source": "Simulated Sample Lab Log", "ph": 7.3, "turbidity_ntu": 1.4, "tds_mg_l": 310.0, "temperature_c": 24.2, "conductivity_us_cm": 480.0},
    {"zone_id": "jayanagar", "sample_date": "2026-12-01", "source": "Simulated Sample Lab Log", "ph": 6.9, "turbidity_ntu": 5.6, "tds_mg_l": 465.0, "temperature_c": 26.8, "conductivity_us_cm": 710.0},
    {"zone_id": "whitefield", "sample_date": "2026-12-02", "source": "Simulated Sample Lab Log", "ph": 7.8, "turbidity_ntu": 2.1, "tds_mg_l": 540.0, "temperature_c": 25.4, "conductivity_us_cm": 810.0},
]


def evaluate_water_quality(reading: dict, limits: Optional[dict] = None) -> dict:
    """Compare a water-test observation against configurable reference limits."""
    lim = {**DEFAULT_WQ_LIMITS, **(limits or {})}
    flags = []
    ph = reading.get("ph")
    turb = reading.get("turbidity_ntu")
    tds = reading.get("tds_mg_l")
    temp = reading.get("temperature_c")
    cond = reading.get("conductivity_us_cm")

    if ph is not None and not (lim["ph_min"] <= ph <= lim["ph_max"]):
        flags.append(f"pH ({ph}) outside reference range {lim['ph_min']}–{lim['ph_max']}.")
    if turb is not None and turb > lim["turbidity_max_ntu"]:
        flags.append(f"Turbidity ({turb} NTU) exceeds limit ({lim['turbidity_max_ntu']} NTU).")
    if tds is not None and tds > lim["tds_max_mg_l"]:
        flags.append(f"TDS ({tds} mg/L) exceeds limit ({lim['tds_max_mg_l']} mg/L).")
    if temp is not None and temp > lim["temperature_max_c"]:
        flags.append(f"Temperature ({temp} °C) exceeds advisory threshold ({lim['temperature_max_c']} °C).")
    if cond is not None and cond > lim["conductivity_max_us_cm"]:
        flags.append(f"Conductivity ({cond} µS/cm) exceeds limit ({lim['conductivity_max_us_cm']} µS/cm).")

    provided = sum(1 for v in (ph, turb, tds, temp, cond) if v is not None)
    status = "unusual_values_flagged" if flags else "within_reference_limits" if provided >= 4 else "incomplete_parameters"
    summary = (
        "Unusual parameter(s) flagged compared to reference limits; schedule accredited lab re-testing."
        if flags
        else "Measured parameters are within configured reference limits; note that microbiological and heavy-metal tests are not evaluated here."
    )
    return {
        **reading,
        "status": status,
        "flags": flags,
        "parameters_provided": provided,
        "reference_standard": lim["reference_standard"],
        "summary": summary,
        "safety_disclaimer": (
            "Informational monitoring only — NOT a certified drinking-water safety assessment. "
            "Never declare water potable based on incomplete physical/chemical measurements."
        ),
    }


def compute_carbon_impact(energy_kwh_per_m3: float = 0.45, co2_kg_per_kwh: float = 0.71) -> dict:
    """Estimate water-loss conservation potential and pumping energy/CO2e implications."""
    if energy_kwh_per_m3 <= 0 or co2_kg_per_kwh <= 0:
        raise ValueError("Energy and emission factors must be greater than zero.")

    state = get_state()
    daily_supplied = 0.0
    daily_loss = 0.0
    zone_losses = []
    for zid, entry in state.items():
        leak = entry["leak"]
        loss_m3 = max(0.0, leak["recent_inlet_m3"] - leak["recent_outlet_m3"])
        daily_supplied += entry["zone"].supply_m3_day
        daily_loss += loss_m3
        zone_losses.append({
            "zone_id": zid,
            "zone_name": entry["zone"].name,
            "estimated_daily_loss_m3": round(loss_m3, 1),
            "estimated_daily_energy_kwh": round(loss_m3 * energy_kwh_per_m3, 1),
        })

    annual_loss_m3 = daily_loss * 365.0
    scenarios = []
    for name, reduction_pct in [
        ("Current Baseline (Simulated)", 0.0),
        ("Improved Efficiency Scenario (25% Loss Reduction)", 25.0),
        ("Reduced-Loss Scenario (50% Loss Reduction)", 50.0),
    ]:
        saved_m3_day = daily_loss * (reduction_pct / 100.0)
        remaining_loss_day = daily_loss - saved_m3_day
        est_energy_kwh_year = remaining_loss_day * 365.0 * energy_kwh_per_m3
        est_co2_kg_year = est_energy_kwh_year * co2_kg_per_kwh
        saved_co2_kg_year = saved_m3_day * 365.0 * energy_kwh_per_m3 * co2_kg_per_kwh
        scenarios.append({
            "scenario": name,
            "loss_reduction_pct": reduction_pct,
            "daily_loss_m3": round(remaining_loss_day, 1),
            "potential_water_saved_m3_year": round(saved_m3_day * 365.0, 0),
            "estimated_loss_energy_kwh_year": round(est_energy_kwh_year, 0),
            "estimated_loss_co2_kg_year": round(est_co2_kg_year, 0),
            "potential_co2_avoided_kg_year": round(saved_co2_kg_year, 0),
        })

    return {
        "data_source": "ESTIMATED_FROM_SIMULATED_TELEMETRY",
        "disclaimer": (
            "All energy and carbon figures are transparent planning ESTIMATES derived from simulated loss volumes "
            "and configurable conversion factors — not verified utility meter savings."
        ),
        "assumptions": {
            "energy_kwh_per_m3": energy_kwh_per_m3,
            "co2_kg_per_kwh": co2_kg_per_kwh,
            "annualization_days": 365,
        },
        "current_daily_supply_m3": round(daily_supplied, 1),
        "current_daily_loss_m3": round(daily_loss, 1),
        "estimated_annual_loss_m3": round(annual_loss_m3, 0),
        "zones": sorted(zone_losses, key=lambda x: x["estimated_daily_loss_m3"], reverse=True),
        "scenarios": scenarios,
    }


def multilingual_fallback(question: str, language: str = "en") -> str:
    """Data-grounded fallback responses in English, Kannada (kn), or Hindi (hi)."""
    q = question.lower()
    zs = summarize()
    top = zs[0]
    leaks = [z["name"] for z in zs if z["leak_suspected"]]
    shortages = [z["name"] for z in zs if z["shortage_expected"]]
    total_sup = round(sum(z["supply_m3_day"] for z in zs), 1)

    if language == "kn":
        if any(k in q for k in ("leak", "ಸೋರಿಕೆ", "anomal", "ಅಸಹಜ")):
            hit = ", ".join(leaks) if leaks else "ಯಾವುದೇ ವಲಯಗಳಿಲ್ಲ"
            return f"ಅನುಕರಿಸಿದ (Simulated) ದತ್ತಾಂಶದ ಪ್ರಕಾರ ಸಂಭವನೀಯ ಪೈಪ್ ಸೋರಿಕೆ ವಲಯಗಳು: {hit}. ಕ್ಷೇತ್ರ ಪರಿಶೀಲನೆ ಶಿಫಾರಸು ಮಾಡಲಾಗಿದೆ."
        if any(k in q for k in ("shortage", "ಕೊರತೆ", "supply", "ಪೂರೈಕೆ", "demand", "ಬೇಡಿಕೆ")):
            hit = ", ".join(shortages) if shortages else "ಯಾವುದೇ ಕೊರತೆ ಅಂದಾಜಿಸಲಾಗಿಲ್ಲ"
            return f"ಒಟ್ಟು ದೈನಂದಿನ ಪೂರೈಕೆ {total_sup} m³/day ಆಗಿದೆ. ಮುಂದಿನ 7 ದಿನಗಳಲ್ಲಿ ನೀರಿನ ಕೊರತೆ ಅಪಾಯವಿರುವ ವಲಯಗಳು: {hit}."
        if any(k in q for k in ("conserv", "ಉಳಿತಾಯ", "tip", "ಸಲಹೆ")):
            return "ನೀರು ಉಳಿತಾಯ ಸಲಹೆಗಳು: ತಕ್ಷಣ ಪೈಪ್ ಸೋರಿಕೆ ವರದಿ ಮಾಡಿ, ಕಡಿಮೆ ಒತ್ತಡದ ವಲಯಗಳಲ್ಲಿ ಪಂಪಿಂಗ್ ಸಮತೋಲನಗೊಳಿಸಿ ಮತ್ತು ಮಳೆನೀರು ಕೊಯ್ಲು ಬಳಸಿ."
        return f"ಅನುಕರಿಸಿದ ದತ್ತಾಂಶದ ಪ್ರಕಾರ ಅತಿ ಹೆಚ್ಚು ಅಪಾಯದ ವಲಯ {top['name']} (ಅಪಾಯದ ಸ್ಕೋರ್ {top['risk_score']}, ಮಟ್ಟ: {top['risk_level']})."

    if language == "hi":
        if any(k in q for k in ("leak", "रिसाव", "लीक", "anomal")):
            hit = ", ".join(leaks) if leaks else "कोई क्षेत्र नहीं"
            return f"सिम्युलेटेड डेटा के अनुसार संभावित पाइप रिसाव वाले क्षेत्र: {hit}। क्षेत्रीय निरीक्षण की अनुशंसा की जाती है।"
        if any(k in q for k in ("shortage", "कमी", "supply", "आपूर्ति", "demand", "मांग")):
            hit = ", ".join(shortages) if shortages else "कोई कमी अनुमानित नहीं"
            return f"सभी 6 क्षेत्रों की कुल दैनिक आपूर्ति {total_sup} m³/day है। अगले 7 दिनों में संभावित कमी वाले क्षेत्र: {hit}।"
        if any(k in q for k in ("conserv", "बचाव", "बचत", "tip")):
            return "जल संरक्षण सुझाव: संदिग्ध पाइप रिसाव की तुरंत रिपोर्ट करें, रात के समय प्रेशर संतुलित रखें और वर्षा जल संचयन अपनाएं।"
        return f"सिम्युलेटेड डेटा के अनुसार सबसे अधिक जोखिम वाला क्षेत्र {top['name']} है (जोखिम स्कोर {top['risk_score']}, स्तर: {top['risk_level']})।"

    # English fallback
    if any(k in q for k in ("leak", "anomal")):
        hit = ", ".join(leaks) if leaks else "none"
        return f"Possible leaks (simulated data): {hit}. Field inspection recommended before confirming physical pipe damage."
    if any(k in q for k in ("shortage", "supply", "demand", "compare", "forecast")):
        hit = ", ".join(shortages) if shortages else "none"
        return f"Total simulated daily supply is {total_sup} m³/day. Zones with 7-day shortage risk: {hit}."
    if any(k in q for k in ("conserv", "tip", "prevent", "action")):
        return (
            f"Priority inspection recommended for {top['name']} (risk {top['risk_score']}): "
            "verify inlet/outlet meters, balance zone pressure, and encourage citizen leak reporting."
        )
    return f"Highest-risk zone (simulated data): {top['name']} with risk score {top['risk_score']} ({top['risk_level']})."


def compute_maintenance_plan(report_counts: dict[str, int], tasks: list[dict]) -> dict:
    """Rank predictive maintenance priorities from anomalies, pressure drops, age, and citizen reports."""
    state = get_state()
    pipe_by_zone = {p["zone_id"]: p for p in PIPELINE_DEFS}
    ref_year = 2026
    priorities = []

    for zid, entry in state.items():
        leak = entry["leak"]
        pdef = pipe_by_zone[zid]
        age_years = ref_year - pdef["install_year"]
        pressure_drop = max(0.0, leak["baseline_pressure_bar"] - leak["mean_pressure_bar"])
        rep_count = report_counts.get(zid, 0)

        # Transparent priority index (0-100) for inspection scheduling
        score = min(
            100.0,
            round(
                leak["anomaly_rate"] * 45.0
                + min(25.0, pressure_drop * 35.0)
                + min(15.0, rep_count * 4.0)
                + min(15.0, age_years * 0.9),
                1,
            ),
        )
        priority_band = "urgent" if score >= 55 else "scheduled" if score >= 30 else "routine"
        rec = (
            "Inspect valves, joints, and acoustic sensors; anomalies + pressure/age indicators warrant verification."
            if priority_band == "urgent"
            else "Include in upcoming preventive maintenance sweep and meter calibration check."
            if priority_band == "scheduled"
            else "Continue standard automated monitoring."
        )
        priorities.append({
            "zone_id": zid,
            "zone_name": entry["zone"].name,
            "segment_id": pdef["id"],
            "install_year": pdef["install_year"],
            "infrastructure_age_years": age_years,
            "anomaly_rate_pct": round(leak["anomaly_rate"] * 100, 1),
            "pressure_drop_bar": round(pressure_drop, 2),
            "citizen_report_count": rep_count,
            "maintenance_priority_score": score,
            "priority_band": priority_band,
            "recommendation": rec,
        })

    priorities.sort(key=lambda x: x["maintenance_priority_score"], reverse=True)
    return {
        "data_source": "SIMULATED_TELEMETRY_AND_DB_LOGS",
        "disclaimer": (
            "Predictive maintenance priority scores highlight where inspection is warranted based on anomalies, "
            "pressure shifts, pipe age, and reports — physical pipe damage cannot be confirmed without field inspection."
        ),
        "priorities": priorities,
        "tasks": tasks,
    }
