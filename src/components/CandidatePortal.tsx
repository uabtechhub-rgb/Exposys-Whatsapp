import React, { useState, useEffect } from "react";
import { GraduationCap, Award, CheckCircle2, RefreshCw, Calendar, Sparkles, BookOpen, Clock } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface CandidatePortalProps {
  candidateId: string;
}

export default function CandidatePortal({ candidateId }: CandidatePortalProps) {
  const [candidateInfo, setCandidateInfo] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const fetchCandidateInfo = async () => {
    try {
      const response = await fetch(`/api/public/candidate-info?ref=${candidateId}`);
      const data = await response.json();
      if (response.ok) {
        setCandidateInfo(data);
        if (data.status === "interested") {
          setSuccess(true);
        }
      } else {
        throw new Error(data.error || "Incompatible candidate reference.");
      }
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (candidateId) {
      fetchCandidateInfo();
    }
  }, [candidateId]);

  const handleConfirmInterest = async () => {
    setSubmitting(true);
    setErrorMsg("");
    try {
      const response = await fetch("/api/public/candidate-interested", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ref: candidateId })
      });
      const data = await response.json();
      if (response.ok && data.success) {
        setSuccess(true);
        // Update local object status to show updated views
        setCandidateInfo((prev: any) => ({ ...prev, status: "interested" }));
      } else {
        throw new Error(data.error || "Submission error.");
      }
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex flex-col items-center justify-center gap-3 p-6 text-slate-500">
        <RefreshCw className="w-8 h-8 animate-spin text-emerald-600" />
        <p className="text-xs font-bold font-mono tracking-widest uppercase">Consulting Exposys Registry...</p>
      </div>
    );
  }

  if (errorMsg && !candidateInfo) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl p-8 border border-slate-200 shadow-md max-w-md text-center space-y-4">
          <div className="p-3 bg-red-50 text-red-600 rounded-full w-12 h-12 flex items-center justify-center mx-auto border border-red-100 font-extrabold text-lg">
            !
          </div>
          <h3 className="text-lg font-bold text-slate-900">Reference Invalid</h3>
          <p className="text-slate-500 text-sm leading-relaxed">
            The candidate ID provided is invalid or has expired within our campaign registry cache.
          </p>
          <div className="p-3 bg-slate-50 border border-slate-150 rounded-xl text-xs text-slate-500 font-mono">
            REF ID: {candidateId}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-5 md:p-8 relative overflow-hidden">
      
      {/* Decorative Orbs */}
      <div className="absolute top-[-250px] left-[-200px] w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-[-150px] right-[-100px] w-80 h-80 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-[480px] bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden relative z-10 transition-all">
        
        {/* Header section portraying Exposys Branding */}
        <div className="bg-slate-900 p-6 md:p-8 text-white relative">
          <div className="flex items-center gap-3.5 mb-2">
            <div className="p-2.5 bg-emerald-500/15 text-emerald-400 rounded-xl border border-emerald-500/30">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white leading-none">Exposys Data Labs</h1>
              <span className="text-[10px] text-slate-400 font-mono tracking-wider uppercase">VIRTUAL INTERNSHIP DESK</span>
            </div>
          </div>
          <div className="h-[1px] bg-slate-800 w-full mt-4" />
        </div>

        {/* Content body and transitions */}
        <div className="p-6 md:p-8">
          <AnimatePresence mode="wait">
            {!success ? (
              <motion.div
                key="verification_portal"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                <div className="space-y-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-emerald-50 text-emerald-700 rounded text-[10px] font-mono font-bold border border-emerald-100 leading-none">
                    Exposys Candidate Invitation
                  </span>
                  <h2 className="text-xl font-extrabold text-slate-900 leading-tight">
                    Welcome, {candidateInfo?.name}!
                  </h2>
                  <p className="text-sm text-slate-500 leading-relaxed font-sans mt-2">
                    Exposys Data Labs invites you to explore specialized Virtual Internships. By clicking the key below, you signify your enrollment intent. Our coordinator team will follow-up shortly via call/WhatsApp.
                  </p>
                </div>

                {/* Scope highlights */}
                <div className="space-y-3 bg-slate-50 border border-slate-150 p-4 rounded-2xl">
                  <span className="text-[10px] font-mono font-bold tracking-widest text-slate-400 block uppercase mb-1">PROGRAM STANDARDS</span>
                  <div className="flex items-start gap-2.5 text-xs text-slate-700">
                    <Award className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-slate-800">Verified Certificate</strong>
                      <p className="text-slate-500 text-[11px] mt-0.5">Accredited qualification credentials upon completion.</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 text-xs text-slate-700 border-t border-slate-200/50 pt-2.5">
                    <BookOpen className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-slate-800">Dynamic Industry Projects</strong>
                      <p className="text-slate-500 text-[11px] mt-0.5">Hands-on guidance and practical workspace cohorts.</p>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <form onSubmit={(e) => { e.preventDefault(); handleConfirmInterest(); }} className="space-y-4 pt-1">
                  
                  {errorMsg && (
                    <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-red-600 font-semibold text-xs text-center">
                      {errorMsg}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 shadow-md shadow-emerald-500/10 transition-all hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-75 disabled:cursor-not-allowed"
                  >
                    {submitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        Verifying reference keys...
                      </>
                    ) : (
                      "Confirm My Interest"
                    )}
                  </button>
                  <p className="text-[10px] text-slate-400 text-center font-mono leading-none">
                    Registered Candidate: <strong>{candidateInfo?.phoneNumber}</strong>
                  </p>
                </form>
              </motion.div>
            ) : (
              <motion.div
                key="success_screen"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-center py-6 space-y-6"
              >
                <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center border-2 border-emerald-200 mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>

                <div className="space-y-2">
                  <h3 className="text-xl font-bold tracking-tight text-slate-900">Preference Logged successfully!</h3>
                  <p className="text-slate-500 text-xs px-2 leading-relaxed font-semibold">
                    Thank you {candidateInfo?.name || "Candidate"}! We have recorded your interest in <b>{candidateInfo?.campaignName || "Exposys Internship Program"}</b> in our real-time recruiter roster.
                  </p>
                </div>

                <div className="p-4 bg-slate-50 border border-slate-150 rounded-2xl max-w-sm mx-auto space-y-2 text-xs">
                  <div className="flex justify-between text-slate-500 font-medium">
                    <span>Contact Number:</span>
                    <span className="font-mono text-slate-800">{candidateInfo?.phoneNumber}</span>
                  </div>
                  <div className="flex justify-between text-slate-500 border-t border-slate-200/65 pt-2 font-medium">
                    <span>Assigned Agent:</span>
                    <span className="text-slate-800">Coordinator Desk</span>
                  </div>
                </div>

                <div className="pt-4 flex items-center justify-center gap-10 text-[10px] text-slate-400 font-bold tracking-wide uppercase font-mono">
                  <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5 text-slate-400" /> June 2026 Batch</span>
                  <span>•</span>
                  <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-slate-400" /> Contact within 24 Hrs</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer brand details */}
        <div className="bg-slate-50 p-4 text-center border-t border-slate-100">
          <p className="text-[10px] text-slate-400 font-mono font-medium">
            Exposys Data Labs Corporation • Outreach Infrastructure Group
          </p>
        </div>

      </div>

    </div>
  );
}
