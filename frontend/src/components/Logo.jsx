export function Logo({ compact = false, darkText = false }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width="36"
        height="36"
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="2" y="2" width="36" height="36" rx="10" fill="#222C31" stroke="#B5F36D" strokeWidth="1.6" />
        <path
          d="M20 8C20 8 11.5 17.5 11.5 23.5C11.5 28.2 15.3 32 20 32C24.7 32 28.5 28.2 28.5 23.5C28.5 17.5 20 8 20 8Z"
          stroke="#B5F36D"
          strokeWidth="2"
          fill="rgba(22, 78, 82, 0.55)"
        />
        <circle cx="20" cy="22" r="2.2" fill="#FFFFFF" />
        <circle cx="16" cy="25.5" r="1.5" fill="#B5F36D" />
        <circle cx="24" cy="25.5" r="1.5" fill="#B5F36D" />
        <path d="M20 22L16 25.5M20 22L24 25.5" stroke="#EAF7F5" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
      {!compact && (
        <div className="leading-tight">
          <div className={`font-display text-base font-bold tracking-wide ${darkText ? "text-[#171D22]" : "text-white"}`}>
            AQUANEX <span className={darkText ? "text-[#164E52]" : "text-[#B5F36D]"}>AI</span>
          </div>
          <div className={`text-[10px] font-medium uppercase tracking-[0.14em] ${darkText ? "text-[#64716C]" : "text-[#B8C4C0]"}`}>
            Water Command
          </div>
        </div>
      )}
    </div>
  );
}
