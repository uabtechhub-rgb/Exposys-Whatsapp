import React, { useState } from "react";
import { Mail, Lock, Phone, ArrowLeft, ArrowRight, ShieldCheck, CheckCircle, GraduationCap } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface LoginProps {
  onLoginSuccess: (token: string, adminInfo: { id: string; email: string; fullName: string }) => void;
}

type AuthMode = "login" | "forgot" | "reset";

export default function Login({ onLoginSuccess }: LoginProps) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authSuccess, setAuthSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Authentication failed. Clear your details and retry.");
      }

      onLoginSuccess(data.token, data.admin);
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthSuccess("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Reset command failed.");
      }

      setAuthSuccess(data.message);
      // Transfer to reset screen
      setTimeout(() => {
        setMode("reset");
      }, 2000);
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthSuccess("");

    if (newPassword !== confirmPassword) {
      setAuthError("Passwords do not match!");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, newPassword })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not save your new password.");
      }

      setAuthSuccess(data.message);
      setTimeout(() => {
        setMode("login");
        setPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setAuthSuccess("");
      }, 2500);
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="login_container" className="min-h-screen flex bg-[#f8fafc] text-slate-800">
      
      {/* Visual Accent Column (Left Side for Desktop) */}
      <div className="hidden lg:flex w-1/2 bg-slate-900 border-r border-slate-800 text-white relative items-center justify-center overflow-hidden">
        {/* Subtle glowing orbs */}
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-45 -right-20 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="max-w-md px-12 z-10 text-center lg:text-left">
          <div className="flex items-center gap-3 mb-8">
            <div className="p-3 bg-emerald-500/15 text-emerald-400 rounded-xl border border-emerald-500/30">
              <GraduationCap className="w-8 h-8" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">Exposys Data Labs</h1>
              <span className="text-xs text-slate-400 tracking-wider font-mono">ENTERPRISE SAAS OUTREACH</span>
            </div>
          </div>

          <div className="space-y-6">
            <h2 className="text-3xl font-extrabold tracking-tight text-white leading-tight">
              Scale Your Internship Awareness Program
            </h2>
            <p className="text-slate-400 leading-relaxed text-sm">
              Publish customized campaign announcements instantly, track candidates' intent in real-time, and drive enrollment workflows across Exposys Data Labs' global student pipelines.
            </p>
          </div>

          <div className="mt-12 pt-8 border-t border-slate-800/80 space-y-4">
            <div className="flex items-start gap-4">
              <div className="p-1 px-2.5 bg-slate-800 text-emerald-400 text-xs font-bold rounded-md font-mono mt-1">
                98%
              </div>
              <div>
                <h4 className="text-sm font-semibold text-slate-200">Instant Delivery Optimization</h4>
                <p className="text-slate-400 text-xs">Simultaneous delivery matching Meta WhatsApp standards.</p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <div className="p-1 px-2.5 bg-slate-800 text-emerald-400 text-xs font-bold rounded-md font-mono mt-1">
                25k+
              </div>
              <div>
                <h4 className="text-sm font-semibold text-slate-200">Candidates Reached</h4>
                <p className="text-slate-400 text-xs">Robust pipeline automation for flexible student awareness and selection.</p>
              </div>
            </div>
          </div>

          <div className="absolute bottom-8 left-12 text-slate-500 text-xs font-mono">
            © 2026 Exposys Data Labs. All rights reserved.
          </div>
        </div>
      </div>

      {/* Auth Interaction Column (Right Side) */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 md:p-12">
        <div className="w-full max-w-[420px] bg-white rounded-2xl p-8 border border-slate-200/80 shadow-md">
          
          {/* Logo showing on smaller layouts */}
          <div className="flex lg:hidden items-center gap-2 mb-8 justify-center">
            <div className="p-2.5 bg-emerald-500/10 text-emerald-600 rounded-lg">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div className="text-left">
              <h2 className="text-md font-bold text-slate-900 leading-4">Exposys Data Labs</h2>
              <span className="text-[10px] text-slate-500 font-mono tracking-wider">OUTREACH</span>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {mode === "login" && (
              <motion.div
                key="login_view"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ duration: 0.2 }}
                className="space-y-6"
              >
                <div>
                  <h3 className="text-2xl font-bold tracking-tight text-slate-900">Sign in</h3>
                  <p className="text-slate-500 text-sm mt-1.5">Access the Outreach dashboard</p>
                </div>

                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                      Administrator Email
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="email"
                        required
                        placeholder="admin@exposys.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all font-medium text-slate-800"
                      />
                    </div>
                    <span className="text-[11px] text-slate-400 block mt-1">Hint: admin@exposys.com</span>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthError("");
                          setMode("forgot");
                        }}
                        className="text-xs font-bold text-emerald-600 hover:text-emerald-700"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="password"
                        required
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all font-medium text-slate-800"
                      />
                    </div>
                    <span className="text-[11px] text-slate-400 block mt-1">Hint: password</span>
                  </div>

                  {authError && (
                    <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-red-600 text-xs font-medium flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse flex-shrink-0" />
                      {authError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-all hover:translate-y-[-1px] disabled:opacity-75 disabled:cursor-not-allowed"
                  >
                    {loading ? "Verifying Credentials..." : "Access Admin Portal"}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              </motion.div>
            )}

            {mode === "forgot" && (
              <motion.div
                key="forgot_view"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ duration: 0.2 }}
                className="space-y-6"
              >
                <div>
                  <button
                    onClick={() => {
                      setAuthError("");
                      setMode("login");
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 mb-4 group"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
                    Back to login
                  </button>
                  <h3 className="text-2xl font-bold tracking-tight text-slate-900">Forgot Password?</h3>
                  <p className="text-slate-500 text-sm mt-1.5">
                    Provide your admin email. The simulation will register the command and simulate an inbox email link.
                  </p>
                </div>

                <form onSubmit={handleForgot} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                      Administrator Email
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="email"
                        required
                        placeholder="admin@exposys.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all font-medium"
                      />
                    </div>
                  </div>

                  {authError && (
                    <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-red-600 text-xs font-medium">
                      {authError}
                    </div>
                  )}

                  {authSuccess && (
                    <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl text-emerald-750 text-xs font-medium flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                      {authSuccess}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all disabled:opacity-75"
                  >
                    {loading ? "Processing..." : "Trigger Password Reset Simulation"}
                  </button>
                </form>
              </motion.div>
            )}

            {mode === "reset" && (
              <motion.div
                key="reset_view"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ duration: 0.2 }}
                className="space-y-6"
              >
                <div>
                  <h3 className="text-2xl font-bold tracking-tight text-slate-900">Reset Password</h3>
                  <p className="text-slate-500 text-sm mt-1.5">
                    Define a new password for account <b>{email}</b>.
                  </p>
                </div>

                <form onSubmit={handleReset} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                      New Password
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="password"
                        required
                        placeholder="Min 6 characters"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all font-medium"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="password"
                        required
                        placeholder="Re-type password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all font-medium"
                      />
                    </div>
                  </div>

                  {authError && (
                    <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-red-600 text-xs font-medium">
                      {authError}
                    </div>
                  )}

                  {authSuccess && (
                    <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl text-emerald-700 text-xs font-medium flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                      {authSuccess}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all shadow-sm shadow-emerald-500/10 disabled:opacity-75"
                  >
                    {loading ? "Saving New Password..." : "Submit New Password"}
                  </button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Simulated Credentials Card */}
          <div className="mt-8 pt-6 border-t border-slate-100">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-150 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-slate-800 leading-tight mb-1">Outreach Sandbox Active</h4>
                <p className="text-[11px] text-slate-500 leading-normal">
                  You can log in instantly with the credentials above, or trigger forgot password simulation to experience reset states with complete encryption.
                </p>
              </div>
            </div>
          </div>

        </div>
      </div>

    </div>
  );
}
