import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, GitCompare, ShieldCheck } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ErrorBanner, LoadingState, Panel, RiskBadge, SimulatedBanner } from "../components/ui";
import { api } from "../services/api";

const TIERS = ["essential", "vulnerable", "standard"];

export default function OptimizerView() {
  const [data, setData] = useState(null);
  const [supply, setSupply] = useState(41000);
  const [priorities, setPriorities] = useState({});
  const [selectedScenarioId, setSelectedScenarioId] = useState("priority_first");
  const [approvedLog, setApprovedLog] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.optimizer();
      setData(res);
      setSupply(Math.round(res.total_supply_m3));
      const pMap = {};
      res.scenarios?.[0]?.allocations?.forEach((a) => {
        pMap[a.zone_id] = a.priority_tier;
      });
      setPriorities(pMap);
    } catch (err) {
      setError(err.message || "Failed to load allocation optimizer.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  async function runRecommend(nextSupply = supply, nextPriorities = priorities) {
    setError("");
    setApprovedLog("");
    try {
      setData(
        await api.recommendAllocations({
          total_supply_m3: Number(nextSupply),
          zone_priorities: nextPriorities,
        })
      );
    } catch (err) {
      setError(err.message || "Failed to compute allocation scenarios.");
    }
  }

  if (loading && !data) return <LoadingState label="Computing zone allocation scenarios..." />;
  if (!data) return <ErrorBanner message={error} onRetry={loadInitial} />;

  const activeScenario = data.scenarios.find((s) => s.id === selectedScenarioId) || data.scenarios[0];

  return (
    <div className="space-y-6">
      <SimulatedBanner text={data.safety_notice} />
      {error && <ErrorBanner message={error} />}

      <div className="grid gap-6 lg:grid-cols-12">
        <Panel className="lg:col-span-4 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#171D22] flex items-center gap-2">
            <GitCompare className="h-5 w-5 text-[#164E52]" aria-hidden="true" />
            AQUA Optimizer Controls
          </h2>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="opt-sup" className="font-semibold text-[#171D22]">Available Water (m³/day)</label>
              <span className="font-bold text-[#164E52]">{supply.toLocaleString()}</span>
            </div>
            <input
              id="opt-sup"
              type="range"
              min="15000"
              max="55000"
              step="500"
              value={supply}
              onChange={(e) => setSupply(Number(e.target.value))}
              className="w-full accent-[#164E52]"
            />
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#171D22]">Zone Priority Tiers</div>
            {Object.keys(priorities).map((zid) => (
              <div key={zid} className="flex items-center justify-between gap-2 text-xs">
                <span className="capitalize font-medium text-[#46534E]">{zid}</span>
                <select
                  aria-label={`Priority tier for ${zid}`}
                  value={priorities[zid]}
                  onChange={(e) => setPriorities({ ...priorities, [zid]: e.target.value })}
                  className="rounded-lg border border-[#E9EFEC] bg-[#F5F7F6] px-2.5 py-1 text-xs text-[#171D22]"
                >
                  {TIERS.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => runRecommend()}
            className="w-full rounded-xl bg-[#B5F36D] px-4 py-2.5 text-xs font-bold text-[#171D22] hover:bg-[#A4E85A] cursor-pointer"
          >
            Generate Recommendations
          </button>

          <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-3 text-xs space-y-1 text-[#46534E]">
            <div>Total Supply: <strong className="text-[#171D22]">{data.total_supply_m3.toLocaleString()} m³</strong></div>
            <div>Estimated Demand: <strong className="text-[#171D22]">{data.total_demand_m3.toLocaleString()} m³</strong></div>
            <div>
              System Gap:{" "}
              <strong className={data.system_balance_m3 >= 0 ? "text-[#166534]" : "text-[#991B1B]"}>
                {data.system_balance_m3 >= 0 ? `+${data.system_balance_m3}` : data.system_balance_m3} m³
              </strong>
            </div>
          </div>
        </Panel>

        <div className="lg:col-span-8 space-y-6">
          <div className="grid gap-3 sm:grid-cols-3">
            {data.scenarios.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => {
                  setSelectedScenarioId(sc.id);
                  setApprovedLog("");
                }}
                className={`text-left rounded-2xl border p-4 transition-colors cursor-pointer ${
                  selectedScenarioId === sc.id
                    ? "border-[#171D22] bg-[#B5F36D]/25"
                    : "enterprise-card hover:bg-[#EAF7F5]"
                }`}
              >
                <div className="font-display text-sm font-bold text-[#171D22]">{sc.name}</div>
                <p className="mt-1 text-[11px] text-[#46534E]">{sc.summary}</p>
                <div className="mt-2 text-xs font-semibold text-[#92400E]">
                  Unmet: {sc.total_unmet_m3.toLocaleString()} m³
                </div>
              </button>
            ))}
          </div>

          <Panel className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[#171D22]">{activeScenario.name} — Zone Allocation</h3>
              <button
                type="button"
                onClick={() =>
                  setApprovedLog(
                    `Decision logged for human operator review: '${activeScenario.name}' (${activeScenario.total_allocated_m3.toLocaleString()} m³ allocated; physical valve action remains manual).`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#BBF7D0] bg-[#DCFCE7] px-3.5 py-2 text-xs font-semibold text-[#166534] hover:bg-emerald-100 cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Approve Plan (Advisory Only)
              </button>
            </div>

            {approvedLog && (
              <div role="status" className="flex items-center gap-2 rounded-xl border border-[#BBF7D0] bg-[#DCFCE7] p-3 text-xs text-[#166534]">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{approvedLog}</span>
              </div>
            )}

            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={activeScenario.allocations}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E9EFEC" />
                  <XAxis dataKey="zone_name" tick={{ fontSize: 11, fill: "#64716C" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#64716C" }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="recommended_m3" name="Recommended (m³)" fill="#164E52" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="unmet_demand_m3" name="Unmet Demand (m³)" fill="#991B1B" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E9EFEC] text-[#46534E]">
                    <th scope="col" className="py-2 pr-3">Zone</th>
                    <th scope="col" className="py-2 pr-3">Priority</th>
                    <th scope="col" className="py-2 pr-3">Demand</th>
                    <th scope="col" className="py-2 pr-3">Recommended</th>
                    <th scope="col" className="py-2 pr-3">Unmet</th>
                    <th scope="col" className="py-2">Explanation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9EFEC]">
                  {activeScenario.allocations.map((a) => (
                    <tr key={a.zone_id}>
                      <th scope="row" className="py-2 pr-3 font-semibold text-[#171D22]">{a.zone_name}</th>
                      <td className="py-2 pr-3"><RiskBadge level={a.priority_tier === "essential" ? "high" : a.priority_tier === "vulnerable" ? "medium" : "low"} label={a.priority_tier} /></td>
                      <td className="py-2 pr-3 text-[#46534E]">{a.demand_m3}</td>
                      <td className="py-2 pr-3 font-bold text-[#164E52]">{a.recommended_m3}</td>
                      <td className="py-2 pr-3 font-semibold text-[#92400E]">{a.unmet_demand_m3}</td>
                      <td className="py-2 text-[#46534E]">{a.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
