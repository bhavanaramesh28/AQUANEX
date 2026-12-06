# AQUANEX AI — System Architecture

## Overview
AQUANEX AI is a full-stack intelligent water management platform combining a React + Vite + Tailwind CSS + Recharts + Leaflet frontend with a FastAPI + Scikit-learn + Pillow + SQLite backend.

> **Simulation Notice:** All sensor streams, digital-twin pipeline topology, and baseline zone telemetry are deterministic simulated demonstration datasets (`datasets/water_readings.csv`, `app/simulation.py`, `app/digital_twin.py`).

## Backend Services (`app/`)
- `main.py`: FastAPI REST API, SQLite persistence (`reports`, `custom_readings`, `water_quality_tests`, `maintenance_tasks`), CORS, IP rate limiting, magic-byte upload validation, and `X-Admin-Token` HMAC verification.
- `digital_twin.py`: Virtual water network (2 storage reservoirs, 6 pipeline segments, monitoring points, interactive flow overrides) + **AQUA Early Warning** alert synthesis across ML anomalies, shortage risk, demand surges, and citizen reports.
- `leaksense.py`: Scikit-learn `IsolationForest` + z-score explanations + storage/calibration uncertainty note.
- `aquapredict.py`: Scikit-learn `LinearRegression` (trend + day-of-week) with 14-day held-out validation vs naive baseline.
- `simulator.py`: Basic water balance (`what_if`) + 4-way **AQUA What-If Scenario Comparison** (`advanced_scenarios`).
- `optimizer.py`: **AQUA Optimizer** comparing 3 allocation strategies (`Essential & Vulnerable First`, `Equitable Floor + Priority Weighted`, `Proportional Fair-Share`) — advisory human-approval only.
- `vision.py`: **AQUA Vision** photo inspection via Gemini Vision API (when configured) or Pillow + NumPy visual cue analyzer, with explicit uncertainty safeguards.
- `insights.py`: **AQUA Quality Insights** (reference-limit screening without declaring incomplete tests potable), **AQUA Carbon** (configurable energy/CO₂e estimates), **AQUA Language** (`en`/`kn`/`hi` grounded fallback), and **AQUA Maintenance** priority ranking.
- `risk.py` & `quality.py`: Configurable 0–100 risk ranking and honest AST/config quality assessment.

## Frontend Views (`frontend/src/pages/`)
- **Design System:** Charcoal + Neon Lime enterprise SaaS theme (`#171D22` / `#222C31` sidebar, `#F5F7F6` content canvas, `#B5F36D` neon lime accent, `#164E52` deep aqua).
- **Public & Sequential Flow:** `LoginPage.jsx` -> `LandingPage.jsx` (isolated individual views for `Home`, `Features`, `Technology`, `About`) -> `DashboardPage.jsx` (`DashboardLayout.jsx` with 13 primary command modules + 5 AI extensions).
- **Dashboard Views:** `OverviewView.jsx`, `LeakSenseView.jsx`, `AquaPredictView.jsx`, `SmartWaterGisView.jsx`, `DigitalTwinView.jsx`, `WaterQualityInsightsView.jsx` (with `temperature_c` screening), `RiskAssessmentView.jsx`, `WhatIfSimulatorView.jsx`, `CitizenReportsView.jsx`, `AquaAssistantView.jsx`, `MaintenanceView.jsx`, `ReportsAnalyticsView.jsx` (CSV + printable report), `SettingsView.jsx`, `EarlyWarningView.jsx`, `OptimizerView.jsx`, `AquaVisionView.jsx`, `AquaCarbonView.jsx`, `QualityAssessmentView.jsx`.
