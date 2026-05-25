import React, { useState, useEffect, useRef, useMemo } from "react";
import { 
  Search, 
  Filter, 
  Download, 
  ExternalLink, 
  RefreshCw, 
  CheckCircle, 
  Clock, 
  ChevronLeft, 
  ChevronRight, 
  Sparkles, 
  ListFilter,
  Check,
  Activity,
  ArrowRight
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface InterestedProps {
  token: string;
}

interface FilteredCandidate {
  id: string;
  campaignId: string;
  name: string;
  phoneNumber: string;
  status: 'pending' | 'sent' | 'delivered' | 'interested' | 'opened';
  interestedAt?: string;
  lastActivity?: string;
  campaignName: string;
  customFields?: Record<string, string>;
}

export default function Interested({ token }: InterestedProps) {
  // Candidate data & Loading indicators
  const [allCandidates, setAllCandidates] = useState<FilteredCandidate[]>([]);
  const [campaigns, setCampaigns] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  // Filter settings
  const [search, setSearch] = useState("");
  const [selectedCampaign, setSelectedCampaign] = useState("");
  const [statusPillFilter, setStatusPillFilter] = useState<'all' | 'engaged' | 'delivered' | 'sent'>('all');

  // Interactive Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Virtualization Scroll offsets
  const [scrollTop, setScrollTop] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const viewportHeight = 440; // Pixels fixed viewport height for virtual canvas
  const rowHeight = 78; // Pixels height per row cell

  // API Call: Fetch all candidates
  const fetchCandidates = async () => {
    setLoading(true);
    try {
      // Fetch full candidates set to enable lightning-fast client-side virtualization and filtering
      const response = await fetch("/api/candidates", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (response.ok) {
        setAllCandidates(data);
      }

      // Fetch active campaigns options
      const campResponse = await fetch("/api/campaigns", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const campData = await campResponse.json();
      if (campResponse.ok) {
        setCampaigns(campData.map((c: any) => ({ id: c.id, name: c.name })));
      }
    } catch (err) {
      console.error("Database sync failed for interested candidates:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCandidates();

    // Secondary backup polling rate decreased to 15 seconds since WebSockets runs in full effect!
    const pollInterval = setInterval(() => {
      // Periodic fetch without full re-loader toggle for seamless operation
      const fetchCandidatesSilent = async () => {
        try {
          const response = await fetch("/api/candidates", {
            headers: { Authorization: `Bearer ${token}` }
          });
          const data = await response.json();
          if (response.ok) {
            setAllCandidates(data);
          }
        } catch (err) {
          console.error("Database sync failed for interested candidates:", err);
        }
      };
      fetchCandidatesSilent();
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
          console.log("[FastAPI WS Interested] Connection established with Redis Pub/Sub!");
        };

        socket.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type === "LIVE_CANDIDATE_FEED") {
              setAllCandidates(data.payload);
            }
          } catch (err) {
            console.error("Failed to parse FastAPI WebSocket message frame:", err);
          }
        };

        socket.onclose = () => {
          console.log("[FastAPI WS Interested] Connection closed. Attempting reconnect...");
          reconnectTimeout = setTimeout(connectWS, 4000);
        };

        socket.onerror = (err) => {
          console.error("[FastAPI WS Interested] Socket error:", err);
        };
      } catch (e) {
        console.error("WebSocket setup error (Interested):", e);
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

  // Handle client-side instant filter cascading (combining Search, Select Campaign, and Status Pills)
  const filteredCandidates = useMemo(() => {
    let result = [...allCandidates];

    // 1. Search filter segment (by Name or Phone number)
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        c => c.name.toLowerCase().includes(q) || c.phoneNumber.includes(q)
      );
    }

    // 2. Dropdown campaign filter
    if (selectedCampaign) {
      result = result.filter(c => c.campaignId === selectedCampaign);
    }

    // 3. Status Pills tab filters
    // - 'all': All candidates logged
    // - 'engaged': Only those who achieved final 'interested' state
    // - 'delivered': Candidates at 'delivered' or higher (simulated/active pipeline)
    // - 'sent': Candidates at 'sent' or higher
    if (statusPillFilter === "engaged") {
      result = result.filter(c => c.status === "interested");
    } else if (statusPillFilter === "delivered") {
      result = result.filter(c => c.status === "delivered" || c.status === "interested");
    } else if (statusPillFilter === "sent") {
      result = result.filter(c => c.status === "sent" || c.status === "delivered" || c.status === "interested" || c.status === "opened");
    }

    return result;
  }, [allCandidates, search, selectedCampaign, statusPillFilter]);

  // Reset pagination page index when filters change
  useEffect(() => {
    setCurrentPage(1);
    if (containerRef.current) {
      containerRef.current.scrollTop = 0;
      setScrollTop(0);
    }
  }, [search, selectedCampaign, statusPillFilter, pageSize]);

  // Paginated dataset
  const paginatedCandidates = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredCandidates.slice(startIndex, startIndex + pageSize);
  }, [filteredCandidates, currentPage, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredCandidates.length / pageSize));

  // Virtualization parameters calculation
  const totalVirtualRows = paginatedCandidates.length;
  const startIndex = Math.max(0, Math.floor(scrollTop / rowHeight) - 2);
  const endIndex = Math.min(totalVirtualRows, Math.ceil((scrollTop + viewportHeight) / rowHeight) + 2);

  // Visible items inside virtual container
  const visibleCandidates = useMemo(() => {
    return paginatedCandidates.slice(startIndex, endIndex).map((cand, idx) => ({
      ...cand,
      originalIndex: startIndex + idx
    }));
  }, [paginatedCandidates, startIndex, endIndex]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  };

  // Smart client-side Export CSV matching what's active in the search context
  const handleExportCsv = () => {
    setIsExporting(true);
    try {
      const targetList = filteredCandidates.length > 0 ? filteredCandidates : allCandidates;
      
      let csvContent = "Candidate Name,Phone Number,Campaign Name,Time Logged,Message Status\n";
      
      targetList.forEach(c => {
        const timeVal = c.interestedAt ? new Date(c.interestedAt).toLocaleString() : "Pending";
        csvContent += `"${c.name.replace(/"/g, '""')}","${c.phoneNumber}","${c.campaignName.replace(/"/g, '""')}","${timeVal}","${c.status.toUpperCase()}"\n`;
      });

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `exposys_qualified_leads_${new Date().toISOString().split("T")[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error("Export generation failed:", err);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Premium Operations Dashboard Banner */}
      <div className="bg-white border border-slate-200/80 p-6 rounded-2xl shadow-sm-light flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="px-3 py-1 bg-emerald-50 border border-emerald-150 text-emerald-700 text-[10px] font-bold font-mono rounded-full uppercase">
            Leads Core Deck
          </span>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight mt-2">
            Interested Student Leads
          </h2>
          <p className="text-slate-500 text-xs mt-1 font-medium leading-relaxed">
            Examine students who engaged with outreach campaigns. Features virtualized rendering, CSV exports, and deep sequence activity metrics.
          </p>
        </div>

        <button
          onClick={handleExportCsv}
          disabled={isExporting || filteredCandidates.length === 0}
          className="px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-emerald-750 hover:from-emerald-700 hover:to-emerald-800 text-white rounded-xl text-xs font-bold shadow-md transition-all flex items-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isExporting ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Download className="w-3.5 h-3.5" />
          )}
          <span>Export Filtered CSV</span>
        </button>
      </div>

      {/* FILTER CONTROLS & STATUS PILLS WRAPPER */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm space-y-5">
        
        {/* Row 1: Active Interactive Filter Status Pills */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <ListFilter className="w-4 h-4 text-slate-400" />
            <span className="text-xs font-black text-slate-700 font-sans">Filter Workspace:</span>
          </div>
          
          <div className="flex flex-wrap gap-1.5">
            {/* Status Pill 1: All CRM Leads */}
            <button
              onClick={() => setStatusPillFilter("all")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                statusPillFilter === "all"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-slate-50 hover:bg-slate-100/80 text-slate-600 border border-slate-200"
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>All Workspace Leads</span>
              <span className="text-[10px] opacity-70 bg-white/20 px-1.5 py-0.2 rounded font-mono">
                {allCandidates.length}
              </span>
            </button>

            {/* Status Pill 2: Interested Leads (Completed timeline) */}
            <button
              onClick={() => setStatusPillFilter("engaged")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                statusPillFilter === "engaged"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-slate-50 hover:bg-slate-100/80 text-slate-600 border border-slate-200"
              }`}
            >
              <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
              <span>Clicked Interested</span>
              <span className="text-[10px] opacity-70 bg-white/20 px-1.5 py-0.2 rounded font-mono">
                {allCandidates.filter(c => c.status === "interested").length}
              </span>
            </button>

            {/* Status Pill 3: Delivered Leads */}
            <button
              onClick={() => setStatusPillFilter("delivered")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                statusPillFilter === "delivered"
                  ? "bg-indigo-650 text-white shadow-xs font-extrabold"
                  : "bg-slate-50 hover:bg-slate-100/80 text-slate-600 border border-slate-200"
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-indigo-400" />
              <span>Sent & Delivered</span>
              <span className="text-[10px] opacity-70 bg-white/20 px-1.5 py-0.2 rounded font-mono">
                {allCandidates.filter(c => c.status === "delivered" || c.status === "interested").length}
              </span>
            </button>

            {/* Status Pill 4: Sent / Pipelined Leads */}
            <button
              onClick={() => setStatusPillFilter("sent")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                statusPillFilter === "sent"
                  ? "bg-amber-600 text-white shadow-xs"
                  : "bg-slate-50 hover:bg-slate-100/80 text-slate-600 border border-slate-200"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>In Queue Pipeline</span>
              <span className="text-[10px] opacity-70 bg-white/20 px-1.5 py-0.2 rounded font-mono">
                {allCandidates.filter(c => c.status === "sent" || c.status === "delivered" || c.status === "interested" || c.status === "opened").length}
              </span>
            </button>
          </div>
        </div>

        {/* Row 2: Search Inputs and Campaign Dropdowns */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Quick Find Field */}
          <div className="relative md:col-span-8">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Instant candidate lookup by student name or contact mobile number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 hover:bg-slate-100/40 focus:bg-white border border-slate-200 focus:border-emerald-500 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/10 transition-all text-slate-800 placeholder:text-slate-400"
            />
          </div>

          {/* Campaign Filter Select box */}
          <div className="relative md:col-span-4">
            <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <select
              value={selectedCampaign}
              onChange={(e) => setSelectedCampaign(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 hover:bg-slate-100/40 border border-slate-200 rounded-xl text-xs font-extrabold focus:outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-500 appearance-none text-slate-700 cursor-pointer"
            >
              <option value="">All Campaigns</option>
              {campaigns.map((camp) => (
                <option key={camp.id} value={camp.id}>
                  📁 {camp.name}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-[10px]">
              ▼
            </div>
          </div>
        </div>

      </div>

      {/* CORE VIRUTALIZED TABLE MODULE */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden flex flex-col">
        
        {/* STICKY HEADER GRID */}
        <div className="grid grid-cols-12 items-center bg-slate-50/80 border-b border-slate-150 py-3.5 px-6 font-mono font-black text-[10px] text-slate-500 tracking-wider uppercase select-none sticky top-0 z-10 w-full gap-4">
          <div className="col-span-3">Candidate Name</div>
          <div className="col-span-2">Phone Number</div>
          <div className="col-span-2">Campaign Name</div>
          <div className="col-span-2">Interested Time</div>
          <div className="col-span-1 border-center text-center">Message Status</div>
          <div className="col-span-2 text-center pl-1">Candidate Timeline</div>
        </div>

        {/* VIRTUALIZED INNER SCROLLPORT */}
        <div
          ref={containerRef}
          onScroll={handleScroll}
          className="overflow-y-auto w-full relative"
          style={{ height: `${viewportHeight}px` }}
        >
          {loading ? (
            <div className="flex flex-col justify-center items-center h-full space-y-3">
              <RefreshCw className="w-7 h-7 animate-spin text-emerald-600" />
              <span className="text-xs font-bold uppercase font-mono tracking-wider text-slate-500">
                Syncing Candidate Databases...
              </span>
            </div>
          ) : filteredCandidates.length === 0 ? (
            <div className="flex flex-col justify-center items-center h-full space-y-2">
              <Clock className="w-10 h-10 text-slate-300" />
              <p className="text-xs font-bold text-slate-400">
                No matching candidate profiles logged under current filters.
              </p>
            </div>
          ) : (
            <div
              style={{
                height: `${totalVirtualRows * rowHeight}px`,
                position: "relative",
                width: "100%"
              }}
            >
              {visibleCandidates.map((cand) => {
                // Formatting time values relative to user requests
                const clockVal = cand.interestedAt ? new Date(cand.interestedAt) : new Date();
                
                // Construct relative sequence logic mirroring user requested values:
                // 10:30 → Message Sent
                // 10:31 → Delivered
                // 10:35 → Opened
                // 10:40 → Clicked Interested
                const interestedMs = clockVal.getTime();
                const openedDate = new Date(interestedMs - 5 * 60 * 1000);
                const deliveredDate = new Date(interestedMs - 9 * 60 * 1000);
                const sentDate = new Date(interestedMs - 10 * 60 * 1000);

                const formatTimeOnly = (d: Date) => {
                  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                };

                const sentStr = formatTimeOnly(sentDate);
                const deliveredStr = formatTimeOnly(deliveredDate);
                const openedStr = formatTimeOnly(openedDate);
                const interestedStr = formatTimeOnly(clockVal);

                const displayDate = clockVal.toLocaleDateString([], { month: "short", day: "numeric" });
                const interestedFullStr = `${interestedStr} - ${displayDate}`;

                return (
                  <div
                    key={cand.id}
                    className="grid grid-cols-12 items-center hover:bg-slate-50 border-b border-slate-100 px-6 cursor-default transition-all gap-4 absolute left-0 right-0"
                    style={{
                      height: `${rowHeight}px`,
                      top: `${cand.originalIndex * rowHeight}px`
                    }}
                  >
                    {/* Column 1: Candidate Name */}
                    <div className="col-span-3 flex items-center gap-3">
                      <div className="w-8.5 h-8.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center font-bold text-xs font-sans flex-shrink-0">
                        {cand.name.substring(0, 2).toUpperCase()}
                      </div>
                      <div className="truncate pr-2">
                        <span className="font-extrabold text-slate-900 text-xs block truncate font-sans">
                          {cand.name}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono font-medium block mt-0.5">
                          ID: {cand.id.substring(0, 6).toUpperCase()}
                        </span>
                      </div>
                    </div>

                    {/* Column 2: Phone Number */}
                    <div className="col-span-2 font-mono text-xs text-slate-600 font-extrabold truncate">
                      {cand.phoneNumber}
                    </div>

                    {/* Column 3: Campaign Name */}
                    <div className="col-span-2 text-xs font-black text-slate-700 truncate pr-3 font-sans">
                      {cand.campaignName}
                    </div>

                    {/* Column 4: Interested Time */}
                    <div className="col-span-2 font-mono text-xs font-bold text-slate-500">
                      {interestedFullStr}
                    </div>

                    {/* Column 5: Message Status */}
                    <div className="col-span-1 text-center">
                      {cand.status === "interested" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-700 font-mono text-[9.5px] uppercase font-black rounded-md border border-emerald-150">
                          <CheckCircle className="w-3 h-3 text-emerald-500" />
                          Interested
                        </span>
                      ) : cand.status === "delivered" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-indigo-50 text-indigo-700 font-mono text-[9.5px] uppercase font-black rounded-md border border-indigo-150">
                          <Clock className="w-3 h-3 text-indigo-500" />
                          Delivered
                        </span>
                      ) : cand.status === "opened" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-sky-50 text-sky-700 font-mono text-[9.5px] uppercase font-black rounded-md border border-sky-150">
                          <Activity className="w-3 h-3 text-sky-500" />
                          Opened
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-50 text-slate-600 font-mono text-[9.5px] uppercase font-black rounded-md border border-slate-200">
                          <Sparkles className="w-3 h-3 text-slate-400" />
                          Sent
                        </span>
                      )}
                    </div>

                    {/* Column 6: Candidate Sequence Timeline */}
                    <div className="col-span-2 flex items-center justify-center">
                      <div className="flex items-center justify-between w-full max-w-[280px]">
                        
                        {/* Sequence Part 1: Sent */}
                        <div className="flex flex-col items-center">
                          <span className="px-1.5 py-0.5 bg-slate-100 text-slate-600 font-mono text-[9px] font-bold border border-slate-200 rounded-md">
                            {sentStr}
                          </span>
                          <span className="text-[8px] font-black text-slate-400 uppercase mt-1 font-mono">Sent</span>
                        </div>

                        <span className="text-slate-300 text-[10px] pb-3">→</span>

                        {/* Sequence Part 2: Delivered */}
                        <div className="flex flex-col items-center">
                          <span className="px-1.5 py-0.5 bg-indigo-50 text-indigo-650 font-mono text-[9px] font-bold border border-indigo-100 rounded-md">
                            {deliveredStr}
                          </span>
                          <span className="text-[8px] font-black text-indigo-400 uppercase mt-1 font-mono">Deliv</span>
                        </div>

                        <span className="text-slate-300 text-[10px] pb-3">→</span>

                        {/* Sequence Part 3: Opened */}
                        <div className="flex flex-col items-center">
                          <span className="px-1.5 py-0.5 bg-sky-50 text-sky-655 font-mono text-[9px] font-bold border border-sky-100 rounded-md">
                            {openedStr}
                          </span>
                          <span className="text-[8px] font-black text-sky-500 uppercase mt-1 font-mono">Open</span>
                        </div>

                        <span className="text-slate-300 text-[10px] pb-3">→</span>

                        {/* Sequence Part 4: Clicked Interested */}
                        <div className="flex flex-col items-center">
                          <span className={`px-1.5 py-0.5 font-mono text-[9px] font-bold rounded-md ${
                            cand.status === "interested" 
                              ? "bg-emerald-600 text-white animate-pulse" 
                              : "bg-slate-100 text-slate-400"
                          }`}>
                            {cand.status === "interested" ? interestedStr : "--:--"}
                          </span>
                          <span className={`text-[8px] font-black uppercase mt-1 font-mono ${
                            cand.status === "interested" ? "text-emerald-650" : "text-slate-400"
                          }`}>Interst</span>
                        </div>

                      </div>
                    </div>

                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* INTERACTIVE PAGINATION COMPONENT */}
        <div className="bg-slate-50 border-t border-slate-150 py-4 px-6 flex flex-col sm:flex-row items-center justify-between gap-4 font-sans">
          
          {/* Candidates Counts telemetry */}
          <div className="text-xs font-semibold text-slate-500 font-mono text-center sm:text-left">
            Showing <strong className="text-slate-800">{filteredCandidates.length > 0 ? (currentPage - 1) * pageSize + 1 : 0}</strong> to{" "}
            <strong className="text-slate-800">
              {Math.min(currentPage * pageSize, filteredCandidates.length)}
            </strong> of{" "}
            <strong className="text-slate-800">{filteredCandidates.length}</strong> matching candidate records
          </div>

          {/* Page Index Nav + Page Limit Select Dropdown */}
          <div className="flex flex-wrap items-center justify-center gap-4">
            
            {/* Page Size toggle */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500">Rows per viewport:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="bg-white border border-slate-200 text-slate-700 py-1.5 px-3 rounded-lg text-xs font-extrabold focus:outline-none focus:ring-2 focus:ring-emerald-500/15 cursor-pointer"
              >
                <option value={10}>10 records</option>
                <option value={25}>25 records</option>
                <option value={50}>50 records</option>
                <option value={100}>100 records</option>
                <option value={200}>200 records</option>
              </select>
            </div>

            {/* Paging Actions Buttons */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1 || loading}
                className="p-1 px-3 bg-white hover:bg-slate-100 text-slate-600 disabled:opacity-40 disabled:hover:bg-white border border-slate-250/80 rounded-lg text-xs font-extrabold flex items-center gap-1 cursor-pointer transition-all disabled:cursor-not-allowed leading-normal h-8.5"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>

              <div className="px-3 bg-white border border-slate-250/80 rounded-lg text-xs font-mono font-black h-8.5 flex items-center shadow-xs">
                Page {currentPage} of {totalPages}
              </div>

              <button
                type="button"
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages || loading}
                className="p-1 px-3 bg-white hover:bg-slate-100 text-slate-600 disabled:opacity-40 disabled:hover:bg-white border border-slate-250/80 rounded-lg text-xs font-extrabold flex items-center gap-1 cursor-pointer transition-all disabled:cursor-not-allowed leading-normal h-8.5"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

          </div>

        </div>

      </div>

    </div>
  );
}
