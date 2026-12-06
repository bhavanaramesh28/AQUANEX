import { useCallback, useEffect, useState } from "react";
import { Activity, AlertCircle, CheckCircle2, Play, ShieldAlert } from "lucide-react";
import { ErrorBanner, LoadingState, Panel, RiskBadge, SimulatedBanner } from "../components/ui";
import { api } from "../services/api";

function severityLabel(severity) {
  if (severity === "high") return "critical";
  if (severity === "watch") return "warning";
  return "normal";
}

function PipelineSchematic({ zone }) {
  if (!zone) return null;
  const strokeColor = zone.leak_suspected ? "#EF4444" : zone.severity === "watch" ? "#F59E0B" : "#B5F36D";
  return (
    <div className="rounded-2xl border border-[#2C383D] bg-[#171D22] p-4 text-white">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#B5F36D]">
          Pipeline Telemetry Monitor — {zone.zone_name} (Sensor {zone.zone_id.toUpperCase()}-01)
        </span>
        <RiskBadge level={severityLabel(zone.severity)} label={zone.leak_suspected ? "Critical: Possible Leak" : severityLabel(zone.severity)} />
      </div>
      <svg viewBox="0 0 640 130" className="w-full h-auto" role="img" aria-label={`Pipeline telemetry schematic for ${zone.zone_name}`}>
        <line x1="65" y1="62" x2="575" y2="62" stroke={strokeColor} strokeOpacity="0.25" strokeWidth="10" strokeLinecap="round" />
        <line x1="65" y1="62" x2="575" y2="62" stroke={strokeColor} strokeWidth="3.5" strokeLinecap="round" className="animate-pipe-flow" />

        <rect x="20" y="28" width="135" height="68" rx="10" fill="#222C31" stroke="#2C383D" />
        <text x="34" y="50" fill="#B5F36D" fontSize="10" fontWeight="700">WATER INPUT</text>
        <text x="34" y="72" fill="#FFFFFF" fontSize="14" fontWeight="700">{zone.recent_inlet_m3} m³</text>

        <rect x="242" y="22" width="156" height="80" rx="10" fill="#222C31" stroke={strokeColor} strokeWidth="1.6" />
        <text x="256" y="44" fill="#EAF7F5" fontSize="10" fontWeight="700">PIPELINE PRESSURE</text>
        <text x="256" y="66" fill="#FFFFFF" fontSize="14" fontWeight="700">{zone.mean_pressure_bar} bar</text>
        <text x="256" y="84" fill="#B8C4C0" fontSize="10">Baseline: {zone.baseline_pressure_bar} bar</text>

        <rect x="485" y="28" width="135" height="68" rx="10" fill="#222C31" stroke="#2C383D" />
        <text x="499" y="50" fill="#B5F36D" fontSize="10" fontWeight="700">WATER OUTPUT</text>
        <text x="499" y="72" fill="#FFFFFF" fontSize="14" fontWeight="700">{zone.recent_outlet_m3} m³</text>
      </svg>
    </div>
  );
}

export default function LeakSenseView() {
  const [zones, setZones] = useState([]);
  const [selectedId, setSelectedId] = useState("jayanagar");
  const [contamination, setContamination] = useState(0.02);
  const [includeCustom, setIncludeCustom] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState("");

  const loadZones = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.leakDetection();
      setZones(res.zones || []);
      if (res.zones?.length) {
        const initial = res.zones.find((z) => z.zone_id === selectedId) || res.zones[0];
        setSelectedId(initial.zone_id);
        setAnalysisResult(initial);
      }
    } catch (err) {
      setError(err.message || "Failed to load leak detection telemetry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadZones();
  }, [loadZones]);

  async function runAiAnalysis() {
    setAnalyzing(true);
    setError("");
    try {
      const res = await api.analyzeLeak({
        zone_id: selectedId,
        contamination: Number(contamination),
        include_custom: includeCustom,
      });
      setAnalysisResult(res);
    } catch (err) {
      setError(err.message || "Failed to execute Isolation Forest analysis.");
    } finally {
      setAnalyzing(false);
    }
  }

  if (loading && !zones.length) return <LoadingState label="Loading LeakSense AI Isolation Forest results..." />;

  const activeZone = analysisResult || zones.find((z) => z.zone_id === selectedId) || zones[0];

  return (
    <div className="space-y-6">
      <SimulatedBanner />
      {error && <ErrorBanner message={error} onRetry={loadZones} />}

      <Panel className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#171D22] flex items-center gap-2">
              <Activity className="h-5 w-5 text-[#164E52]" aria-hidden="true" />
              LeakSense AI — Isolation Forest Anomaly Detection
            </h2>
            <p className="mt-1 text-xs text-[#46534E]">
              Hierarchy: <strong>Normal → Warning → Critical</strong>. Fits Scikit-learn IsolationForest on 60-day baseline readings.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="leak-zone" className="block text-[11px] font-semibold text-[#46534E] mb-1">Zone</label>
              <select
                id="leak-zone"
                value={selectedId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedId(id);
                  const found = zones.find((z) => z.zone_id === id);
                  if (found) setAnalysisResult(found);
                }}
                className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] px-3 py-2 text-xs font-semibold text-[#171D22]"
              >
                {zones.map((z) => (
                  <option key={z.zone_id} value={z.zone_id}>{z.zone_name}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="leak-contam" className="block text-[11px] font-semibold text-[#46534E] mb-1">
                Contamination ({contamination})
              </label>
              <input
                id="leak-contam"
                type="range"
                min="0.01"
                max="0.10"
                step="0.01"
                value={contamination}
                onChange={(e) => setContamination(Number(e.target.value))}
                className="accent-[#164E52]"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#171D22] cursor-pointer pb-2">
              <input
                type="checkbox"
                checked={includeCustom}
                onChange={(e) => setIncludeCustom(e.target.checked)}
                className="accent-[#164E52]"
              />
              Include custom readings
            </label>

            <button
              type="button"
              onClick={runAiAnalysis}
              disabled={analyzing}
              className="inline-flex items-center gap-2 rounded-xl bg-[#B5F36D] px-4 py-2 text-xs font-bold text-[#171D22] hover:bg-[#A4E85A] disabled:opacity-60 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              {analyzing ? "Running Model..." : "Run AI Leak Analysis"}
            </button>
          </div>
        </div>

        <PipelineSchematic zone={activeZone} />

        {activeZone && (
          <div className="grid gap-4 md:grid-cols-4">
            <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-3.5">
              <div className="text-[11px] text-[#64716C]">Anomaly Score / Rate (7d)</div>
              <div className="mt-1 font-display text-xl font-bold text-[#171D22]">{Math.round(activeZone.anomaly_rate * 100)}%</div>
              <div className="text-[11px] text-[#46534E]">Flagged days: {activeZone.anomaly_dates?.length || 0}</div>
            </div>
            <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-3.5">
              <div className="text-[11px] text-[#64716C]">Recent vs Baseline Loss</div>
              <div className="mt-1 font-display text-xl font-bold text-[#171D22]">{(activeZone.mean_loss_ratio * 100).toFixed(1)}%</div>
              <div className="text-[11px] text-[#46534E]">Baseline: {(activeZone.baseline_loss_ratio * 100).toFixed(1)}%</div>
            </div>
            <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-3.5">
              <div className="text-[11px] text-[#64716C]">Inspection Priority</div>
              <div className="mt-1 font-display text-xl font-bold text-[#171D22]">Priority {activeZone.inspection_priority}</div>
              <div className="text-[11px] text-[#46534E]">1 = urgent, 3 = routine</div>
            </div>
            <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-3.5">
              <div className="text-[11px] text-[#64716C]">Classification</div>
              <div className="mt-1.5">
                <RiskBadge
                  level={severityLabel(activeZone.severity)}
                  label={activeZone.leak_suspected ? "Critical: Possible Leak" : severityLabel(activeZone.severity)}
                />
              </div>
              <div className="mt-1 text-[11px] text-[#46534E]">{activeZone.zone_name}</div>
            </div>
          </div>
        )}

        {activeZone && (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#164E52] mb-2">
                Z-Score Anomaly Explanations
              </h3>
              {activeZone.reasons?.length ? (
                <ul className="space-y-1.5 text-xs text-[#171D22]">
                  {activeZone.reasons.map((r) => (
                    <li key={r} className="flex items-start gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0 text-[#92400E] mt-0.5" aria-hidden="true" />
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="flex items-center gap-2 text-xs text-[#166534]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  All monitored features remain within ±3 standard deviations of baseline.
                </p>
              )}
              {activeZone.anomaly_dates?.length > 0 && (
                <p className="mt-2 text-[11px] text-[#64716C]">
                  Alert history dates: {activeZone.anomaly_dates.join(", ")}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-[#E9EFEC] bg-[#EAF7F5] p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#164E52] mb-2">
                Recommended Action &amp; Uncertainty Note
              </h3>
              <p className="text-xs font-medium text-[#171D22]">{activeZone.recommended_action}</p>
              <p className="mt-2 flex items-start gap-1.5 text-[11px] text-[#46534E]">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#92400E] mt-0.5" aria-hidden="true" />
                <span>{activeZone.uncertainty_note}</span>
              </p>
            </div>
          </div>
        )}
      </Panel>

      <Panel>
        <h3 className="font-display text-base font-bold text-[#171D22] mb-3">All Zones — Sensor Telemetry &amp; Risk Classification</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E9EFEC] text-[#46534E]">
                <th scope="col" className="py-2.5 pr-3">Zone / Sensor ID</th>
                <th scope="col" className="py-2.5 pr-3">Flow Rate (In / Out)</th>
                <th scope="col" className="py-2.5 pr-3">Pressure (bar)</th>
                <th scope="col" className="py-2.5 pr-3">Anomaly Score</th>
                <th scope="col" className="py-2.5 pr-3">Risk Level</th>
                <th scope="col" className="py-2.5">Recommended Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9EFEC]">
              {zones.map((z) => (
                <tr
                  key={z.zone_id}
                  onClick={() => {
                    setSelectedId(z.zone_id);
                    setAnalysisResult(z);
                  }}
                  className="cursor-pointer hover:bg-[#EAF7F5]/60 transition-colors"
                >
                  <th scope="row" className="py-2.5 pr-3 font-semibold text-[#171D22]">
                    {z.zone_name} <span className="text-[11px] text-[#64716C] font-normal">({z.zone_id.toUpperCase()}-01)</span>
                  </th>
                  <td className="py-2.5 pr-3 text-[#46534E]">{z.recent_inlet_m3} / {z.recent_outlet_m3} m³</td>
                  <td className="py-2.5 pr-3 text-[#171D22] font-medium">{z.mean_pressure_bar}</td>
                  <td className="py-2.5 pr-3">
                    <RiskBadge level={severityLabel(z.severity)} label={`${Math.round(z.anomaly_rate * 100)}% (${severityLabel(z.severity)})`} />
                  </td>
                  <td className="py-2.5 pr-3">
                    <RiskBadge level={z.risk_level} label={`${z.risk_score} (${z.risk_level})`} />
                  </td>
                  <td className="py-2.5 max-w-xs text-[#46534E]">{z.recommended_action}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
