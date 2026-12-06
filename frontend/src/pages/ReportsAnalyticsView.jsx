import { useCallback, useEffect, useState } from "react";
import { BarChart3, Download, Printer } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ErrorBanner, LoadingState, Panel, RiskBadge, SimulatedBanner } from "../components/ui";
import { api } from "../services/api";

export default function ReportsAnalyticsView() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [dash, leaks, preds, carbon, maint] = await Promise.all([
        api.dashboard(90),
        api.leakDetection(),
        api.predictions(),
        api.carbon(),
        api.maintenance(),
      ]);
      setData({ dash, leaks, preds, carbon, maint });
    } catch (err) {
      setError(err.message || "Failed to load reports and analytics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function exportCsv() {
    if (!data) return;
    const headers = [
      "Zone",
      "Supply_m3_day",
      "Recent_Inlet_m3",
      "Recent_Outlet_m3",
      "Anomaly_Rate_Pct",
      "Peak_Forecast_m3",
      "Shortage_Expected",
      "Maintenance_Score",
      "Data_Source",
    ];
    const predMap = Object.fromEntries(data.preds.zones.map((p) => [p.zone_id, p]));
    const maintMap = Object.fromEntries(data.maint.priorities.map((m) => [m.zone_id, m]));
    const rows = data.leaks.zones.map((l) => {
      const p = predMap[l.zone_id] || {};
      const m = maintMap[l.zone_id] || {};
      return [
        l.zone_name,
        p.supply_m3_day ?? "",
        l.recent_inlet_m3,
        l.recent_outlet_m3,
        Math.round(l.anomaly_rate * 100),
        p.peak_demand_m3 ?? "",
        p.shortage_expected ?? "",
        m.maintenance_priority_score ?? "",
        "SIMULATED_DEMO",
      ];
    });
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "aquanex-analytics-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading && !data) return <LoadingState label="Compiling 90-day analytics & zone comparisons..." />;
  if (error && !data) return <ErrorBanner message={error} onRetry={load} />;
  if (!data) return null;

  const predMap = Object.fromEntries(data.preds.zones.map((p) => [p.zone_id, p]));
  const zoneComparison = data.leaks.zones.map((l) => ({
    name: l.zone_name,
    inlet: l.recent_inlet_m3,
    outlet: l.recent_outlet_m3,
    forecastPeak: predMap[l.zone_id]?.peak_demand_m3 || 0,
  }));

  const tooltipStyle = {
    backgroundColor: "#171D22",
    borderColor: "#2C383D",
    color: "#FFFFFF",
    borderRadius: "12px",
    fontSize: "12px",
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SimulatedBanner text="REPORTS & ANALYTICS: Exported figures are derived from deterministic simulated zone readings and backend SQLite logs." />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#B5F36D] px-4 py-2 text-xs font-bold text-[#171D22] hover:bg-[#A4E85A] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV Report
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9EFEC] bg-white px-4 py-2 text-xs font-semibold text-[#171D22] hover:bg-[#EAF7F5] cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print Report
          </button>
        </div>
      </div>

      {/* Water-Saving Estimates */}
      <div className="grid gap-4 sm:grid-cols-3">
        {data.carbon.scenarios.map((sc) => (
          <Panel key={sc.scenario} highlight={sc.loss_reduction_pct === 25} className="p-4">
            <div className="text-xs font-semibold text-[#46534E]">{sc.scenario}</div>
            <div className="mt-2 font-display text-2xl font-bold text-[#171D22]">
              {sc.potential_water_saved_m3_year.toLocaleString()} <span className="text-xs font-normal text-[#64716C]">m³/yr saved</span>
            </div>
            <div className="mt-1 text-xs text-[#164E52]">
              Est. CO₂e avoided: {sc.potential_co2_avoided_kg_year.toLocaleString()} kg/yr
            </div>
          </Panel>
        ))}
      </div>

      {/* Trends & Zone Comparison Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel>
          <h2 className="font-display text-base font-bold text-[#171D22] flex items-center gap-2 mb-1">
            <BarChart3 className="h-4 w-4 text-[#164E52]" aria-hidden="true" />
            90-Day Water Consumption &amp; Loss Trend
          </h2>
          <p className="text-xs text-[#64716C] mb-4">Historical simulated demand vs unbilled loss (m³/day)</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.dash.timeseries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E9EFEC" />
                <XAxis dataKey="date" tick={{ fill: "#64716C", fontSize: 10 }} minTickGap={24} />
                <YAxis tick={{ fill: "#64716C", fontSize: 10 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="consumption_m3" name="Consumption (m³)" stroke="#164E52" strokeWidth={2.2} dot={false} />
                <Line type="monotone" dataKey="loss_m3" name="Water Loss (m³)" stroke="#92400E" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel>
          <h2 className="font-display text-base font-bold text-[#171D22] mb-1">Zone-Wise Inlet, Outlet &amp; Forecast Peak</h2>
          <p className="text-xs text-[#64716C] mb-4">Cross-zone comparison (m³/day, simulated)</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={zoneComparison}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E9EFEC" />
                <XAxis dataKey="name" tick={{ fill: "#64716C", fontSize: 10 }} />
                <YAxis tick={{ fill: "#64716C", fontSize: 10 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="inlet" name="Inlet (m³)" fill="#164E52" radius={[6, 6, 0, 0]} />
                <Bar dataKey="outlet" name="Outlet (m³)" fill="#B5F36D" radius={[6, 6, 0, 0]} />
                <Bar dataKey="forecastPeak" name="Peak Forecast (m³)" fill="#171D22" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      {/* Leakage & Maintenance Summary Table */}
      <Panel>
        <h3 className="font-display text-base font-bold text-[#171D22] mb-3">
          Leakage Detection, Forecast &amp; Maintenance Summary
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E9EFEC] text-[#46534E]">
                <th scope="col" className="py-2 pr-3">Zone</th>
                <th scope="col" className="py-2 pr-3">Leak Anomaly Rate</th>
                <th scope="col" className="py-2 pr-3">Flagged Dates</th>
                <th scope="col" className="py-2 pr-3">Holdout MAPE</th>
                <th scope="col" className="py-2 pr-3">Shortage Risk</th>
                <th scope="col" className="py-2">Maintenance Band</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9EFEC]">
              {data.leaks.zones.map((l) => {
                const p = predMap[l.zone_id];
                const m = data.maint.priorities.find((x) => x.zone_id === l.zone_id);
                return (
                  <tr key={l.zone_id}>
                    <th scope="row" className="py-2.5 pr-3 font-semibold text-[#171D22]">{l.zone_name}</th>
                    <td className="py-2.5 pr-3">{Math.round(l.anomaly_rate * 100)}%</td>
                    <td className="py-2.5 pr-3 text-[#46534E]">{l.anomaly_dates?.length ? l.anomaly_dates.join(", ") : "None"}</td>
                    <td className="py-2.5 pr-3">{p ? `${p.model_metrics.mape_pct}%` : "—"}</td>
                    <td className="py-2.5 pr-3">
                      <RiskBadge level={p?.shortage_expected ? "shortage" : "surplus"} label={p?.shortage_expected ? "Expected" : "Normal"} />
                    </td>
                    <td className="py-2.5">
                      {m ? <RiskBadge level={m.priority_band} label={`${m.maintenance_priority_score} (${m.priority_band})`} /> : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
