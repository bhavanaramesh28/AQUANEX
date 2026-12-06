import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import DashboardPage from "./pages/DashboardPage";
import { AboutPage, FeaturesPage, HomePage, TechnologyPage } from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import { api } from "./services/api";

const DEFAULT_SESSION = {
  authenticated: false,
  name: "Municipal Operator",
  role: "Water Operations Analyst",
  role_code: "analyst",
};

function readSession() {
  try {
    const raw = sessionStorage.getItem("aquanex_session");
    if (!raw) return DEFAULT_SESSION;
    const parsed = JSON.parse(raw);
    // Strip any legacy raw token if present
    return {
      authenticated: Boolean(parsed.authenticated),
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
            name: res.name || "Municipal Operator",
            role: res.role || "Water Operations Analyst",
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

  function handleLogout() {
    api.logout().catch(() => {});
    setSession(DEFAULT_SESSION);
    try {
      sessionStorage.removeItem("aquanex_session");
    } catch {
      // ignore
    }
  }

  const guard = (element) => (session.authenticated ? element : <Navigate to="/login" replace />);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={session.authenticated ? <Navigate to="/home" replace /> : <LoginPage onLogin={saveSession} />} />
        <Route path="/login" element={<LoginPage onLogin={saveSession} />} />
        <Route path="/welcome" element={<Navigate to="/home" replace />} />
        <Route path="/home" element={guard(<HomePage onLogout={handleLogout} />)} />
        <Route path="/features" element={guard(<FeaturesPage onLogout={handleLogout} />)} />
        <Route path="/technology" element={guard(<TechnologyPage onLogout={handleLogout} />)} />
        <Route path="/about" element={guard(<AboutPage onLogout={handleLogout} />)} />
        <Route
          path="/dashboard"
          element={guard(
            <DashboardPage
              session={session}
              onElevateAdmin={(elevated) =>
                saveSession({
                  ...session,
                  role: elevated ? "Utility Administrator" : "Water Operations Analyst",
                  role_code: elevated ? "admin" : "analyst",
                })
              }
              onLogout={handleLogout}
            />
          )}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
