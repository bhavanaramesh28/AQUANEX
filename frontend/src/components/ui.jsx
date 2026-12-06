import { AlertCircle, AlertTriangle, CheckCircle2, Database, Info, Loader2, RefreshCw } from "lucide-react";

const STATUS_MAP = {
  low: "bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]",
  none: "bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]",
  normal: "bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]",
  surplus: "bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]",
  completed: "bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]",
  resolved: "bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]",
  medium: "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]",
  watch: "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]",
  warning: "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]",
  scheduled: "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]",
  high: "bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]",
  critical: "bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]",
  shortage: "bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]",
  urgent: "bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]",
  info: "bg-[#DBEAFE] text-[#1E40AF] border-[#BFDBFE]",
};

export function RiskBadge({ level, label }) {
  const key = String(level || "info").toLowerCase();
  const cls = STATUS_MAP[key] || "bg-[#EAF7F5] text-[#164E52] border-[#CBEAE5]";
  const Icon =
    key === "high" || key === "critical" || key === "shortage" || key === "urgent"
      ? AlertTriangle
      : key === "medium" || key === "watch" || key === "warning" || key === "scheduled"
      ? AlertCircle
      : key === "info"
      ? Info
      : CheckCircle2;

  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${cls}`}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label || level}</span>
    </span>
  );
}

export function SimulatedBanner({ text }) {
  return (
    <div
      className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[#CBEAE5] bg-[#EAF7F5] px-4 py-2.5 text-xs font-medium text-[#164E52]"
      role="status"
    >
      <Database className="h-4 w-4 shrink-0 text-[#164E52]" aria-hidden="true" />
      <span>
        {text ||
          "DEMO SIMULATION DATA: Telemetry, zone coordinates, and baseline sensor streams are deterministic prototype simulations (not live municipal IoT sensors)."}
      </span>
    </div>
  );
}

export function Panel({ children, className = "", highlight = false }) {
  return (
    <section
      className={`enterprise-card rounded-2xl p-5 text-[#171D22] ${
        highlight ? "ring-1 ring-[#B5F36D] border-[#B5F36D]" : ""
      } ${className}`}
    >
      {children}
    </section>
  );
}

export function LoadingState({ label = "Loading analytics..." }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="enterprise-card flex flex-col items-center justify-center gap-3 rounded-2xl p-12 text-center"
    >
      <Loader2 className="h-8 w-8 animate-spin text-[#164E52]" aria-hidden="true" />
      <p className="text-sm font-medium text-[#46534E]">{label}</p>
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FECACA] bg-[#FEE2E2] p-4 text-sm text-[#991B1B]"
    >
      <div className="flex items-center gap-2.5">
        <AlertTriangle className="h-5 w-5 shrink-0 text-[#991B1B]" aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#991B1B]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-red-50 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBD5D0] bg-[#F5F7F6] p-10 text-center">
      {Icon && <Icon className="mb-3 h-9 w-9 text-[#164E52]/70" aria-hidden="true" />}
      <h3 className="font-display text-base font-semibold text-[#171D22]">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-[#46534E]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
