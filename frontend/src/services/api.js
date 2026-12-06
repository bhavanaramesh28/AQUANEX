const RAW_API_BASE =
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_BASE ||
  "";

export const API_BASE_URL = RAW_API_BASE.replace(/\/+$/, "");

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    credentials: "include",
    ...options,
    headers: {
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const payload = await res.json();
      if (payload?.detail) {
        message = typeof payload.detail === "string" ? payload.detail : JSON.stringify(payload.detail);
      }
    } catch {
      // keep HTTP status message
    }
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

export const api = {
  health: () => request("/api/health"),
  dashboard: (days = 30) => request(`/api/dashboard?days=${days}`),
  zones: () => request("/api/zones"),
  readings: (zoneId = "", days = 30) =>
    request(`/api/readings?days=${days}${zoneId ? `&zone_id=${encodeURIComponent(zoneId)}` : ""}`),
  addReading: (payload) =>
    request("/api/readings", { method: "POST", body: JSON.stringify(payload) }),
  leakDetection: () => request("/api/leak-detection"),
  analyzeLeak: (payload) =>
    request("/api/leak-detection/analyze", { method: "POST", body: JSON.stringify(payload) }),
  predictions: () => request("/api/predictions"),
  forecast: (payload) =>
    request("/api/predictions/forecast", { method: "POST", body: JSON.stringify(payload) }),
  getRisk: () => request("/api/risk"),
  computeRisk: (weights) =>
    request("/api/risk", { method: "POST", body: JSON.stringify(weights) }),
  simulate: (payload) =>
    request("/api/simulate", { method: "POST", body: JSON.stringify(payload) }),
  simulateScenarios: (payload) =>
    request("/api/simulate/scenarios", { method: "POST", body: JSON.stringify(payload) }),
  digitalTwin: () => request("/api/digital-twin"),
  simulateTwin: (overrides) =>
    request("/api/digital-twin/simulate", { method: "POST", body: JSON.stringify({ overrides }) }),
  earlyWarnings: () => request("/api/early-warnings"),
  optimizer: () => request("/api/optimizer"),
  recommendAllocations: (payload) =>
    request("/api/optimizer/recommend", { method: "POST", body: JSON.stringify(payload) }),
  analyzeVision: (formData) =>
    request("/api/vision/analyze", { method: "POST", body: formData }),
  qualityInsights: () => request("/api/quality-insights"),
  addQualityInsight: (payload) =>
    request("/api/quality-insights", { method: "POST", body: JSON.stringify(payload) }),
  carbon: () => request("/api/carbon"),
  computeCarbon: (payload) =>
    request("/api/carbon", { method: "POST", body: JSON.stringify(payload) }),
  maintenance: () => request("/api/maintenance"),
  createMaintenanceTask: (payload) =>
    request("/api/maintenance/tasks", { method: "POST", body: JSON.stringify(payload) }),
  updateMaintenanceTask: (id, status) =>
    request(`/api/maintenance/tasks/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }),
  askAssistant: (question, language = "en") =>
    request("/api/assistant", { method: "POST", body: JSON.stringify({ question, language }) }),
  submitReport: (payload) =>
    request("/api/reports", { method: "POST", body: JSON.stringify(payload) }),
  submitReportWithFile: (formData) =>
    request("/api/reports/upload", { method: "POST", body: formData }),
  publicReports: (limit = 30) => request(`/api/reports/public?limit=${limit}`),
  trackReport: (ref) => request(`/api/reports/track/${encodeURIComponent(ref)}`),
  login: (payload) =>
    request("/api/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  logout: () =>
    request("/api/auth/logout", { method: "POST" }),
  session: () => request("/api/auth/session"),
  verifyAdmin: (token) =>
    request("/api/auth/verify", token ? { headers: { "X-Admin-Token": token } } : {}),
  adminListReports: (token, status = "") =>
    request(`/api/reports${status ? `?status=${encodeURIComponent(status)}` : ""}`, {
      headers: token ? { "X-Admin-Token": token } : {},
    }),
  adminUpdateReport: (token, ref, payload) =>
    request(`/api/reports/${encodeURIComponent(ref)}`, {
      method: "PATCH",
      headers: token ? { "X-Admin-Token": token } : {},
      body: JSON.stringify(typeof payload === "string" ? { status: payload } : payload),
    }),
  qualityAssessment: () => request("/api/quality-assessment"),
};
