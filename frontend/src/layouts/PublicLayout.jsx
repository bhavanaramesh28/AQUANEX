import { Link, NavLink } from "react-router-dom";
import { ArrowLeft, ArrowRight, LogOut } from "lucide-react";
import AnimatedWaterBackground from "../components/AnimatedWaterBackground";
import { Logo } from "../components/Logo";

const PUBLIC_PAGES = [
  { path: "/home", label: "Home" },
  { path: "/features", label: "Features" },
  { path: "/technology", label: "Technology" },
  { path: "/about", label: "About" },
];

export default function PublicLayout({ currentPath, onLogout, children }) {
  const idx = Math.max(0, PUBLIC_PAGES.findIndex((p) => p.path === currentPath));
  const prev = idx > 0 ? PUBLIC_PAGES[idx - 1] : null;
  const next = idx < PUBLIC_PAGES.length - 1 ? PUBLIC_PAGES[idx + 1] : null;

  return (
    <div className="min-h-screen bg-[#F5F7F6] text-[#171D22] flex flex-col relative overflow-x-hidden">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-xl focus:bg-[#B5F36D] focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-[#171D22]"
      >
        Skip to main content
      </a>
      <AnimatedWaterBackground />

      {/* Charcoal Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[#222C31] bg-[#171D22] text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link to="/home" aria-label="AQUANEX AI Home" className="lime-focus rounded-lg">
            <Logo />
          </Link>

          <nav aria-label="Public Pages" className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto">
            {PUBLIC_PAGES.map((p) => (
              <NavLink
                key={p.path}
                to={p.path}
                className={({ isActive }) =>
                  `lime-focus rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                    isActive
                      ? "bg-[#B5F36D] text-[#171D22]"
                      : "text-[#D5DFDC] hover:text-white hover:bg-[#2C383D]"
                  }`
                }
              >
                {p.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="lime-focus hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[#2C383D] bg-[#222C31] px-3 py-2 text-xs font-medium text-[#D5DFDC] hover:bg-[#2C383D] hover:text-white cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign Out
              </button>
            )}
            <Link
              to="/dashboard"
              className="lime-focus inline-flex items-center gap-1.5 rounded-xl bg-[#B5F36D] px-4 py-2 text-xs sm:text-sm font-bold text-[#171D22] hover:bg-[#A4E85A] transition-colors"
            >
              Dashboard
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} key={currentPath} className="relative z-10 flex-1 mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 animate-page-enter">
        {children}
      </main>

      <footer className="relative z-10 border-t border-[#E9EFEC] bg-white py-5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <div>
            <div className="font-display text-sm font-bold text-[#171D22]">AQUANEX AI</div>
            <p className="text-xs text-[#64716C]">Connecting Intelligence. Protecting Every Drop.</p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to={prev ? prev.path : "/login"}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] px-4 py-2 text-xs font-semibold text-[#171D22] hover:bg-[#EAF7F5]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Previous: {prev ? prev.label : "Login"}
            </Link>

            <span className="hidden md:inline text-[11px] font-medium text-[#64716C]">
              Page {idx + 1} of {PUBLIC_PAGES.length}
            </span>

            <Link
              to={next ? next.path : "/dashboard"}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#B5F36D] px-4 py-2 text-xs font-bold text-[#171D22] hover:bg-[#A4E85A]"
            >
              Next: {next ? next.label : "Overview"}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
