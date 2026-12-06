import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  BellRing,
  Building2,
  Camera,
  Cpu,
  Database,
  Droplets,
  Gauge,
  GitCompare,
  Globe2,
  Leaf,
  Lock,
  MapPin,
  Network,
  ShieldCheck,
  Sliders,
  TrendingUp,
  Users,
  Waves,
} from "lucide-react";
import PublicLayout from "../layouts/PublicLayout";

const PROBLEMS = [
  {
    icon: Droplets,
    title: "Undetected Pipeline Leakage",
    desc: "Subsurface pipe bursts and slow joint leaks waste treated municipal water long before manual inspection detects them.",
  },
  {
    icon: TrendingUp,
    title: "Unpredictable Water Shortages",
    desc: "Seasonal demand surges and weekday/weekend shifts leave distribution zones vulnerable without multi-day forecasting.",
  },
  {
    icon: Gauge,
    title: "Inefficient Water Monitoring",
    desc: "Siloed inlet, outlet, and pressure readings prevent utilities from spotting abnormal flow ratios in time.",
  },
  {
    icon: Cpu,
    title: "Lack of Predictive Intelligence",
    desc: "Reactive maintenance costs more than preventive dispatch guided by explainable ML anomaly scoring.",
  },
];

const SOLUTIONS = [
  {
    name: "LeakSense AI",
    badge: "Isolation Forest ML",
    desc: "Analyzes inlet/outlet water loss ratios, network pressure drops, and 7-day flow deviations with z-score explanations.",
    icon: Activity,
  },
  {
    name: "AquaPredict AI",
    badge: "Demand Regression",
    desc: "Forecasts 7–30 day zone water demand with held-out validation metrics (MAE, RMSE, MAPE) against naive baselines.",
    icon: Waves,
  },
  {
    name: "AQUA Digital Twin",
    badge: "Virtual Network",
    desc: "Interactive water plant and pipeline network displaying simulated flow, tank levels, and anomaly status.",
    icon: Network,
  },
  {
    name: "AQUA Optimizer",
    badge: "Allocation Engine",
    desc: "Priority-weighted zone distribution recommendations for essential services and vulnerable communities.",
    icon: GitCompare,
  },
  {
    name: "What-If Simulator",
    badge: "Scenario Planning",
    desc: "Compare supply, demand, pipeline availability, and storage scenarios instantaneously.",
    icon: Sliders,
  },
  {
    name: "SmartWater GIS & Vision",
    badge: "Map + Photo AI",
    desc: "Leaflet OpenStreetMap risk monitoring paired with AI-assisted infrastructure photograph screening.",
    icon: Camera,
  },
];

const WORKFLOW = [
  { step: "01", label: "Data Collection", icon: Database },
  { step: "02", label: "Data Processing", icon: Cpu },
  { step: "03", label: "AI Analysis", icon: Activity },
  { step: "04", label: "Risk Identification", icon: ShieldCheck },
  { step: "05", label: "Smart Alerts", icon: BellRing },
];

const IMPACTS = [
  {
    icon: Building2,
    title: "Smart Cities",
    desc: "Unifies urban pipeline telemetry, GIS mapping, and AI forecasting into a single municipal command center.",
  },
  {
    icon: ShieldCheck,
    title: "Water Management Authorities",
    desc: "Prioritizes field inspection crews using transparent 0–100 risk rankings and what-if supply balancing.",
  },
  {
    icon: Users,
    title: "Local Communities",
    desc: "Empowers citizens to report leaks or low pressure with trackable reference IDs and privacy-safe updates.",
  },
  {
    icon: Leaf,
    title: "Environmental Sustainability",
    desc: "Reduces non-revenue water loss, pumping energy waste, and stress on freshwater reservoirs.",
  },
];

const TECH_STACK = [
  { name: "React 19 + Vite", role: "Modular interactive SPA with lazy-loaded views" },
  { name: "Tailwind CSS", role: "Charcoal + Neon Lime enterprise SaaS design system" },
  { name: "Python + FastAPI", role: "High-speed typed REST API & Pydantic validation" },
  { name: "Scikit-learn", role: "IsolationForest leak detection & LinearRegression forecasting" },
  { name: "Pandas + NumPy", role: "Feature engineering, rolling averages & time-series prep" },
  { name: "SQLite", role: "Persistent citizen reports, readings, lab logs & audit logs" },
  { name: "Leaflet + OpenStreetMap", role: "Interactive GIS zone & community issue mapping" },
  { name: "Recharts + Pillow", role: "Enterprise analytics charts & photo screening" },
  { name: "Gemini API", role: "Multilingual AI assistant (EN/KN/HI) & vision with fallback" },
];

function SmartCityHeroVisual() {
  return (
    <div className="charcoal-card rounded-3xl p-5 shadow-lg">
      <div className="flex items-center justify-between border-b border-[#2C383D] pb-3 mb-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-white">
          <span className="h-2.5 w-2.5 rounded-full bg-[#B5F36D]" />
          Smart Water Telemetry Command Mesh
        </div>
        <span className="rounded-full bg-[#B5F36D]/15 border border-[#B5F36D]/40 px-2.5 py-0.5 text-[11px] font-semibold text-[#B5F36D]">
          Demo Simulation
        </span>
      </div>

      <svg
        viewBox="0 0 540 310"
        className="w-full h-auto"
        role="img"
        aria-label="Smart city water pipeline telemetry diagram"
      >
        <rect width="540" height="310" rx="14" fill="#171D22" />
        <g stroke="#2C383D" strokeWidth="1">
          <path d="M30 80H510M30 155H510M30 230H510" />
          <path d="M100 30V280M230 30V280M360 30V280M460 30V280" />
        </g>

        {/* Source & Treatment blocks */}
        <rect x="44" y="92" width="110" height="66" rx="10" fill="#222C31" stroke="#164E52" strokeWidth="1.6" />
        <text x="99" y="118" textAnchor="middle" fill="#EAF7F5" fontSize="10" fontWeight="700">RESERVOIR</text>
        <text x="99" y="136" textAnchor="middle" fill="#B5F36D" fontSize="11" fontWeight="700">78% Cap</text>

        {/* Animated distribution flow */}
        <path
          d="M154 125 H240 L290 165 H390 L435 125 H490"
          fill="none"
          stroke="#164E52"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <path
          d="M154 125 H240 L290 165 H390 L435 125 H490"
          fill="none"
          stroke="#B5F36D"
          strokeWidth="3"
          strokeLinecap="round"
          className="animate-pipe-flow"
        />
        <path d="M240 125 V230 H390 L390 165" fill="none" stroke="#38BDF8" strokeWidth="2.4" className="animate-pipe-flow" />

        {/* Sensor nodes */}
        <circle cx="240" cy="125" r="7" fill="#B5F36D" />
        <circle cx="340" cy="165" r="8" fill="#EF4444" />
        <circle cx="340" cy="165" r="15" fill="none" stroke="#EF4444" strokeOpacity="0.5" />
        <circle cx="465" cy="125" r="7" fill="#22C55E" />

        <rect x="175" y="42" width="150" height="44" rx="8" fill="#222C31" stroke="#2C383D" />
        <text x="188" y="61" fill="#B5F36D" fontSize="10" fontWeight="700">AquaPredict AI</text>
        <text x="188" y="76" fill="#FFFFFF" fontSize="10">7-Day Demand Forecast</text>

        <rect x="295" y="212" width="185" height="44" rx="8" fill="#222C31" stroke="#EF4444" strokeOpacity="0.7" />
        <text x="308" y="231" fill="#FCA5A5" fontSize="10" fontWeight="700">LeakSense Anomaly</text>
        <text x="308" y="246" fill="#FFFFFF" fontSize="10">Pressure Drop Flagged</text>
      </svg>

      <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
        <div className="rounded-xl bg-[#171D22] p-2.5 border border-[#2C383D]">
          <div className="text-[11px] text-[#90A09A]">ML Detection</div>
          <div className="font-display text-sm font-bold text-[#B5F36D]">Isolation Forest</div>
        </div>
        <div className="rounded-xl bg-[#171D22] p-2.5 border border-[#2C383D]">
          <div className="text-[11px] text-[#90A09A]">Forecasting</div>
          <div className="font-display text-sm font-bold text-white">7–30 Days</div>
        </div>
        <div className="rounded-xl bg-[#171D22] p-2.5 border border-[#2C383D]">
          <div className="text-[11px] text-[#90A09A]">Digital Twin</div>
          <div className="font-display text-sm font-bold text-[#EAF7F5]">6 Demo Zones</div>
        </div>
      </div>
    </div>
  );
}

export function HomePage({ onLogout }) {
  return (
    <PublicLayout currentPath="/home" onLogout={onLogout}>
      <section className="py-4 lg:py-10">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#CBEAE5] bg-[#EAF7F5] px-3.5 py-1.5 text-xs font-semibold text-[#164E52]">
              <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
              Enterprise Smart-City Water Command Platform
            </div>
            <h1 className="font-display text-4xl font-bold leading-tight tracking-tight text-[#171D22] sm:text-5xl">
              Every Drop Matters. <span className="text-[#164E52]">Every Prediction Counts.</span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[#46534E] sm:text-lg">
              AI-Powered Smart Water Monitoring, Leak Detection and Shortage Prediction Platform. Transforming water management through predictive analytics and intelligent monitoring.
            </p>
            <div className="flex flex-wrap gap-3.5 pt-2">
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-[#B5F36D] px-6 py-3 text-sm font-bold text-[#171D22] hover:bg-[#A4E85A] transition-colors shadow-xs"
              >
                Explore Dashboard
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/features"
                className="inline-flex items-center gap-2 rounded-xl border border-[#E9EFEC] bg-white px-6 py-3 text-sm font-semibold text-[#171D22] hover:bg-[#EAF7F5] transition-colors"
              >
                Explore Features
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <SmartCityHeroVisual />
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

export function FeaturesPage({ onLogout }) {
  return (
    <PublicLayout currentPath="/features" onLogout={onLogout}>
      <div className="space-y-10">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#164E52]">Features &amp; AI Modules</p>
          <h1 className="mt-2 font-display text-3xl font-bold text-[#171D22] sm:text-4xl">
            Integrated Intelligence Across Every Water Zone
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#46534E]">
            Detect anomalies, forecast shortages, simulate pipeline scenarios, and optimize municipal allocations from one platform.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {SOLUTIONS.map(({ name, badge, desc, icon: Icon }) => (
            <div key={name} className="enterprise-card rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#171D22] text-[#B5F36D]">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <span className="rounded-full border border-[#CBEAE5] bg-[#EAF7F5] px-3 py-1 text-[11px] font-semibold text-[#164E52]">
                    {badge}
                  </span>
                </div>
                <h2 className="mt-5 font-display text-xl font-bold text-[#171D22]">{name}</h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[#46534E]">{desc}</p>
              </div>
              <Link
                to="/dashboard"
                className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-[#164E52] hover:underline"
              >
                Open in Dashboard <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          ))}
        </div>

        <section className="enterprise-card rounded-3xl p-6 sm:p-8">
          <h2 className="font-display text-xl font-bold text-[#171D22] mb-6">5-Stage Intelligence Pipeline</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {WORKFLOW.map(({ step, label, icon: Icon }) => (
              <div key={step} className="rounded-2xl border border-[#E9EFEC] bg-[#F5F7F6] p-4 text-center">
                <span className="text-[11px] font-bold tracking-widest text-[#164E52]">STEP {step}</span>
                <div className="mx-auto my-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#171D22] text-[#B5F36D]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="font-display text-sm font-semibold text-[#171D22]">{label}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}

export function TechnologyPage({ onLogout }) {
  return (
    <PublicLayout currentPath="/technology" onLogout={onLogout}>
      <div className="space-y-10">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#164E52]">Technology Stack</p>
          <h1 className="mt-2 font-display text-3xl font-bold text-[#171D22] sm:text-4xl">
            Production-Grade AI, ML &amp; Web Architecture
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#46534E]">
            Built with clean separation between React interactive visualizations, FastAPI validation, and Scikit-learn machine learning models.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TECH_STACK.map(({ name, role }) => (
            <div key={name} className="enterprise-card rounded-2xl p-5">
              <div className="font-display text-base font-bold text-[#164E52]">{name}</div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#46534E]">{role}</p>
            </div>
          ))}
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="enterprise-card rounded-2xl p-6 space-y-2">
            <div className="flex items-center gap-2 font-display text-base font-bold text-[#171D22]">
              <Lock className="h-5 w-5 text-[#164E52]" aria-hidden="true" />
              Security &amp; Privacy First
            </div>
            <p className="text-xs leading-relaxed text-[#46534E]">
              Parameterized SQLite queries, HMAC-verified admin credentials, HttpOnly signed session cookies, magic-byte file upload validation, IP sliding-window rate limiting, and zero citizen PII exposed on public endpoints.
            </p>
          </div>
          <div className="enterprise-card rounded-2xl p-6 space-y-2">
            <div className="flex items-center gap-2 font-display text-base font-bold text-[#171D22]">
              <MapPin className="h-5 w-5 text-[#164E52]" aria-hidden="true" />
              Honest Simulated Telemetry
            </div>
            <p className="text-xs leading-relaxed text-[#46534E]">
              Every chart, GIS pin, and ML metric clearly distinguishes deterministic simulated demonstration readings from live IoT feeds and excludes unverified items from evaluation claims.
            </p>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export function AboutPage({ onLogout }) {
  return (
    <PublicLayout currentPath="/about" onLogout={onLogout}>
      <div className="space-y-10">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#164E52]">About AQUANEX AI</p>
          <h1 className="mt-2 font-display text-3xl font-bold text-[#171D22] sm:text-4xl">
            Why Urban Water Networks Need Predictive Intelligence
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#46534E]">
            Traditional water utilities discover pipeline leaks and seasonal deficits only after service disruptions occur. AQUANEX AI connects anomaly detection, forecasting, and community intelligence.
          </p>
        </div>

        <div>
          <h2 className="font-display text-xl font-bold text-[#171D22] mb-4">The Core Challenges</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {PROBLEMS.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="enterprise-card rounded-2xl p-5">
                <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF7F5] text-[#164E52]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="font-display text-base font-semibold text-[#171D22]">{title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#46534E]">{desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 className="font-display text-xl font-bold text-[#171D22] mb-4">Who AQUANEX AI Supports</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {IMPACTS.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="enterprise-card rounded-2xl p-5">
                <Icon className="h-6 w-6 text-[#166534]" aria-hidden="true" />
                <h3 className="mt-3 font-display text-base font-semibold text-[#171D22]">{title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#46534E]">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

export default HomePage;
