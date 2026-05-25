import React, { useState, useEffect } from "react";
import Sidebar from "./components/Sidebar.tsx";
import Login from "./components/Login.tsx";
import Dashboard from "./components/Dashboard.tsx";
import Campaigns from "./components/Campaigns.tsx";
import Interested from "./components/Interested.tsx";
import Analytics from "./components/Analytics.tsx";
import SettingsView from "./components/Settings.tsx";
import CandidatePortal from "./components/CandidatePortal.tsx";

export default function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem("exposys_admin_token"));
  const [admin, setAdmin] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [candidateId, setCandidateId] = useState<string | null>(null);

  // Check if we are loading candidate view or standard admin views
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref") || params.get("candidateId");
    if (ref) {
      setCandidateId(ref);
    }
  }, []);

  // Sync token checks for validations
  useEffect(() => {
    if (token) {
      localStorage.setItem("exposys_admin_token", token);
      
      // Fetch dynamic profile to make sure token is valid and set profile info
      fetch("/api/auth/me", {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then((res) => {
          if (!res.ok) {
            // Token expired or invalid
            handleLogout();
          } else {
            return res.json();
          }
        })
        .then((data) => {
          if (data) {
            setAdmin(data);
          }
        })
        .catch(() => {
          handleLogout();
        });
    } else {
      localStorage.removeItem("exposys_admin_token");
      setAdmin(null);
    }
  }, [token]);

  const handleLoginSuccess = (newToken: string, adminInfo: any) => {
    setToken(newToken);
    setAdmin(adminInfo);
    setActiveTab("dashboard");
  };

  const handleLogout = () => {
    setToken(null);
    setAdmin(null);
    localStorage.removeItem("exposys_admin_token");
  };

  // 1. If Candidate context, render candidate-facing response layout
  if (candidateId) {
    return <CandidatePortal candidateId={candidateId} />;
  }

  // 2. If not authenticated, render split-screen login layout
  if (!token) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  // Helper name mapping
  const adminName = admin ? admin.fullName : "Senior Admin";

  return (
    <div id="app_frame" className="min-h-screen bg-[#f8fafc] text-slate-800 flex flex-col lg:flex-row font-sans">
      
      {/* Sidebar navigation */}
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        adminName={adminName} 
        onLogout={handleLogout} 
      />

      {/* Main active viewport */}
      <main className="flex-1 p-5 md:p-8 lg:p-10 overflow-y-auto max-w-7xl mx-auto w-full transition-all">
        <div className="max-w-6xl mx-auto space-y-6">
          
          {activeTab === "dashboard" && <Dashboard token={token} />}
          
          {activeTab === "campaigns" && (
            <Campaigns 
              token={token} 
              onCampaignCreated={() => setActiveTab("dashboard")} 
            />
          )}
          
          {activeTab === "interested" && <Interested token={token} />}
          
          {activeTab === "analytics" && <Analytics token={token} />}
          
          {activeTab === "settings" && <SettingsView token={token} mode="settings" />}

          {activeTab === "profile" && <SettingsView token={token} mode="profile" />}

        </div>
      </main>

    </div>
  );
}
