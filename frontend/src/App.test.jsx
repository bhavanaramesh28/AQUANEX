import fs from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import axe from "axe-core";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import App from "./App";
import { NAV_ITEMS } from "./layouts/DashboardLayout";
import AquaAssistantView from "./pages/AquaAssistantView";
import { AboutPage, FeaturesPage, HomePage, TechnologyPage } from "./pages/LandingPage";
import QualityAssessmentView from "./pages/QualityAssessmentView";

async function runAxeCheck(ui, pageName) {
  const { container, unmount } = render(ui);
  // jsdom does not render CSS paint/canvas so color-contrast cannot be computed reliably here
  const results = await axe.run(container, {
    rules: { "color-contrast": { enabled: false } },
  });
  unmount();
  return {
    page: pageName,
    violations: results.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length })),
    passes: results.passes.length,
  };
}

describe("AQUANEX AI Frontend & Accessibility (axe-core)", () => {
  it("opens directly on the Home page without a login gate", () => {
    sessionStorage.clear();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ authenticated: false }) })
    );
    render(<App />);
    expect(screen.getAllByText(/Every Drop Matters\./i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Sign In to AQUANEX AI/i)).toBeNull();
    vi.unstubAllGlobals();
  });

  it("renders Home, Features, Technology, and About as strictly individual pages", () => {
    const { unmount: u1 } = render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );
    expect(screen.getAllByText(/Every Drop Matters\./i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/5-Stage Intelligence Pipeline/i)).toBeNull();
    expect(screen.queryByText(/Who AQUANEX AI Supports/i)).toBeNull();
    u1();

    const { unmount: u2 } = render(
      <MemoryRouter>
        <FeaturesPage />
      </MemoryRouter>
    );
    expect(screen.getByText(/5-Stage Intelligence Pipeline/i)).toBeTruthy();
    expect(screen.queryByText(/Every Drop Matters\./i)).toBeNull();
    u2();

    const { unmount: u3 } = render(
      <MemoryRouter>
        <TechnologyPage />
      </MemoryRouter>
    );
    expect(screen.getByText(/Production-Grade AI, ML & Web Architecture/i)).toBeTruthy();
    expect(screen.queryByText(/5-Stage Intelligence Pipeline/i)).toBeNull();
    u3();

    render(
      <MemoryRouter>
        <AboutPage />
      </MemoryRouter>
    );
    expect(screen.getByText(/Who AQUANEX AI Supports/i)).toBeTruthy();
    expect(screen.queryByText(/Production-Grade AI, ML & Web Architecture/i)).toBeNull();
  });

  it("exposes all next-gen modules in dashboard navigation", () => {
    const ids = NAV_ITEMS.map((item) => item.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        "overview",
        "leaksense",
        "aquapredict",
        "digital-twin",
        "simulator",
        "optimizer",
        "vision",
        "assistant",
        "early-warning",
        "gis",
        "risk",
        "reports",
        "quality-insights",
        "carbon",
        "maintenance",
        "analytics",
        "settings",
      ])
    );
  });

  it("renders honest Quality Assessment with Not Evaluated state from API", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          overall_score: 88,
          evaluated_count: 5,
          total_categories: 6,
          last_evaluated_at: "2026-12-05T06:15:00Z",
          methodology_note: "Evaluated only from automated checks.",
          categories: [
            {
              id: "code_quality",
              title: "Code Quality",
              score: 90,
              previous_score: "85",
              status: "Evaluated",
              measurement_type: "Automated Measurement",
              evidence: ["13/13 modules parsed cleanly"],
              improvements_made: ["Split security helpers into app/security.py"],
              remaining_issues: [],
              recommendations: [],
            },
            {
              id: "accessibility",
              title: "Accessibility",
              score: null,
              previous_score: "Not Evaluated",
              status: "Not Evaluated",
              measurement_type: "Not Evaluated",
              evidence: ["No axe-core audit run yet"],
              improvements_made: [],
              remaining_issues: ["Run axe-core audit"],
              recommendations: ["Run Lighthouse"],
            },
          ],
        }),
      })
    );

    render(<QualityAssessmentView />);
    expect(await screen.findByText("Detailed Score Breakdown")).toBeTruthy();
    expect(screen.getByText("88")).toBeTruthy();
    expect(screen.getAllByText("Not Evaluated").length).toBeGreaterThan(0);
  });

  it("uses VITE_API_BASE_URL without trailing slashes for requests", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://aquanex-api.vercel.app/");
    vi.resetModules();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ authenticated: true, name: "Tester", role: "Analyst", role_code: "analyst" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const { api, API_BASE_URL } = await import("./services/api");
    expect(API_BASE_URL).toBe("https://aquanex-api.vercel.app");

    await api.login({ username: "Tester", admin_token: null });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://aquanex-api.vercel.app/api/auth/login",
      expect.objectContaining({
        credentials: "include",
        method: "POST",
      })
    );
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("passes automated axe-core WCAG structural/ARIA rules across core pages", async () => {
    const pages = [
      await runAxeCheck(
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>,
        "HomePage"
      ),
      await runAxeCheck(
        <MemoryRouter>
          <FeaturesPage />
        </MemoryRouter>,
        "FeaturesPage"
      ),
      await runAxeCheck(
        <MemoryRouter>
          <TechnologyPage />
        </MemoryRouter>,
        "TechnologyPage"
      ),
      await runAxeCheck(
        <MemoryRouter>
          <AboutPage />
        </MemoryRouter>,
        "AboutPage"
      ),
      await runAxeCheck(<AquaAssistantView isLight={false} />, "AquaAssistantView"),
    ];

    const totalViolations = pages.reduce((sum, p) => sum + p.violations.length, 0);
    const report = {
      tool: "axe-core (Vitest jsdom)",
      timestamp: new Date().toISOString(),
      pages_audited: pages.length,
      total_violations: totalViolations,
      total_rule_passes: pages.reduce((sum, p) => sum + p.passes, 0),
      limitation: "Executed in jsdom without browser layout paint; live Chrome Lighthouse contrast & screen-reader testing remain manual.",
      pages,
    };
    fs.writeFileSync(path.resolve(process.cwd(), "axe-report.json"), JSON.stringify(report, null, 2));
    expect(totalViolations).toBe(0);
  }, 20000);
});
