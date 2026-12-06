import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, KeyRound, Lock, ShieldCheck, Sparkles, User } from "lucide-react";
import AnimatedWaterBackground from "../components/AnimatedWaterBackground";
import { Logo } from "../components/Logo";
import { api } from "../services/api";

const DEMO_PROFILES = [
  {
    id: "analyst",
    label: "Demo Analyst",
    name: "Ananya Sharma (Water Analyst)",
    roleHint: "Water Operations Analyst • Ready without Admin Token",
  },
  {
    id: "engineer",
    label: "Field Engineer",
    name: "Rohan Verma (Field Engineer)",
    roleHint: "LeakSense & Digital Twin Diagnostics",
  },
  {
    id: "command",
    label: "Command Lead",
    name: "Administrator",
    roleHint: "Command Centre (optional ADMIN_TOKEN for moderation)",
  },
];

export default function LoginPage({ onLogin }) {
  const navigate = useNavigate();
  const [operatorName, setOperatorName] = useState(DEMO_PROFILES[0].name);
  const [adminToken, setAdminToken] = useState("");
  const [activeDemoId, setActiveDemoId] = useState(DEMO_PROFILES[0].id);
  const [autofillNote, setAutofillNote] = useState(
    `Demo autofill active: ${DEMO_PROFILES[0].name}`
  );
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function applyDemoProfile(profile) {
    setError("");
    setActiveDemoId(profile.id);
    setOperatorName(profile.name);
    setAdminToken("");
    setAutofillNote(`Autofilled ${profile.label}: ${profile.name}`);
  }

  async function signInWithCredentials(nameValue, tokenValue) {
    setError("");
    const trimmedName = nameValue.trim();
    if (trimmedName.length < 2) {
      setError("Please enter an operator display name (at least 2 characters).");
      return;
    }

    setLoading(true);
    try {
      const res = await api.login({
        username: trimmedName,
        admin_token: tokenValue.trim() || null,
      });
      onLogin({
        authenticated: true,
        name: res.name,
        role: res.role,
        role_code: res.role_code,
      });
      navigate("/home");
    } catch (err) {
      setError(err.message || "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    await signInWithCredentials(operatorName, adminToken);
  }

  async function handleDemoQuickSignIn() {
    const profile = DEMO_PROFILES.find((p) => p.id === activeDemoId) || DEMO_PROFILES[0];
    applyDemoProfile(profile);
    await signInWithCredentials(profile.name, "");
  }

  return (
    <div className="min-h-screen bg-[#171D22] text-white flex flex-col justify-center px-4 py-12 relative overflow-hidden">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-xl focus:bg-[#B5F36D] focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-[#171D22]"
      >
        Skip to sign-in form
      </a>
      <AnimatedWaterBackground dark />

      <main id="main-content" tabIndex={-1} className="relative z-10 mx-auto w-full max-w-md space-y-5 animate-page-enter">
        <div className="flex items-center justify-between text-xs text-[#B8C4C0]">
          <span className="rounded-full bg-[#222C31] border border-[#2C383D] px-3 py-1 font-semibold text-[#B5F36D]">
            Page 1 • Operator Login
          </span>
          <span>Next: Home →</span>
        </div>

        <section aria-labelledby="login-heading" className="charcoal-card rounded-3xl p-7 shadow-xl">
          <Logo />
          <h1 id="login-heading" className="mt-6 font-display text-2xl font-bold text-white">
            Sign In to AQUANEX AI
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#B8C4C0]">
            Enterprise Smart Water Command &amp; Control. Demo operator credentials are autofilled below for instant evaluation, or enter your backend <code className="text-[#B5F36D]">ADMIN_TOKEN</code> for moderation access.
          </p>

          <div className="mt-5 rounded-2xl border border-[#2C383D] bg-[#171D22] p-3.5" aria-label="Demo autofill profiles">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#B5F36D]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Demo Autofill Details
              </span>
              <button
                type="button"
                onClick={() => applyDemoProfile(DEMO_PROFILES[0])}
                className="lime-focus text-[11px] font-semibold text-[#B8C4C0] hover:text-[#B5F36D] underline cursor-pointer"
              >
                Reset Demo
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_PROFILES.map((profile) => {
                const isSelected = activeDemoId === profile.id;
                return (
                  <button
                    key={profile.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => applyDemoProfile(profile)}
                    className={`lime-focus rounded-xl px-2.5 py-2 text-[11px] font-semibold transition-colors cursor-pointer border ${
                      isSelected
                        ? "bg-[#B5F36D] text-[#171D22] border-[#B5F36D]"
                        : "bg-[#222C31] text-[#E6ECEA] border-[#2C383D] hover:border-[#B5F36D]/60"
                    }`}
                  >
                    {profile.label}
                  </button>
                );
              })}
            </div>
            <p aria-live="polite" className="mt-2 text-[11px] text-[#B8C4C0]">
              {autofillNote}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            <div>
              <label htmlFor="operator-name" className="block text-xs font-semibold text-white mb-1.5">
                Operator Name <span aria-hidden="true" className="text-[#B5F36D]">*</span>
              </label>
              <div className="relative">
                <User className="absolute left-3 top-2.5 h-4 w-4 text-[#B5F36D]" aria-hidden="true" />
                <input
                  id="operator-name"
                  type="text"
                  value={operatorName}
                  onChange={(e) => setOperatorName(e.target.value)}
                  aria-required="true"
                  aria-invalid={Boolean(error && operatorName.trim().length < 2)}
                  aria-describedby={error ? "login-error" : undefined}
                  className="lime-focus w-full rounded-xl border border-[#2C383D] bg-[#171D22] py-2 pl-9 pr-3 text-sm text-white focus:border-[#B5F36D] focus:outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="admin-token" className="block text-xs font-semibold text-white mb-1.5">
                Admin Token <span className="text-[#90A09A] font-normal">(Optional)</span>
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-2.5 h-4 w-4 text-[#B5F36D]" aria-hidden="true" />
                <input
                  id="admin-token"
                  type="password"
                  autoComplete="off"
                  value={adminToken}
                  onChange={(e) => setAdminToken(e.target.value)}
                  placeholder="Optional — leave blank for demo analyst mode"
                  aria-describedby="admin-token-hint"
                  className="lime-focus w-full rounded-xl border border-[#2C383D] bg-[#171D22] py-2 pl-9 pr-3 text-sm text-white placeholder:text-[#64716C] focus:border-[#B5F36D] focus:outline-none"
                />
              </div>
              <p id="admin-token-hint" className="mt-1 text-[11px] text-[#90A09A]">
                Verified server-side via HMAC; stored only in signed HttpOnly session cookies.
              </p>
            </div>

            {error && (
              <div id="login-error" role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEE2E2] p-3 text-xs font-medium text-[#991B1B]">
                {error}
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="submit"
                disabled={loading}
                className="lime-focus w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#B5F36D] px-4 py-2.5 text-sm font-bold text-[#171D22] hover:bg-[#A4E85A] disabled:opacity-60 cursor-pointer transition-colors"
              >
                <Lock className="h-4 w-4" aria-hidden="true" />
                {loading ? "Verifying..." : "Sign In & Continue"}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleDemoQuickSignIn}
                className="lime-focus w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#2C383D] bg-[#171D22] px-4 py-2 text-xs font-semibold text-[#E6ECEA] hover:border-[#B5F36D] hover:text-[#B5F36D] disabled:opacity-60 cursor-pointer transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#B5F36D]" aria-hidden="true" />
                Use Demo Autofill &amp; Enter Platform
              </button>
            </div>
          </form>

          <div className="mt-5 flex items-start gap-2 rounded-xl bg-[#171D22] p-3 text-[11px] text-[#B8C4C0] border border-[#2C383D]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#B5F36D]" aria-hidden="true" />
            <span>
              Security: Credentials are verified via <code className="text-[#B5F36D]">/api/auth/login</code> and never stored in client storage.
            </span>
          </div>
        </section>
      </main>
    </div>
  );
}
