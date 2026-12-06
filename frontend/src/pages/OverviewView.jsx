import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertOctagon,
  Bell,
  CheckCircle2,
  Download,
  Droplets,
  Leaf,
  MapPin,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ErrorBanner, LoadingState, Panel, RiskBadge, SimulatedBanner } from "../components/ui";
import { api } from "../services/api";

const RISK_COLORS = {
  low: "#166534",
  medium: "#92400E",
  high: "#991B1B",
};

function MiniSparkline({ points, color }) {
  if (!points?.length) return null;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const coords = points
    .map((p, i) => {
      const x = (i / Math.max(1, points.length - 1)) * 72;
      const y = 20 - ((p - min) / span) * 16;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg width="74" height="24" viewBox="0 0 74 24" className="shrink-0" aria-hidden="true">
      <polyline fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={coords} />
    </svg>
  );
}

export default function OverviewView({ onNavigate, session }) {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [preds, setPreds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [dashRes, predRes] = await Promise.all([api.dashboard(days), api.predictions()]);
      setData(dashRes);
      setPreds(predRes.zones || []);
    } catch (err) {
      setError(err.message || "Failed to load overview dashboard.");
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    load();
  }, [load]);

  function exportCsvReport() {
    if (!data) return;
    const headers = ["Zone", "Population", "Supply_m3_day", "Leak_Severity", "Leak_Suspected", "Shortage_Expected", "Risk_Score", "Risk_Level", "Data_Source"];
    const rows = data.zones.map((z) => [
      z.name,
      z.population,
      z.supply_m3_day,
      z.leak_severity,
      z.leak_suspected,
      z.shortage_expected,
      z.risk_score,
      z.risk_level,
      z.data_source,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `aquanex-overview-${days}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading && !data) return <LoadingState label="Loading AQUANEX AI command overview..." />;
  if (error && !data) return <ErrorBanner message={error} onRetry={load} />;
  if (!data) return null;

  const m = data.metrics;
  const tailSeries = data.timeseries.slice(-10);
  const latestDate = data.timeseries[data.timeseries.length - 1]?.date || "2026-12-04";
  const waterSavedEst = Math.round(m.estimated_loss_m3_day * 0.25 * 10) / 10;

  const kpis = [
    {
      label: "Total Water Consumption",
      value: m.water_consumption_m3_day.toLocaleString(),
      unit: "m³/day",
      desc: "Latest daily outlet flow across zones",
      icon: Droplets,
      color: "#164E52",
      spark: tailSeries.map((t) => t.consumption_m3),
    },
    {
      label: "Water Saved",
      value: waterSavedEst.toLocaleString(),
      unit: "m³/day (est.)",
      desc: "Projected 25% loss-reduction target",
      icon: Leaf,
      color: "#166534",
      spark: tailSeries.map((t) => t.loss_m3 * 0.25),
      limeAccent: true,
    },
    {
      label: "Active Monitoring Zones",
      value: m.total_zones,
      unit: "Zones",
      desc: "Simulated municipal telemetry nodes",
      icon: MapPin,
      color: "#164E52",
      spark: data.zones.map((z) => z.supply_m3_day),
    },
    {
      label: "Detected Anomalies",
      value: m.leakage_alerts,
      unit: "ML flags",
      desc: "Isolation Forest leak/watch alerts",
      icon: Activity,
      color: "#991B1B",
      spark: data.zones.map((z) => z.risk_score),
    },
    {
      label: "Predicted Shortage Risk",
      value: m.predicted_shortage_zones,
      unit: "Zones (7d)",
      desc: "AquaPredict regression deficit flags",
      icon: AlertOctagon,
      color: "#92400E",
      spark: preds.map((p) => p.peak_demand_to_supply_ratio * 100),
    },
    {
      label: "System Health",
      value: data.system_status.api === "operational" ? "Online" : "Degraded",
      unit: `ML: ${data.system_status.ml_models}`,
      desc: "FastAPI & Scikit-learn pipelines",
      icon: CheckCircle2,
      color: "#166534",
      spark: [98, 99, 100, 100, 100],
    },
  ];

  const riskDonut = [
    { name: "High Risk", value: data.zones.filter((z) => z.risk_level === "high").length, color: "#991B1B" },
    { name: "Medium Risk", value: data.zones.filter((z) => z.risk_level === "medium").length, color: "#92400E" },
    { name: "Low Risk", value: data.zones.filter((z) => z.risk_level === "low").length, color: "#166534" },
  ].filter((d) => d.value > 0);

  const forecastCompare = preds.map((p) => ({
    name: p.zone_name,
    supply: p.supply_m3_day,
    peakDemand: p.peak_demand_m3,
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
      {/* Top Welcome Section */}
      <Panel className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#171D22]">
            Good morning, {session?.name || "Administrator"}
          </h2>
          <p className="mt-1 text-sm text-[#46534E]">
            Monitor water distribution, detect anomalies and make smarter decisions with AQUANEX AI.
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CBEAE5] bg-[#EAF7F5] px-3 py-1 font-semibold text-[#164E52]">
              <span className="h-2 w-2 rounded-full bg-[#B5F36D] ring-1 ring-[#164E52]" aria-hidden="true" />
              Demo Simulation ({data.data_source})
            </span>
            <span className="text-[#64716C]">Last reading date: {latestDate}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="date-range-select" className="text-xs font-semibold text-[#46534E]">Window:</label>
          <select
            id="date-range-select"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] px-3 py-2 text-xs font-semibold text-[#171D22]"
          >
            <option value={14}>Last 14 Days</option>
            <option value={30}>Last 30 Days</option>
            <option value={90}>Last 90 Days</option>
            <option value={180}>Last 180 Days</option>
          </select>
          <button
            type="button"
            onClick={exportCsvReport}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9EFEC] bg-white px-3.5 py-2 text-xs font-semibold text-[#171D22] hover:bg-[#EAF7F5] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#B5F36D] px-4 py-2 text-xs font-bold text-[#171D22] hover:bg-[#A4E85A] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </Panel>

      <SimulatedBanner />
      {error && <ErrorBanner message={error} onRetry={load} />}

      {/* 6 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {kpis.map(({ label, value, unit, desc, icon: Icon, color, spark, limeAccent }) => (
          <Panel key={label} highlight={limeAccent} className="p-4 flex flex-col justify-between gap-2">
            <div className="flex items-start justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#46534E] leading-snug">{label}</span>
              <span className={`rounded-lg p-1.5 ${limeAccent ? "bg-[#B5F36D] text-[#171D22]" : "bg-[#EAF7F5] text-[#164E52]"}`}>
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </div>
            <div className="flex items-end justify-between gap-2">
              <div>
                <div className="font-display text-2xl font-bold text-[#171D22] leading-none">{value}</div>
                <div className="mt-1 text-[11px] font-semibold text-[#164E52]">{unit}</div>
              </div>
              <MiniSparkline points={spark} color={color} />
            </div>
            <p className="text-[11px] text-[#64716C]">{desc}</p>
          </Panel>
        ))}
      </div>

      {/* Charts Row 1: Consumption + Demand Forecast */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Panel className="lg:col-span-7">
          <h3 className="font-display text-base font-bold text-[#171D22]">Water Consumption &amp; Supply ({days}d)</h3>
          <p className="text-xs text-[#64716C] mb-4">Simulated daily supply capacity vs consumption across all zones (m³/day)</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.timeseries}>
                <defs>
                  <linearGradient id="supFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#164E52" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#164E52" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="conFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#B5F36D" stopOpacity={0.55} />
                    <stop offset="100%" stopColor="#B5F36D" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E9EFEC" />
                <XAxis dataKey="date" tick={{ fill: "#64716C", fontSize: 11 }} minTickGap={24} />
                <YAxis tick={{ fill: "#64716C", fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="supply_m3" name="Supply (m³)" stroke="#164E52" fill="url(#supFill)" strokeWidth={2.2} />
                <Area type="monotone" dataKey="consumption_m3" name="Consumption (m³)" stroke="#171D22" fill="url(#conFill)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="lg:col-span-5">
          <div className="flex items-center justify-between mb-1">
            <h3 className="font-display text-base font-bold text-[#171D22] flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#164E52]" aria-hidden="true" />
              Water Demand Forecast vs Supply
            </h3>
            <button type="button" onClick={() => onNavigate?.("aquapredict")} className="text-xs font-semibold text-[#164E52] hover:underline cursor-pointer">
              Details →
            </button>
          </div>
          <p className="text-xs text-[#64716C] mb-4">7-day peak demand prediction (m³/day, simulated)</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={forecastCompare}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E9EFEC" />
                <XAxis dataKey="name" tick={{ fill: "#64716C", fontSize: 10 }} />
                <YAxis tick={{ fill: "#64716C", fontSize: 10 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="supply" name="Supply (m³)" fill="#164E52" radius={[6, 6, 0, 0]} />
                <Bar dataKey="peakDemand" name="Forecast Peak (m³)" fill="#B5F36D" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      {/* Row 2: Zone Distribution Donut + Leakage Summary + Alerts & AI Insights */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Panel className="lg:col-span-4 flex flex-col justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-[#171D22]">Zone-Wise Risk Distribution</h3>
            <p className="text-xs text-[#64716C] mb-2">Prototype risk bands across {m.total_zones} zones</p>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={riskDonut} dataKey="value" nameKey="name" innerRadius={46} outerRadius={72} paddingAngle={4}>
                    {riskDonut.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            {riskDonut.map((d) => (
              <div key={d.name} className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-2">
                <div className="font-bold" style={{ color: d.color }}>{d.value}</div>
                <div className="text-[10px] text-[#46534E]">{d.name}</div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#171D22] flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#164E52]" aria-hidden="true" />
              Critical Alerts &amp; Activity
            </h3>
            <span className="rounded-full bg-[#EAF7F5] px-2.5 py-0.5 text-[11px] font-bold text-[#164E52]">
              {data.notifications.length} alerts
            </span>
          </div>
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {data.notifications.map((n) => (
              <div key={n.id} className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-3 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#171D22]">{n.title}</span>
                  <RiskBadge level={n.level === "danger" ? "critical" : "warning"} label={n.module} />
                </div>
                <p className="text-[#46534E]">{n.detail}</p>
              </div>
            ))}
          </div>
        </Panel>

        <Panel className="lg:col-span-4 space-y-3">
          <h3 className="font-display text-base font-bold text-[#171D22] flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#164E52]" aria-hidden="true" />
            AI-Generated Insights
          </h3>
          <ul className="space-y-2 text-xs">
            {(data.ai_insights || []).map((ins) => (
              <li key={ins} className="rounded-xl border border-[#E9EFEC] bg-[#EAF7F5]/65 px-3 py-2.5 text-[#171D22]">
                {ins}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2 pt-1">
            {[
              { id: "leaksense", label: "LeakSense AI" },
              { id: "aquapredict", label: "AquaPredict AI" },
              { id: "digital-twin", label: "Digital Twin" },
              { id: "simulator", label: "What-if Simulator" },
            ].map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => onNavigate?.(btn.id)}
                className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] px-3 py-1.5 text-[11px] font-semibold text-[#171D22] hover:bg-[#B5F36D] cursor-pointer transition-colors"
              >
                {btn.label} →
              </button>
            ))}
          </div>
        </Panel>
      </div>

      {/* Accessible Data Table Alternative */}
      <Panel>
        <details open>
          <summary className="font-display text-sm font-bold text-[#171D22] cursor-pointer select-none">
            Zone-Wise Distribution &amp; Leakage Alert Summary ({data.zones.length} zones)
          </summary>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <caption className="sr-only">
                Simulated daily water supply, leak status, 7-day shortage forecast, and composite risk score per zone
              </caption>
              <thead>
                <tr className="border-b border-[#E9EFEC] text-[#46534E]">
                  <th scope="col" className="py-2.5 pr-3">Zone</th>
                  <th scope="col" className="py-2.5 pr-3">Supply (m³/day)</th>
                  <th scope="col" className="py-2.5 pr-3">Leak Status</th>
                  <th scope="col" className="py-2.5 pr-3">7-Day Shortage</th>
                  <th scope="col" className="py-2.5 pr-3">Risk Score</th>
                  <th scope="col" className="py-2.5">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EFEC]">
                {data.zones.map((z) => (
                  <tr key={z.id}>
                    <th scope="row" className="py-2.5 pr-3 font-semibold text-[#171D22]">{z.name}</th>
                    <td className="py-2.5 pr-3 text-[#46534E]">{z.supply_m3_day.toLocaleString()}</td>
                    <td className="py-2.5 pr-3">
                      <RiskBadge level={z.leak_severity} label={z.leak_suspected ? "Possible Leak" : z.leak_severity} />
                    </td>
                    <td className="py-2.5 pr-3">
                      <RiskBadge level={z.shortage_expected ? "shortage" : "surplus"} label={z.shortage_expected ? "Expected" : "Sufficient"} />
                    </td>
                    <td className="py-2.5 pr-3">
                      <RiskBadge level={z.risk_level} label={`${z.risk_score} (${z.risk_level})`} />
                    </td>
                    <td className="py-2.5 text-[#64716C]">{z.data_source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </Panel>
    </div>
  );
}
