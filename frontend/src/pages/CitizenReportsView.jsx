import { useCallback, useEffect, useRef, useState } from "react";
import L from "leaflet";
import { CheckCircle2, FileWarning, MapPin, Search, Shield, Upload, Users } from "lucide-react";
import { EmptyState, ErrorBanner, Panel, RiskBadge } from "../components/ui";
import { api } from "../services/api";

const ISSUE_OPTIONS = [
  { value: "leak", label: "Pipeline leakage" },
  { value: "shortage", label: "Water shortage" },
  { value: "low_pressure", label: "Low pressure" },
  { value: "no_supply", label: "Water supply disruption" },
  { value: "contamination", label: "Water quality / contamination" },
  { value: "other", label: "Other" },
];

const STATUS_OPTIONS = ["received", "under_review", "in_progress", "resolved", "rejected"];
const VERIFICATION_OPTIONS = ["unverified", "community_corroborated", "field_verified"];
const ALLOWED_MIME = new Set(["image/png", "image/jpeg", "image/webp"]);

function buildSafeCommunityPopup(r, zoneName) {
  const root = document.createElement("div");
  root.style.fontSize = "12px";
  const strong = document.createElement("strong");
  strong.textContent = `${r.ref} (${r.category})`;
  root.appendChild(strong);
  [`Zone: ${zoneName}`, `Verification: ${r.verification_status}`, `Status: ${r.status}`].forEach((txt) => {
    const line = document.createElement("div");
    line.textContent = txt;
    root.appendChild(line);
  });
  return root;
}

export default function CitizenReportsView({ session, onElevateAdmin }) {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerLayerRef = useRef(null);

  const [zones, setZones] = useState([]);
  const [publicReports, setPublicReports] = useState([]);
  const [stats, setStats] = useState({ total: 0, corroborated_or_verified: 0, by_category: {} });
  const [adminReports, setAdminReports] = useState([]);
  const [adminTokenInput, setAdminTokenInput] = useState("");
  const [adminError, setAdminError] = useState("");
  const [adminLoaded, setAdminLoaded] = useState(false);

  const [form, setForm] = useState({
    reporter_name: "",
    zone_id: "jayanagar",
    location_detail: "",
    category: "leak",
    description: "",
    contact: "",
    incident_date: new Date().toISOString().slice(0, 10),
  });
  const [imageFile, setImageFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState(null);
  const [submitError, setSubmitError] = useState("");

  const [trackRef, setTrackRef] = useState("");
  const [tracked, setTracked] = useState(null);
  const [trackError, setTrackError] = useState("");

  const loadBase = useCallback(async () => {
    try {
      const [zRes, pRes] = await Promise.all([api.zones(), api.publicReports(30)]);
      setZones(zRes.zones || []);
      setPublicReports(pRes.reports || []);
      if (pRes.stats) setStats(pRes.stats);
    } catch {
      // handled gracefully
    }
  }, []);

  useEffect(() => {
    loadBase();
  }, [loadBase]);

  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return;
    const map = L.map(mapRef.current, { center: [12.9716, 77.63], zoom: 11 });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(map);
    markerLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markerLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!markerLayerRef.current || !zones.length) return;
    const group = markerLayerRef.current;
    group.clearLayers();
    const byId = Object.fromEntries(zones.map((z) => [z.id, z]));
    publicReports.forEach((r, idx) => {
      const z = byId[r.zone_id];
      if (!z) return;
      const offset = ((idx % 6) - 2.5) * 0.004;
      const color = r.verification_status === "field_verified" ? "#166534" : r.duplicate_of ? "#92400E" : "#164E52";
      const m = L.circleMarker([z.lat + offset, z.lng - offset], {
        radius: 8,
        color: "#171D22",
        fillColor: color,
        fillOpacity: 0.85,
        weight: 2,
      });
      m.bindPopup(buildSafeCommunityPopup(r, z.name));
      m.addTo(group);
    });
  }, [zones, publicReports]);

  function onFileChange(e) {
    const file = e.target.files?.[0];
    setSubmitError("");
    if (!file) return setImageFile(null);
    if (!ALLOWED_MIME.has(file.type)) {
      setSubmitError("Only PNG, JPEG, or WEBP images are allowed.");
      e.target.value = "";
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setSubmitError("Image must be 2 MB or smaller.");
      e.target.value = "";
      return;
    }
    setImageFile(file);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError("");
    setSubmitResult(null);
    if (form.description.trim().length < 10) {
      setSubmitError("Description must be at least 10 characters.");
      return;
    }

    setSubmitting(true);
    try {
      let res;
      if (imageFile) {
        const fd = new FormData();
        fd.append("zone_id", form.zone_id);
        fd.append("category", form.category);
        fd.append("description", form.description);
        if (form.reporter_name.trim()) fd.append("reporter_name", form.reporter_name.trim());
        if (form.location_detail.trim()) fd.append("location_detail", form.location_detail.trim());
        if (form.contact.trim()) fd.append("contact", form.contact.trim());
        if (form.incident_date) fd.append("incident_date", form.incident_date);
        fd.append("image", imageFile);
        res = await api.submitReportWithFile(fd);
      } else {
        res = await api.submitReport({
          zone_id: form.zone_id,
          category: form.category,
          description: form.description,
          reporter_name: form.reporter_name.trim() || null,
          location_detail: form.location_detail.trim() || null,
          contact: form.contact.trim() || null,
          incident_date: form.incident_date || null,
        });
      }
      setSubmitResult(res);
      setTrackRef(res.ref);
      setForm((prev) => ({ ...prev, description: "", location_detail: "", reporter_name: "", contact: "" }));
      setImageFile(null);
      loadBase();
    } catch (err) {
      setSubmitError(err.message || "Failed to submit citizen report.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTrack(e) {
    e.preventDefault();
    setTrackError("");
    setTracked(null);
    if (!trackRef.trim()) {
      setTrackError("Enter a report reference ID (e.g., AQX-1A2B3C4D).");
      return;
    }
    try {
      setTracked(await api.trackReport(trackRef.trim()));
    } catch (err) {
      setTrackError(err.message || "Report not found.");
    }
  }

  async function loadAdminQueue() {
    const tok = adminTokenInput.trim();
    setAdminError("");
    try {
      if (tok) {
        await api.login({ username: session?.name || "Administrator", admin_token: tok });
        onElevateAdmin?.(true);
        setAdminTokenInput("");
      }
      const res = await api.adminListReports(tok);
      setAdminReports(res.reports || []);
      setAdminLoaded(true);
    } catch (err) {
      setAdminLoaded(false);
      setAdminError(err.message || "Admin authentication failed. Enter a valid ADMIN_TOKEN.");
    }
  }

  async function updateAdminReport(ref, updates) {
    try {
      await api.adminUpdateReport("", ref, updates);
      await Promise.all([loadAdminQueue(), loadBase()]);
    } catch (err) {
      setAdminError(err.message || "Update failed.");
    }
  }

  const inputCls =
    "w-full rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] px-3 py-2 text-xs text-[#171D22] focus:border-[#164E52] focus:bg-white focus:outline-none";

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Panel className="p-4">
          <div className="text-xs text-[#46534E] flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-[#164E52]" aria-hidden="true" />
            Total Community Reports
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-[#171D22]">{stats.total}</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-[#46534E]">Corroborated / Field Verified</div>
          <div className="mt-1 font-display text-2xl font-bold text-[#166534]">{stats.corroborated_or_verified}</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-[#46534E]">Top Reported Category</div>
          <div className="mt-1 font-display text-lg font-bold capitalize text-[#171D22]">
            {Object.entries(stats.by_category || {}).sort((a, b) => b[1] - a[1])[0]?.[0] || "None yet"}
          </div>
        </Panel>
      </div>

      <Panel className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-[#171D22] flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#164E52]" aria-hidden="true" />
            Reported Issues Map (Privacy-Safe)
          </h2>
          <div className="flex gap-3 text-[11px] text-[#46534E]">
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#164E52]" aria-hidden="true" /> Unverified</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#92400E]" aria-hidden="true" /> Corroborated</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#166534]" aria-hidden="true" /> Field Verified</span>
          </div>
        </div>
        <div ref={mapRef} role="region" aria-label="Community reported water issues map" className="h-64 w-full rounded-2xl border border-[#E9EFEC] overflow-hidden" />
      </Panel>

      <div className="grid gap-6 lg:grid-cols-12">
        <Panel className="lg:col-span-7 space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#171D22] flex items-center gap-2">
              <FileWarning className="h-5 w-5 text-[#164E52]" aria-hidden="true" />
              Submit Citizen Water Report
            </h2>
            <p className="mt-1 text-xs text-[#46534E]">
              Fields marked with <span className="font-bold text-[#164E52]">*</span> are required. Personal details are never exposed publicly.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="rep-name" className="block text-[11px] font-semibold text-[#46534E] mb-1">Your Name (Optional)</label>
                <input id="rep-name" type="text" value={form.reporter_name} onChange={(e) => setForm({ ...form, reporter_name: e.target.value })} placeholder="Anonymous if blank" className={inputCls} />
              </div>
              <div>
                <label htmlFor="rep-contact" className="block text-[11px] font-semibold text-[#46534E] mb-1">Contact (Optional, Private)</label>
                <input id="rep-contact" type="text" value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} placeholder="Phone or email" className={inputCls} />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="rep-zone" className="block text-[11px] font-semibold text-[#46534E] mb-1">Zone *</label>
                <select id="rep-zone" aria-required="true" value={form.zone_id} onChange={(e) => setForm({ ...form, zone_id: e.target.value })} className={inputCls}>
                  {(zones.length ? zones : [{ id: "jayanagar", name: "Jayanagar" }]).map((z) => (
                    <option key={z.id} value={z.id}>{z.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="rep-cat" className="block text-[11px] font-semibold text-[#46534E] mb-1">Issue Type *</label>
                <select id="rep-cat" aria-required="true" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputCls}>
                  {ISSUE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="rep-date" className="block text-[11px] font-semibold text-[#46534E] mb-1">Incident Date</label>
                <input id="rep-date" type="date" value={form.incident_date} onChange={(e) => setForm({ ...form, incident_date: e.target.value })} className={inputCls} />
              </div>
            </div>

            <div>
              <label htmlFor="rep-loc" className="block text-[11px] font-semibold text-[#46534E] mb-1">Street / Landmark Location</label>
              <input id="rep-loc" type="text" value={form.location_detail} onChange={(e) => setForm({ ...form, location_detail: e.target.value })} placeholder="e.g., 4th Block Main Road" className={inputCls} />
            </div>

            <div>
              <label htmlFor="rep-desc" className="block text-[11px] font-semibold text-[#46534E] mb-1">Description * (10–1000 chars)</label>
              <textarea
                id="rep-desc"
                rows={3}
                required
                aria-required="true"
                aria-invalid={Boolean(submitError && form.description.trim().length < 10)}
                minLength={10}
                maxLength={1000}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe the issue..."
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="rep-img" className="block text-[11px] font-semibold text-[#46534E] mb-1">
                Supporting Photo (Optional — PNG, JPEG, or WEBP, max 2 MB)
              </label>
              <input
                id="rep-img"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={onFileChange}
                className="block w-full rounded-xl border border-dashed border-[#CBD5D0] bg-[#F5F7F6] px-3 py-2 text-xs text-[#46534E] cursor-pointer"
              />
              {imageFile && (
                <p className="mt-1 text-[11px] text-[#166534] flex items-center gap-1">
                  <Upload className="h-3 w-3" aria-hidden="true" />
                  Selected: {imageFile.name} ({Math.round(imageFile.size / 1024)} KB)
                </p>
              )}
            </div>

            {submitError && <ErrorBanner message={submitError} />}
            {submitResult && (
              <div role="status" className="rounded-xl border border-[#BBF7D0] bg-[#DCFCE7] p-3 text-xs text-[#166534] space-y-1">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Submitted Reference: <strong>{submitResult.ref}</strong> ({submitResult.verification_status})</span>
                </div>
                {submitResult.duplicate_of && (
                  <div className="text-[#92400E]">
                    Duplicate detection: corroborated with active ticket <strong>{submitResult.duplicate_of}</strong>.
                  </div>
                )}
              </div>
            )}

            <button type="submit" disabled={submitting} className="rounded-xl bg-[#B5F36D] px-5 py-2.5 text-xs font-bold text-[#171D22] hover:bg-[#A4E85A] disabled:opacity-60 cursor-pointer">
              {submitting ? "Submitting..." : "Submit Citizen Report"}
            </button>
          </form>
        </Panel>

        <div className="lg:col-span-5 space-y-6">
          <Panel className="space-y-3">
            <h3 className="font-display text-base font-bold text-[#171D22] flex items-center gap-2">
              <Search className="h-4 w-4 text-[#164E52]" aria-hidden="true" />
              Track Report Status
            </h3>
            <form onSubmit={handleTrack} className="flex gap-2">
              <label htmlFor="track-ref-input" className="sr-only">Report reference ID</label>
              <input id="track-ref-input" type="text" value={trackRef} onChange={(e) => setTrackRef(e.target.value)} placeholder="AQX-..." className={inputCls} />
              <button type="submit" className="rounded-xl bg-[#B5F36D] px-4 py-2 text-xs font-bold text-[#171D22] hover:bg-[#A4E85A] cursor-pointer">Track</button>
            </form>
            {trackError && <p role="alert" className="text-xs text-[#991B1B]">{trackError}</p>}
            {tracked && (
              <div aria-live="polite" className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-3 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <strong className="text-[#171D22]">{tracked.ref}</strong>
                  <RiskBadge level={tracked.status === "resolved" ? "low" : "medium"} label={`${tracked.status} • ${tracked.verification_status}`} />
                </div>
                <div className="text-[#46534E]">Zone: {tracked.zone_id} • Category: {tracked.category}</div>
                {tracked.duplicate_of && <div className="text-[#92400E]">Linked duplicate of {tracked.duplicate_of}</div>}
                {tracked.admin_response && <div className="text-[#166534]">Admin update: {tracked.admin_response}</div>}
              </div>
            )}
          </Panel>

          <Panel className="space-y-3">
            <h3 className="font-display text-base font-bold text-[#171D22]">Submitted Reports (No PII Exposed)</h3>
            {publicReports.length === 0 ? (
              <EmptyState icon={FileWarning} title="No Citizen Reports Yet" description="Submitted issues appear here without exposing reporter names or contact details." />
            ) : (
              <ul className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {publicReports.map((r) => (
                  <li key={r.ref} className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#171D22]">{r.ref} — {r.zone_id} ({r.category})</span>
                      <RiskBadge level={r.verification_status === "field_verified" ? "low" : "medium"} label={r.verification_status} />
                    </div>
                    {r.duplicate_of && <div className="text-[11px] text-[#92400E]">Corroborates {r.duplicate_of}</div>}
                    {r.admin_response && <div className="text-[11px] text-[#166534]">Response: {r.admin_response}</div>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>

      <Panel className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#171D22] flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#164E52]" aria-hidden="true" />
              Admin Verification &amp; Response Management
            </h3>
            <p className="text-xs text-[#64716C]">Uses signed HttpOnly admin session cookie or backend <code className="text-[#164E52] font-semibold">ADMIN_TOKEN</code>.</p>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="admin-queue-token" className="sr-only">Admin Token</label>
            <input id="admin-queue-token" type="password" autoComplete="off" value={adminTokenInput} onChange={(e) => setAdminTokenInput(e.target.value)} placeholder="Optional ADMIN_TOKEN" className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] px-3 py-2 text-xs text-[#171D22]" />
            <button type="button" onClick={loadAdminQueue} className="rounded-xl bg-[#B5F36D] px-4 py-2 text-xs font-bold text-[#171D22] hover:bg-[#A4E85A] cursor-pointer">Load Admin Queue</button>
          </div>
        </div>
        {adminError && <ErrorBanner message={adminError} />}
        {adminLoaded && (
          adminReports.length === 0 ? (
            <EmptyState icon={Shield} title="Queue Empty" description="No citizen reports in database." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E9EFEC] text-[#46534E]">
                    <th scope="col" className="py-2 pr-3">Ref</th>
                    <th scope="col" className="py-2 pr-3">Zone / Category</th>
                    <th scope="col" className="py-2 pr-3">Description</th>
                    <th scope="col" className="py-2 pr-3">Status</th>
                    <th scope="col" className="py-2 pr-3">Verification</th>
                    <th scope="col" className="py-2">Admin Response</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9EFEC]">
                  {adminReports.map((r) => (
                    <tr key={r.ref}>
                      <th scope="row" className="py-2 pr-3 font-semibold text-[#171D22]">{r.ref}</th>
                      <td className="py-2 pr-3 text-[#46534E]">{r.zone_id} / {r.category}</td>
                      <td className="py-2 pr-3 max-w-xs text-[#171D22]">{r.description}</td>
                      <td className="py-2 pr-3">
                        <select aria-label={`Status for ${r.ref}`} value={r.status} onChange={(e) => updateAdminReport(r.ref, { status: e.target.value })} className="rounded-lg border border-[#E9EFEC] bg-[#F5F7F6] px-2 py-1 text-[#171D22]">
                          {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </td>
                      <td className="py-2 pr-3">
                        <select aria-label={`Verification for ${r.ref}`} value={r.verification_status || "unverified"} onChange={(e) => updateAdminReport(r.ref, { status: r.status, verification_status: e.target.value })} className="rounded-lg border border-[#E9EFEC] bg-[#F5F7F6] px-2 py-1 text-[#171D22]">
                          {VERIFICATION_OPTIONS.map((v) => <option key={v} value={v}>{v}</option>)}
                        </select>
                      </td>
                      <td className="py-2">
                        <button
                          type="button"
                          onClick={() => {
                            const msg = window.prompt("Enter public admin response note:", r.admin_response || "Inspection crew notified.");
                            if (msg !== null) updateAdminReport(r.ref, { status: r.status, admin_response: msg });
                          }}
                          className="rounded-lg border border-[#E9EFEC] bg-[#F5F7F6] px-2.5 py-1 text-[11px] font-semibold text-[#171D22] cursor-pointer"
                        >
                          {r.admin_response ? "Edit Note" : "Add Note"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </Panel>
    </div>
  );
}
