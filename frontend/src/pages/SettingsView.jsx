import { useEffect, useState } from "react";
import { CheckCircle2, PlusCircle, Settings } from "lucide-react";
import { ErrorBanner, Panel } from "../components/ui";
import { api } from "../services/api";

export default function SettingsView({ session, onElevateAdmin }) {
  const [zones, setZones] = useState([]);
  const [token, setToken] = useState("");
  const [tokenMsg, setTokenMsg] = useState("");
  const [tokenErr, setTokenErr] = useState("");

  const [reading, setReading] = useState({
    zone_id: "jayanagar",
    date: new Date().toISOString().slice(0, 10),
    inlet_m3: 7200,
    outlet_m3: 5400,
    pressure_bar: 2.25,
  });
  const [readingMsg, setReadingMsg] = useState("");
  const [readingErr, setReadingErr] = useState("");

  useEffect(() => {
    api.zones().then((res) => setZones(res.zones || [])).catch(() => {});
  }, []);

  async function verifyAndSaveToken(e) {
    e.preventDefault();
    setTokenMsg("");
    setTokenErr("");
    if (!token.trim()) {
      await api.login({ username: session?.name || "Administrator" });
      onElevateAdmin?.(false);
      setTokenMsg("Returned session to Analyst role.");
      return;
    }
    try {
      await api.login({ username: session?.name || "Administrator", admin_token: token.trim() });
      onElevateAdmin?.(true);
      setToken("");
      setTokenMsg("Admin session established via signed HttpOnly cookie.");
    } catch (err) {
      setTokenErr(err.message || "Token verification failed.");
    }
  }

  async function submitReading(e) {
    e.preventDefault();
    setReadingMsg("");
    setReadingErr("");
    try {
      const res = await api.addReading({
        ...reading,
        inlet_m3: Number(reading.inlet_m3),
        outlet_m3: Number(reading.outlet_m3),
        pressure_bar: Number(reading.pressure_bar),
      });
      setReadingMsg(`Stored custom simulated reading for ${res.zone_id} (${res.date}). Enable "Include custom readings" in LeakSense AI to score it.`);
    } catch (err) {
      setReadingErr(err.message || "Failed to store reading.");
    }
  }

  const inputCls =
    "w-full rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] px-3 py-2 text-xs text-[#171D22] focus:border-[#164E52] focus:bg-white focus:outline-none";

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel className="space-y-4">
          <h2 className="font-display text-base font-bold text-[#171D22] flex items-center gap-2">
            <Settings className="h-4 w-4 text-[#164E52]" aria-hidden="true" />
            Role &amp; Admin Session Security
          </h2>
          <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-3.5 text-xs space-y-1">
            <div className="font-semibold text-[#171D22]">Active Operator: {session?.name}</div>
            <div className="text-[#164E52] font-medium">Role: {session?.role}</div>
          </div>

          <form onSubmit={verifyAndSaveToken} className="space-y-3">
            <label htmlFor="settings-token" className="block text-xs font-semibold text-[#171D22]">
              Admin Token (Verified server-side into HttpOnly cookie)
            </label>
            <div className="flex gap-2">
              <input
                id="settings-token"
                type="password"
                autoComplete="off"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Enter backend ADMIN_TOKEN"
                className={inputCls}
              />
              <button
                type="submit"
                className="rounded-xl bg-[#B5F36D] px-4 py-2 text-xs font-bold text-[#171D22] hover:bg-[#A4E85A] cursor-pointer shrink-0"
              >
                Verify &amp; Save
              </button>
            </div>
            {tokenErr && <ErrorBanner message={tokenErr} />}
            {tokenMsg && (
              <p className="flex items-center gap-1.5 text-xs text-[#166534]">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {tokenMsg}
              </p>
            )}
          </form>
        </Panel>

        <Panel className="space-y-4">
          <h2 className="font-display text-base font-bold text-[#171D22] flex items-center gap-2">
            <PlusCircle className="h-4 w-4 text-[#164E52]" aria-hidden="true" />
            Add Simulated Sensor Reading (POST /api/readings)
          </h2>
          <p className="text-xs text-[#46534E]">
            Inject a custom daily reading into SQLite to test LeakSense AI and AquaPredict with updated data.
          </p>
          <form onSubmit={submitReading} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="rd-zone" className="block text-[11px] font-semibold text-[#46534E] mb-1">Zone</label>
                <select
                  id="rd-zone"
                  value={reading.zone_id}
                  onChange={(e) => setReading({ ...reading, zone_id: e.target.value })}
                  className={inputCls}
                >
                  {(zones.length ? zones : [{ id: "jayanagar", name: "Jayanagar" }]).map((z) => (
                    <option key={z.id} value={z.id}>{z.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="rd-date" className="block text-[11px] font-semibold text-[#46534E] mb-1">Date</label>
                <input
                  id="rd-date"
                  type="date"
                  value={reading.date}
                  onChange={(e) => setReading({ ...reading, date: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="rd-in" className="block text-[11px] font-semibold text-[#46534E] mb-1">Inlet (m³)</label>
                <input id="rd-in" type="number" step="0.1" value={reading.inlet_m3} onChange={(e) => setReading({ ...reading, inlet_m3: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label htmlFor="rd-out" className="block text-[11px] font-semibold text-[#46534E] mb-1">Outlet (m³)</label>
                <input id="rd-out" type="number" step="0.1" value={reading.outlet_m3} onChange={(e) => setReading({ ...reading, outlet_m3: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label htmlFor="rd-press" className="block text-[11px] font-semibold text-[#46534E] mb-1">Pressure (bar)</label>
                <input id="rd-press" type="number" step="0.01" value={reading.pressure_bar} onChange={(e) => setReading({ ...reading, pressure_bar: e.target.value })} className={inputCls} />
              </div>
            </div>
            {readingErr && <ErrorBanner message={readingErr} />}
            {readingMsg && <p className="text-xs text-[#166534] font-medium">{readingMsg}</p>}
            <button type="submit" className="rounded-xl bg-[#B5F36D] px-4 py-2 text-xs font-bold text-[#171D22] hover:bg-[#A4E85A] cursor-pointer">
              Store Simulated Reading
            </button>
          </form>
        </Panel>
      </div>
    </div>
  );
}
