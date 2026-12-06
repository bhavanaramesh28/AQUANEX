# AQUANEX AI — Smart Water Monitoring, Leak Detection & Shortage Prediction Platform

> **Connecting Intelligence. Protecting Every Drop.**
>
> All sensor streams, zone coordinates, and water readings are **SIMULATED** demonstration data (`datasets/water_readings.csv`, `app/simulation.py`).

## Run Locally

### 1. Backend (FastAPI + Scikit-learn + SQLite)
```powershell
.\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```
- API Docs: http://127.0.0.1:8000/docs
- Copy `.env.example` to `.env` to configure `ADMIN_TOKEN` and optional `GEMINI_API_KEY`.

### 2. Frontend (React + Vite + Tailwind CSS + Leaflet + Recharts)
```powershell
cd frontend
npm install
npm run dev
```
- Web App: http://127.0.0.1:5173

## Run Tests
```powershell
# Backend (25 tests + coverage)
.\venv\Scripts\python.exe -m pytest -v --cov=app

# Frontend (Vitest + Production Build)
cd frontend
npm test
npm run build
```

See `documentation/architecture.md`, `documentation/testing.md`, and `documentation/project_report.md` for full technical details.
