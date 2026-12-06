# AQUANEX AI — Hackathon Project Report

## Project Identity
- **Name:** AQUANEX AI
- **Title:** AI-Powered Smart Water Monitoring, Leak Detection & Shortage Prediction Platform
- **Tagline:** Connecting Intelligence. Protecting Every Drop.

## Key Engineering Highlights
1. **Explainable Anomaly Detection (`LeakSense AI`)**: Uses `IsolationForest` trained on each zone's 60-day baseline (`loss_ratio`, `pressure_bar`, `flow_dev`) paired with z-score explanations and explicit storage/meter-drift uncertainty notes.
2. **Validated Demand Forecasting (`AquaPredict AI`)**: Evaluates `LinearRegression` (trend + day-of-week effects) on a 14-day held-out split against a naive same-weekday baseline (`MAE`, `RMSE`, `MAPE`) before projecting 7–30 day demand.
3. **Security & Citizen Privacy**: Parameterized SQLite queries, HMAC-compared `ADMIN_TOKEN`, magic-byte + 2 MB upload validation, IP sliding-window rate limiting, and zero PII (`reporter_name`, `contact`, `description`) exposed on public tracking/GIS endpoints.
4. **Honest Quality Assessment**: Evaluates verifiable static and runtime indicators (`Code Quality`, `Security`, `Efficiency`, `Testing`, `Problem Statement Alignment`) while marking unexecuted audits (`Accessibility`) as `Not Evaluated` rather than fabricating scores.
