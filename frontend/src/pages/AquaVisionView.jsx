import { useState } from "react";
import { Camera, Eye, ShieldAlert } from "lucide-react";
import { ErrorBanner, Panel, RiskBadge, SimulatedBanner } from "../components/ui";
import { api } from "../services/api";

const ALLOWED_MIME = new Set(["image/png", "image/jpeg", "image/webp"]);

export default function AquaVisionView() {
  const [category, setCategory] = useState("leakage_area");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function onFileSelect(e) {
    const f = e.target.files?.[0];
    setError("");
    setResult(null);
    if (!f) {
      setFile(null);
      setPreviewUrl("");
      return;
    }
    if (!ALLOWED_MIME.has(f.type)) {
      setError("Unsupported file type. Upload PNG, JPEG, or WEBP.");
      e.target.value = "";
      return;
    }
    if (f.size > 2 * 1024 * 1024) {
      setError("File exceeds 2 MB limit.");
      e.target.value = "";
      return;
    }
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
  }

  async function handleAnalyze(e) {
    e.preventDefault();
    if (!file) {
      setError("Select an infrastructure photograph first.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("category", category);
      fd.append("notes", notes);
      fd.append("image", file);
      setResult(await api.analyzeVision(fd));
    } catch (err) {
      setError(err.message || "Image analysis failed.");
    } finally {
      setLoading(false);
    }
  }

  const inputCls =
    "w-full rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] px-3 py-2 text-xs text-[#171D22] focus:border-[#164E52] focus:bg-white focus:outline-none";

  return (
    <div className="space-y-6">
      <SimulatedBanner text="AQUA VISION: Uses Gemini Vision when backend API key is set, or Pillow/NumPy visual cue screening. Never confirms underground leaks or water safety from an image alone." />

      <div className="grid gap-6 lg:grid-cols-12">
        <Panel className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#171D22] flex items-center gap-2">
            <Camera className="h-5 w-5 text-[#164E52]" aria-hidden="true" />
            Upload Infrastructure Photo
          </h2>

          <form onSubmit={handleAnalyze} className="space-y-3.5">
            <div>
              <label htmlFor="vis-cat" className="block text-xs font-semibold text-[#46534E] mb-1">Infrastructure Type</label>
              <select id="vis-cat" value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
                <option value="pipeline">Water pipeline</option>
                <option value="storage_tank">Water storage tank</option>
                <option value="leakage_area">Suspected leakage area</option>
                <option value="infrastructure_damage">Water infrastructure damage</option>
              </select>
            </div>

            <div>
              <label htmlFor="vis-notes" className="block text-xs font-semibold text-[#46534E] mb-1">Context Notes (Optional)</label>
              <input id="vis-notes" type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g., Damp concrete near main valve junction" className={inputCls} />
            </div>

            <div>
              <label htmlFor="vis-file" className="block text-xs font-semibold text-[#46534E] mb-1">Image File (PNG, JPEG, WEBP — max 2 MB)</label>
              <input
                id="vis-file"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={onFileSelect}
                className="block w-full rounded-xl border border-dashed border-[#CBD5D0] bg-[#F5F7F6] px-3 py-2 text-xs text-[#46534E] cursor-pointer"
              />
            </div>

            {previewUrl && (
              <img src={previewUrl} alt="Uploaded infrastructure preview" className="max-h-48 w-full rounded-xl object-cover border border-[#E9EFEC]" />
            )}

            {error && <ErrorBanner message={error} />}

            <button
              type="submit"
              disabled={loading || !file}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#B5F36D] px-4 py-2.5 text-xs font-bold text-[#171D22] hover:bg-[#A4E85A] disabled:opacity-50 cursor-pointer"
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
              {loading ? "Analyzing Image..." : "Analyze Infrastructure Image"}
            </button>
          </form>
        </Panel>

        <Panel className="lg:col-span-7 space-y-4">
          <h3 className="font-display text-base font-bold text-[#171D22]">Visual Inspection Report</h3>
          {!result ? (
            <p className="text-xs text-[#64716C]">
              Upload a photograph of a pipeline, storage tank, or wet surface to generate an interpretable visual screening report with uncertainty notes.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#164E52]">{result.analysis_engine}</span>
                <RiskBadge level={result.severity_impression} label={`Attention: ${result.severity_impression}`} />
              </div>

              <p className="text-xs leading-relaxed text-[#171D22]">{result.summary}</p>

              <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-3.5 space-y-1.5 text-xs">
                <div className="font-bold text-[#164E52]">Visible Cues Detected</div>
                <ul className="list-disc pl-4 space-y-1 text-[#46534E]">
                  {(result.visible_cues || []).map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>

              {result.metrics && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                  <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-2"><div className="text-[#64716C]">Dark/Wet</div><strong className="text-[#171D22]">{result.metrics.dark_surface_pct}%</strong></div>
                  <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-2"><div className="text-[#64716C]">Cool Sheen</div><strong className="text-[#171D22]">{result.metrics.cool_sheen_pct}%</strong></div>
                  <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-2"><div className="text-[#64716C]">Rust Hue</div><strong className="text-[#171D22]">{result.metrics.rust_hue_pct}%</strong></div>
                  <div className="rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] p-2"><div className="text-[#64716C]">Edge Density</div><strong className="text-[#171D22]">{result.metrics.edge_density}</strong></div>
                </div>
              )}

              <div className="text-xs text-[#171D22]">
                <strong>Recommended Next Step:</strong> {result.recommended_inspection}
              </div>

              <div role="alert" className="flex items-start gap-2 rounded-xl border border-[#FDE68A] bg-[#FEF3C7] p-3 text-xs text-[#92400E]">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{result.uncertainty_notice}</span>
              </div>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
