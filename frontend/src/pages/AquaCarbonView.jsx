import { useCallback, useEffect, useState } from "react";
import { Leaf } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ErrorBanner, LoadingState, Panel, SimulatedBanner } from "../components/ui";
import { api } from "../services/api";

export default function AquaCarbonView() {
  const [energyFactor, setEnergyFactor] = useState(0.45);
  const [co2Factor, setCo2Factor] = useState(0.71);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (eF = energyFactor, cF = co2Factor) => {
    setLoading(true);
    setError("");
    try {
      setData(await api.computeCarbon({ energy_kwh_per_m3: Number(eF), co2_kg_per_kwh: Number(cF) }));
    } catch (err) {
      setError(err.message || "Failed to compute carbon estimates.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(0.45, 0.71);
  }, [load]);

  if (loading && !data) return <LoadingState label="Computing water-loss energy & carbon estimates..." />;
  if (error && !data) return <ErrorBanner message={error} onRetry={() => load()} />;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <SimulatedBanner text={data.disclaimer} />
      {error && <ErrorBanner message={error} />}

      <div className="grid gap-4 sm:grid-cols-3">
        <Panel className="p-4">
          <div className="text-xs text-[#64716C]">Estimated Daily Water Loss</div>
          <div className="mt-1 font-display text-2xl font-bold text-[#92400E]">{data.current_daily_loss_m3.toLocaleString()} m³/d</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-[#64716C]">Annualized Loss Volume (Est.)</div>
          <div className="mt-1 font-display text-2xl font-bold text-[#171D22]">{data.estimated_annual_loss_m3.toLocaleString()} m³/yr</div>
        </Panel>
        <Panel highlight className="p-4">
          <div className="text-xs text-[#46534E]">Potential Avoided CO₂e (50% Loss Cut)</div>
          <div className="mt-1 font-display text-2xl font-bold text-[#166534]">
            {data.scenarios[2].potential_co2_avoided_kg_year.toLocaleString()} kg/yr
          </div>
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Panel className="lg:col-span-4 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#171D22] flex items-center gap-2">
            <Leaf className="h-5 w-5 text-[#166534]" aria-hidden="true" />
            Configurable Assumptions
          </h2>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="cb-en" className="text-[#171D22] font-medium">Pumping Energy (kWh / m³)</label>
              <span className="font-bold text-[#164E52]">{energyFactor}</span>
            </div>
            <input id="cb-en" type="range" min="0.15" max="1.20" step="0.05" value={energyFactor} onChange={(e) => setEnergyFactor(Number(e.target.value))} className="w-full accent-[#164E52]" />
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="cb-co2" className="text-[#171D22] font-medium">Grid Emission Factor (kg CO₂e / kWh)</label>
              <span className="font-bold text-[#164E52]">{co2Factor}</span>
            </div>
            <input id="cb-co2" type="range" min="0.10" max="1.20" step="0.02" value={co2Factor} onChange={(e) => setCo2Factor(Number(e.target.value))} className="w-full accent-[#164E52]" />
          </div>
          <button
            type="button"
            onClick={() => load(energyFactor, co2Factor)}
            className="w-full rounded-xl bg-[#B5F36D] px-4 py-2 text-xs font-bold text-[#171D22] hover:bg-[#A4E85A] cursor-pointer"
          >
            Recalculate Estimates
          </button>
          <div className="text-[11px] text-[#64716C]">
            Assumptions: {data.assumptions.energy_kwh_per_m3} kWh/m³ × {data.assumptions.co2_kg_per_kwh} kg CO₂e/kWh × {data.assumptions.annualization_days} days/year.
          </div>
        </Panel>

        <Panel className="lg:col-span-8 space-y-4">
          <h3 className="font-display text-base font-bold text-[#171D22]">Conservation &amp; Emission Scenario Estimates</h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.scenarios}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E9EFEC" />
                <XAxis dataKey="scenario" tick={{ fontSize: 10, fill: "#64716C" }} />
                <YAxis tick={{ fontSize: 10, fill: "#64716C" }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="estimated_loss_co2_kg_year" name="Est. Loss CO₂e (kg/yr)" fill="#92400E" radius={[6, 6, 0, 0]} />
                <Bar dataKey="potential_co2_avoided_kg_year" name="Potential Avoided CO₂e (kg/yr)" fill="#B5F36D" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>
    </div>
  );
}
