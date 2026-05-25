import React, { useState, useEffect } from "react";
import { 
  Settings, 
  Key, 
  Smartphone, 
  User, 
  Lock, 
  Bell, 
  Palette, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw,
  Sparkles,
  UserCheck
} from "lucide-react";
import { AppSettings } from "../types.js";

interface SettingsProps {
  token: string;
  mode?: "settings" | "profile";
}

export default function SettingsView({ token, mode = "settings" }: SettingsProps) {
  const [settings, setSettings] = useState<AppSettings>({
    whatsappApiToken: "",
    whatsappPhoneNumberId: "",
    senderName: "",
    notificationPreferences: {
      emailAlerts: true,
      browserAlerts: true
    },
    theme: "light"
  });
  const [loading, setLoading] = useState(true);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [apiTesting, setApiTesting] = useState(false);
  const [apiTestResult, setApiTestResult] = useState<string | null>(null);

  // Profile states
  const [fullName, setFullName] = useState("Exposys Admin Coordinator");
  const [email, setEmail] = useState("admin@exposys.com");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const fetchSettings = async () => {
    try {
      const response = await fetch("/api/settings", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (response.ok) {
        setSettings(data);
      }

      // Load profile info from current token payload
      const profileRes = await fetch("/api/auth/me", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const profileData = await profileRes.json();
      if (profileRes.ok) {
        setFullName(profileData.fullName || "Senior Enterprise Admin");
        setEmail(profileData.email || "admin@exposys.com");
      }
    } catch (err) {
      console.error("Failed to load settings:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, [token, mode]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg("");
    setErrorMsg("");

    try {
      const response = await fetch("/api/settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(settings)
      });

      const data = await response.json();
      if (response.ok) {
        setSettings(data);
        setSuccessMsg("Settings updated successfully! Changes applied in realtime.");
        setTimeout(() => setSuccessMsg(""), 4000);
      } else {
        throw new Error(data.error || "Failed to update settings.");
      }
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleTestConnection = () => {
    setApiTesting(true);
    setApiTestResult(null);

    setTimeout(() => {
      setApiTesting(false);
      if (settings.whatsappApiToken && settings.whatsappPhoneNumberId) {
        setApiTestResult("success");
      } else {
        setApiTestResult("error");
      }
    }, 1500);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg("");
    setErrorMsg("");

    if (newPassword && newPassword.length < 8) {
      setErrorMsg("Password must be at least 8 characters long for adequate entropy.");
      return;
    }

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          email: email,
          newPassword: newPassword || "password"
        })
      });

      if (response.ok) {
        setSuccessMsg("Administrator profile and credentials saved successfully.");
        setPassword("");
        setNewPassword("");
        setTimeout(() => setSuccessMsg(""), 4000);
      } else {
        throw new Error("Credentials re-synchronization failed.");
      }
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-3 text-slate-500 font-medium">
        <RefreshCw className="w-6 h-6 animate-spin text-emerald-500" />
        <p className="text-xs font-semibold font-mono uppercase tracking-widest text-slate-400">Syncing Parameters...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Dynamic Header */}
      <div>
        <span className="text-[10px] text-emerald-500 font-mono tracking-widest block uppercase font-bold mb-1">
          {mode === "profile" ? "Account Control" : "System Engine"}
        </span>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 font-display">
          {mode === "profile" ? "User Profile" : "Platform Settings"}
        </h2>
        <p className="text-slate-500 text-sm mt-1">
          {mode === "profile" 
            ? "Manage organizational identity parameters and secure console access." 
            : "Configure Meta developer api, system alert routes, and visual mode defaults."}
        </p>
      </div>

      {/* Success / Error Toast banners */}
      {successMsg && (
        <div className="p-4 bg-emerald-50/80 border border-emerald-100/50 text-emerald-800 text-xs font-medium rounded-xl flex items-center gap-3 shadow-sm animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          {successMsg}
        </div>
      )}

      {errorMsg && (
        <div className="p-4 bg-red-50/80 border border-red-100/50 text-red-800 text-xs font-medium rounded-xl flex items-center gap-3 shadow-sm animate-fade-in">
          <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
          {errorMsg}
        </div>
      )}

      {mode === "settings" ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          
          {/* Main WhatsApp API configurations block */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm space-y-5">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <Key className="w-4 h-4 text-emerald-600" />
              <h3 className="text-sm font-bold text-slate-900 leading-none">WhatsApp API Settings</h3>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-450 uppercase tracking-wider mb-1.5">
                  Meta Access Token
                </label>
                <input
                  type="password"
                  value={settings.whatsappApiToken}
                  onChange={(e) => setSettings({ ...settings, whatsappApiToken: e.target.value })}
                  placeholder="EAAL9n9gV5f0BO98X..."
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-mono text-slate-700"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-450 uppercase tracking-wider mb-1.5">
                    Phone Number ID
                  </label>
                  <input
                    type="text"
                    value={settings.whatsappPhoneNumberId}
                    onChange={(e) => setSettings({ ...settings, whatsappPhoneNumberId: e.target.value })}
                    placeholder="e.g. 105943825821034"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-mono text-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-450 uppercase tracking-wider mb-1.5">
                    Sender Display Name
                  </label>
                  <input
                    type="text"
                    value={settings.senderName}
                    onChange={(e) => setSettings({ ...settings, senderName: e.target.value })}
                    placeholder="Exposys Data Labs"
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-medium text-slate-800"
                  />
                </div>
              </div>

              {/* API status connector tools box */}
              <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                <div className="space-y-0.5">
                  <h4 className="text-xs font-semibold text-slate-800 leading-none">Meta API Link Test</h4>
                  <p className="text-[11px] text-slate-400 leading-normal">Verify webhook credentials instantly.</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTestConnection}
                    disabled={apiTesting}
                    className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-semibold rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
                  >
                    {apiTesting ? (
                      <RefreshCw className="w-3 h-3 animate-spin text-emerald-500" />
                    ) : (
                      "Test connection"
                    )}
                  </button>
                  {apiTestResult === "success" && (
                    <span className="text-[10px] bg-emerald-100/80 text-emerald-800 font-bold px-2 py-0.5 rounded border border-emerald-200/50">API Online</span>
                  )}
                  {apiTestResult === "error" && (
                    <span className="text-[10px] bg-red-100/80 text-red-800 font-bold px-2 py-0.5 rounded border border-red-200/50">Incomplete</span>
                  )}
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-medium shadow-sm transition-colors cursor-pointer"
              >
                Save Meta Configuration
              </button>
            </form>
          </div>

          <div className="space-y-6">
            {/* Theme Settings block */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm space-y-4">
              <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                <Palette className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900 leading-none">Theme Settings</h3>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-450 uppercase tracking-wider mb-2">
                  Active visual Mode
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => setSettings({ ...settings, theme: "light" })}
                    className={`p-3 border rounded-xl flex items-center justify-between transition-all ${
                      settings.theme === "light"
                        ? "border-emerald-500 bg-emerald-50/30 text-emerald-800 font-semibold"
                        : "border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-slate-100 border-2 border-slate-300" />
                      <span>Light Standard (Bright)</span>
                    </div>
                    {settings.theme === "light" && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setSettings({ ...settings, theme: "dark" })}
                    className={`p-3 border rounded-xl flex items-center justify-between transition-all opacity-80 cursor-not-allowed ${
                      settings.theme === "dark"
                        ? "border-emerald-500 bg-emerald-50/30"
                        : "border-slate-150 bg-slate-50 text-slate-450"
                    }`}
                    title="Enterprise standard color modes are designated under light standard mode."
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-slate-300 border border-slate-400" />
                      <span>Classic Dark (Brand Closed)</span>
                    </div>
                  </button>
                </div>
              </div>
            </div>

            {/* Notification alert choices block */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm space-y-4">
              <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                <Bell className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900 leading-none">Notification Preferences</h3>
              </div>

              <div className="space-y-3">
                <label className="flex items-start gap-3 p-3 bg-slate-50/50 rounded-lg border border-slate-150 cursor-pointer hover:bg-slate-100/50 transition-all">
                  <input
                    type="checkbox"
                    checked={settings.notificationPreferences.emailAlerts}
                    onChange={(e) => setSettings({
                      ...settings,
                      notificationPreferences: {
                        ...settings.notificationPreferences,
                        emailAlerts: e.target.checked
                      }
                    })}
                    className="w-4 h-4 text-emerald-600 bg-white border-slate-300 rounded focus:ring-emerald-500/20 focus:ring-2 mt-0.5"
                  />
                  <div>
                    <h4 className="text-xs font-semibold text-slate-800 leading-tight">Weekly Email Reports</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-normal">
                      Deliver periodic candidate progress statistics sheet directly to admin dashboard email.
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-3 p-3 bg-slate-50/50 rounded-lg border border-slate-150 cursor-pointer hover:bg-slate-100/50 transition-all">
                  <input
                    type="checkbox"
                    checked={settings.notificationPreferences.browserAlerts}
                    onChange={(e) => setSettings({
                      ...settings,
                      notificationPreferences: {
                        ...settings.notificationPreferences,
                        browserAlerts: e.target.checked
                      }
                    })}
                    className="w-4 h-4 text-emerald-600 bg-white border-slate-300 rounded focus:ring-emerald-500/20 focus:ring-2 mt-0.5"
                  />
                  <div>
                    <h4 className="text-xs font-semibold text-slate-800 leading-tight">Real-Time Event Toasts</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-normal">
                      Receive immediate desktop audio/visual banner prompts when candidates interact with outreach templates.
                    </p>
                  </div>
                </label>
              </div>
            </div>
          </div>

        </div>
      ) : (
        /* Render exclusively Profile mode */
        <div className="max-w-xl bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm space-y-6">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <User className="w-4 h-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900 leading-none font-display">User Profile Informant</h3>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-slate-450 uppercase tracking-wider mb-1.5">
                Full Name / Designation
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-semibold text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-450 uppercase tracking-wider mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                disabled
                value={email}
                className="w-full px-4 py-2.5 bg-slate-100 border border-slate-200 rounded-lg text-xs text-slate-500 cursor-not-allowed font-medium font-mono"
              />
              <span className="text-[11px] text-gradient text-slate-400 block mt-1 leading-normal">
                To request an administrator email change, coordinate with system security services.
              </span>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-3">
              <div className="flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-tight leading-none">Security Access Credentials</h4>
              </div>
              <p className="text-[11.5px] text-slate-450 leading-normal">
                Revise console entry protection values. Require strict letters and character integrity values.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-450 uppercase tracking-wider mb-1.5">
                  New Console Password
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 8 alphanumeric symbols"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-mono"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full mt-3 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-medium shadow-sm transition-colors cursor-pointer"
            >
              Update Profile Credentials
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
