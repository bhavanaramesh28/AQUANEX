import { Suspense, lazy, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LoadingState } from "../components/ui";
import DashboardLayout from "../layouts/DashboardLayout";
import { api } from "../services/api";

const OverviewView = lazy(() => import("./OverviewView"));
const LeakSenseView = lazy(() => import("./LeakSenseView"));
const AquaPredictView = lazy(() => import("./AquaPredictView"));
const SmartWaterGisView = lazy(() => import("./SmartWaterGisView"));
const DigitalTwinView = lazy(() => import("./DigitalTwinView"));
const WaterQualityInsightsView = lazy(() => import("./WaterQualityInsightsView"));
const RiskAssessmentView = lazy(() => import("./RiskAssessmentView"));
const WhatIfSimulatorView = lazy(() => import("./WhatIfSimulatorView"));
const CitizenReportsView = lazy(() => import("./CitizenReportsView"));
const AquaAssistantView = lazy(() => import("./AquaAssistantView"));
const MaintenanceView = lazy(() => import("./MaintenanceView"));
const ReportsAnalyticsView = lazy(() => import("./ReportsAnalyticsView"));
const SettingsView = lazy(() => import("./SettingsView"));
const EarlyWarningView = lazy(() => import("./EarlyWarningView"));
const OptimizerView = lazy(() => import("./OptimizerView"));
const AquaVisionView = lazy(() => import("./AquaVisionView"));
const AquaCarbonView = lazy(() => import("./AquaCarbonView"));
const QualityAssessmentView = lazy(() => import("./QualityAssessmentView"));

export default function DashboardPage({ session, onElevateAdmin, onLogout }) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("overview");
  const [apiHealth, setApiHealth] = useState(null);
  const [alertCount, setAlertCount] = useState(0);

  useEffect(() => {
    api.health().then(setApiHealth).catch(() => setApiHealth({ status: "offline" }));
    api.earlyWarnings().then((res) => setAlertCount(res.total_alerts || 0)).catch(() => {});
  }, []);

  function handleLogout() {
    onLogout();
    navigate("/");
  }

  function handleSelectTab(tab) {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <DashboardLayout
      activeTab={activeTab}
      onSelectTab={handleSelectTab}
      onBackToWelcome={() => navigate("/about")}
      session={session}
      onLogout={handleLogout}
      apiHealth={apiHealth}
      alertCount={alertCount}
    >
      <Suspense fallback={<LoadingState label="Loading module..." />}>
        {activeTab === "overview" && <OverviewView onNavigate={handleSelectTab} session={session} />}
        {activeTab === "leaksense" && <LeakSenseView />}
        {activeTab === "aquapredict" && <AquaPredictView />}
        {activeTab === "gis" && <SmartWaterGisView />}
        {activeTab === "digital-twin" && <DigitalTwinView />}
        {activeTab === "quality-insights" && <WaterQualityInsightsView />}
        {activeTab === "risk" && <RiskAssessmentView />}
        {activeTab === "simulator" && <WhatIfSimulatorView />}
        {activeTab === "reports" && <CitizenReportsView session={session} onElevateAdmin={onElevateAdmin} />}
        {activeTab === "assistant" && <AquaAssistantView />}
        {activeTab === "maintenance" && <MaintenanceView />}
        {activeTab === "analytics" && <ReportsAnalyticsView />}
        {activeTab === "settings" && <SettingsView session={session} onElevateAdmin={onElevateAdmin} />}
        {activeTab === "early-warning" && <EarlyWarningView />}
        {activeTab === "optimizer" && <OptimizerView />}
        {activeTab === "vision" && <AquaVisionView />}
        {activeTab === "carbon" && <AquaCarbonView />}
        {activeTab === "quality" && <QualityAssessmentView />}
      </Suspense>
    </DashboardLayout>
  );
}
