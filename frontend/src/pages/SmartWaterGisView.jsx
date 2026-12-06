import { useCallback, useEffect, useRef, useState } from "react";
import L from "leaflet";
import { MapPin } from "lucide-react";
import { ErrorBanner, LoadingState, Panel, RiskBadge, SimulatedBanner } from "../components/ui";
import { api } from "../services/api";

const RISK_HEX = {
  low: "#166534",
  medium: "#92400E",
  high: "#991B1B",
};

function buildSafeZonePopup(z) {
  const root = document.createElement("div");
  root.style.minWidth = "210px";
  root.style.fontSize = "12px";

  const title = document.createElement("strong");
  title.textContent = z.name;
  root.appendChild(title);

  const sub = document.createElement("div");
  sub.style.color = "#46534E";
  sub.style.marginBottom = "6px";
  sub.textContent = `Sample simulated zone (${z.id})`;
  root.appendChild(sub);

  [
    ["Supply:", `${z.supply_m3_day} m³/day`],
    ["Peak Demand:", `${z.peak_demand_m3} m³/day`],
    ["Leak Status:", z.leak_suspected ? "Possible Leak" : z.leak_severity],
    ["Shortage Risk:", z.shortage_expected ? "Expected (7d)" : "Normal"],
    ["Last Updated:", z.last_updated],
  ].forEach(([k, v]) => {
    const row = document.createElement("div");
    const b = document.createElement("strong");
    b.textContent = `${k} `;
    row.appendChild(b);
    row.appendChild(document.createTextNode(String(v)));
    root.appendChild(row);
  });
  return root;
}

function buildSafeReportPopup(rep, zoneName) {
  const root = document.createElement("div");
  root.style.fontSize = "12px";
  const title = document.createElement("strong");
  title.textContent = `Citizen Report ${rep.ref}`;
  root.appendChild(title);
  [`Zone: ${zoneName}`, `Category: ${rep.category}`, `Status: ${rep.status}`].forEach((txt) => {
    const line = document.createElement("div");
    line.textContent = txt;
    root.appendChild(line);
  });
  return root;
}

export default function SmartWaterGisView() {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  const [zones, setZones] = useState([]);
  const [reports, setReports] = useState([]);
  const [selectedZone, setSelectedZone] = useState(null);
  const [showReports, setShowReports] = useState(true);
  const [filterMode, setFilterMode] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [zRes, rRes] = await Promise.all([api.zones(), api.publicReports(30)]);
      setZones(zRes.zones || []);
      setReports(rRes.reports || []);
      if (zRes.zones?.length) setSelectedZone((prev) => prev || zRes.zones[0]);
    } catch (err) {
      setError(err.message || "Failed to load GIS spatial data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, { center: [12.9716, 77.63], zoom: 11 });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(map);
    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, [loading]);

  const filteredZones = zones.filter((z) => {
    if (filterMode === "leaks") return z.leak_suspected || z.leak_severity === "watch";
    if (filterMode === "shortage") return z.shortage_expected;
    return true;
  });

  useEffect(() => {
    if (!layerGroupRef.current || !zones.length) return;
    const group = layerGroupRef.current;
    group.clearLayers();

    filteredZones.forEach((z) => {
      const color = RISK_HEX[z.risk_level] || "#164E52";
      const marker = L.circleMarker([z.lat, z.lng], {
        radius: 12,
        color,
        fillColor: color,
        fillOpacity: 0.55,
        weight: 2.5,
      });

      marker.bindPopup(buildSafeZonePopup(z));
      marker.on("click", () => setSelectedZone(z));
      marker.addTo(group);
    });

    if (showReports && reports.length) {
      const byId = Object.fromEntries(zones.map((z) => [z.id, z]));
      reports.forEach((rep, idx) => {
        const host = byId[rep.zone_id];
        if (!host) return;
        const offset = ((idx % 5) - 2) * 0.004;
        const pin = L.circleMarker([host.lat + offset, host.lng - offset], {
          radius: 6,
          color: "#171D22",
          fillColor: "#B5F36D",
          fillOpacity: 0.95,
          weight: 2,
        });
        pin.bindPopup(buildSafeReportPopup(rep, host.name));
        pin.addTo(group);
      });
    }
  }, [zones, filteredZones, reports, showReports]);

  function selectZoneKeyboard(z) {
    setSelectedZone(z);
    mapRef.current?.setView([z.lat, z.lng], 12);
  }

  if (loading && !zones.length) return <LoadingState label="Initializing SmartWater GIS map..." />;

  return (
    <div className="space-y-6">
      <SimulatedBanner text="SIMULATED SAMPLE LOCATIONS: Zone coordinates represent labelled prototype demonstration locations, not live municipal pipe routes." />
      {error && <ErrorBanner message={error} onRetry={loadData} />}

      <Panel className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#171D22] flex items-center gap-2">
              <MapPin className="h-5 w-5 text-[#164E52]" aria-hidden="true" />
              SmartWater GIS — Leaflet &amp; OpenStreetMap
            </h2>
            <p className="text-xs text-[#46534E]">
              Select a map marker or use the keyboard-accessible Zone Directory for full telemetry.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {[
              { id: "all", label: "All Zones" },
              { id: "leaks", label: "Leak Alerts" },
              { id: "shortage", label: "Shortage-Prone" },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filterMode === f.id}
                onClick={() => setFilterMode(f.id)}
                className={`rounded-xl border px-3 py-1.5 font-semibold cursor-pointer ${
                  filterMode === f.id
                    ? "border-[#171D22] bg-[#B5F36D] text-[#171D22]"
                    : "border-[#E9EFEC] bg-[#F5F7F6] text-[#46534E] hover:bg-[#EAF7F5]"
                }`}
              >
                {f.label}
              </button>
            ))}
            <label className="inline-flex items-center gap-1.5 ml-2 text-[#171D22] cursor-pointer">
              <input
                type="checkbox"
                checked={showReports}
                onChange={(e) => setShowReports(e.target.checked)}
                className="accent-[#164E52]"
              />
              Citizen Reports ({reports.length})
            </label>
          </div>
        </div>

        <div className="flex flex-wrap gap-4 text-xs text-[#46534E]" aria-label="Map risk legend">
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-[#166534]" aria-hidden="true" /> Low Risk</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-[#92400E]" aria-hidden="true" /> Medium Risk</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-[#991B1B]" aria-hidden="true" /> High Risk</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-[#B5F36D] border border-[#171D22]" aria-hidden="true" /> Citizen Report</span>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <div
              ref={mapContainerRef}
              role="region"
              aria-label="Interactive OpenStreetMap water monitoring map"
              className="h-[430px] w-full rounded-2xl border border-[#E9EFEC] overflow-hidden"
            />
          </div>

          <div className="lg:col-span-4 space-y-4">
            {selectedZone && (
              <div aria-live="polite" className="rounded-2xl border border-[#E9EFEC] bg-[#F5F7F6] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-[#171D22]">{selectedZone.name}</h3>
                  <RiskBadge level={selectedZone.risk_level} label={`Risk ${selectedZone.risk_score}`} />
                </div>
                <dl className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <dt className="text-[#64716C]">Water Supply</dt>
                    <dd className="font-semibold text-[#171D22]">{selectedZone.supply_m3_day} m³/d</dd>
                  </div>
                  <div>
                    <dt className="text-[#64716C]">Peak Demand</dt>
                    <dd className="font-semibold text-[#171D22]">{selectedZone.peak_demand_m3} m³/d</dd>
                  </div>
                  <div>
                    <dt className="text-[#64716C]">Leak Anomaly</dt>
                    <dd className="font-semibold text-[#171D22]">{selectedZone.leak_suspected ? "Suspected" : selectedZone.leak_severity}</dd>
                  </div>
                  <div>
                    <dt className="text-[#64716C]">Shortage Risk</dt>
                    <dd className="font-semibold text-[#171D22]">{selectedZone.shortage_expected ? "Expected (7d)" : "Normal"}</dd>
                  </div>
                  <div>
                    <dt className="text-[#64716C]">Mean Pressure</dt>
                    <dd className="font-semibold text-[#171D22]">{selectedZone.mean_pressure_bar} bar</dd>
                  </div>
                  <div>
                    <dt className="text-[#64716C]">Last Updated</dt>
                    <dd className="font-semibold text-[#171D22]">{selectedZone.last_updated}</dd>
                  </div>
                </dl>
              </div>
            )}

            <div role="region" aria-label="Accessible Zone Risk Directory" className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#164E52]">
                Keyboard Zone Directory ({filteredZones.length})
              </h3>
              <ul className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {filteredZones.map((z) => (
                  <li key={z.id}>
                    <button
                      type="button"
                      aria-pressed={selectedZone?.id === z.id}
                      onClick={() => selectZoneKeyboard(z)}
                      className={`w-full text-left rounded-xl border px-3 py-2 text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        selectedZone?.id === z.id
                          ? "border-[#171D22] bg-[#B5F36D]/25"
                          : "border-[#E9EFEC] bg-white hover:bg-[#EAF7F5]"
                      }`}
                    >
                      <span className="text-[#171D22]">
                        <strong>{z.name}</strong> — {z.supply_m3_day} m³/d, {z.leak_suspected ? "Leak suspected" : `Leak ${z.leak_severity}`}
                      </span>
                      <RiskBadge level={z.risk_level} label={`${z.risk_score}`} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </Panel>
    </div>
  );
}
