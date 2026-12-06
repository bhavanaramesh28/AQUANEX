"""AQUANEX AI REST API. All sensor data is SIMULATED."""
from __future__ import annotations

import hmac
import json
import os
import re
import secrets
import sqlite3
import tempfile
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager, contextmanager
from pathlib import Path
from typing import Literal, Optional

import httpx
import pandas as pd
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

try:
    from dotenv import load_dotenv

    load_dotenv(override=False)
except ImportError:
    pass

from . import aquapredict, digital_twin, insights, leaksense, optimizer, quality, risk, simulation, simulator, vision
from .security import (
    SESSION_COOKIE_NAME,
    SecurityHeadersMiddleware,
    audit_logger,
    create_session_token,
    validate_gemini_https_url,
    verify_password,
    verify_session_token,
)
from .state import get_state, summarize, zone_risk

CATEGORIES = ("leak", "shortage", "low_pressure", "no_supply", "contamination", "other")
STATUSES = ("received", "under_review", "in_progress", "resolved", "rejected")
MAX_UPLOAD_BYTES = 2 * 1024 * 1024  # 2 MB
UPLOAD_DIR = Path(__file__).resolve().parent.parent / "uploads"
_INITIALIZED_DBS: set[str] = set()


def _upload_dir() -> Path:
    """Return writable directory for image uploads (uses system temp dir on read-only Vercel serverless)."""
    if os.getenv("VERCEL"):
        return Path(tempfile.gettempdir()) / "aquanex_uploads"
    return UPLOAD_DIR


def db_path() -> str:
    explicit = os.getenv("AQUANEX_DB_PATH")
    if explicit:
        return explicit
    db_url = os.getenv("DATABASE_URL", "")
    if db_url.startswith("sqlite:///"):
        return db_url[len("sqlite:///") :]
    if os.getenv("VERCEL"):
        return str(Path(tempfile.gettempdir()) / "aquanex.db")
    return "aquanex.db"


@contextmanager
def db():
    path = db_path()
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    try:
        if path not in _INITIALIZED_DBS or not _schema_exists(conn):
            _ensure_schema(conn)
            _INITIALIZED_DBS.add(path)
        yield conn
        conn.commit()
    finally:
        conn.close()


def _schema_exists(conn: sqlite3.Connection) -> bool:
    row = conn.execute(
        "SELECT name FROM sqlite_master WHERE type='table' AND name='audit_logs'"
    ).fetchone()
    return row is not None


def _ensure_schema(conn: sqlite3.Connection) -> None:
    conn.execute(
        """CREATE TABLE IF NOT EXISTS reports (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ref TEXT NOT NULL UNIQUE,
            zone_id TEXT NOT NULL,
            category TEXT NOT NULL,
            description TEXT NOT NULL,
            contact TEXT,
            reporter_name TEXT,
            location_detail TEXT,
            incident_date TEXT,
            image_filename TEXT,
            status TEXT NOT NULL DEFAULT 'received',
            verification_status TEXT NOT NULL DEFAULT 'unverified',
            duplicate_of TEXT,
            admin_response TEXT,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)"""
    )
    existing_cols = {r["name"] for r in conn.execute("PRAGMA table_info(reports)").fetchall()}
    static_migrations = {
        "reporter_name": "ALTER TABLE reports ADD COLUMN reporter_name TEXT",
        "location_detail": "ALTER TABLE reports ADD COLUMN location_detail TEXT",
        "incident_date": "ALTER TABLE reports ADD COLUMN incident_date TEXT",
        "image_filename": "ALTER TABLE reports ADD COLUMN image_filename TEXT",
        "verification_status": "ALTER TABLE reports ADD COLUMN verification_status TEXT NOT NULL DEFAULT 'unverified'",
        "duplicate_of": "ALTER TABLE reports ADD COLUMN duplicate_of TEXT",
        "admin_response": "ALTER TABLE reports ADD COLUMN admin_response TEXT",
    }
    for col, stmt in static_migrations.items():
        if col not in existing_cols:
            conn.execute(stmt)
    conn.execute("CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status, id)")

    conn.execute(
        """CREATE TABLE IF NOT EXISTS custom_readings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            zone_id TEXT NOT NULL,
            date TEXT NOT NULL,
            inlet_m3 REAL NOT NULL,
            outlet_m3 REAL NOT NULL,
            pressure_bar REAL NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)"""
    )
    conn.execute("CREATE INDEX IF NOT EXISTS idx_readings_zone_date ON custom_readings(zone_id, date)")

    conn.execute(
        """CREATE TABLE IF NOT EXISTS water_quality_tests (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            zone_id TEXT NOT NULL,
            sample_date TEXT NOT NULL,
            source TEXT NOT NULL,
            ph REAL,
            turbidity_ntu REAL,
            tds_mg_l REAL,
            temperature_c REAL,
            conductivity_us_cm REAL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)"""
    )
    wq_cols = {r["name"] for r in conn.execute("PRAGMA table_info(water_quality_tests)").fetchall()}
    if "temperature_c" not in wq_cols:
        conn.execute("ALTER TABLE water_quality_tests ADD COLUMN temperature_c REAL")

    conn.execute(
        """CREATE TABLE IF NOT EXISTS maintenance_tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            zone_id TEXT NOT NULL,
            segment_id TEXT NOT NULL,
            title TEXT NOT NULL,
            priority TEXT NOT NULL DEFAULT 'scheduled',
            status TEXT NOT NULL DEFAULT 'pending',
            notes TEXT,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)"""
    )

    conn.execute(
        """CREATE TABLE IF NOT EXISTS audit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            client_ip TEXT NOT NULL,
            actor TEXT NOT NULL,
            action TEXT NOT NULL,
            target TEXT NOT NULL,
            outcome TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)"""
    )


def init_db() -> None:
    path = db_path()
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    try:
        _ensure_schema(conn)
        conn.commit()
        _INITIALIZED_DBS.add(path)
    finally:
        conn.close()


def _record_audit(request: Optional[Request], actor: str, action: str, target: str, outcome: str) -> None:
    ip = request.client.host if request and request.client else "unknown"
    audit_logger.info("actor=%s action=%s target=%s outcome=%s ip=%s", actor, action, target, outcome, ip)
    try:
        with db() as conn:
            conn.execute(
                "INSERT INTO audit_logs (client_ip, actor, action, target, outcome) VALUES (?, ?, ?, ?, ?)",
                (ip, actor[:80], action[:80], target[:120], outcome[:40]),
            )
    except sqlite3.Error:
        pass


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    get_state()  # warm the analysis cache
    yield


def _cors_origins() -> list[str]:
    """Build explicit CORS origin allowlist from ALLOWED_ORIGINS and FRONTEND_URL (no wildcards)."""
    raw_items: list[str] = []
    for env_name in ("ALLOWED_ORIGINS", "FRONTEND_URL"):
        val = os.getenv(env_name, "")
        if val:
            raw_items.extend(val.split(","))
    if not raw_items:
        raw_items = ["http://localhost:5173", "http://127.0.0.1:5173"]
    origins: list[str] = []
    for item in raw_items:
        cleaned = item.strip().rstrip("/")
        if cleaned and cleaned != "*" and cleaned not in origins:
            origins.append(cleaned)
    return origins or ["http://localhost:5173", "http://127.0.0.1:5173"]


def _is_https_production(request: Request) -> bool:
    """Detect HTTPS deployment (Vercel / reverse proxy) for Secure cross-site cookies."""
    if os.getenv("COOKIE_SECURE", "").lower() in ("1", "true", "yes"):
        return True
    if os.getenv("VERCEL"):
        return True
    if request.url.scheme == "https":
        return True
    return request.headers.get("x-forwarded-proto", "").split(",")[0].strip().lower() == "https"


app = FastAPI(title="AQUANEX AI API", version="0.3.0", lifespan=lifespan)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins(),
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["Content-Type", "X-Admin-Token", "Authorization"],
)


@app.exception_handler(Exception)
async def safe_unhandled_exception_handler(request: Request, exc: Exception):
    _record_audit(request, "system", "unhandled_exception", request.url.path, type(exc).__name__)
    return JSONResponse(status_code=500, content={"detail": "Internal server error."})


class RateLimiter:
    """In-memory sliding window per client IP (single-process only)."""

    def __init__(self, limit: int, window: int = 60):
        self.limit, self.window, self.hits = limit, window, defaultdict(deque)

    def reset(self) -> None:
        self.hits.clear()

    def __call__(self, request: Request) -> None:
        ip = request.client.host if request.client else "unknown"
        now, q = time.monotonic(), self.hits[ip]
        while q and now - q[0] > self.window:
            q.popleft()
        if len(q) >= self.limit:
            raise HTTPException(429, "Too many requests. Please try again later.")
        q.append(now)


general_limit = RateLimiter(int(os.getenv("RATE_LIMIT_PER_MIN", "120")))
write_limit = RateLimiter(int(os.getenv("WRITE_RATE_LIMIT_PER_MIN", "10")))


def _extract_session_payload(request: Request) -> Optional[dict]:
    cookie_tok = request.cookies.get(SESSION_COOKIE_NAME)
    if cookie_tok:
        payload = verify_session_token(cookie_tok)
        if payload:
            return payload
    auth = request.headers.get("authorization", "")
    if auth.lower().startswith("bearer "):
        return verify_session_token(auth[7:].strip())
    return None


def require_admin(request: Request, x_admin_token: Optional[str] = Header(default=None)) -> None:
    expected = os.getenv("ADMIN_TOKEN", "")
    if not expected:
        _record_audit(request, "unknown", "admin_access", request.url.path, "disabled_503")
        raise HTTPException(503, "Admin access is not configured.")
    sess = _extract_session_payload(request)
    if sess and sess.get("role") == "admin":
        return
    if not x_admin_token or not hmac.compare_digest(x_admin_token.encode(), expected.encode()):
        _record_audit(request, "unknown", "admin_access", request.url.path, "denied_401")
        raise HTTPException(401, "Invalid admin credentials.")


class LoginIn(BaseModel):
    username: str = Field(min_length=2, max_length=80)
    password: Optional[str] = Field(default=None, max_length=128)
    admin_token: Optional[str] = Field(default=None, max_length=256)


def _zone_or_404(zone_id: str) -> dict:
    state = get_state()
    if zone_id not in state:
        raise HTTPException(404, "Zone not found.")
    return state[zone_id]


def _validate_image_bytes(data: bytes) -> str:
    """Validate uploaded image via magic bytes and return safe extension."""
    if not data:
        raise HTTPException(422, "Uploaded file is empty.")
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "Image exceeds 2 MB size limit.")
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if data.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ".webp"
    raise HTTPException(422, "Unsupported image format. Allowed: PNG, JPEG, WEBP.")


# ---------- models ----------
class ReportIn(BaseModel):
    zone_id: str
    category: Literal["leak", "shortage", "low_pressure", "no_supply", "contamination", "other"]
    description: str = Field(min_length=10, max_length=1000)
    contact: Optional[str] = Field(default=None, max_length=100)
    reporter_name: Optional[str] = Field(default=None, max_length=80)
    location_detail: Optional[str] = Field(default=None, max_length=160)
    incident_date: Optional[str] = Field(default=None, max_length=20)


class StatusIn(BaseModel):
    status: Literal["received", "under_review", "in_progress", "resolved", "rejected"]
    verification_status: Optional[Literal["unverified", "community_corroborated", "field_verified"]] = None
    admin_response: Optional[str] = Field(default=None, max_length=500)


class SimIn(BaseModel):
    supply_m3: float = Field(ge=0, le=1e7)
    demand_m3: float = Field(gt=0, le=1e7)
    loss_percent: float = Field(ge=0, le=100)


class WeightsIn(BaseModel):
    leak: float = Field(default=0.4, ge=0, le=100)
    shortage: float = Field(default=0.4, ge=0, le=100)
    pressure: float = Field(default=0.2, ge=0, le=100)


class AskIn(BaseModel):
    question: str = Field(min_length=2, max_length=500)
    language: Literal["en", "kn", "hi"] = "en"


class TwinOverrideIn(BaseModel):
    inlet_m3: Optional[float] = Field(default=None, gt=0, le=1e7)
    outlet_m3: Optional[float] = Field(default=None, ge=0, le=1e7)
    pressure_bar: Optional[float] = Field(default=None, ge=0, le=50)


class TwinSimIn(BaseModel):
    overrides: dict[str, TwinOverrideIn] = Field(default_factory=dict)


class AdvancedSimIn(BaseModel):
    supply_m3: float = Field(ge=0, le=1e7)
    demand_m3: float = Field(gt=0, le=1e7)
    pipeline_efficiency_pct: float = Field(default=92.0, ge=1, le=100)
    loss_percent: float = Field(default=12.0, ge=0, le=100)
    storage_capacity_m3: float = Field(default=1500.0, ge=0, le=1e7)
    demand_growth_pct: float = Field(default=0.0, ge=-50, le=200)


class OptimizeIn(BaseModel):
    total_supply_m3: Optional[float] = Field(default=None, ge=0, le=1e8)
    zone_demands: Optional[dict[str, float]] = None
    zone_priorities: Optional[dict[str, Literal["essential", "vulnerable", "standard"]]] = None
    storage_limits: Optional[dict[str, float]] = None


class WaterQualityIn(BaseModel):
    zone_id: str
    sample_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    source: str = Field(default="Manual Laboratory Entry", min_length=2, max_length=120)
    ph: Optional[float] = Field(default=None, ge=0, le=14)
    turbidity_ntu: Optional[float] = Field(default=None, ge=0, le=1000)
    tds_mg_l: Optional[float] = Field(default=None, ge=0, le=20000)
    temperature_c: Optional[float] = Field(default=None, ge=-5, le=100)
    conductivity_us_cm: Optional[float] = Field(default=None, ge=0, le=30000)


class CarbonIn(BaseModel):
    energy_kwh_per_m3: float = Field(default=0.45, gt=0, le=20)
    co2_kg_per_kwh: float = Field(default=0.71, gt=0, le=5)


class MaintenanceTaskIn(BaseModel):
    zone_id: str
    segment_id: str = Field(min_length=2, max_length=40)
    title: str = Field(min_length=4, max_length=140)
    priority: Literal["urgent", "scheduled", "routine"] = "scheduled"
    notes: Optional[str] = Field(default=None, max_length=400)


class MaintenanceStatusIn(BaseModel):
    status: Literal["pending", "in_progress", "completed"]


class ReadingIn(BaseModel):
    zone_id: str
    date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    inlet_m3: float = Field(gt=0, le=1e7)
    outlet_m3: float = Field(ge=0, le=1e7)
    pressure_bar: float = Field(ge=0, le=50)


class LeakAnalyzeIn(BaseModel):
    zone_id: str
    contamination: float = Field(default=0.02, gt=0.0, le=0.25)
    baseline_days: int = Field(default=60, ge=20, le=120)
    recent_days: int = Field(default=7, ge=3, le=30)
    include_custom: bool = False


class ForecastIn(BaseModel):
    zone_id: str
    horizon: int = Field(default=7, ge=1, le=30)
    include_custom: bool = False


def _clean(text: str) -> str:
    return re.sub(r"[\x00-\x08\x0b-\x1f\x7f]", "", text).strip()


def _zone_dataframe(zone_id: str, include_custom: bool = False) -> pd.DataFrame:
    df = _zone_or_404(zone_id)["readings"].copy()
    if not include_custom:
        return df
    with db() as conn:
        rows = conn.execute(
            "SELECT date, inlet_m3, outlet_m3, pressure_bar FROM custom_readings WHERE zone_id = ? ORDER BY date ASC",
            (zone_id,),
        ).fetchall()
    if not rows:
        return df
    extra = pd.DataFrame([dict(r) for r in rows])
    extra["date"] = pd.to_datetime(extra["date"])
    return pd.concat([df, extra], ignore_index=True)


# ---------- read & dashboard endpoints ----------
@app.get("/")
def root():
    return {
        "service": "AQUANEX AI API",
        "status": "ok",
        "version": app.version,
        "data_source": "SIMULATED" if simulation.DATA_IS_SIMULATED else "LIVE",
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health")
@app.get("/api/health")
def health():
    return {"status": "ok", "data_source": "SIMULATED" if simulation.DATA_IS_SIMULATED else "LIVE"}


@app.get("/api/auth/verify", dependencies=[Depends(require_admin), Depends(general_limit)])
def verify_admin(request: Request):
    _record_audit(request, "admin", "verify_token", "/api/auth/verify", "success")
    return {"authenticated": True, "role": "admin"}


@app.post("/api/auth/login", dependencies=[Depends(write_limit)])
def auth_login(body: LoginIn, request: Request, response: Response):
    username = _clean(body.username)
    if len(username) < 2:
        raise HTTPException(422, "Username must be at least 2 characters.")

    role = "analyst"
    expected_pw_hash = os.getenv("OPERATOR_PASSWORD_HASH", "")
    if expected_pw_hash:
        if not body.password or not verify_password(body.password, expected_pw_hash):
            _record_audit(request, username, "login", "/api/auth/login", "failed_password")
            raise HTTPException(401, "Invalid operator credentials.")

    if body.admin_token and body.admin_token.strip():
        expected_admin = os.getenv("ADMIN_TOKEN", "")
        if not expected_admin:
            raise HTTPException(503, "Admin access is not configured.")
        if not hmac.compare_digest(body.admin_token.strip().encode(), expected_admin.encode()):
            _record_audit(request, username, "admin_login", "/api/auth/login", "failed_admin_token")
            raise HTTPException(401, "Invalid admin credentials.")
        role = "admin"

    token = create_session_token(username, role)
    is_https = _is_https_production(request)
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        httponly=True,
        secure=is_https,
        samesite="none" if is_https else "lax",
        max_age=28800,
        path="/",
    )
    _record_audit(request, username, "login", f"role={role}", "success")
    return {
        "authenticated": True,
        "name": username,
        "role": "Utility Administrator" if role == "admin" else "Water Operations Analyst",
        "role_code": role,
    }


@app.post("/api/auth/logout", dependencies=[Depends(general_limit)])
def auth_logout(request: Request, response: Response):
    sess = _extract_session_payload(request)
    _record_audit(request, sess["sub"] if sess else "anonymous", "logout", "/api/auth/logout", "success")
    is_https = _is_https_production(request)
    response.delete_cookie(
        SESSION_COOKIE_NAME,
        path="/",
        httponly=True,
        secure=is_https,
        samesite="none" if is_https else "lax",
    )
    return {"authenticated": False}


@app.get("/api/auth/session", dependencies=[Depends(general_limit)])
def auth_session(request: Request):
    sess = _extract_session_payload(request)
    if not sess:
        return {"authenticated": False, "name": None, "role": None, "role_code": None}
    role_code = sess.get("role", "analyst")
    return {
        "authenticated": True,
        "name": sess.get("sub"),
        "role": "Utility Administrator" if role_code == "admin" else "Water Operations Analyst",
        "role_code": role_code,
    }


@app.get("/api/audit-logs", dependencies=[Depends(require_admin), Depends(general_limit)])
def get_audit_logs(limit: int = 50):
    limit = max(1, min(limit, 200))
    with db() as conn:
        rows = conn.execute(
            "SELECT id, client_ip, actor, action, target, outcome, created_at FROM audit_logs ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return {"logs": [dict(r) for r in rows]}


@app.get("/api/dashboard", dependencies=[Depends(general_limit)])
def dashboard(days: int = 30):
    days = max(7, min(days, simulation.DAYS))
    state = get_state()
    zone_summaries = summarize()

    daily_totals: dict[str, dict] = {}
    total_supply_day = 0.0
    for z_id, entry in state.items():
        zone_obj = entry["zone"]
        total_supply_day += zone_obj.supply_m3_day
        df = entry["readings"].tail(days)
        for _, row in df.iterrows():
            d_str = pd.Timestamp(row["date"]).strftime("%Y-%m-%d")
            bucket = daily_totals.setdefault(
                d_str,
                {"date": d_str, "supply_m3": 0.0, "inlet_m3": 0.0, "consumption_m3": 0.0, "loss_m3": 0.0},
            )
            inlet = float(row["inlet_m3"])
            outlet = float(row["outlet_m3"])
            bucket["supply_m3"] += zone_obj.supply_m3_day
            bucket["inlet_m3"] += inlet
            bucket["consumption_m3"] += outlet
            bucket["loss_m3"] += max(0.0, inlet - outlet)

    timeseries = [
        {k: (round(v, 1) if isinstance(v, float) else v) for k, v in item.items()}
        for _, item in sorted(daily_totals.items())
    ]
    latest = timeseries[-1] if timeseries else {"supply_m3": 0.0, "consumption_m3": 0.0, "loss_m3": 0.0}

    notifications = []
    for z in zone_summaries:
        if z["leak_suspected"]:
            notifications.append({
                "id": f"leak-{z['id']}",
                "level": "danger",
                "module": "LeakSense AI",
                "title": f"Possible leak anomaly in {z['name']}",
                "detail": f"Risk score {z['risk_score']} ({z['risk_level']}); inspection priority 1.",
            })
        elif z["leak_severity"] == "watch":
            notifications.append({
                "id": f"watch-{z['id']}",
                "level": "warning",
                "module": "LeakSense AI",
                "title": f"Watch alert in {z['name']}",
                "detail": "Elevated variance detected; verify storage and sensor calibration.",
            })
        if z["shortage_expected"]:
            notifications.append({
                "id": f"shortage-{z['id']}",
                "level": "warning",
                "module": "AquaPredict AI",
                "title": f"7-day shortage risk in {z['name']}",
                "detail": "Forecast demand exceeds daily supply threshold on simulated trend.",
            })

    report_counts = _report_counts_by_zone()
    ew = digital_twin.generate_early_warnings(report_counts)
    carbon = insights.compute_carbon_impact()
    with db() as conn:
        total_reports = conn.execute("SELECT COUNT(*) FROM reports").fetchone()[0]
        pending_maint = conn.execute("SELECT COUNT(*) FROM maintenance_tasks WHERE status != 'completed'").fetchone()[0]
        wq_count = conn.execute("SELECT COUNT(*) FROM water_quality_tests").fetchone()[0] + len(insights.SEED_QUALITY_READINGS)

    ai_insights = [
        f"Highest-risk zone: {zone_summaries[0]['name']} (risk score {zone_summaries[0]['risk_score']}).",
        f"Early Warning identified {ew['total_alerts']} alerts ({ew['high_count']} high priority) across simulated zones.",
        f"Estimated daily distribution loss is {latest['loss_m3']} m³/day (~{carbon['scenarios'][1]['potential_water_saved_m3_year']:,.0f} m³/yr potential at 25% loss reduction).",
    ]

    return {
        "data_source": "SIMULATED",
        "window_days": days,
        "system_status": {
            "api": "operational",
            "ml_models": "warm",
            "gemini_configured": bool(os.getenv("GEMINI_API_KEY")),
            "admin_configured": bool(os.getenv("ADMIN_TOKEN")),
        },
        "metrics": {
            "total_zones": len(zone_summaries),
            "water_supplied_m3_day": round(total_supply_day, 1),
            "water_consumption_m3_day": latest["consumption_m3"],
            "estimated_loss_m3_day": latest["loss_m3"],
            "leakage_alerts": sum(1 for z in zone_summaries if z["leak_suspected"] or z["leak_severity"] == "watch"),
            "predicted_shortage_zones": sum(1 for z in zone_summaries if z["shortage_expected"]),
            "community_reports": total_reports,
            "early_warnings": ew["total_alerts"],
            "pending_maintenance": pending_maint,
            "quality_observations": wq_count,
        },
        "ai_insights": ai_insights,
        "carbon_summary": carbon["scenarios"][0],
        "timeseries": timeseries,
        "zones": zone_summaries,
        "notifications": notifications,
    }


@app.get("/api/zones", dependencies=[Depends(general_limit)])
def zones():
    state = get_state()
    enriched = []
    for z in summarize():
        entry = state[z["id"]]
        leak = entry["leak"]
        forecast = entry["forecast"]
        last_date = pd.Timestamp(entry["readings"]["date"].iloc[-1]).strftime("%Y-%m-%d")
        enriched.append({
            **z,
            "mean_loss_ratio": leak["mean_loss_ratio"],
            "mean_pressure_bar": leak["mean_pressure_bar"],
            "recent_inlet_m3": leak["recent_inlet_m3"],
            "recent_outlet_m3": leak["recent_outlet_m3"],
            "anomaly_rate": leak["anomaly_rate"],
            "peak_demand_m3": forecast["peak_demand_m3"],
            "peak_demand_to_supply_ratio": forecast["peak_demand_to_supply_ratio"],
            "last_updated": last_date,
        })
    return {"data_source": "SIMULATED", "zones": enriched}


@app.get("/api/zones/{zone_id}/leaksense", dependencies=[Depends(general_limit)])
def leaksense_zone(zone_id: str):
    return {"data_source": "SIMULATED", **_zone_or_404(zone_id)["leak"]}


@app.get("/api/zones/{zone_id}/forecast", dependencies=[Depends(general_limit)])
def forecast_zone(zone_id: str):
    return {"data_source": "SIMULATED", **_zone_or_404(zone_id)["forecast"]}


@app.get("/api/readings", dependencies=[Depends(general_limit)])
def get_readings(zone_id: Optional[str] = None, days: int = 30):
    days = max(1, min(days, simulation.DAYS))
    state = get_state()
    if zone_id is not None and zone_id not in state:
        raise HTTPException(404, "Zone not found.")
    target_ids = [zone_id] if zone_id else list(state.keys())
    rows = []
    for zid in target_ids:
        df = _zone_dataframe(zid, include_custom=True).tail(days)
        for _, r in df.iterrows():
            rows.append({
                "zone_id": zid,
                "zone_name": state[zid]["zone"].name,
                "date": pd.Timestamp(r["date"]).strftime("%Y-%m-%d"),
                "inlet_m3": round(float(r["inlet_m3"]), 1),
                "outlet_m3": round(float(r["outlet_m3"]), 1),
                "pressure_bar": round(float(r["pressure_bar"]), 2),
                "loss_ratio": round((float(r["inlet_m3"]) - float(r["outlet_m3"])) / float(r["inlet_m3"]), 4),
            })
    return {"data_source": "SIMULATED", "count": len(rows), "readings": rows}


@app.post("/api/readings", status_code=201, dependencies=[Depends(write_limit)])
def add_reading(body: ReadingIn):
    _zone_or_404(body.zone_id)
    with db() as conn:
        conn.execute(
            "INSERT INTO custom_readings (zone_id, date, inlet_m3, outlet_m3, pressure_bar) VALUES (?, ?, ?, ?, ?)",
            (body.zone_id, body.date, body.inlet_m3, body.outlet_m3, body.pressure_bar),
        )
    return {"status": "stored", "data_source": "SIMULATED_CUSTOM", **body.model_dump()}


@app.get("/api/leak-detection", dependencies=[Depends(general_limit)])
def get_leak_detection():
    state = get_state()
    items = []
    for zid, entry in state.items():
        r = zone_risk(zid)
        items.append({
            "zone_id": zid,
            "zone_name": entry["zone"].name,
            "risk_score": r["score"],
            "risk_level": r["level"],
            **entry["leak"],
        })
    items.sort(key=lambda x: (x["inspection_priority"], -x["anomaly_rate"]))
    return {"data_source": "SIMULATED", "zones": items}


@app.post("/api/leak-detection/analyze", dependencies=[Depends(general_limit)])
def run_leak_analysis(body: LeakAnalyzeIn):
    entry = _zone_or_404(body.zone_id)
    df = _zone_dataframe(body.zone_id, include_custom=body.include_custom)
    try:
        result = leaksense.analyze_zone(
            df,
            baseline_days=body.baseline_days,
            recent_days=body.recent_days,
            contamination=body.contamination,
        )
    except ValueError as exc:
        raise HTTPException(422, str(exc))
    return {
        "data_source": "SIMULATED",
        "zone_id": body.zone_id,
        "zone_name": entry["zone"].name,
        "parameters": body.model_dump(),
        **result,
    }


@app.get("/api/predictions", dependencies=[Depends(general_limit)])
def get_predictions():
    state = get_state()
    items = []
    for zid, entry in state.items():
        items.append({
            "zone_id": zid,
            "zone_name": entry["zone"].name,
            "supply_m3_day": entry["zone"].supply_m3_day,
            **entry["forecast"],
        })
    return {"data_source": "SIMULATED", "zones": items}


@app.post("/api/predictions/forecast", dependencies=[Depends(general_limit)])
def run_forecast(body: ForecastIn):
    entry = _zone_or_404(body.zone_id)
    df = _zone_dataframe(body.zone_id, include_custom=body.include_custom)
    try:
        result = aquapredict.forecast_demand(df, entry["zone"].supply_m3_day, horizon=body.horizon)
    except ValueError as exc:
        raise HTTPException(422, str(exc))
    return {
        "data_source": "SIMULATED",
        "zone_id": body.zone_id,
        "zone_name": entry["zone"].name,
        "supply_m3_day": entry["zone"].supply_m3_day,
        **result,
    }


@app.get("/api/risk", dependencies=[Depends(general_limit)])
def get_risk():
    state = get_state()
    zones_out = []
    for s in summarize():
        detail = zone_risk(s["id"])
        zones_out.append({**s, "factors": detail["factors"]})
    return {
        "data_source": "SIMULATED",
        "method": risk.__doc__,
        "weights": risk.DEFAULT_WEIGHTS,
        "thresholds": {"low": "0-29", "medium": "30-59", "high": "60-100"},
        "disclaimer": "Prototype configurable thresholds for demonstration only; not official regulatory safety standards.",
        "zones": zones_out,
    }


@app.post("/api/risk", dependencies=[Depends(general_limit)])
def risk_ranking(weights: WeightsIn = WeightsIn()):
    try:
        w = risk.validate_weights(weights.model_dump())
        state = get_state()
        zones_out = []
        for s in summarize(w):
            detail = zone_risk(s["id"], w)
            zones_out.append({**s, "factors": detail["factors"]})
        return {
            "method": risk.__doc__,
            "weights": w,
            "disclaimer": "Prototype configurable thresholds for demonstration only; not official regulatory safety standards.",
            "zones": zones_out,
        }
    except ValueError as exc:
        raise HTTPException(422, str(exc))


def _report_counts_by_zone() -> dict[str, int]:
    with db() as conn:
        rows = conn.execute(
            "SELECT zone_id, COUNT(*) AS cnt FROM reports WHERE status NOT IN ('rejected') GROUP BY zone_id"
        ).fetchall()
    return {r["zone_id"]: r["cnt"] for r in rows}


@app.post("/api/simulate", dependencies=[Depends(general_limit)])
def simulate(body: SimIn):
    return simulator.what_if(body.supply_m3, body.demand_m3, body.loss_percent)


@app.post("/api/simulate/scenarios", dependencies=[Depends(general_limit)])
def simulate_scenarios(body: AdvancedSimIn):
    try:
        return simulator.advanced_scenarios(
            body.supply_m3,
            body.demand_m3,
            body.pipeline_efficiency_pct,
            body.loss_percent,
            body.storage_capacity_m3,
            body.demand_growth_pct,
        )
    except ValueError as exc:
        raise HTTPException(422, str(exc))


# ---------- Digital Twin & Early Warning ----------
@app.get("/api/digital-twin", dependencies=[Depends(general_limit)])
def get_digital_twin():
    return digital_twin.build_digital_twin()


@app.post("/api/digital-twin/simulate", dependencies=[Depends(general_limit)])
def simulate_digital_twin(body: TwinSimIn):
    overrides = {k: v.model_dump(exclude_none=True) for k, v in body.overrides.items()}
    return digital_twin.build_digital_twin(overrides=overrides)


@app.get("/api/early-warnings", dependencies=[Depends(general_limit)])
def get_early_warnings():
    return digital_twin.generate_early_warnings(_report_counts_by_zone())


# ---------- AQUA Optimizer ----------
@app.get("/api/optimizer", dependencies=[Depends(general_limit)])
def get_optimizer():
    return optimizer.recommend_allocations()


@app.post("/api/optimizer/recommend", dependencies=[Depends(general_limit)])
def post_optimizer(body: OptimizeIn):
    try:
        return optimizer.recommend_allocations(
            total_supply_m3=body.total_supply_m3,
            zone_demands=body.zone_demands,
            zone_priorities=body.zone_priorities,
            storage_limits=body.storage_limits,
        )
    except ValueError as exc:
        raise HTTPException(422, str(exc))


# ---------- AQUA Vision ----------
@app.post("/api/vision/analyze", dependencies=[Depends(write_limit)])
async def analyze_vision(
    category: str = Form(default="leakage_area"),
    notes: Optional[str] = Form(default=""),
    image: UploadFile = File(...),
):
    if category not in vision.CATEGORY_LABELS:
        raise HTTPException(422, "Invalid infrastructure image category.")
    raw = await image.read()
    ext = _validate_image_bytes(raw)
    mime = {".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp"}[ext]
    vision_dir = _upload_dir() / "vision"
    vision_dir.mkdir(parents=True, exist_ok=True)
    saved_name = f"vis-{secrets.token_hex(8)}{ext}"
    (vision_dir / saved_name).write_bytes(raw)
    result = vision.analyze_infrastructure_image(raw, mime, category, _clean(notes or ""))
    return {"image_id": saved_name, **result}


# ---------- AQUA Quality Insights ----------
@app.get("/api/quality-insights", dependencies=[Depends(general_limit)])
def get_quality_insights():
    with db() as conn:
        rows = conn.execute(
            "SELECT id, zone_id, sample_date, source, ph, turbidity_ntu, tds_mg_l, temperature_c, conductivity_us_cm FROM water_quality_tests ORDER BY id DESC LIMIT 40"
        ).fetchall()
    combined = [dict(r) for r in rows] + list(insights.SEED_QUALITY_READINGS)
    analyzed = [insights.evaluate_water_quality(r) for r in combined]
    return {
        "limits": insights.DEFAULT_WQ_LIMITS,
        "disclaimer": (
            "Informational water-test monitoring only — NOT a certified drinking-water safety assessment."
        ),
        "observations": analyzed,
    }


@app.post("/api/quality-insights", status_code=201, dependencies=[Depends(write_limit)])
def add_quality_insight(body: WaterQualityIn):
    _zone_or_404(body.zone_id)
    if all(v is None for v in (body.ph, body.turbidity_ntu, body.tds_mg_l, body.temperature_c, body.conductivity_us_cm)):
        raise HTTPException(422, "Provide at least one water-quality parameter.")
    with db() as conn:
        conn.execute(
            """INSERT INTO water_quality_tests
               (zone_id, sample_date, source, ph, turbidity_ntu, tds_mg_l, temperature_c, conductivity_us_cm)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (body.zone_id, body.sample_date, _clean(body.source), body.ph, body.turbidity_ntu, body.tds_mg_l, body.temperature_c, body.conductivity_us_cm),
        )
    return insights.evaluate_water_quality(body.model_dump())


# ---------- AQUA Carbon ----------
@app.get("/api/carbon", dependencies=[Depends(general_limit)])
def get_carbon():
    return insights.compute_carbon_impact()


@app.post("/api/carbon", dependencies=[Depends(general_limit)])
def post_carbon(body: CarbonIn):
    try:
        return insights.compute_carbon_impact(body.energy_kwh_per_m3, body.co2_kg_per_kwh)
    except ValueError as exc:
        raise HTTPException(422, str(exc))


# ---------- AQUA Maintenance ----------
@app.get("/api/maintenance", dependencies=[Depends(general_limit)])
def get_maintenance():
    with db() as conn:
        tasks = [
            dict(r)
            for r in conn.execute("SELECT * FROM maintenance_tasks ORDER BY id DESC LIMIT 50").fetchall()
        ]
    return insights.compute_maintenance_plan(_report_counts_by_zone(), tasks)


@app.post("/api/maintenance/tasks", status_code=201, dependencies=[Depends(write_limit)])
def create_maintenance_task(body: MaintenanceTaskIn, request: Request):
    _zone_or_404(body.zone_id)
    with db() as conn:
        cur = conn.execute(
            "INSERT INTO maintenance_tasks (zone_id, segment_id, title, priority, notes) VALUES (?, ?, ?, ?, ?)",
            (body.zone_id, _clean(body.segment_id), _clean(body.title), body.priority, _clean(body.notes) if body.notes else None),
        )
        row = conn.execute("SELECT * FROM maintenance_tasks WHERE id = ?", (cur.lastrowid,)).fetchone()
    _record_audit(request, "operator", "create_maintenance_task", f"{body.zone_id}/{body.segment_id}", "created")
    return dict(row)


@app.patch("/api/maintenance/tasks/{task_id}", dependencies=[Depends(general_limit)])
def update_maintenance_task(task_id: int, body: MaintenanceStatusIn, request: Request):
    with db() as conn:
        cur = conn.execute("UPDATE maintenance_tasks SET status = ? WHERE id = ?", (body.status, task_id))
    if cur.rowcount == 0:
        raise HTTPException(404, "Maintenance task not found.")
    _record_audit(request, "operator", "update_maintenance_task", str(task_id), f"status={body.status}")
    return {"id": task_id, "status": body.status}


# ---------- citizen reports ----------
def _insert_report(
    zone_id: str,
    category: str,
    description: str,
    contact: Optional[str],
    reporter_name: Optional[str],
    location_detail: Optional[str],
    incident_date: Optional[str],
    image_filename: Optional[str],
) -> dict:
    _zone_or_404(zone_id)
    ref = "AQX-" + secrets.token_hex(4).upper()
    with db() as conn:
        dup = conn.execute(
            """SELECT ref, verification_status FROM reports
               WHERE zone_id = ? AND category = ? AND status NOT IN ('resolved', 'rejected')
               ORDER BY id ASC LIMIT 1""",
            (zone_id, category),
        ).fetchone()
        dup_ref = dup["ref"] if dup else None
        verif = "community_corroborated" if dup_ref else "unverified"
        if dup_ref and dup["verification_status"] == "unverified":
            conn.execute("UPDATE reports SET verification_status = 'community_corroborated' WHERE ref = ?", (dup_ref,))
        conn.execute(
            """INSERT INTO reports
               (ref, zone_id, category, description, contact, reporter_name, location_detail, incident_date, image_filename, verification_status, duplicate_of)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                ref,
                zone_id,
                category,
                _clean(description),
                _clean(contact) if contact else None,
                _clean(reporter_name) if reporter_name else None,
                _clean(location_detail) if location_detail else None,
                _clean(incident_date) if incident_date else None,
                image_filename,
                verif,
                dup_ref,
            ),
        )
    return {"ref": ref, "status": "received", "duplicate_of": dup_ref, "verification_status": verif}


@app.post("/api/reports", status_code=201, dependencies=[Depends(write_limit)])
def create_report(body: ReportIn):
    return _insert_report(
        body.zone_id,
        body.category,
        body.description,
        body.contact,
        body.reporter_name,
        body.location_detail,
        body.incident_date,
        None,
    )


@app.post("/api/reports/upload", status_code=201, dependencies=[Depends(write_limit)])
async def create_report_with_upload(
    zone_id: str = Form(...),
    category: str = Form(...),
    description: str = Form(...),
    contact: Optional[str] = Form(default=None),
    reporter_name: Optional[str] = Form(default=None),
    location_detail: Optional[str] = Form(default=None),
    incident_date: Optional[str] = Form(default=None),
    image: Optional[UploadFile] = File(default=None),
):
    if category not in CATEGORIES:
        raise HTTPException(422, "Invalid report category.")
    cleaned_desc = _clean(description)
    if not 10 <= len(cleaned_desc) <= 1000:
        raise HTTPException(422, "Description must be between 10 and 1000 characters.")

    saved_name: Optional[str] = None
    if image is not None and image.filename:
        raw = await image.read()
        ext = _validate_image_bytes(raw)
        target_dir = _upload_dir()
        target_dir.mkdir(parents=True, exist_ok=True)
        saved_name = f"{secrets.token_hex(8)}{ext}"
        (target_dir / saved_name).write_bytes(raw)

    return _insert_report(
        zone_id, category, cleaned_desc, contact, reporter_name, location_detail, incident_date, saved_name
    )


@app.get("/api/reports/public", dependencies=[Depends(general_limit)])
def list_public_reports(limit: int = 30):
    limit = max(1, min(limit, 100))
    with db() as conn:
        rows = conn.execute(
            """SELECT ref, zone_id, category, location_detail, incident_date, status,
                      verification_status, duplicate_of, admin_response, created_at,
                      (image_filename IS NOT NULL) AS has_image
               FROM reports ORDER BY id DESC LIMIT ?""",
            (limit,),
        ).fetchall()
        cat_rows = conn.execute("SELECT category, COUNT(*) AS cnt FROM reports GROUP BY category").fetchall()
        ver_cnt = conn.execute(
            "SELECT COUNT(*) FROM reports WHERE verification_status IN ('community_corroborated', 'field_verified')"
        ).fetchone()[0]
        total_cnt = conn.execute("SELECT COUNT(*) FROM reports").fetchone()[0]
    return {
        "reports": [dict(r) for r in rows],
        "stats": {
            "total": total_cnt,
            "corroborated_or_verified": ver_cnt,
            "by_category": {r["category"]: r["cnt"] for r in cat_rows},
        },
    }


@app.get("/api/reports/track/{ref}", dependencies=[Depends(general_limit)])
def track_report(ref: str):
    with db() as conn:
        row = conn.execute(
            """SELECT ref, zone_id, category, location_detail, incident_date, status,
                      verification_status, duplicate_of, admin_response, created_at
               FROM reports WHERE ref = ?""",
            (ref,),
        ).fetchone()
    if row is None:
        raise HTTPException(404, "Report not found.")
    return dict(row)  # no description, reporter_name, or contact details exposed publicly


@app.get("/api/reports", dependencies=[Depends(require_admin), Depends(general_limit)])
def list_reports(status: Optional[str] = None, limit: int = 50, offset: int = 0):
    if status is not None and status not in STATUSES:
        raise HTTPException(422, "Unknown status.")
    limit, offset = max(1, min(limit, 100)), max(0, offset)
    query, args = "SELECT * FROM reports", []
    if status:
        query += " WHERE status = ?"
        args.append(status)
    query += " ORDER BY id DESC LIMIT ? OFFSET ?"
    with db() as conn:
        rows = conn.execute(query, (*args, limit, offset)).fetchall()
    return {"reports": [dict(r) for r in rows], "limit": limit, "offset": offset}


@app.patch("/api/reports/{ref}", dependencies=[Depends(require_admin), Depends(general_limit)])
def update_report(ref: str, body: StatusIn, request: Request):
    with db() as conn:
        existing = conn.execute(
            "SELECT verification_status, admin_response FROM reports WHERE ref = ?", (ref,)
        ).fetchone()
        if existing is None:
            raise HTTPException(404, "Report not found.")
        next_verif = body.verification_status if body.verification_status is not None else existing["verification_status"]
        next_resp = _clean(body.admin_response) if body.admin_response is not None else existing["admin_response"]
        conn.execute(
            "UPDATE reports SET status = ?, verification_status = ?, admin_response = ? WHERE ref = ?",
            (body.status, next_verif, next_resp, ref),
        )
    _record_audit(request, "admin", "update_report", ref, f"status={body.status}")
    return {"ref": ref, "status": body.status, "verification_status": body.verification_status}


# ---------- quality assessment ----------
@app.get("/api/quality-assessment", dependencies=[Depends(general_limit)])
def quality_assessment():
    return quality.evaluate_quality()


# ---------- AQUA ASSISTANT ----------
def _context() -> str:
    lines = ["Data is SIMULATED (no real IoT sensors)."]
    for s in summarize():
        lines.append(
            f"{s['name']}: risk {s['risk_score']} ({s['risk_level']}), leak severity {s['leak_severity']}, "
            f"shortage expected: {s['shortage_expected']}, supply {s['supply_m3_day']} m3/day"
        )
    return "\n".join(lines)


LANG_NAMES = {"en": "English", "kn": "Kannada", "hi": "Hindi"}


def _ask_gemini(question: str, context: str, language: str = "en") -> Optional[str]:
    key = os.getenv("GEMINI_API_KEY")
    if not key:
        return None
    model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    url = validate_gemini_https_url(
        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    )
    lang_label = LANG_NAMES.get(language, "English")
    body = {
        "systemInstruction": {
            "parts": [
                {
                    "text": (
                        f"You are AQUA ASSISTANT. Respond in {lang_label}. Answer ONLY from the data below. "
                        "If the data does not contain the answer, say so. Never invent readings.\n" + context
                    )
                }
            ]
        },
        "contents": [{"role": "user", "parts": [{"text": question}]}],
    }
    try:
        with httpx.Client(timeout=10.0, trust_env=False) as client:
            resp = client.post(
                url,
                json=body,
                headers={"Content-Type": "application/json", "x-goog-api-key": key},
            )
            resp.raise_for_status()
            return resp.json()["candidates"][0]["content"]["parts"][0]["text"]
    except (httpx.HTTPError, KeyError, IndexError, ValueError):
        return None


@app.post("/api/assistant", dependencies=[Depends(write_limit)])
def assistant(body: AskIn):
    question = _clean(body.question)
    answer = _ask_gemini(question, _context(), body.language)
    return {
        "answer": answer or insights.multilingual_fallback(question, body.language),
        "language": body.language,
        "source": "gemini" if answer else "rule-based-fallback",
    }
