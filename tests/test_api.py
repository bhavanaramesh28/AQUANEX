import pytest
from fastapi.testclient import TestClient

import app.main as main


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("AQUANEX_DB_PATH", str(tmp_path / "t.db"))
    monkeypatch.setenv("ADMIN_TOKEN", "secret-token")
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    main.general_limit.reset(); main.write_limit.reset()
    with TestClient(main.app) as c:
        yield c


ADMIN = {"X-Admin-Token": "secret-token"}
REPORT = {"zone_id": "jayanagar", "category": "leak", "description": "Water gushing from the road near the park."}


def test_health_and_zones(client):
    assert client.get("/api/health").json()["data_source"] == "SIMULATED"
    zones = client.get("/api/zones").json()["zones"]
    assert len(zones) == 6 and all(z["data_source"] == "SIMULATED" for z in zones)


def test_zone_endpoints_and_404(client):
    assert client.get("/api/zones/jayanagar/leaksense").json()["leak_suspected"] is True
    assert len(client.get("/api/zones/whitefield/forecast").json()["forecast"]) == 7
    assert client.get("/api/zones/nowhere/forecast").status_code == 404


def test_simulate_validation(client):
    ok = client.post("/api/simulate", json={"supply_m3": 1000, "demand_m3": 900, "loss_percent": 10})
    assert ok.status_code == 200 and ok.json()["status"] == "surplus"
    assert client.post("/api/simulate", json={"supply_m3": 1, "demand_m3": 0, "loss_percent": 10}).status_code == 422


def test_risk_weights_validation(client):
    assert client.post("/api/risk", json={}).status_code == 200
    assert client.post("/api/risk", json={"leak": 0, "shortage": 0, "pressure": 0}).status_code == 422


def test_report_lifecycle_and_privacy(client):
    r = client.post("/api/reports", json={**REPORT, "contact": "9999999999"})
    assert r.status_code == 201
    ref = r.json()["ref"]
    tracked = client.get(f"/api/reports/track/{ref}").json()
    assert tracked["status"] == "received" and "contact" not in tracked and "description" not in tracked
    assert client.patch(f"/api/reports/{ref}", json={"status": "resolved"}).status_code == 401
    assert client.patch(f"/api/reports/{ref}", json={"status": "resolved"}, headers=ADMIN).status_code == 200
    assert client.get(f"/api/reports/track/{ref}").json()["status"] == "resolved"
    listing = client.get("/api/reports", headers=ADMIN).json()["reports"]
    assert listing[0]["contact"] == "9999999999"


def test_report_validation_and_sql_injection_safe(client):
    assert client.post("/api/reports", json={**REPORT, "zone_id": "x"}).status_code == 404
    assert client.post("/api/reports", json={**REPORT, "category": "bad"}).status_code == 422
    assert client.post("/api/reports", json={**REPORT, "description": "short"}).status_code == 422
    assert client.post("/api/reports", json={**REPORT, "description": "x" * 2000}).status_code == 422
    assert client.get("/api/reports/track/x' OR '1'='1").status_code == 404


def test_admin_endpoints_require_token(client):
    assert client.get("/api/reports").status_code == 401
    assert client.get("/api/reports", headers={"X-Admin-Token": "wrong"}).status_code == 401


def test_admin_disabled_without_configured_token(client, monkeypatch):
    monkeypatch.delenv("ADMIN_TOKEN")
    assert client.get("/api/reports", headers=ADMIN).status_code == 503


def test_report_rate_limit(client):
    codes = [client.post("/api/reports", json=REPORT).status_code for _ in range(12)]
    assert 429 in codes


def test_assistant_fallback_uses_dashboard_data(client):
    res = client.post("/api/assistant", json={"question": "Which zones have a leak?"}).json()
    assert res["source"] == "rule-based-fallback" and "Jayanagar" in res["answer"]


def test_dashboard_and_readings_endpoints(client):
    dash = client.get("/api/dashboard?days=14")
    assert dash.status_code == 200
    body = dash.json()
    assert body["data_source"] == "SIMULATED"
    assert body["metrics"]["total_zones"] == 6
    assert len(body["timeseries"]) == 14

    r = client.get("/api/readings?zone_id=jayanagar&days=5")
    assert r.status_code == 200 and r.json()["count"] == 5

    created = client.post("/api/readings", json={
        "zone_id": "jayanagar", "date": "2026-12-05",
        "inlet_m3": 7000, "outlet_m3": 5500, "pressure_bar": 2.3,
    })
    assert created.status_code == 201 and created.json()["status"] == "stored"


def test_leak_detection_and_predictions_endpoints(client):
    leaks = client.get("/api/leak-detection")
    assert leaks.status_code == 200 and len(leaks.json()["zones"]) == 6

    analyzed = client.post("/api/leak-detection/analyze", json={"zone_id": "jayanagar"})
    assert analyzed.status_code == 200 and analyzed.json()["leak_suspected"] is True

    preds = client.get("/api/predictions")
    assert preds.status_code == 200 and len(preds.json()["zones"]) == 6

    fc = client.post("/api/predictions/forecast", json={"zone_id": "whitefield", "horizon": 10})
    assert fc.status_code == 200 and len(fc.json()["forecast"]) == 10


def test_risk_get_and_quality_assessment(client, monkeypatch, tmp_path):
    import app.quality as quality_mod

    rk = client.get("/api/risk")
    assert rk.status_code == 200 and "disclaimer" in rk.json() and len(rk.json()["zones"]) == 6

    # When no axe report exists, Accessibility must honestly report Not Evaluated
    monkeypatch.setattr(quality_mod, "AXE_REPORT_PATH", tmp_path / "missing-axe.json")
    qa_missing = client.get("/api/quality-assessment").json()
    acc_missing = [c for c in qa_missing["categories"] if c["id"] == "accessibility"][0]
    assert acc_missing["status"] == "Not Evaluated" and acc_missing["score"] is None

    # With actual axe-core report present, returns measured score (<100 due to manual browser limitation)
    axe_file = tmp_path / "axe.json"
    axe_file.write_text('{"tool":"axe-core","pages_audited":6,"total_violations":0,"total_rule_passes":120}')
    monkeypatch.setattr(quality_mod, "AXE_REPORT_PATH", axe_file)
    qa = client.get("/api/quality-assessment").json()
    assert qa["total_categories"] == 6
    acc = [c for c in qa["categories"] if c["id"] == "accessibility"][0]
    assert acc["score"] == 85 and acc["previous_score"] == "Not Evaluated"


def test_report_upload_validation_and_public_privacy(client):
    bad = client.post(
        "/api/reports/upload",
        data={"zone_id": "jayanagar", "category": "leak", "description": "Pipe leak near main park road."},
        files={"image": ("evil.exe", b"MZ\x90\x00notanimage", "application/octet-stream")},
    )
    assert bad.status_code == 422

    png_bytes = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
    ok = client.post(
        "/api/reports/upload",
        data={
            "zone_id": "jayanagar",
            "category": "shortage",
            "description": "Low water supply in sector 4 since morning.",
            "reporter_name": "Private Name",
            "contact": "9876543210",
            "location_detail": "Sector 4",
        },
        files={"image": ("photo.png", png_bytes, "image/png")},
    )
    assert ok.status_code == 201
    pub = client.get("/api/reports/public").json()["reports"]
    assert pub and "contact" not in pub[0] and "reporter_name" not in pub[0] and pub[0]["has_image"] == 1


def test_digital_twin_and_early_warning(client):
    dt = client.get("/api/digital-twin")
    assert dt.status_code == 200
    assert len(dt.json()["tanks"]) == 2 and len(dt.json()["segments"]) == 6

    sim = client.post(
        "/api/digital-twin/simulate",
        json={"overrides": {"pipe-indi": {"inlet_m3": 8000, "outlet_m3": 5000, "pressure_bar": 2.1}}},
    )
    assert sim.status_code == 200
    indi = [s for s in sim.json()["segments"] if s["segment_id"] == "pipe-indi"][0]
    assert indi["simulated_override"] is True and indi["anomaly_status"] == "high"

    ew = client.get("/api/early-warnings")
    assert ew.status_code == 200 and ew.json()["total_alerts"] >= 2
    assert all("alert_id" in a and "recommended_action" in a for a in ew.json()["alerts"])


def test_advanced_scenarios_and_optimizer(client):
    adv = client.post(
        "/api/simulate/scenarios",
        json={"supply_m3": 12000, "demand_m3": 10000, "pipeline_efficiency_pct": 90, "loss_percent": 15, "storage_capacity_m3": 1200, "demand_growth_pct": 5},
    )
    assert adv.status_code == 200 and len(adv.json()["comparisons"]) == 4

    opt = client.post("/api/optimizer/recommend", json={"total_supply_m3": 32000})
    assert opt.status_code == 200
    assert opt.json()["human_approval_required"] is True
    assert len(opt.json()["scenarios"]) == 3


def test_duplicate_report_detection_and_vision(client):
    r1 = client.post("/api/reports", json=REPORT).json()
    r2 = client.post("/api/reports", json=REPORT).json()
    assert r2["duplicate_of"] == r1["ref"]
    assert r2["verification_status"] == "community_corroborated"

    bad_vis = client.post("/api/vision/analyze", data={"category": "pipeline"}, files={"image": ("bad.txt", b"hello", "text/plain")})
    assert bad_vis.status_code == 422

    import io
    from PIL import Image
    buf = io.BytesIO()
    Image.new("RGB", (32, 32), color=(40, 80, 140)).save(buf, format="PNG")
    ok_vis = client.post(
        "/api/vision/analyze",
        data={"category": "leakage_area", "notes": "Wet patch near valve"},
        files={"image": ("pipe.png", buf.getvalue(), "image/png")},
    )
    assert ok_vis.status_code == 200
    assert "cannot confirm" in ok_vis.json()["uncertainty_notice"].lower()


def test_quality_insights_carbon_language_and_maintenance(client):
    bad_wq = client.post("/api/quality-insights", json={"zone_id": "jayanagar", "sample_date": "2026-12-04"})
    assert bad_wq.status_code == 422

    wq = client.post(
        "/api/quality-insights",
        json={"zone_id": "jayanagar", "sample_date": "2026-12-04", "source": "Lab A", "ph": 7.1, "turbidity_ntu": 6.2},
    )
    assert wq.status_code == 201
    assert wq.json()["status"] == "unusual_values_flagged"
    assert "not a certified" in wq.json()["safety_disclaimer"].lower()

    cb = client.post("/api/carbon", json={"energy_kwh_per_m3": 0.5, "co2_kg_per_kwh": 0.7})
    assert cb.status_code == 200 and len(cb.json()["scenarios"]) == 3

    kn = client.post("/api/assistant", json={"question": "Which zones have a leak?", "language": "kn"})
    hi = client.post("/api/assistant", json={"question": "Which zones have a leak?", "language": "hi"})
    assert kn.status_code == 200 and kn.json()["language"] == "kn"
    assert hi.status_code == 200 and hi.json()["language"] == "hi"

    task = client.post(
        "/api/maintenance/tasks",
        json={"zone_id": "jayanagar", "segment_id": "pipe-jaya", "title": "Inspect sub-main acoustic valve", "priority": "urgent"},
    )
    assert task.status_code == 201
    tid = task.json()["id"]
    assert client.patch(f"/api/maintenance/tasks/{tid}", json={"status": "completed"}).status_code == 200
    assert client.get("/api/maintenance").status_code == 200


def test_security_headers_sessions_password_hashing_and_audit_logs(client, monkeypatch):
    from app.security import hash_password, validate_gemini_https_url, verify_password

    h = hash_password("StrongPass!2026")
    assert verify_password("StrongPass!2026", h) is True
    assert verify_password("wrong", h) is False

    with pytest.raises(ValueError):
        validate_gemini_https_url("http://evil.example.com/v1")

    res = client.get("/api/health")
    assert res.headers["x-content-type-options"] == "nosniff"
    assert res.headers["x-frame-options"] == "DENY"
    assert "default-src 'self'" in res.headers["content-security-policy"]

    # Oversized content-length blocked before body processing
    big = client.post("/api/simulate", headers={"Content-Length": "99999999"}, json={"supply_m3": 1, "demand_m3": 1, "loss_percent": 0})
    assert big.status_code == 413

    # Session login with ADMIN_TOKEN sets HttpOnly cookie & grants admin access without storing token in JS
    monkeypatch.setenv("OPERATOR_PASSWORD_HASH", h)
    bad_pw = client.post("/api/auth/login", json={"username": "op1", "password": "wrong"})
    assert bad_pw.status_code == 401

    login = client.post("/api/auth/login", json={"username": "admin_op", "password": "StrongPass!2026", "admin_token": "secret-token"})
    assert login.status_code == 200 and login.json()["role_code"] == "admin"
    assert "aquanex_session" in client.cookies

    assert client.get("/api/auth/session").json()["authenticated"] is True
    logs = client.get("/api/audit-logs")
    assert logs.status_code == 200 and len(logs.json()["logs"]) >= 2

    client.post("/api/auth/logout")
    assert client.get("/api/auth/session").json()["authenticated"] is False


def test_vercel_deployment_endpoints_cors_and_auth_protections(client, monkeypatch):
    import api.index as vercel_entry
    from app.security import create_session_token, verify_session_token

    assert vercel_entry.app is main.app

    root_res = client.get("/")
    assert root_res.status_code == 200 and root_res.json()["status"] == "ok"

    health_res = client.get("/health")
    assert health_res.status_code == 200 and health_res.json()["status"] == "ok"

    docs_res = client.get("/docs")
    assert docs_res.status_code == 200 and "Swagger UI" in docs_res.text

    # CORS preflight works for allowed origin without wildcards
    preflight = client.options(
        "/api/auth/login",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert preflight.status_code == 200
    assert preflight.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert preflight.headers.get("access-control-allow-credentials") == "true"

    # Wildcards rejected and trailing slashes normalized when building CORS origins
    monkeypatch.setenv("ALLOWED_ORIGINS", "*,https://a.example.com/")
    monkeypatch.setenv("FRONTEND_URL", "https://aquanex-frontend.vercel.app/")
    assert main._cors_origins() == ["https://a.example.com", "https://aquanex-frontend.vercel.app"]

    # SECRET_KEY signs session tokens consistently when SESSION_SECRET is unset
    monkeypatch.delenv("SESSION_SECRET", raising=False)
    monkeypatch.setenv("SECRET_KEY", "test-vercel-secret-key")
    tok = create_session_token("vercel_op", "analyst")
    assert verify_session_token(tok)["sub"] == "vercel_op"

    # Invalid admin token returns 401 and protected endpoints remain locked
    bad_admin = client.post("/api/auth/login", json={"username": "op1", "admin_token": "wrong-token"})
    assert bad_admin.status_code == 401
    assert client.get("/api/audit-logs").status_code == 401

    # Valid analyst login succeeds via POST /api/auth/login and sets HttpOnly cookie
    ok_login = client.post("/api/auth/login", json={"username": "Ananya Sharma (Water Analyst)"})
    assert ok_login.status_code == 200 and ok_login.json()["authenticated"] is True
    set_cookie_hdr = ok_login.headers.get("set-cookie", "").lower()
    assert "httponly" in set_cookie_hdr

    # HTTPS / Vercel requests enforce Secure + SameSite=None on cookies
    monkeypatch.setenv("VERCEL", "1")
    https_login = client.post(
        "/api/auth/login",
        json={"username": "Ananya Sharma (Water Analyst)"},
        headers={"X-Forwarded-Proto": "https"},
    )
    https_cookie = https_login.headers.get("set-cookie", "").lower()
    assert "secure" in https_cookie and "samesite=none" in https_cookie




