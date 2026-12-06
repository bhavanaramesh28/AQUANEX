import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  Bell,
  BellRing,
  Bot,
  Camera,
  ChevronRight,
  FileWarning,
  FlaskConical,
  GitCompare,
  LayoutDashboard,
  Leaf,
  LogOut,
  Map as MapIcon,
  Menu,
  Network,
  Search,
  Settings,
  ShieldAlert,
  Sliders,
  TrendingUp,
  Wrench,
  X,
} from "lucide-react";
import { Logo } from "../components/Logo";

export const NAV_ITEMS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard, group: "core" },
  { id: "leaksense", label: "LeakSense AI", icon: Activity, group: "core" },
  { id: "aquapredict", label: "AquaPredict AI", icon: TrendingUp, group: "core" },
  { id: "gis", label: "SmartWater GIS", icon: MapIcon, group: "core" },
  { id: "digital-twin", label: "Digital Twin", icon: Network, group: "core" },
  { id: "quality-insights", label: "Water Quality Insights", icon: FlaskConical, group: "core" },
  { id: "risk", label: "Risk Assessment", icon: ShieldAlert, group: "core" },
  { id: "simulator", label: "What-if Simulator", icon: Sliders, group: "core" },
  { id: "reports", label: "Citizen Reports", icon: FileWarning, group: "core" },
  { id: "assistant", label: "Aqua Assistant", icon: Bot, group: "core" },
  { id: "maintenance", label: "Maintenance Center", icon: Wrench, group: "core" },
  { id: "analytics", label: "Reports & Analytics", icon: BarChart3, group: "core" },
  { id: "settings", label: "Settings", icon: Settings, group: "core" },
  { id: "early-warning", label: "Early Warning", icon: BellRing, group: "ext" },
  { id: "optimizer", label: "AQUA Optimizer", icon: GitCompare, group: "ext" },
  { id: "vision", label: "AQUA Vision", icon: Camera, group: "ext" },
  { id: "carbon", label: "AQUA Carbon", icon: Leaf, group: "ext" },
  { id: "quality", label: "Quality Score", icon: Award, group: "ext" },
];

export default function DashboardLayout({
  activeTab,
  onSelectTab,
  onBackToWelcome,
  session,
  onLogout,
  apiHealth,
  alertCount = 0,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const currentIdx = Math.max(0, NAV_ITEMS.findIndex((n) => n.id === activeTab));
  const prevItem = currentIdx > 0 ? NAV_ITEMS[currentIdx - 1] : null;
  const nextItem = currentIdx < NAV_ITEMS.length - 1 ? NAV_ITEMS[currentIdx + 1] : null;
  const currentLabel = NAV_ITEMS[currentIdx]?.label || "Overview";

  const q = searchQuery.trim().toLowerCase();
  const filteredCore = NAV_ITEMS.filter((n) => n.group === "core" && n.label.toLowerCase().includes(q));
  const filteredExt = NAV_ITEMS.filter((n) => n.group === "ext" && n.label.toLowerCase().includes(q));

  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape" && mobileOpen) setMobileOpen(false);
      if (!e.altKey) return;
      if (e.key === "ArrowRight" && nextItem) onSelectTab(nextItem.id);
      if (e.key === "ArrowLeft") {
        if (prevItem) onSelectTab(prevItem.id);
        else if (onBackToWelcome) onBackToWelcome();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nextItem, prevItem, onSelectTab, onBackToWelcome, mobileOpen]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    const firstMatch = filteredCore[0] || filteredExt[0];
    if (firstMatch) {
      onSelectTab(firstMatch.id);
      setMobileOpen(false);
    }
  }

  const renderNavBtn = ({ id, label, icon: Icon }) => {
    const active = activeTab === id;
    return (
      <button
        key={id}
        type="button"
        onClick={() => {
          onSelectTab(id);
          setMobileOpen(false);
        }}
        aria-current={active ? "page" : undefined}
        className={`lime-focus w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
          active
            ? "bg-[#B5F36D] text-[#171D22] font-bold shadow-xs"
            : "text-[#D5DFDC] hover:bg-[#2C383D] hover:text-white"
        }`}
      >
        <span className="flex items-center gap-2.5 truncate">
          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{label}</span>
        </span>
        {id === "early-warning" && alertCount > 0 && (
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
              active ? "bg-[#171D22] text-[#B5F36D]" : "bg-[#FEE2E2] text-[#991B1B]"
            }`}
          >
            {alertCount}
          </span>
        )}
      </button>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#171D22] text-white border-r border-[#222C31]">
      <div className="flex items-center justify-between px-4 py-4 border-b border-[#222C31]">
        <Link to="/home" aria-label="AQUANEX AI Home" className="lime-focus rounded-lg">
          <Logo />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lime-focus rounded-lg p-1.5 text-[#D5DFDC] hover:bg-[#2C383D] lg:hidden cursor-pointer"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Dashboard Sidebar" className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        <div className="space-y-1">
          <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#90A09A]">
            Command Modules
          </div>
          {filteredCore.map(renderNavBtn)}
        </div>

        {filteredExt.length > 0 && (
          <div className="space-y-1 pt-2 border-t border-[#222C31]">
            <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#90A09A]">
              AI Extensions
            </div>
            {filteredExt.map(renderNavBtn)}
          </div>
        )}
      </nav>

      <div className="border-t border-[#222C31] p-3.5 space-y-2.5 bg-[#171D22]">
        <div className="rounded-xl bg-[#222C31] px-3 py-2.5 text-xs">
          <div className="font-semibold text-white truncate">{session.name}</div>
          <div className="text-[11px] text-[#B5F36D] truncate">{session.role}</div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="lime-focus w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#2C383D] bg-[#222C31] px-3 py-2 text-xs font-medium text-[#D5DFDC] hover:bg-[#2C383D] hover:text-white cursor-pointer transition-colors"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F5F7F6] text-[#171D22]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-xl focus:bg-[#B5F36D] focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-[#171D22]"
      >
        Skip to main content
      </a>
      <div className="sr-only" role="status" aria-live="polite">
        {`Viewing ${currentLabel}, step ${currentIdx + 1} of ${NAV_ITEMS.length}`}
      </div>

      {/* Desktop Charcoal Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Dashboard navigation menu"
        >
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} aria-hidden="true" />
          <aside className="relative z-10 w-68 max-w-[85vw] h-full">{sidebarContent}</aside>
        </div>
      )}

      {/* Light Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[#E9EFEC] bg-white/95 backdrop-blur-sm px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-[#E9EFEC] p-2 text-[#171D22] hover:bg-[#F5F7F6] lg:hidden cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-[11px] font-medium text-[#64716C]">
                <span>AQUANEX AI</span>
                <ChevronRight className="h-3 w-3" aria-hidden="true" />
                <span>Command</span>
                <ChevronRight className="h-3 w-3" aria-hidden="true" />
                <span className="text-[#164E52] font-semibold">{currentLabel}</span>
              </nav>
              <h1 className="font-display text-lg font-bold text-[#171D22] leading-tight">{currentLabel}</h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <form onSubmit={handleSearchSubmit} className="relative hidden sm:block">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#64716C]" aria-hidden="true" />
              <label htmlFor="header-module-search" className="sr-only">Search dashboard modules</label>
              <input
                id="header-module-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search modules..."
                className="w-44 md:w-56 rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] py-1.5 pl-8 pr-3 text-xs text-[#171D22] placeholder:text-[#64716C] focus:border-[#164E52] focus:bg-white focus:outline-none"
              />
            </form>

            <button
              type="button"
              onClick={() => onSelectTab("early-warning")}
              aria-label={`Notifications (${alertCount} active warnings)`}
              className="relative rounded-xl border border-[#E9EFEC] bg-white p-2 text-[#171D22] hover:bg-[#F5F7F6] cursor-pointer"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {alertCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B5F36D] px-1 text-[10px] font-bold text-[#171D22]">
                  {alertCount}
                </span>
              )}
            </button>

            <span
              className={`hidden md:inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold ${
                apiHealth?.status === "ok"
                  ? "border-[#BBF7D0] bg-[#DCFCE7] text-[#166534]"
                  : "border-[#FDE68A] bg-[#FEF3C7] text-[#92400E]"
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-current" aria-hidden="true" />
              {apiHealth?.status === "ok" ? `Demo Simulation (${apiHealth.data_source})` : "Checking API..."}
            </span>

            <button
              type="button"
              onClick={() => onSelectTab("settings")}
              className="hidden md:inline-flex items-center gap-2 rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] px-3 py-1.5 text-xs font-semibold text-[#171D22] hover:bg-[#EAF7F5] cursor-pointer"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#171D22] text-[10px] font-bold text-[#B5F36D]">
                {(session.name || "A")[0].toUpperCase()}
              </span>
              <span className="max-w-[110px] truncate">{session.name}</span>
            </button>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          <div key={activeTab} className="animate-page-enter space-y-6">
            {children}
          </div>

          {/* Sequential Tour Stepper */}
          <nav
            aria-label="Sequential Page Navigation"
            className="enterprise-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3"
          >
            <button
              type="button"
              onClick={() => (prevItem ? onSelectTab(prevItem.id) : onBackToWelcome?.())}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E9EFEC] bg-[#F5F7F6] px-4 py-2 text-xs font-semibold text-[#171D22] hover:bg-[#EAF7F5] cursor-pointer transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {prevItem ? `Previous: ${prevItem.label}` : "Previous: About"}
            </button>

            <span className="text-[11px] font-medium text-[#64716C]">
              Module {currentIdx + 1} of {NAV_ITEMS.length} • Alt+← / Alt+→
            </span>

            {nextItem ? (
              <button
                type="button"
                onClick={() => onSelectTab(nextItem.id)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#B5F36D] px-4 py-2 text-xs font-bold text-[#171D22] hover:bg-[#A4E85A] cursor-pointer transition-colors"
              >
                Next: {nextItem.label}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSelectTab(NAV_ITEMS[0].id)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#171D22] px-4 py-2 text-xs font-bold text-[#B5F36D] hover:bg-[#222C31] cursor-pointer transition-colors"
              >
                Restart Tour: Overview
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </nav>
        </main>
      </div>
    </div>
  );
}
