import { useCallback, useEffect, useState } from "react";
import { Play, TrendingUp } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ErrorBanner, LoadingState, Panel, RiskBadge, SimulatedBanner } from "../components/ui";
import { api } from "../services/api";

export default function AquaPredictView() {
  const [zones, setZones] = useState([]);
  const [selectedId, setSelectedId] = useState("whitefield");
  const [horizon, setHorizon] = useState(7);
  const [forecastData, setForecastData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.predictions();
      setZones(res.zones || []);
      const found = res.zones?.find((z) => z.zone_id === selectedId) || res.zones?.[0];
      if (found) {
        setSelectedId(found.zone_id);
        setForecastData(found);
      }
    } catch (err) {
      setError(err.message || "Failed to load predictions.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function generateForecast() {
    setRunning(true);
    setError("");
    try {
      setForecastData(await api.forecast({ zone_id: selectedId, horizon: Number(horizon) }));
    } catch (err) {
      setError(err.message || "Failed to generate forecast.");
    } finally {
      setRunning(false);
    }
  }

  if (loading && !zones.length) return <LoadingState label="Loading AquaPredict AI demand forecasts..." />;

  const chartSeries = forecastData
    ? [
        ...(forecastData.history || []).map((h) => ({
          date: h.date,
          actual_demand_m3: h.actual_demand_m3,
          supply_m3: h.supply_m3,
        })),
        ...(forecastData.forecast || []).map((f) => ({
          date: f.date,
          predicted_demand_m3: f.predicted_demand_m3,
          supply_m3: f.supply_m3,
        })),
      ]
    : [];

  const maxDeficit = forecastData?.forecast?.reduce((acc, r) => Math.max(acc, r.deficit_m3), 0) || 0;
  const tooltipStyle = {
    backgroundColor: "#171D22",
    borderColor: "#2C383D",
    color: "#FFFFFF",
    borderRadius: "12px",
    fontSize: "12px",
  };

  return (
    <div className="space-y-6">
      <SimulatedBanner text="DEMONSTRATION FORECASTS: Regression model trained on deterministic simulated readings; metrics evaluated on a held-out 14-day simulated split." />
      {error && <ErrorBanner message={error} onRetry={loadAll} />}

      <Panel className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#171D22] flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-[#164E52]" aria-hidden="true" />
              AquaPredict AI — Water Demand &amp; Shortage Prediction
            </h2>
            <p className="mt-1 text-xs text-[#46534E]">
              Scikit-learn LinearRegression (trend + day-of-week) compared against a naive same-weekday baseline.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="pred-zone" className="block text-[11px] font-semibold text-[#46534E] mb-1">Zone</label>
              <select
                id="pred-zone"
                value={selectedId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedId(id);
                  const found = zones.find((z) => z.zone_id === id);
                  if (found) setForecastData(found);
                }}
                className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] px-3 py-2 text-xs font-semibold text-[#171D22]"
              >
                {zones.map((z) => (
                  <option key={z.zone_id} value={z.zone_id}>{z.zone_name}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="pred-horizon" className="block text-[11px] font-semibold text-[#46534E] mb-1">
                Forecast Range: {horizon} days
              </label>
              <input
                id="pred-horizon"
                type="range"
                min="3"
                max="30"
                value={horizon}
                onChange={(e) => setHorizon(Number(e.target.value))}
                className="accent-[#164E52]"
              />
            </div>

            <button
              type="button"
              onClick={generateForecast}
              disabled={running}
              className="inline-flex items-center gap-2 rounded-xl bg-[#B5F36D] px-4 py-2 text-xs font-bold text-[#171D22] hover:bg-[#A4E85A] disabled:opacity-60 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              {running ? "Forecasting..." : "Generate AI Forecast"}
            </button>
          </div>
        </div>

        {forecastData && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-3.5">
                <div className="text-[11px] text-[#64716C]">Available Daily Supply</div>
                <div className="mt-1 font-display text-xl font-bold text-[#171D22]">{forecastData.supply_m3_day.toLocaleString()} m³</div>
              </div>
              <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-3.5">
                <div className="text-[11px] text-[#64716C]">Peak Predicted Demand</div>
                <div className="mt-1 font-display text-xl font-bold text-[#171D22]">{forecastData.peak_demand_m3.toLocaleString()} m³</div>
                <div className="text-[11px] text-[#46534E]">Ratio: {forecastData.peak_demand_to_supply_ratio}x supply</div>
              </div>
              <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-3.5">
                <div className="text-[11px] text-[#64716C]">Max Daily Deficit</div>
                <div className="mt-1 font-display text-xl font-bold text-[#92400E]">{maxDeficit.toLocaleString()} m³</div>
              </div>
              <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-3.5">
                <div className="text-[11px] text-[#64716C]">Shortage Risk</div>
                <div className="mt-1.5">
                  <RiskBadge
                    level={forecastData.shortage_expected ? "shortage" : "surplus"}
                    label={forecastData.shortage_expected ? "Shortage Expected" : "Supply Sufficient"}
                  />
                </div>
              </div>
            </div>

            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E9EFEC" />
                  <XAxis dataKey="date" tick={{ fill: "#64716C", fontSize: 11 }} minTickGap={16} />
                  <YAxis tick={{ fill: "#64716C", fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <ReferenceLine
                    y={forecastData.supply_m3_day}
                    stroke="#166534"
                    strokeDasharray="5 5"
                    label={{ value: "Supply Limit", fill: "#166534", fontSize: 11 }}
                  />
                  <Line type="monotone" dataKey="actual_demand_m3" name="Historical Demand (m³)" stroke="#164E52" strokeWidth={2.2} dot={false} />
                  <Line type="monotone" dataKey="predicted_demand_m3" name="Predicted Demand (m³)" stroke="#171D22" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#164E52]">
                  Held-Out {forecastData.holdout_days}-Day Validation Metrics
                </h3>
                <p className="mt-1 text-[11px] text-[#64716C]">{forecastData.metrics_note}</p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-xl bg-[#171D22] p-2.5 text-white">
                    <div className="text-[#90A09A]">MAE</div>
                    <div className="font-bold text-[#B5F36D]">{forecastData.model_metrics.mae_m3} m³</div>
                  </div>
                  <div className="rounded-xl bg-[#171D22] p-2.5 text-white">
                    <div className="text-[#90A09A]">RMSE</div>
                    <div className="font-bold text-[#B5F36D]">{forecastData.model_metrics.rmse_m3} m³</div>
                  </div>
                  <div className="rounded-xl bg-[#171D22] p-2.5 text-white">
                    <div className="text-[#90A09A]">MAPE</div>
                    <div className="font-bold text-[#B5F36D]">{forecastData.model_metrics.mape_pct}%</div>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#E9EFEC] bg-[#EAF7F5] p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#164E52]">
                  Naive Same-Weekday Baseline Comparison
                </h3>
                <p className="mt-1 text-[11px] text-[#46534E]">{forecastData.model}</p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-xl bg-white border border-[#E9EFEC] p-2.5">
                    <div className="text-[#64716C]">MAE</div>
                    <div className="font-bold text-[#171D22]">{forecastData.naive_baseline_metrics.mae_m3} m³</div>
                  </div>
                  <div className="rounded-xl bg-white border border-[#E9EFEC] p-2.5">
                    <div className="text-[#64716C]">RMSE</div>
                    <div className="font-bold text-[#171D22]">{forecastData.naive_baseline_metrics.rmse_m3} m³</div>
                  </div>
                  <div className="rounded-xl bg-white border border-[#E9EFEC] p-2.5">
                    <div className="text-[#64716C]">MAPE</div>
                    <div className="font-bold text-[#171D22]">{forecastData.naive_baseline_metrics.mape_pct}%</div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </Panel>

      <Panel>
        <h3 className="font-display text-base font-bold text-[#171D22] mb-3">Zone-Wise 7-Day Shortage Forecast Summary</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {zones.map((z) => (
            <button
              key={z.zone_id}
              type="button"
              onClick={() => {
                setSelectedId(z.zone_id);
                setForecastData(z);
              }}
              className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                selectedId === z.zone_id
                  ? "border-[#171D22] bg-[#B5F36D]/25"
                  : "border-[#E9EFEC] bg-[#F5F7F6] hover:bg-[#EAF7F5]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-[#171D22]">{z.zone_name}</span>
                <RiskBadge level={z.shortage_expected ? "shortage" : "surplus"} label={z.shortage_expected ? "Shortage" : "OK"} />
              </div>
              <div className="mt-2 text-xs text-[#46534E]">
                Peak: <strong className="text-[#171D22]">{z.peak_demand_m3}</strong> m³ vs Supply <strong className="text-[#171D22]">{z.supply_m3_day}</strong> m³
              </div>
              <div className="mt-1 text-[11px] text-[#64716C]">Holdout MAPE: {z.model_metrics.mape_pct}%</div>
            </button>
          ))}
        </div>
      </Panel>
    </div>
  );
}
