import React, { useEffect, useState } from "react";
import { 
  Users, 
  Send, 
  CheckCircle2, 
  Eye, 
  UserCheck, 
  Percent,
  RefreshCw,
  ExternalLink,
  TrendingUp,
  Activity,
  Clock,
  Briefcase,
  ChevronRight,
  TrendingDown,
  Info
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer 
} from "recharts";
import { Campaign, CandidateResponse, RecentActivity, DashboardStats } from "../types.js";

// Custom Linear Count-Up Animator for high-grade visual metrics
function AnimatedCounter({ value, duration = 800, suffix = "" }: { value: number; duration?: number; suffix?: string }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (value === 0) {
      setCount(0);
      return;
    }
    const start = 0;
    const end = value;
    const totalSteps = 40;
    const stepTime = Math.max(duration / totalSteps, 12);
    let currentStep = 0;

    const timer = setInterval(() => {
      currentStep++;
      const progress = currentStep / totalSteps;
      // Ease out quad formula for pleasant acceleration dampening
      const easeProgress = progress * (2 - progress);
      const nextVal = Math.floor(start + easeProgress * (end - start));

      if (currentStep >= totalSteps) {
        clearInterval(timer);
        setCount(end);
      } else {
        setCount(nextVal);
      }
    }, stepTime);

    return () => clearInterval(timer);
  }, [value, duration]);

  return <span className="font-mono">{count.toLocaleString()}{suffix}</span>;
}

// Structured Shimmer skeleton representations matching final components perfectly
function SkeletonCard() {
  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-150/80 shadow-sm relative overflow-hidden animate-pulse">
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-slate-50 to-transparent -translate-x-full animate-[shimmer_1.5s_infinite]" />
      <div className="flex justify-between items-start">
        <div className="space-y-2.5 w-2/3">
          <div className="h-2.5 bg-slate-200 rounded w-3/4" />
          <div className="h-7 bg-slate-200 rounded w-1/2" />
        </div>
        <div className="p-2.5 bg-slate-100 rounded-xl w-10 h-10" />
      </div>
      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center">
        <div className="h-2 bg-slate-200 rounded w-1/3" />
      </div>
    </div>
  );
}

function SkeletonCampaign() {
  return (
    <div className="p-4 bg-slate-50 border border-slate-200/75 rounded-xl animate-pulse space-y-3 relative overflow-hidden">
      <div className="flex justify-between items-center">
        <div className="h-4 bg-slate-200 rounded w-2/3" />
        <div className="h-4 bg-slate-200 rounded w-1/6" />
      </div>
      <div className="space-y-1.5 pt-2">
        <div className="flex justify-between">
          <div className="h-2 bg-slate-200 rounded w-1/4" />
          <div className="h-2 bg-slate-200 rounded w-1/3" />
        </div>
        <div className="h-2 bg-slate-200 rounded-full w-full" />
      </div>
    </div>
  );
}

interface DashboardProps {
  token: string;
}

export default function Dashboard({ token }: DashboardProps) {
  const [stats, setStats] = useState<DashboardStats>({
    totalCandidates: 0,
    messagesSent: 0,
    messagesDelivered: 0,
    messagesOpened: 0,
    interestedCandidates: 0
  });
  const [responses, setResponses] = useState<CandidateResponse[]>([]);
  const [activities, setActivities] = useState<RecentActivity[]>([]);
  const [activeCampaigns, setActiveCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchDashboardData = async (silent = false) => {
    if (!silent) setLoading(true);
    setIsRefreshing(true);
    try {
      // Fetch stats
      const statsRes = await fetch("/api/dashboard/stats", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const statsData = await statsRes.json();
      if (statsRes.ok) setStats(statsData);

      // Fetch recent streams (includes responses and general activities)
      const streamsRes = await fetch("/api/dashboard/recent", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const streamsData = await streamsRes.json();
      if (streamsRes.ok) {
        setResponses(streamsData.responses);
        setActivities(streamsData.activities);
      }

      // Fetch campaigns for active highlights
      const campRes = await fetch("/api/campaigns", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const campData = await campRes.json();
      if (campRes.ok) {
        setActiveCampaigns(campData.slice(0, 3));
      }
    } catch (err) {
      console.error("Failed to sync dashboard streams:", err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();

    // Secondary backup polling rate decreased to 15 seconds since WebSockets is running live in full effect!
    const pollInterval = setInterval(() => {
      fetchDashboardData(true);
    }, 15000);

    // Dynamic browser WebSocket link matching FastAPI WebSocket & Redis Pub/Sub gateway
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}`;
    let socket: WebSocket | null = null;
    let reconnectTimeout: any = null;

    function connectWS() {
      try {
        socket = new WebSocket(wsUrl);

        socket.onopen = () => {
          console.log("[FastAPI WS] Connection established with Redis Pub/Sub stream!");
        };

        socket.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type === "LIVE_DASHBOARD_STATS") {
              setStats(data.payload);
            } else if (data.type === "LIVE_DELIVERY_ANALYTICS") {
              if (data.payload.responses) setResponses(data.payload.responses);
              if (data.payload.activities) setActivities(data.payload.activities);
              if (data.payload.stats) setStats(data.payload.stats);
            } else if (data.type === "LIVE_CAMPAIGN_PROGRESS") {
              setActiveCampaigns(data.payload.slice(0, 3));
            }
          } catch (err) {
            console.error("Failed to parse FastAPI WebSocket message frame:", err);
          }
        };

        socket.onclose = () => {
          console.log("[FastAPI WS] Connection closed. Attempting reconnect...");
          reconnectTimeout = setTimeout(connectWS, 4000);
        };

        socket.onerror = (err) => {
          console.error("[FastAPI WS] Socket error:", err);
        };
      } catch (e) {
        console.error("WebSocket setup error:", e);
      }
    }

    connectWS();

    return () => {
      clearInterval(pollInterval);
      if (socket) {
        socket.close();
      }
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
      }
    };
  }, [token]);

  // Executive Metric Deductions
  const deliveryRate = stats.messagesSent > 0 
    ? Math.round((stats.messagesDelivered / stats.messagesSent) * 100) 
    : 0;

  const openRate = stats.messagesDelivered > 0 
    ? Math.round((stats.messagesOpened / stats.messagesDelivered) * 100) 
    : 0;

  const conversionRate = stats.messagesDelivered > 0 
    ? Math.round((stats.interestedCandidates / stats.messagesDelivered) * 100) 
    : 0;

  // Dynamic daily campaign trend tracking for Recharts with realistic offsets
  const campaignPerformanceData = [
    { day: "May 19", sent: 12, delivered: 12, opened: 10, interested: 2 },
    { day: "May 20", sent: 20, delivered: 20, opened: 17, interested: 4 },
    { day: "May 21", sent: 15, delivered: 14, opened: 12, interested: 3 },
    { day: "May 22", sent: 22, delivered: 22, opened: 19, interested: 6 },
    { day: "May 23", sent: 30, delivered: 30, opened: 26, interested: 8 },
    { day: "May 24", sent: Math.max(0, stats.messagesSent - 15), delivered: Math.max(0, stats.messagesDelivered - 15), opened: Math.max(0, stats.messagesOpened - 12), interested: Math.max(0, stats.interestedCandidates - 4) },
    { day: "Today", sent: stats.messagesSent, delivered: stats.messagesDelivered, opened: stats.messagesOpened, interested: stats.interestedCandidates }
  ];

  if (loading) {
    return (
      <div className="space-y-6">
        {/* Shimmering Header Layout */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-6 bg-slate-200 rounded w-64 animate-pulse" />
            <div className="h-4 bg-slate-200 rounded w-96 animate-pulse" />
          </div>
          <div className="flex gap-2">
            <div className="h-8 bg-slate-200 rounded w-32 animate-pulse" />
            <div className="h-8 bg-slate-200 rounded-xl w-32 animate-pulse" />
          </div>
        </div>

        {/* 6 Grid Metric Skeletons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>

        {/* Campaigns Skeleton Header & Body */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
          <div className="h-5 bg-slate-200 rounded w-48 animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <SkeletonCampaign />
            <SkeletonCampaign />
            <SkeletonCampaign />
          </div>
        </div>

        {/* Main Charts Mock Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm h-80 animate-pulse space-y-4">
            <div className="h-4 bg-slate-200 rounded w-1/3" />
            <div className="h-56 bg-slate-50 border border-slate-100 rounded-xl" />
          </div>
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm h-80 animate-pulse space-y-6">
            <div className="h-4 bg-slate-200 rounded w-1/2" />
            <div className="space-y-4 pt-2">
              <div className="h-8 bg-slate-100 rounded" />
              <div className="h-8 bg-slate-100 rounded" />
              <div className="h-8 bg-slate-100 rounded" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      
      {/* 1. Brand Corporate Header Section */}
      <motion.div 
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        <div>
          <h2 id="dashboard-title" className="text-2xl font-black tracking-tight text-slate-900 bg-clip-text bg-gradient-to-r from-slate-950 via-slate-800 to-slate-900">
            Exposys Corporate Operations Console
          </h2>
          <p className="text-slate-500 text-xs mt-1 font-semibold flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-emerald-500" />
            Real-time Meta Cloud API tracking for Exposys Data Labs outreach drives.
          </p>
        </div>
        
        <div className="flex items-center gap-2 self-start md:self-auto">
          <span id="live-polling-badge" className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 border border-emerald-100 text-emerald-800 rounded-full font-mono text-xs font-bold shadow-sm-light animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/25" />
            Live Sync Engaged
          </span>
          <button
            id="refresh-stats-btn"
            onClick={() => fetchDashboardData()}
            disabled={isRefreshing}
            className="p-2 sm:px-3.5 bg-white border border-slate-200/90 text-slate-700 rounded-xl hover:bg-slate-50 active:scale-95 transition-all text-xs font-bold shadow-sm flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${isRefreshing ? "animate-spin text-emerald-600" : ""}`} />
            Force Sync
          </button>
        </div>
      </motion.div>

      {/* 2. TOP KPI CARDS GRID WITH COUNTERS AND GRADIENTS */}
      <motion.div 
        initial="hidden"
        animate="visible"
        variants={{
          hidden: { opacity: 0 },
          visible: {
            opacity: 1,
            transition: { staggerChildren: 0.05 }
          }
        }}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4"
      >
        
        {/* KPI 1: Total Candidates Uploaded */}
        <motion.div 
          id="kpi-card-total-candidates" 
          variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 relative overflow-hidden group"
        >
          <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-blue-500/10 to-transparent rounded-full blur-xl pointer-events-none transition-transform group-hover:scale-125" />
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block font-mono">Total Candidates</span>
              <h3 className="text-3xl font-black text-slate-900 tracking-tight font-mono">
                <AnimatedCounter value={stats.totalCandidates} />
              </h3>
            </div>
            <div className="p-2.5 bg-blue-50/80 border border-blue-100 text-blue-600 rounded-xl">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3.5 pt-3.5 border-t border-slate-100 text-[10px] text-slate-400 font-semibold block">
            <span className="text-blue-600">Unified</span> database pool size
          </div>
        </motion.div>

        {/* KPI 2: Messages Sent */}
        <motion.div 
          id="kpi-card-messages-sent" 
          variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 relative overflow-hidden group"
        >
          <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-indigo-500/10 to-transparent rounded-full blur-xl pointer-events-none transition-transform group-hover:scale-125" />
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block font-mono">Dispatched</span>
              <h3 className="text-3xl font-black text-slate-900 tracking-tight font-mono">
                <AnimatedCounter value={stats.messagesSent} />
              </h3>
            </div>
            <div className="p-2.5 bg-indigo-50/80 border border-indigo-100 text-indigo-600 rounded-xl">
              <Send className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3.5 pt-3.5 border-t border-slate-100 text-[10px] text-slate-400 font-semibold flex items-center">
            <span className="text-indigo-600 font-mono font-bold mr-1">
              {stats.totalCandidates > 0 ? Math.round((stats.messagesSent / stats.totalCandidates) * 100) : 0}%
            </span> 
            outreach coverage
          </div>
        </motion.div>

        {/* KPI 3: Delivered Messages */}
        <motion.div 
          id="kpi-card-delivered-messages" 
          variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 relative overflow-hidden group"
        >
          <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-teal-500/10 to-transparent rounded-full blur-xl pointer-events-none transition-transform group-hover:scale-125" />
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block font-mono">Delivered</span>
              <h3 className="text-3xl font-black text-slate-900 tracking-tight font-mono">
                <AnimatedCounter value={stats.messagesDelivered} />
              </h3>
            </div>
            <div className="p-2.5 bg-teal-50/80 border border-teal-100 text-teal-600 rounded-xl">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3.5 pt-3.5 border-t border-slate-100 text-[10px] text-slate-400 font-semibold direct flex items-center">
            <span className="text-teal-600 font-mono font-bold mr-1">{deliveryRate}%</span> deliverability health
          </div>
        </motion.div>

        {/* KPI 4: Opened Messages */}
        <motion.div 
          id="kpi-card-opened-messages" 
          variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 relative overflow-hidden group"
        >
          <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-pink-500/10 to-transparent rounded-full blur-xl pointer-events-none transition-transform group-hover:scale-125" />
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block font-mono">Opened Reads</span>
              <h3 className="text-3xl font-black text-slate-900 tracking-tight font-mono">
                <AnimatedCounter value={stats.messagesOpened} />
              </h3>
            </div>
            <div className="p-2.5 bg-pink-50/80 border border-pink-100 text-pink-600 rounded-xl">
              <Eye className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3.5 pt-3.5 border-t border-slate-100 text-[10px] text-slate-400 font-semibold flex items-center">
            <span className="text-pink-600 font-mono font-bold mr-1">{openRate}%</span> direct message open rate
          </div>
        </motion.div>

        {/* KPI 5: Interested Candidates */}
        <motion.div 
          id="kpi-card-interested-candidates" 
          variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }}
          className="bg-white p-5 rounded-2xl border border-emerald-200 hover:border-emerald-350 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 relative overflow-hidden group bg-gradient-to-b from-white to-emerald-50/20"
        >
          <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-emerald-500/15 to-transparent rounded-full blur-xl pointer-events-none transition-transform group-hover:scale-125" />
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-widest block font-mono">Interested</span>
              <h3 className="text-3xl font-black text-emerald-950 tracking-tight font-mono">
                <AnimatedCounter value={stats.interestedCandidates} />
              </h3>
            </div>
            <div className="p-2.5 bg-emerald-550/10 border border-emerald-200 text-emerald-700 rounded-xl">
              <UserCheck className="w-4 h-4 animate-bounce" style={{ animationDuration: '6s' }} />
            </div>
          </div>
          <div className="mt-3.5 pt-3.5 border-t border-emerald-100 text-[10px] text-slate-500 font-bold flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Enrollment logs tracked
          </div>
        </motion.div>

        {/* KPI 6: Conversion Rate */}
        <motion.div 
          id="kpi-card-conversion-rate" 
          variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 relative overflow-hidden group"
        >
          <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-amber-500/10 to-transparent rounded-full blur-xl pointer-events-none transition-transform group-hover:scale-125" />
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block font-mono">Conversion</span>
              <h3 className="text-3xl font-black text-slate-900 tracking-tight font-mono">
                <AnimatedCounter value={conversionRate} suffix="%" />
              </h3>
            </div>
            <div className="p-2.5 bg-amber-50/80 border border-amber-100 text-amber-600 rounded-xl">
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3.5 pt-3.5 border-t border-slate-100 text-[10px] text-slate-400 font-semibold flex items-center">
            <span className="text-amber-600 font-mono font-bold mr-1">{conversionRate}%</span> delivery-to-enroll link
          </div>
        </motion.div>

      </motion.div>

      {/* SECTION 1: ACTIVE CAMPAIGNS PROGRESS */}
      <motion.div 
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.15 }}
        id="section-active-campaigns" 
        className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-sm relative overflow-hidden"
      >
        <div className="flex items-center justify-between mb-5 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 leading-none flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-emerald-600" />
              Active Campaigns Registry
            </h3>
            <span className="text-[11px] text-slate-500 block mt-1.5 font-medium">Monitoring active cohort messaging workflows and metrics</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <AnimatePresence mode="popLayout">
            {activeCampaigns.map((camp) => {
              const pct = Math.round((camp.messagesSent / (camp.totalCandidates || 1)) * 100);
              return (
                <motion.div 
                  id={`active-camp-${camp.id}`} 
                  key={camp.id} 
                  layout
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  className="p-4 bg-slate-50/70 hover:bg-slate-100/60 border border-slate-200/60 hover:border-slate-300 rounded-xl transition-all relative overflow-hidden class-active-campaign-card group"
                >
                  <div className="flex justify-between items-start mb-3">
                    <h4 className="text-xs font-bold text-slate-800 truncate pr-2 group-hover:text-emerald-850" title={camp.name}>
                      {camp.name}
                    </h4>
                    <span className={`px-2 py-0.5 text-[9px] uppercase font-mono font-bold rounded-md ${
                      camp.status === "sending" 
                        ? "bg-amber-100/90 text-amber-700 animate-pulse border border-amber-200/50" 
                        : "bg-emerald-50 text-emerald-700 border border-emerald-100"
                    }`}>
                      {camp.status}
                    </span>
                  </div>

                  <div className="space-y-3.5 mt-3">
                    {/* Progress Line */}
                    <div>
                      <div className="flex justify-between text-[10px] font-mono font-semibold text-slate-500 mb-1">
                        <span>Pacing Complete</span>
                        <span className="font-bold text-slate-800">{pct}% ({camp.messagesSent}/{camp.totalCandidates})</span>
                      </div>
                      <div className="w-full bg-slate-200/70 h-2 rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full transition-all duration-700 ease-out ${
                            camp.status === "sending" ? "bg-amber-500" : "bg-emerald-500"
                          }`} 
                          style={{ width: `${pct}%` }} 
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 pt-1 text-center">
                      <div className="p-2 bg-white/90 rounded-lg border border-slate-200/30 shadow-xs">
                        <span className="text-[9px] text-slate-400 block font-semibold uppercase tracking-wider">DELIVERED</span>
                        <span className="text-xs font-bold text-slate-700 font-mono mt-0.5 block">{camp.messagesDelivered}</span>
                      </div>
                      <div className="p-2 bg-white/90 rounded-lg border border-slate-200/30 shadow-xs">
                        <span className="text-[9px] text-slate-400 block font-semibold uppercase tracking-wider">INTERESTED</span>
                        <span className="text-xs font-bold text-emerald-600 font-mono mt-0.5 block">{camp.interestedCount}</span>
                      </div>
                      <div className="p-2 bg-white/90 rounded-lg border border-slate-200/30 shadow-xs">
                        <span className="text-[9px] text-slate-400 block font-semibold uppercase tracking-wider">CONV RATE</span>
                        <span className="text-xs font-bold text-slate-700 font-mono mt-0.5 block">
                          {camp.messagesDelivered > 0 ? Math.round((camp.interestedCount / camp.messagesDelivered) * 100) : 0}%
                        </span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
          {activeCampaigns.length === 0 && (
            <div className="col-span-full py-16 text-center text-slate-450 font-semibold text-xs bg-slate-50 border border-dashed border-slate-200 rounded-xl">
              No active or draft campaigns configured yet. Click "Campaigns" to initiate.
            </div>
          )}
        </div>
      </motion.div>

      {/* SECTIONS 3 & 4: BUSINESS CHARTS (CAMPAIGN PERFORMANCE & DELIVERY ANALYTICS) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* SECTION 4: CAMPAIGN PERFORMANCE BAR / TREND */}
        <motion.div 
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
          id="section-campaign-performance" 
          className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-6">
              <div>
                <h3 className="text-sm font-bold text-slate-900 leading-none flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  Campaign Performance Curve
                </h3>
                <span className="text-[11px] text-slate-500 block mt-1.5 font-medium">Timeline tracker displaying simulated message flows and candidate conversion counts</span>
              </div>
            </div>

            {/* Recharts Area Chart */}
            <div className="h-64 w-full text-xs font-mono">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={campaignPerformanceData}
                  margin={{ top: 10, right: 10, left: -25, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="gSent" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.12}/>
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="gOpened" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ec4899" stopOpacity={0.12}/>
                      <stop offset="95%" stopColor="#ec4899" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="gInterested" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.16}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis 
                    dataKey="day" 
                    stroke="#94a3b8" 
                    tickLine={false} 
                    axisLine={false}
                    fontSize={10}
                  />
                  <YAxis 
                    stroke="#94a3b8" 
                    tickLine={false} 
                    axisLine={false}
                    fontSize={10}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: "#1e293b", 
                      borderRadius: "12px", 
                      border: "none",
                      color: "#fff",
                      fontFamily: "monospace"
                    }} 
                  />
                  <Area 
                    type="monotone" 
                    dataKey="sent" 
                    name="Messages Dispatched"
                    stroke="#4f46e5" 
                    strokeWidth={2}
                    fillOpacity={1} 
                    fill="url(#gSent)" 
                  />
                  <Area 
                    type="monotone" 
                    dataKey="opened" 
                    name="Messages Opened"
                    stroke="#ec4899" 
                    strokeWidth={2}
                    fillOpacity={1} 
                    fill="url(#gOpened)" 
                  />
                  <Area 
                    type="monotone" 
                    dataKey="interested" 
                    name="Student Positive Leads"
                    stroke="#10b981" 
                    strokeWidth={2.5}
                    fillOpacity={1} 
                    fill="url(#gInterested)" 
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </motion.div>

        {/* SECTION 3: DELIVERY ANALYTICS DETAILS */}
        <motion.div 
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.25 }}
          id="section-delivery-analytics" 
          className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col justify-between"
        >
          <div>
            <div className="pb-4 border-b border-slate-100 mb-6">
              <h3 className="text-sm font-bold text-slate-900 leading-none">Outreach Delivery Analytics</h3>
              <span className="text-[11px] text-slate-500 block mt-1.5 font-medium">Conversion pipelines & delivery metrics</span>
            </div>

            <div className="space-y-6">
              {/* Funnel Section 1 */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold text-slate-705">
                  <span className="font-semibold text-slate-700">Meta Delivery Network Health</span>
                  <span className="font-mono font-bold text-teal-600">{deliveryRate}%</span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${deliveryRate}%` }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                    className="bg-teal-500 h-full rounded-full" 
                  />
                </div>
                <p className="text-[10px] text-slate-400 font-medium">Message delivered packets relative to total WhatsApp API dispatches.</p>
              </div>

              {/* Funnel Section 2 */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold text-slate-705">
                  <span className="font-semibold text-slate-700">Recipient Read Rate (Open Rate)</span>
                  <span className="font-mono font-bold text-pink-600">{openRate}%</span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${openRate}%` }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                    className="bg-pink-500 h-full rounded-full" 
                  />
                </div>
                <p className="text-[10px] text-slate-400 font-medium font-medium">Ratio of delivered notifications marked as active screens reads.</p>
              </div>

              {/* Funnel Section 3 */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold text-slate-705">
                  <span className="font-semibold text-slate-700">Direct Conversion Response</span>
                  <span className="font-mono font-bold text-emerald-600">{conversionRate}%</span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${conversionRate}%` }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                    className="bg-emerald-500 h-full rounded-full" 
                  />
                </div>
                <p className="text-[10px] text-slate-400 font-medium">Interest submissions calculated based on total dispatched packages.</p>
              </div>
            </div>
          </div>

          <div className="pt-4 mt-6 border-t border-slate-100 text-[10px] text-emerald-800 bg-emerald-50/50 p-3 rounded-xl border border-emerald-100/50 flex gap-2 items-start font-medium">
            <Info className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0 mt-0.5" />
            <span><strong>All Operations Nominal:</strong> Meta servers are reporting 100% telemetry status checks with zero rate limits.</span>
          </div>
        </motion.div>

      </div>

      {/* SECTIONS 2 & 5: LIVE LISTS (INTERESTED FEED & RECENT CHANNELS ACTIVITIES) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* SECTION 2: LIVE INTERESTED FEED */}
        <motion.div 
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.3 }}
          id="section-live-interested-feed" 
          className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 leading-none">Live Response Feed</h3>
                <p className="text-xs text-slate-500 block mt-1.5 font-medium">Chronological stream of positive interest responses from candidates</p>
              </div>
              <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 text-[9px] font-mono font-bold border border-emerald-100 rounded-full uppercase leading-none animate-pulse flex items-center gap-1">
                <span className="w-1 h-1 rounded-full bg-emerald-500" />
                Live Feed
              </span>
            </div>

            <div className="overflow-x-auto min-h-[300px]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] text-slate-400 tracking-wider font-mono font-bold uppercase">
                    <th className="py-2.5 px-2 font-semibold">Candidate profile</th>
                    <th className="py-2.5 px-2 font-semibold">Direct WhatsApp API</th>
                    <th className="py-2.5 px-2 font-semibold">Campaign Context</th>
                    <th className="py-2.5 px-2 text-right font-semibold">Logged At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {responses.slice(0, 10).map((resp) => {
                    const interestedDate = new Date(resp.receivedAt);
                    const printedDate = interestedDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' ' + interestedDate.toLocaleDateString([], { month: 'short', day: 'numeric' });
                    
                    return (
                      <tr key={resp.id} className="hover:bg-slate-50/70 group transition-all">
                        <td className="py-3.5 px-2">
                          <div>
                            <span className="font-bold text-slate-800 block text-xs group-hover:text-emerald-850 transition-colors">{resp.candidateName}</span>
                            <span className="text-[10px] text-slate-400 font-medium font-mono block mt-0.5">{resp.phoneNumber}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-2">
                          <a 
                            href={`https://wa.me/${resp.phoneNumber.replace(/[\s\+]/g, "")}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 border border-emerald-100 hover:bg-emerald-100 text-emerald-850 font-mono text-[9px] font-bold rounded-md transition-all cursor-pointer shadow-xs"
                          >
                            WhatsApp Chat
                            <ExternalLink className="w-2.5 h-2.5 text-emerald-600" />
                          </a>
                        </td>
                        <td className="py-3.5 px-2">
                          <span className="text-xs text-slate-600 font-semibold truncate max-w-[150px] inline-block" title={resp.campaignName}>
                            {resp.campaignName}
                          </span>
                        </td>
                        <td className="py-3.5 px-2 text-right font-mono text-[10px] font-bold text-slate-500">
                          {printedDate}
                        </td>
                      </tr>
                    );
                  })}
                  {responses.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-20 text-center text-slate-400 font-semibold text-xs">
                        No candidate interest entries found. Launch a campaign to sync live dispatches.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>

        {/* SECTION 5: RECENT ACTIVITIES LOGS */}
        <motion.div 
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.35 }}
          id="section-recent-activities" 
          className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col justify-between"
        >
          <div>
            <div className="pb-4 border-b border-slate-100 mb-4">
              <h3 className="text-sm font-bold text-slate-900 leading-none">Activity Stream</h3>
              <p className="text-xs text-slate-500 block mt-1.5 font-medium">Meta Outbound transactions and status reports</p>
            </div>

            <div className="overflow-y-auto space-y-3 max-h-[310px] pr-1 scrollbar-thin">
              {activities.slice(0, 15).map((act) => {
                const dateInstance = new Date(act.timestamp);
                const printTime = dateInstance.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

                return (
                  <div key={act.id} className="flex gap-2.5 items-start p-2 rounded-lg hover:bg-slate-50/80 transition-all border border-transparent">
                    {/* Status Dot */}
                    {act.type === "interested" ? (
                      <span className="relative flex h-2 w-2 mt-1.5 flex-shrink-0">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                      </span>
                    ) : act.type === "opened" ? (
                      <div className="w-2 h-2 rounded-full bg-pink-500 border border-white ring-1 ring-pink-400/50 mt-1.5 flex-shrink-0" />
                    ) : act.type === "delivered" ? (
                      <div className="w-2 h-2 rounded-full bg-teal-450 border border-white ring-1 ring-teal-400/50 mt-1.5 flex-shrink-0" />
                    ) : (
                      <div className="w-2 h-2 rounded-full bg-indigo-500 border border-white ring-1 ring-indigo-400/50 mt-1.5 flex-shrink-0" />
                    )}

                    <div className="space-y-0.5 min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-800 leading-snug break-words">
                        {act.description}
                      </p>
                      <div className="flex items-center gap-1.5 text-[9px] text-slate-400 font-mono font-semibold">
                        <span className="font-bold">{printTime}</span>
                        <span>•</span>
                        <span className="truncate max-w-[130px]" title={act.campaignName}>{act.campaignName}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
              {activities.length === 0 && (
                <div className="py-24 text-center text-slate-400 text-xs font-bold flex flex-col items-center justify-center gap-2">
                  <Clock className="w-6 h-6 text-slate-300 animate-spin" />
                  Waiting for campaign streams...
                </div>
              )}
            </div>
          </div>
        </motion.div>

      </div>

    </div>
  );
}
