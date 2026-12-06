import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Clock, HelpCircle, RefreshCw } from "lucide-react";
import { ErrorBanner, LoadingState } from "../components/ui";
import { api } from "../services/api";

export default function QualityAssessmentView() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await api.qualityAssessment());
    } catch (err) {
      setError(err.message || "Failed to evaluate quality assessment.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !data) return <LoadingState label="Running honest repository quality measurements..." />;
  if (error && !data) return <ErrorBanner message={error} onRetry={load} />;
  if (!data) return null;

  const overall = data.overall_score;

  return (
    <div className="enterprise-card rounded-3xl bg-white text-[#171D22] p-6 sm:p-8 space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-2 flex-1 min-w-[260px]">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            AI Evaluation &amp; Engineering Quality Score
          </div>
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="font-display text-5xl font-bold text-slate-900">
              {overall !== null ? overall : "—"}
            </span>
            <span className="text-lg font-semibold text-slate-500">/ 100</span>
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-xs font-semibold text-emerald-800">
              {data.evaluated_count} of {data.total_categories} categories measured
            </span>
            {data.last_evaluated_at && (
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Last evaluated: {data.last_evaluated_at}
              </span>
            )}
          </div>

          <div className="max-w-xl pt-2">
            <div className="h-3.5 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-200">
              <div
                className="h-full rounded-full bg-[#22C55E] transition-all duration-500"
                style={{ width: `${overall !== null ? overall : 0}%` }}
                role="progressbar"
                aria-valuenow={overall ?? 0}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Overall Quality Evaluation Score"
              />
            </div>
          </div>

          <p className="text-xs text-slate-600 max-w-2xl pt-1">{data.methodology_note}</p>
        </div>

        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          Re-evaluate
        </button>
      </div>

      <div>
        <h2 className="font-display text-xl font-bold text-slate-900 mb-4">Detailed Score Breakdown</h2>

        <div className="grid gap-5 md:grid-cols-2">
          {data.categories.map((cat) => {
            const notEvaluated = cat.score === null;
            return (
              <div key={cat.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900">{cat.title}</h3>
                    <div className="text-[11px] font-medium text-slate-500">{cat.measurement_type}</div>
                    {cat.previous_score && (
                      <div className="text-[11px] text-slate-600 mt-0.5">
                        Previous: <strong>{cat.previous_score}</strong> → Current:{" "}
                        <strong>{notEvaluated ? "Not Evaluated" : `${cat.score}/100`}</strong>
                      </div>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    {notEvaluated ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-300 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                        <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        Not Evaluated
                      </span>
                    ) : (
                      <span className="font-display text-lg font-bold text-slate-900">
                        {cat.score} <span className="text-xs font-normal text-slate-500">/ 100</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${notEvaluated ? "bg-slate-300" : "bg-[#22C55E]"}`}
                    style={{ width: `${notEvaluated ? 0 : cat.score}%` }}
                  />
                </div>

                <div className="space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Testing Evidence</div>
                  <ul className="space-y-1 text-xs text-slate-700">
                    {(cat.evidence || []).map((ev) => (
                      <li key={ev} className="flex items-start gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#22C55E] mt-0.5" aria-hidden="true" />
                        <span>{ev}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {cat.improvements_made?.length > 0 && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 space-y-1">
                    <div className="text-[11px] font-semibold text-emerald-900">Improvements Made</div>
                    <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-emerald-800">
                      {cat.improvements_made.map((imp) => (
                        <li key={imp}>{imp}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {cat.remaining_issues?.length > 0 && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-1">
                    <div className="text-[11px] font-semibold text-amber-900 flex items-center gap-1">
                      <AlertCircle className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                      Remaining Issues &amp; Limitations
                    </div>
                    <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-amber-900">
                      {cat.remaining_issues.map((iss) => (
                        <li key={iss}>{iss}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
