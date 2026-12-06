import { useCallback, useEffect, useState } from "react";
import { Info, ShieldAlert } from "lucide-react";
import { ErrorBanner, LoadingState, Panel, RiskBadge, SimulatedBanner } from "../components/ui";
import { api } from "../services/api";

export default function RiskAssessmentView() {
  const [weights, setWeights] = useState({ leak: 0.4, shortage: 0.4, pressure: 0.2 });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.getRisk();
      setData(res);
      if (res.weights) setWeights(res.weights);
    } catch (err) {
      setError(err.message || "Failed to load risk assessment.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  async function recalculate(nextWeights) {
    setUpdating(true);
    setError("");
    try {
      const res = await api.computeRisk(nextWeights);
      setData((prev) => ({ ...prev, ...res }));
    } catch (err) {
      setError(err.message || "Invalid risk weights.");
    } finally {
      setUpdating(false);
    }
  }

  function onWeightChange(key, value) {
    const next = { ...weights, [key]: Number(value) };
    setWeights(next);
    if (next.leak + next.shortage + next.pressure > 0) recalculate(next);
  }

  if (loading && !data) return <LoadingState label="Calculating zone risk profiles..." />;

  return (
    <div className="space-y-6">
      <SimulatedBanner />

      <div role="note" className="flex items-start gap-2.5 rounded-2xl border border-[#BFDBFE] bg-[#DBEAFE] p-4 text-xs text-[#1E40AF]">
        <Info className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          {data?.disclaimer ||
            "Prototype configurable thresholds (0–29 Low, 30–59 Medium, 60–100 High) are for demonstration only and are not official safety standards."}
        </span>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadInitial} />}

      <div className="grid gap-6 lg:grid-cols-12">
        <Panel className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#171D22] flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-[#164E52]" aria-hidden="true" />
              Configurable Factor Weights
            </h2>
            {updating && <span className="text-[11px] font-semibold text-[#164E52]">Recalculating...</span>}
          </div>

          {[
            { key: "leak", label: "Leakage Risk Weight" },
            { key: "shortage", label: "Shortage Risk Weight" },
            { key: "pressure", label: "Supply Disruption / Pressure Weight" },
          ].map(({ key, label }) => (
            <div key={key}>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor={`w-${key}`} className="font-medium text-[#171D22]">{label}</label>
                <span className="font-bold text-[#164E52]">{weights[key]}</span>
              </div>
              <input
                id={`w-${key}`}
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={weights[key]}
                onChange={(e) => onWeightChange(key, e.target.value)}
                className="w-full accent-[#164E52]"
              />
            </div>
          ))}

          <button
            type="button"
            onClick={() => {
              const def = { leak: 0.4, shortage: 0.4, pressure: 0.2 };
              setWeights(def);
              recalculate(def);
            }}
            className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] px-3 py-1.5 text-xs font-semibold text-[#171D22] hover:bg-[#EAF7F5] cursor-pointer"
          >
            Reset Default Weights (0.4 / 0.4 / 0.2)
          </button>
        </Panel>

        <Panel className="lg:col-span-7 space-y-3">
          <h2 className="font-display text-base font-bold text-[#171D22]">Transparent Risk Calculation Logic</h2>
          <pre className="overflow-x-auto rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-3.5 text-xs leading-relaxed text-[#171D22]">
            {data?.method}
          </pre>
          <div className="grid grid-cols-3 gap-3 text-center text-xs">
            <div className="rounded-xl border border-[#BBF7D0] bg-[#DCFCE7] p-2.5 text-[#166534]">
              <div className="font-bold">0 – 29</div>
              <div>Low Risk (Routine)</div>
            </div>
            <div className="rounded-xl border border-[#FDE68A] bg-[#FEF3C7] p-2.5 text-[#92400E]">
              <div className="font-bold">30 – 59</div>
              <div>Medium Risk (Watch)</div>
            </div>
            <div className="rounded-xl border border-[#FECACA] bg-[#FEE2E2] p-2.5 text-[#991B1B]">
              <div className="font-bold">60 – 100</div>
              <div>High Risk (Priority)</div>
            </div>
          </div>
        </Panel>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {(data?.zones || []).map((z, idx) => (
          <Panel key={z.id} className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold text-[#64716C]">Inspection Priority #{idx + 1}</div>
                <h3 className="font-display text-base font-bold text-[#171D22]">{z.name}</h3>
              </div>
              <RiskBadge level={z.risk_level} label={`${z.risk_score} / 100`} />
            </div>

            <div className="h-2.5 w-full rounded-full overflow-hidden bg-[#E9EFEC]">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.min(100, z.risk_score)}%`,
                  backgroundColor: z.risk_level === "high" ? "#991B1B" : z.risk_level === "medium" ? "#92400E" : "#166534",
                }}
              />
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64716C]">Contributing Risk Factors</div>
              {(z.factors || []).map((f) => (
                <div key={f.factor} className="flex items-center justify-between text-[#171D22]">
                  <span className="capitalize">{f.factor} (w={f.weight})</span>
                  <span className="font-bold text-[#164E52]">+{f.contribution_points} pts</span>
                </div>
              ))}
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}
