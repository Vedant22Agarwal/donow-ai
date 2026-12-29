import { Routes, Route, Navigate, Outlet, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";

import AppLayout from "./components/layout/AppLayout.jsx";
import Dashboard from "./pages/dashboard/Dashboard.jsx";

import Goals from "./pages/goals/Goals.jsx";
import CreateGoal from "./pages/goals/CreateGoal.jsx";
import GoalDetails from "./pages/goals/GoalDetails.jsx";
import EditGoal from "./pages/goals/EditGoal.jsx";

import Planner from "./pages/planner/Planner.jsx";
import GeneratePlan from "./pages/planner/GeneratePlan.jsx";
import PlanDetails from "./pages/planner/PlanDetails.jsx";

import Assistant from "./pages/assistant/Assistant.jsx";
import Documents from "./pages/documents/Documents.jsx";
import VoiceAgent from "./components/voice/VoiceAgent.jsx";

import Focus from "./pages/focus/Focus.jsx";

import ContentStudio from "./pages/content-studio/ContentStudio.jsx";

import Login from "./pages/auth/Login.jsx";
import Signup from "./pages/auth/Signup.jsx";
import { useAuth } from "./context/AuthContext.jsx";

function AuthLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0b1020]">
      <Loader2 className="animate-spin text-violet-500" size={32} />
    </div>
  );
}

function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <AuthLoader />;

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

function GuestRoute() {
  const { user, loading } = useAuth();

  if (loading) return <AuthLoader />;

  return user ? <Navigate to="/" replace /> : <Outlet />;
}

function Settings() {
  return <div className="p-6 text-white">Settings page coming soon.</div>;
}

function App() {
  return (
    <Routes>
      {/* Public routes: only for logged-out users */}
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
      </Route>

      {/* Protected application routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Dashboard />} />

          <Route path="/goals" element={<Goals />} />
          <Route path="/goals/new" element={<CreateGoal />} />
          <Route path="/goals/:goalId" element={<GoalDetails />} />
          <Route path="/goals/:goalId/edit" element={<EditGoal />} />

          <Route path="/planner" element={<Planner />} />
          <Route path="/planner/new" element={<GeneratePlan />} />
          <Route path="/planner/:planId" element={<PlanDetails />} />


          <Route path="/focus" element={<Focus />} />
          
          <Route path="/assistant" element={<Assistant />} />
          <Route path="/voice-test" element={<VoiceAgent />} />

          <Route path="/documents" element={<Documents />} />
          <Route path="/content-studio" element={<ContentStudio />} />
          
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
