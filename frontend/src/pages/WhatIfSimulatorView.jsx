import { useCallback, useEffect, useState } from "react";
import { Play, RotateCcw, Sliders } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ErrorBanner, Panel, RiskBadge, SimulatedBanner } from "../components/ui";
import { api } from "../services/api";

const DEFAULTS = {
  supply_m3: 12000,
  demand_m3: 10500,
  pipeline_efficiency_pct: 92,
  loss_percent: 14,
  storage_capacity_m3: 1500,
  demand_growth_pct: 5,
};

export default function WhatIfSimulatorView() {
  const [inputs, setInputs] = useState(DEFAULTS);
  const [data, setData] = useState(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  const runSimulation = useCallback(async (payload = inputs) => {
    setRunning(true);
    setError("");
    try {
      setData(await api.simulateScenarios(payload));
    } catch (err) {
      setError(err.message || "Simulation failed.");
    } finally {
      setRunning(false);
    }
  }, []);

  useEffect(() => {
    runSimulation(DEFAULTS);
  }, [runSimulation]);

  const setField = (k, v) => {
    const next = { ...inputs, [k]: Number(v) };
    setInputs(next);
  };

  const custom = data?.custom;
  const comparisons = data?.comparisons || [];
  const tooltipStyle = {
    backgroundColor: "#171D22",
    borderColor: "#2C383D",
    color: "#FFFFFF",
    borderRadius: "12px",
    fontSize: "12px",
  };

  return (
    <div className="space-y-6">
      <SimulatedBanner text="SCENARIO ESTIMATES ONLY: Outputs reflect hypothetical user-adjusted parameters, not live operational instructions." />
      {error && <ErrorBanner message={error} />}

      <div className="grid gap-6 lg:grid-cols-12">
        <Panel className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#171D22] flex items-center gap-2">
            <Sliders className="h-5 w-5 text-[#164E52]" aria-hidden="true" />
            What-if Simulation Controls
          </h2>

          {[
            { key: "supply_m3", label: "Water Supply (m³/day)", min: 2000, max: 35000, step: 250 },
            { key: "demand_m3", label: "Water Demand (m³/day)", min: 2000, max: 35000, step: 250 },
            { key: "pipeline_efficiency_pct", label: "Pipeline Availability / Efficiency (%)", min: 50, max: 100, step: 1 },
            { key: "loss_percent", label: "Estimated Leakage (%)", min: 0, max: 45, step: 1 },
            { key: "storage_capacity_m3", label: "Storage Capacity Buffer (m³)", min: 0, max: 10000, step: 250 },
            { key: "demand_growth_pct", label: "Demand Growth (%)", min: -20, max: 50, step: 1 },
          ].map(({ key, label, min, max, step }) => (
            <div key={key}>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor={`adv-${key}`} className="font-medium text-[#171D22]">{label}</label>
                <span className="font-bold text-[#164E52]">{inputs[key].toLocaleString()}</span>
              </div>
              <input
                id={`adv-${key}`}
                type="range"
                min={min}
                max={max}
                step={step}
                value={inputs[key]}
                onChange={(e) => setField(key, e.target.value)}
                className="w-full accent-[#164E52]"
              />
            </div>
          ))}

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => runSimulation(inputs)}
              disabled={running}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#B5F36D] px-4 py-2.5 text-xs font-bold text-[#171D22] hover:bg-[#A4E85A] cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              {running ? "Running..." : "Run Simulation"}
            </button>
            <button
              type="button"
              onClick={() => {
                setInputs(DEFAULTS);
                runSimulation(DEFAULTS);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] px-4 py-2.5 text-xs font-semibold text-[#171D22] hover:bg-[#EAF7F5] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>

          {data?.formula && (
            <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-3 text-[11px] font-mono text-[#46534E]">
              Assumptions: {data.formula}
            </div>
          )}
        </Panel>

        <div className="lg:col-span-7 space-y-6">
          {custom && (
            <Panel className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[#171D22]">Scenario Impact Summary</h3>
                <RiskBadge level={custom.shortage_risk} label={`Shortage Risk: ${custom.shortage_risk}`} />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-3">
                  <div className="text-[11px] text-[#64716C]">Water Availability</div>
                  <div className="font-display text-lg font-bold text-[#171D22]">{custom.water_available_m3.toLocaleString()} m³</div>
                </div>
                <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-3">
                  <div className="text-[11px] text-[#64716C]">Distribution Balance</div>
                  <div className={`font-display text-lg font-bold ${custom.supply_demand_gap_m3 >= 0 ? "text-[#166534]" : "text-[#991B1B]"}`}>
                    {custom.supply_demand_gap_m3 >= 0 ? `+${custom.supply_demand_gap_m3}` : custom.supply_demand_gap_m3} m³
                  </div>
                </div>
                <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-3">
                  <div className="text-[11px] text-[#64716C]">Efficiency / Loss</div>
                  <div className="font-display text-lg font-bold text-[#171D22]">
                    {custom.distribution_efficiency_pct}% <span className="text-xs text-[#92400E]">(-{custom.estimated_loss_m3} m³)</span>
                  </div>
                </div>
              </div>
            </Panel>
          )}

          <Panel>
            <h3 className="font-display text-base font-bold text-[#171D22] mb-1">Before / After Reference Comparison (A / B / C / D)</h3>
            <p className="text-xs text-[#64716C] mb-4">
              Normal supply vs Increased demand vs Reduced supply vs Improved pipeline efficiency
            </p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisons}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E9EFEC" />
                  <XAxis dataKey="scenario" tick={{ fill: "#64716C", fontSize: 10 }} />
                  <YAxis tick={{ fill: "#64716C", fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="water_available_m3" name="Available (m³)" fill="#164E52" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="adjusted_demand_m3" name="Demand (m³)" fill="#B5F36D" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="estimated_loss_m3" name="Loss (m³)" fill="#92400E" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
