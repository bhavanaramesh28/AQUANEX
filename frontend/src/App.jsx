import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import DashboardPage from "./pages/DashboardPage";
import { AboutPage, FeaturesPage, HomePage, TechnologyPage } from "./pages/LandingPage";
import { api } from "./services/api";

const DEFAULT_SESSION = {
  authenticated: true,
  name: "Administrator",
  role: "Water Operations Analyst",
  role_code: "analyst",
};

function readSession() {
  try {
    const raw = sessionStorage.getItem("aquanex_session");
    if (!raw) return DEFAULT_SESSION;
    const parsed = JSON.parse(raw);
    return {
      authenticated: true,
      name: parsed.name || DEFAULT_SESSION.name,
      role: parsed.role || DEFAULT_SESSION.role,
      role_code: parsed.role_code || "analyst",
    };
  } catch {
    return DEFAULT_SESSION;
  }
}

export default function App() {
  const [session, setSession] = useState(readSession);

  useEffect(() => {
    api
      .session()
      .then((res) => {
        if (res.authenticated) {
          saveSession({
            authenticated: true,
            name: res.name || DEFAULT_SESSION.name,
            role: res.role || DEFAULT_SESSION.role,
            role_code: res.role_code || "analyst",
          });
        }
      })
      .catch(() => {});
  }, []);

  function saveSession(next) {
    const safe = {
      authenticated: true,
      name: next.name || DEFAULT_SESSION.name,
      role: next.role || DEFAULT_SESSION.role,
      role_code: next.role_code || "analyst",
    };
    setSession(safe);
    try {
      sessionStorage.setItem("aquanex_session", JSON.stringify(safe));
    } catch {
      // ignore storage errors
    }
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/home" replace />} />
        <Route path="/login" element={<Navigate to="/home" replace />} />
        <Route path="/welcome" element={<Navigate to="/home" replace />} />
        <Route path="/home" element={<HomePage />} />
        <Route path="/features" element={<FeaturesPage />} />
        <Route path="/technology" element={<TechnologyPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route
          path="/dashboard"
          element={
            <DashboardPage
              session={session}
              onElevateAdmin={(elevated) =>
                saveSession({
                  ...session,
                  role: elevated ? "Utility Administrator" : "Water Operations Analyst",
                  role_code: elevated ? "admin" : "analyst",
                })
              }
            />
          }
        />
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
