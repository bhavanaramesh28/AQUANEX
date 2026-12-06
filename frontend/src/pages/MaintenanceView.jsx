import { useCallback, useEffect, useState } from "react";
import { Plus, Wrench } from "lucide-react";
import { EmptyState, ErrorBanner, LoadingState, Panel, RiskBadge, SimulatedBanner } from "../components/ui";
import { api } from "../services/api";

export default function MaintenanceView() {
  const [data, setData] = useState(null);
  const [form, setForm] = useState({
    zone_id: "jayanagar",
    segment_id: "pipe-jaya",
    title: "Inspect acoustic valve & joint seals",
    priority: "urgent",
    notes: "",
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await api.maintenance());
    } catch (err) {
      setError(err.message || "Failed to load maintenance center.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function addTask(e) {
    e.preventDefault();
    setError("");
    try {
      await api.createMaintenanceTask(form);
      setForm((p) => ({ ...p, title: "", notes: "" }));
      await load();
    } catch (err) {
      setError(err.message || "Failed to create maintenance task.");
    }
  }

  async function updateStatus(id, status) {
    try {
      await api.updateMaintenanceTask(id, status);
      await load();
    } catch (err) {
      setError(err.message || "Failed to update task.");
    }
  }

  if (loading && !data) return <LoadingState label="Analyzing infrastructure maintenance priorities..." />;

  const inputCls =
    "w-full rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] px-3 py-2 text-xs text-[#171D22] focus:border-[#164E52] focus:bg-white focus:outline-none";

  return (
    <div className="space-y-6">
      <SimulatedBanner text={data?.disclaimer} />
      {error && <ErrorBanner message={error} onRetry={load} />}

      <Panel>
        <h2 className="font-display text-lg font-bold text-[#171D22] flex items-center gap-2 mb-3">
          <Wrench className="h-5 w-5 text-[#164E52]" aria-hidden="true" />
          Maintenance Center — Inspection Priorities
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E9EFEC] text-[#46534E]">
                <th scope="col" className="py-2 pr-3">Zone / Segment</th>
                <th scope="col" className="py-2 pr-3">Pipe Age</th>
                <th scope="col" className="py-2 pr-3">Anomaly Rate</th>
                <th scope="col" className="py-2 pr-3">Pressure Drop</th>
                <th scope="col" className="py-2 pr-3">Reports</th>
                <th scope="col" className="py-2 pr-3">Priority</th>
                <th scope="col" className="py-2">Recommendation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9EFEC]">
              {(data?.priorities || []).map((p) => (
                <tr key={p.segment_id}>
                  <th scope="row" className="py-2.5 pr-3 font-semibold text-[#171D22]">{p.zone_name} ({p.segment_id})</th>
                  <td className="py-2.5 pr-3 text-[#46534E]">{p.infrastructure_age_years} yrs ({p.install_year})</td>
                  <td className="py-2.5 pr-3 text-[#171D22]">{p.anomaly_rate_pct}%</td>
                  <td className="py-2.5 pr-3 text-[#171D22]">{p.pressure_drop_bar} bar</td>
                  <td className="py-2.5 pr-3 text-[#46534E]">{p.citizen_report_count}</td>
                  <td className="py-2.5 pr-3">
                    <RiskBadge level={p.priority_band} label={`${p.maintenance_priority_score} (${p.priority_band})`} />
                  </td>
                  <td className="py-2.5 max-w-xs text-[#46534E]">{p.recommendation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-12">
        <Panel className="lg:col-span-5 space-y-3">
          <h3 className="font-display text-base font-bold text-[#171D22] flex items-center gap-2">
            <Plus className="h-4 w-4 text-[#164E52]" aria-hidden="true" />
            Schedule Inspection Task
          </h3>
          <form onSubmit={addTask} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="mt-zone" className="block text-[11px] font-semibold text-[#46534E] mb-1">Zone</label>
                <select
                  id="mt-zone"
                  value={form.zone_id}
                  onChange={(e) => {
                    const match = data?.priorities?.find((p) => p.zone_id === e.target.value);
                    setForm({ ...form, zone_id: e.target.value, segment_id: match?.segment_id || form.segment_id });
                  }}
                  className={inputCls}
                >
                  {(data?.priorities || []).map((p) => (
                    <option key={p.zone_id} value={p.zone_id}>{p.zone_name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="mt-prio" className="block text-[11px] font-semibold text-[#46534E] mb-1">Priority</label>
                <select id="mt-prio" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className={inputCls}>
                  <option value="urgent">urgent</option>
                  <option value="scheduled">scheduled</option>
                  <option value="routine">routine</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="mt-title" className="block text-[11px] font-semibold text-[#46534E] mb-1">Task Title</label>
              <input id="mt-title" type="text" required minLength={4} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label htmlFor="mt-notes" className="block text-[11px] font-semibold text-[#46534E] mb-1">Notes (Optional)</label>
              <input id="mt-notes" type="text" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={inputCls} />
            </div>
            <button type="submit" className="rounded-xl bg-[#B5F36D] px-4 py-2 text-xs font-bold text-[#171D22] hover:bg-[#A4E85A] cursor-pointer">
              Add Maintenance Task
            </button>
          </form>
        </Panel>

        <Panel className="lg:col-span-7 space-y-3">
          <h3 className="font-display text-base font-bold text-[#171D22]">Maintenance Task Queue &amp; History</h3>
          {!data?.tasks?.length ? (
            <EmptyState icon={Wrench} title="No Maintenance Tasks Logged" description="Create an inspection task for priority segments to track field work." />
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {data.tasks.map((t) => (
                <div key={t.id} className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-3 text-xs flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#171D22]">{t.title}</div>
                    <div className="text-[#46534E]">{t.zone_id} ({t.segment_id}) • {t.priority} • {t.created_at}</div>
                  </div>
                  <select
                    aria-label={`Maintenance status for ${t.title}`}
                    value={t.status}
                    onChange={(e) => updateStatus(t.id, e.target.value)}
                    className="rounded-lg border border-[#E9EFEC] bg-white px-2.5 py-1 text-[#171D22]"
                  >
                    <option value="pending">pending</option>
                    <option value="in_progress">in_progress</option>
                    <option value="completed">completed</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
