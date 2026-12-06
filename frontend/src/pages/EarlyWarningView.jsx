import { useCallback, useEffect, useState } from "react";
import { BellRing, Clock, RefreshCw, ShieldAlert } from "lucide-react";
import { ErrorBanner, LoadingState, Panel, RiskBadge, SimulatedBanner } from "../components/ui";
import { api } from "../services/api";

const CATEGORY_LABELS = {
  pipeline_anomaly: "Pipeline Anomaly",
  potential_shortage: "Potential Shortage",
  demand_surge: "Unusual Demand Increase",
  repeated_complaints: "Repeated Citizen Reports",
};

export default function EarlyWarningView() {
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await api.earlyWarnings());
    } catch (err) {
      setError(err.message || "Failed to load early warning alerts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) return <LoadingState label="Evaluating ML models and citizen reports for early warnings..." />;
  if (error && !data) return <ErrorBanner message={error} onRetry={load} />;
  if (!data) return null;

  const filtered = data.alerts.filter((a) => (filter === "all" ? true : a.risk_level === filter));

  return (
    <div className="space-y-6">
      <SimulatedBanner text="AQUA EARLY WARNING: Alerts are synthesized directly from LeakSense IsolationForest, AquaPredict trend forecasts, and SQLite citizen reports." />
      {error && <ErrorBanner message={error} onRetry={load} />}

      <div className="grid gap-4 sm:grid-cols-3">
        <Panel className="p-4">
          <div className="text-xs text-[#64716C]">Total Active Warnings</div>
          <div className="mt-1 font-display text-2xl font-bold text-[#171D22]">{data.total_alerts}</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-[#64716C]">Critical / High Priority</div>
          <div className="mt-1 font-display text-2xl font-bold text-[#991B1B]">{data.high_count}</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-[#64716C]">Warning / Medium Alerts</div>
          <div className="mt-1 font-display text-2xl font-bold text-[#92400E]">{data.medium_count}</div>
        </Panel>
      </div>

      <Panel className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-[#171D22] flex items-center gap-2">
            <BellRing className="h-5 w-5 text-[#164E52]" aria-hidden="true" />
            Alert Timeline &amp; Notification Centre
          </h2>
          <div className="flex items-center gap-2 text-xs">
            {["all", "high", "medium"].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setFilter(lvl)}
                className={`rounded-xl border px-3 py-1.5 font-semibold capitalize cursor-pointer ${
                  filter === lvl
                    ? "border-[#171D22] bg-[#B5F36D] text-[#171D22]"
                    : "border-[#E9EFEC] bg-[#F5F7F6] text-[#46534E]"
                }`}
              >
                {lvl}
              </button>
            ))}
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-1 rounded-xl bg-[#B5F36D] px-3 py-1.5 font-bold text-[#171D22] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {filtered.map((a) => (
            <div key={a.alert_id} className="rounded-2xl border border-[#E9EFEC] bg-[#F5F7F6] p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <ShieldAlert className={`h-4 w-4 ${a.risk_level === "high" ? "text-[#991B1B]" : "text-[#92400E]"}`} aria-hidden="true" />
                  <span className="font-mono text-xs font-bold text-[#164E52]">{a.alert_id}</span>
                  <span className="font-display text-sm font-bold text-[#171D22]">{a.zone_name}</span>
                  <span className="text-xs text-[#64716C]">• {CATEGORY_LABELS[a.category] || a.category}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#64716C]">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {a.detection_time}
                  </span>
                  <RiskBadge level={a.risk_level} label={a.risk_level} />
                </div>
              </div>

              <p className="text-xs leading-relaxed text-[#171D22]">{a.explanation}</p>

              <div className="flex flex-wrap gap-2">
                {Object.entries(a.supporting_data || {}).map(([k, v]) => (
                  <span key={k} className="rounded-lg bg-white border border-[#E9EFEC] px-2.5 py-1 text-[11px] font-medium text-[#46534E]">
                    {k}: <strong className="text-[#171D22]">{String(v)}</strong>
                  </span>
                ))}
              </div>

              <div className="text-xs text-[#166534] font-semibold">
                Recommended Action: <span className="text-[#171D22] font-normal">{a.recommended_action}</span>
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
