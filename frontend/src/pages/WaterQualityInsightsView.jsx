import { useCallback, useEffect, useState } from "react";
import { FlaskConical, Info } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ErrorBanner, LoadingState, Panel, RiskBadge } from "../components/ui";
import { api } from "../services/api";

export default function WaterQualityInsightsView() {
  const [data, setData] = useState(null);
  const [zones, setZones] = useState([]);
  const [form, setForm] = useState({
    zone_id: "jayanagar",
    sample_date: new Date().toISOString().slice(0, 10),
    source: "Municipal Lab Sample",
    ph: "7.2",
    turbidity_ntu: "1.8",
    tds_mg_l: "380",
    temperature_c: "24.8",
    conductivity_us_cm: "560",
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [qRes, zRes] = await Promise.all([api.qualityInsights(), api.zones()]);
      setData(qRes);
      setZones(zRes.zones || []);
    } catch (err) {
      setError(err.message || "Failed to load water quality insights.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await api.addQualityInsight({
        zone_id: form.zone_id,
        sample_date: form.sample_date,
        source: form.source,
        ph: form.ph !== "" ? Number(form.ph) : null,
        turbidity_ntu: form.turbidity_ntu !== "" ? Number(form.turbidity_ntu) : null,
        tds_mg_l: form.tds_mg_l !== "" ? Number(form.tds_mg_l) : null,
        temperature_c: form.temperature_c !== "" ? Number(form.temperature_c) : null,
        conductivity_us_cm: form.conductivity_us_cm !== "" ? Number(form.conductivity_us_cm) : null,
      });
      await load();
    } catch (err) {
      setError(err.message || "Failed to store test reading.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading && !data) return <LoadingState label="Loading water quality monitoring indicators..." />;

  const inputCls =
    "w-full rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] px-3 py-2 text-xs text-[#171D22] focus:border-[#164E52] focus:bg-white focus:outline-none";
  const chartObs = [...(data?.observations || [])].reverse();

  return (
    <div className="space-y-6">
      <div
        role="alert"
        className="flex items-start gap-2.5 rounded-2xl border border-[#FDE68A] bg-[#FEF3C7] p-4 text-xs text-[#92400E]"
      >
        <Info className="h-4 w-4 shrink-0 text-[#92400E] mt-0.5" aria-hidden="true" />
        <span>
          <strong>Informational Monitoring Only:</strong> Not a certified laboratory assessment or proof that water is safe to drink. Reference: {data?.limits?.reference_standard}.
        </span>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      <div className="grid gap-6 lg:grid-cols-12">
        <Panel className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#171D22] flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-[#164E52]" aria-hidden="true" />
            Enter Water-Test Indicators
          </h2>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="wq-zone" className="block text-[11px] font-semibold text-[#46534E] mb-1">Zone</label>
                <select id="wq-zone" value={form.zone_id} onChange={(e) => setForm({ ...form, zone_id: e.target.value })} className={inputCls}>
                  {(zones.length ? zones : [{ id: "jayanagar", name: "Jayanagar" }]).map((z) => (
                    <option key={z.id} value={z.id}>{z.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="wq-date" className="block text-[11px] font-semibold text-[#46534E] mb-1">Sample Date</label>
                <input id="wq-date" type="date" value={form.sample_date} onChange={(e) => setForm({ ...form, sample_date: e.target.value })} className={inputCls} />
              </div>
            </div>

            <div>
              <label htmlFor="wq-src" className="block text-[11px] font-semibold text-[#46534E] mb-1">Measurement Source</label>
              <input id="wq-src" type="text" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} required className={inputCls} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="wq-ph" className="block text-[11px] font-semibold text-[#46534E] mb-1">pH (6.5–8.5)</label>
                <input id="wq-ph" type="number" step="0.1" value={form.ph} onChange={(e) => setForm({ ...form, ph: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label htmlFor="wq-turb" className="block text-[11px] font-semibold text-[#46534E] mb-1">Turbidity NTU (≤5.0)</label>
                <input id="wq-turb" type="number" step="0.1" value={form.turbidity_ntu} onChange={(e) => setForm({ ...form, turbidity_ntu: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label htmlFor="wq-tds" className="block text-[11px] font-semibold text-[#46534E] mb-1">TDS mg/L (≤500)</label>
                <input id="wq-tds" type="number" step="1" value={form.tds_mg_l} onChange={(e) => setForm({ ...form, tds_mg_l: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label htmlFor="wq-temp" className="block text-[11px] font-semibold text-[#46534E] mb-1">Temperature °C (≤30)</label>
                <input id="wq-temp" type="number" step="0.1" value={form.temperature_c} onChange={(e) => setForm({ ...form, temperature_c: e.target.value })} className={inputCls} />
              </div>
              <div className="col-span-2">
                <label htmlFor="wq-cond" className="block text-[11px] font-semibold text-[#46534E] mb-1">Conductivity µS/cm (≤750)</label>
                <input id="wq-cond" type="number" step="1" value={form.conductivity_us_cm} onChange={(e) => setForm({ ...form, conductivity_us_cm: e.target.value })} className={inputCls} />
              </div>
            </div>

            <button type="submit" disabled={submitting} className="w-full rounded-xl bg-[#B5F36D] px-4 py-2.5 text-xs font-bold text-[#171D22] hover:bg-[#A4E85A] cursor-pointer">
              {submitting ? "Saving..." : "Analyze & Store Observation"}
            </button>
          </form>
        </Panel>

        <Panel className="lg:col-span-7 space-y-4">
          <h3 className="font-display text-base font-bold text-[#171D22]">Historical Water-Quality Trends</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartObs}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E9EFEC" />
                <XAxis dataKey="sample_date" tick={{ fontSize: 10, fill: "#64716C" }} />
                <YAxis tick={{ fontSize: 10, fill: "#64716C" }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="tds_mg_l" name="TDS (mg/L)" fill="#164E52" radius={[6, 6, 0, 0]} />
                <Bar dataKey="conductivity_us_cm" name="Conductivity (µS/cm)" fill="#B5F36D" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {(data?.observations || []).map((obs, idx) => (
              <div key={`${obs.zone_id}-${obs.sample_date}-${idx}`} className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-3 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold capitalize text-[#171D22]">{obs.zone_id} — {obs.sample_date}</span>
                  <RiskBadge level={obs.status === "unusual_values_flagged" ? "high" : "low"} label={obs.status.replaceAll("_", " ")} />
                </div>
                <div className="text-[#46534E]">
                  Source: {obs.source} • pH: {obs.ph ?? "—"} • Turb: {obs.turbidity_ntu ?? "—"} NTU • TDS: {obs.tds_mg_l ?? "—"} mg/L • Temp: {obs.temperature_c ?? "—"} °C
                </div>
                {obs.flags?.length > 0 && <div className="text-[#92400E] font-medium">{obs.flags.join(" ")}</div>}
                <div className="text-[#64716C]">{obs.summary}</div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
