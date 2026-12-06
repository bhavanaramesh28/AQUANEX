# AQUANEX AI — Testing & Verification Guide

## Backend Tests (`pytest`)
Run from the `AQUANEX/` root:
```powershell
.\venv\Scripts\python.exe -m pytest -v --cov=app
```
29 tests across `tests/test_core.py` and `tests/test_api.py` verify:
- Core ML models (`IsolationForest` leak detection, `LinearRegression` forecasting + holdout metrics, configurable risk scoring, what-if simulator).
- REST endpoints (`dashboard`, `zones`, `readings`, `leak-detection`, `predictions`, `risk`, `digital-twin` + simulation overrides, `early-warnings`, `simulate/scenarios`, `optimizer/recommend`, `vision/analyze` with PNG/invalid-file checks, `quality-insights` with safety disclaimer, `carbon`, multilingual `assistant` in `en`/`kn`/`hi`, `maintenance` task lifecycle).
- Security & privacy (duplicate report corroboration, SQL-injection-safe tracking, 401/503 admin auth, 429 rate limiting, magic-byte file validation, PII exclusion in `/api/reports/public`, `Not Evaluated` honesty in `quality-assessment`).

## Frontend Tests (`vitest`) & Production Build
Run from `AQUANEX/frontend/`:
```powershell
npm test
npm run build
```
Verifies landing page rendering, all next-gen modules registered in `NAV_ITEMS`, Quality Assessment `Not Evaluated` rendering, and full Vite production bundle compilation.
