import { useCallback, useEffect, useState } from "react";
import { Network, Play, RotateCcw } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ErrorBanner, LoadingState, Panel, RiskBadge, SimulatedBanner } from "../components/ui";
import { api } from "../services/api";

const STATUS_COLOR = {
  high: "#EF4444",
  watch: "#F59E0B",
  none: "#B5F36D",
};

function RadialGauge({ label, valuePct, subtitle, color = "#164E52" }) {
  const pct = Math.max(0, Math.min(100, Number(valuePct) || 0));
  const r = 32;
  const circ = 2 * Math.PI * r;
  const arcLen = circ * 0.75;
  const dashOffset = arcLen * (1 - pct / 100);

  return (
    <div className="enterprise-card rounded-2xl p-4 flex items-center gap-3.5">
      <svg width="82" height="82" viewBox="0 0 84 84" className="shrink-0" aria-hidden="true">
        <g transform="rotate(135 42 42)">
          <circle cx="42" cy="42" r={r} fill="none" stroke="#E9EFEC" strokeWidth="7" strokeDasharray={`${arcLen} ${circ}`} strokeLinecap="round" />
          <circle cx="42" cy="42" r={r} fill="none" stroke={color} strokeWidth="7" strokeDasharray={`${arcLen} ${circ}`} strokeDashoffset={dashOffset} strokeLinecap="round" />
        </g>
        <text x="42" y="46" textAnchor="middle" fill="#171D22" fontSize="13.5" fontWeight="700">
          {pct.toFixed(1)}%
        </text>
      </svg>
      <div className="min-w-0">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#164E52] truncate">{label}</div>
        <div className="mt-0.5 text-xs text-[#46534E]">{subtitle}</div>
      </div>
    </div>
  );
}

export default function DigitalTwinView() {
  const [twin, setTwin] = useState(null);
  const [selectedId, setSelectedId] = useState("pipe-jaya");
  const [overrides, setOverrides] = useState({});
  const [simMode, setSimMode] = useState(false);
  const [simValues, setSimValues] = useState({ inlet_m3: 6500, outlet_m3: 5500, pressure_bar: 2.75 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadBaseline = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.digitalTwin();
      setTwin(res);
      setOverrides({});
      const active = res.segments.find((s) => s.segment_id === selectedId) || res.segments[0];
      if (active) {
        setSelectedId(active.segment_id);
        setSimValues({ inlet_m3: active.inlet_m3, outlet_m3: active.outlet_m3, pressure_bar: active.pressure_bar });
      }
    } catch (err) {
      setError(err.message || "Failed to load AQUA Digital Twin.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBaseline();
  }, [loadBaseline]);

  async function applySimulation(e) {
    e.preventDefault();
    const nextOverrides = {
      ...overrides,
      [selectedId]: {
        inlet_m3: Number(simValues.inlet_m3),
        outlet_m3: Number(simValues.outlet_m3),
        pressure_bar: Number(simValues.pressure_bar),
      },
    };
    setOverrides(nextOverrides);
    try {
      setTwin(await api.simulateTwin(nextOverrides));
    } catch (err) {
      setError(err.message || "Twin simulation failed.");
    }
  }

  if (loading && !twin) return <LoadingState label="Initializing AQUA Digital Twin (DEMO)..." />;
  if (!twin) return <ErrorBanner message={error} onRetry={loadBaseline} />;

  const tankMap = Object.fromEntries(twin.tanks.map((t) => [t.id, t]));
  const selected = twin.segments.find((s) => s.segment_id === selectedId) || twin.segments[0];
  const deliveryEff = selected.inlet_m3 > 0 ? Math.max(0, Math.min(100, (selected.outlet_m3 / selected.inlet_m3) * 100)) : 0;

  return (
    <div className="space-y-6">
      <SimulatedBanner text="DEMO SIMULATION: Virtual water network (Source → Treatment → Storage Tanks → Pipelines → Consumer Zones). Does not represent physical municipal pipe geometry." />
      {error && <ErrorBanner message={error} onRetry={loadBaseline} />}

      <div className="grid gap-4 md:grid-cols-3">
        {twin.tanks.map((t) => (
          <RadialGauge key={t.id} label={t.name} valuePct={t.level_pct} subtitle={`Capacity: ${t.capacity_m3.toLocaleString()} m³`} color="#164E52" />
        ))}
        <RadialGauge
          label={`${selected.zone_name} Delivery Efficiency`}
          valuePct={deliveryEff}
          subtitle={`Pressure: ${selected.pressure_bar} bar • Loss: ${selected.estimated_loss_m3} m³`}
          color={selected.anomaly_status === "high" ? "#991B1B" : selected.anomaly_status === "watch" ? "#92400E" : "#166534"}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Panel className="lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg font-bold text-[#171D22] flex items-center gap-2">
                  <Network className="h-5 w-5 text-[#164E52]" aria-hidden="true" />
                  AQUA Digital Twin
                </h2>
                <span className="rounded-full bg-[#171D22] px-2.5 py-0.5 text-[10px] font-bold text-[#B5F36D]">DEMO</span>
              </div>
              <p className="text-xs text-[#46534E]">
                Click any pipeline segment to inspect flow, pressure, and anomaly status, or simulate a pipeline issue.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSimMode((v) => !v)}
                className={`rounded-xl border px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                  simMode ? "border-[#171D22] bg-[#B5F36D] text-[#171D22]" : "border-[#E9EFEC] bg-[#F5F7F6] text-[#171D22]"
                }`}
              >
                {simMode ? "Simulation Mode: ON" : "Simulate Readings"}
              </button>
              {Object.keys(overrides).length > 0 && (
                <button
                  type="button"
                  onClick={loadBaseline}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#E9EFEC] bg-white px-3 py-1.5 text-xs font-semibold text-[#171D22] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[#2C383D] bg-[#171D22] p-3 overflow-x-auto">
            <svg viewBox="0 0 920 430" className="w-full min-w-[680px] h-auto" role="img" aria-label="Interactive AQUA Digital Twin water network">
              <g stroke="#2C383D" strokeWidth="1">
                <path d="M20 85H900M20 165H900M20 245H900M20 325H900" />
                <path d="M110 20V410M290 20V410M480 20V410M700 20V410" />
              </g>

              {/* Water Source & Treatment Facility */}
              <rect x="20" y="96" width="110" height="72" rx="10" fill="#222C31" stroke="#164E52" strokeWidth="1.8" />
              <text x="75" y="124" textAnchor="middle" fill="#B5F36D" fontSize="9.5" fontWeight="700">WATER SOURCE</text>
              <text x="75" y="144" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="700">River Intake</text>

              <rect x="20" y="266" width="110" height="72" rx="10" fill="#222C31" stroke="#164E52" strokeWidth="1.8" />
              <text x="75" y="294" textAnchor="middle" fill="#B5F36D" fontSize="9.5" fontWeight="700">TREATMENT</text>
              <text x="75" y="314" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="700">Filtration Plant</text>

              {/* Feeder lines to Storage Tanks */}
              <line x1="130" y1="132" x2="220" y2="150" stroke="#B5F36D" strokeWidth="2.5" className="animate-pipe-flow" />
              <line x1="130" y1="302" x2="220" y2="320" stroke="#B5F36D" strokeWidth="2.5" className="animate-pipe-flow" />

              {/* Storage Tanks */}
              {twin.tanks.map((tank) => {
                const tx = tank.x + 170;
                return (
                  <g key={tank.id}>
                    <rect x={tx - 62} y={tank.y - 38} width="128" height="80" rx="10" fill="#222C31" stroke="#B5F36D" strokeWidth="1.6" />
                    <text x={tx + 2} y={tank.y - 14} textAnchor="middle" fill="#B5F36D" fontSize="9.5" fontWeight="700">STORAGE TANK</text>
                    <text x={tx + 2} y={tank.y + 5} textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">{tank.name.split(" ")[0]}</text>
                    <text x={tx + 2} y={tank.y + 24} textAnchor="middle" fill="#D5DFDC" fontSize="10">{tank.level_pct}% ({tank.capacity_m3.toLocaleString()} m³)</text>
                  </g>
                );
              })}

              {/* Distribution Pipelines -> Consumer Zones */}
              {twin.segments.map((seg) => {
                const src = tankMap[seg.source_tank_id];
                const color = STATUS_COLOR[seg.anomaly_status] || "#B5F36D";
                const isSel = seg.segment_id === selected.segment_id;
                const x1 = src.x + 170 + 66;
                const y1 = src.y;
                const x2 = seg.node_pos.x + 80 - 78;
                const y2 = seg.node_pos.y;
                const midX = (x1 + x2) / 2;
                const midY = (y1 + y2) / 2;

                return (
                  <g
                    key={seg.segment_id}
                    onClick={() => {
                      setSelectedId(seg.segment_id);
                      setSimValues({ inlet_m3: seg.inlet_m3, outlet_m3: seg.outlet_m3, pressure_bar: seg.pressure_bar });
                    }}
                    className="cursor-pointer"
                    role="button"
                    tabIndex={0}
                    aria-label={`Select pipeline ${seg.segment_id} serving ${seg.zone_name}`}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") setSelectedId(seg.segment_id);
                    }}
                  >
                    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeOpacity={isSel ? 0.45 : 0.2} strokeWidth={isSel ? 12 : 8} strokeLinecap="round" />
                    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth="3" strokeLinecap="round" className="animate-pipe-flow" />
                    <circle cx={midX} cy={midY} r="13" fill="#171D22" stroke={color} strokeWidth="2.2" />
                    <text x={midX} y={midY + 3.5} textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="700">{seg.pressure_bar}</text>

                    <rect
                      x={x2}
                      y={seg.node_pos.y - 32}
                      width="156"
                      height="64"
                      rx="10"
                      fill="#222C31"
                      stroke={isSel ? "#B5F36D" : color}
                      strokeWidth={isSel ? 2.5 : 1.4}
                    />
                    <text x={x2 + 78} y={seg.node_pos.y - 10} textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="700">{seg.zone_name}</text>
                    <text x={x2 + 78} y={seg.node_pos.y + 7} textAnchor="middle" fill="#D5DFDC" fontSize="9.5">In: {seg.inlet_m3} • Out: {seg.outlet_m3} m³</text>
                    <text x={x2 + 78} y={seg.node_pos.y + 22} textAnchor="middle" fill={color} fontSize="9.5" fontWeight="700">
                      {seg.leak_suspected ? "LEAK INDICATOR" : seg.shortage_expected ? "SHORTAGE RISK" : "FLOW NOMINAL"}
                      {seg.simulated_override ? " (SIM)" : ""}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </Panel>

        <Panel className="lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase text-[#164E52]">{selected.segment_id}</span>
              <h3 className="font-display text-lg font-bold text-[#171D22]">{selected.zone_name} Pipeline</h3>
            </div>
            <RiskBadge level={selected.anomaly_status} label={selected.anomaly_status} />
          </div>

          <dl className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-2.5">
              <dt className="text-[#64716C]">Inlet Flow</dt>
              <dd className="font-bold text-[#171D22]">{selected.inlet_m3} m³/d</dd>
            </div>
            <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-2.5">
              <dt className="text-[#64716C]">Outlet Flow</dt>
              <dd className="font-bold text-[#171D22]">{selected.outlet_m3} m³/d</dd>
            </div>
            <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-2.5">
              <dt className="text-[#64716C]">Pressure</dt>
              <dd className="font-bold text-[#164E52]">{selected.pressure_bar} bar</dd>
            </div>
            <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-2.5">
              <dt className="text-[#64716C]">Estimated Loss</dt>
              <dd className="font-bold text-[#92400E]">{selected.estimated_loss_m3} m³ ({(selected.loss_ratio * 100).toFixed(1)}%)</dd>
            </div>
          </dl>

          {simMode && (
            <form onSubmit={applySimulation} className="rounded-xl border border-[#B5F36D] bg-[#EAF7F5] p-3.5 space-y-3">
              <div className="text-xs font-bold text-[#171D22]">Simulate Pipeline Readings</div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <label htmlFor="twin-in" className="block text-[10px] mb-1 text-[#46534E]">Inlet m³</label>
                  <input id="twin-in" type="number" value={simValues.inlet_m3} onChange={(e) => setSimValues({ ...simValues, inlet_m3: e.target.value })} className="w-full rounded-lg border border-[#E9EFEC] bg-white px-2 py-1 text-[#171D22]" />
                </div>
                <div>
                  <label htmlFor="twin-out" className="block text-[10px] mb-1 text-[#46534E]">Outlet m³</label>
                  <input id="twin-out" type="number" value={simValues.outlet_m3} onChange={(e) => setSimValues({ ...simValues, outlet_m3: e.target.value })} className="w-full rounded-lg border border-[#E9EFEC] bg-white px-2 py-1 text-[#171D22]" />
                </div>
                <div>
                  <label htmlFor="twin-pr" className="block text-[10px] mb-1 text-[#46534E]">Pressure</label>
                  <input id="twin-pr" type="number" step="0.05" value={simValues.pressure_bar} onChange={(e) => setSimValues({ ...simValues, pressure_bar: e.target.value })} className="w-full rounded-lg border border-[#E9EFEC] bg-white px-2 py-1 text-[#171D22]" />
                </div>
              </div>
              <button type="submit" className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#B5F36D] px-3 py-2 text-xs font-bold text-[#171D22] hover:bg-[#A4E85A] cursor-pointer">
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Update Visual Network
              </button>
            </form>
          )}

          <div>
            <h4 className="text-xs font-bold text-[#171D22] mb-2">14-Day Segment History</h4>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={selected.history}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E9EFEC" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#64716C" }} minTickGap={16} />
                  <YAxis tick={{ fontSize: 10, fill: "#64716C" }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="outlet_m3" name="Outlet (m³)" stroke="#164E52" fill="#EAF7F5" strokeWidth={2} />
                  <Area type="monotone" dataKey="loss_m3" name="Loss (m³)" stroke="#92400E" fill="#FEF3C7" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
