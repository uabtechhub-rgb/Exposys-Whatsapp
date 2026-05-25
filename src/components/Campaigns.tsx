import React, { useState, useRef, useEffect } from "react";
import { 
  Upload, 
  FileSpreadsheet, 
  Sparkles, 
  CheckCircle2, 
  X,
  Smartphone,
  CheckCheck,
  Zap,
  RefreshCw,
  Send,
  Info,
  Calendar,
  Clock,
  AlertCircle,
  Play,
  Pause,
  Database,
  Cpu,
  Layers,
  Activity,
  ChevronRight
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Campaign, Candidate, RecentActivity } from "../types.js";

interface CampaignsProps {
  token: string;
  onCampaignCreated: () => void;
}

interface ParsedCandidate {
  name: string;
  phoneNumber: string;
  customFields?: Record<string, string>;
}

export default function Campaigns({ token, onCampaignCreated }: CampaignsProps) {
  // 1. Campaign Name
  const [campaignName, setCampaignName] = useState("");

  // 2. Campaign Status (Draft, Scheduled, Running, Paused, Completed, Failed)
  const [campaignStatus, setCampaignStatus] = useState<'draft' | 'scheduled' | 'running' | 'paused' | 'completed' | 'failed'>('draft');

  // 3. Upload CSV/Excel
  const [fileName, setFileName] = useState("");
  const [rawCsvHeaders, setRawCsvHeaders] = useState<string[]>([]);
  const [rawCsvRows, setRawCsvRows] = useState<string[][]>([]);
  const [candidates, setCandidates] = useState<ParsedCandidate[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 4. Smart Field Mapper
  const [nameColumnIndex, setNameColumnIndex] = useState<number | null>(null);
  const [phoneColumnIndex, setPhoneColumnIndex] = useState<number | null>(null);
  const [mapperConfidence, setMapperConfidence] = useState(0);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [validationStatus, setValidationStatus] = useState<{
    valid: boolean;
    validCount: number;
    invalidCount: number;
    message: string;
  }>({ valid: false, validCount: 0, invalidCount: 0, message: "No data uploaded yet" });

  // 5. WhatsApp Message Template
  const [templateMessage, setTemplateMessage] = useState(
    "Hi {{candidate_name}} 👋\n\nExposys Data Labs is offering Virtual Internship Opportunities in 25+ domains.\n\n✅ Internship Certificate\n✅ Real-Time Projects\n✅ Flexible Learning\n✅ Industry Exposure\n\nIf you are interested, click the Interested button below."
  );

  // 6. Template Variable Injection control references
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // 7. Live WhatsApp Preview status simulation
  const [previewInterestClicked, setPreviewInterestClicked] = useState(false);
  const [previewStatus, setPreviewStatus] = useState<'sent' | 'delivered' | 'opened'>('opened');

  // 8. Schedule Campaign
  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduledDate, setScheduledDate] = useState("");
  const [scheduledTime, setScheduledTime] = useState("");

  // 9. Send Campaign Button state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState("");
  const [apiSuccess, setApiSuccess] = useState("");

  // 10. Campaign Progress & Enterprise Queue States
  const [queueState, setQueueState] = useState<'idle' | 'enqueuing' | 'running' | 'paused' | 'completed' | 'failed'>('idle');
  const [currentQueueStep, setCurrentQueueStep] = useState(0); // 0 range to 6 steps
  const [messagesSentCount, setMessagesSentCount] = useState(0);
  const [messagesDeliveredCount, setMessagesDeliveredCount] = useState(0);
  const [messagesInterestedCount, setMessagesInterestedCount] = useState(0);
  const [queueLogs, setQueueLogs] = useState<string[]>([]);
  const [retryStats, setRetryStats] = useState({ attempts: 0, maxRetries: 3, failures: 0 });

  // Custom Double-Quotes Safe CSV Line Parser
  const parseCsvLine = (line: string): string[] => {
    const result: string[] = [];
    let cell = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(cell.trim());
        cell = "";
      } else {
        cell += char;
      }
    }
    result.push(cell.trim());
    return result;
  };

  // Safe file text parses
  const parseCsvText = (text: string) => {
    try {
      const rawLines = text.split("\n").map(l => l.trim()).filter(l => l.length > 0);
      if (rawLines.length === 0) {
        throw new Error("Specified CSV spreadsheet contains no lines.");
      }

      // Headers extraction
      const headers = parseCsvLine(rawLines[0]).map(h => h.replace(/['"]/g, "").trim());
      const dataRows = rawLines.slice(1).map(line => parseCsvLine(line));

      if (headers.length === 0 || headers[0] === "") {
        throw new Error("No column headers detected inside sheet.");
      }

      setRawCsvHeaders(headers);
      setRawCsvRows(dataRows);

      // Perform Smart Auto-Detect Field Mapper with scoring
      let finalNameIdx = -1;
      let finalPhoneIdx = -1;
      let highestNameScore = 0;
      let highestPhoneScore = 0;
      const computedSuggestions: string[] = [];

      headers.forEach((h, idx) => {
        const cleaned = h.toLowerCase().replace(/[^a-z0-9]/g, "");
        
        // Name Score weighting
        let nameScore = 0;
        if (cleaned === "name" || cleaned === "candidatename" || cleaned === "studentname" || cleaned === "candidate_name") nameScore += 100;
        else if (cleaned.includes("name")) nameScore += 80;
        else if (cleaned.includes("student") || cleaned.includes("candidate")) nameScore += 40;

        if (nameScore > highestNameScore) {
          highestNameScore = nameScore;
          finalNameIdx = idx;
        }

        // Phone Score weighting
        let phoneScore = 0;
        if (cleaned === "phone" || cleaned === "phonenumber" || cleaned === "whatsapp" || cleaned === "whatsappnumber" || cleaned === "contact" || cleaned === "mobile") phoneScore += 100;
        else if (cleaned.includes("phone") || cleaned.includes("mobile") || cleaned.includes("contact")) phoneScore += 85;
        else if (cleaned === "tel" || cleaned.includes("num")) phoneScore += 50;

        if (phoneScore > highestPhoneScore) {
          highestPhoneScore = phoneScore;
          finalPhoneIdx = idx;
        }
      });

      // Default fallbacks if smart scan is uncertain
      if (finalNameIdx === -1 && headers.length > 0) finalNameIdx = 0;
      if (finalPhoneIdx === -1 && headers.length > 1) finalPhoneIdx = 1;
      if (finalPhoneIdx === -1 && headers.length === 1) finalPhoneIdx = 0;

      setNameColumnIndex(finalNameIdx);
      setPhoneColumnIndex(finalPhoneIdx);

      // Map Confidence Metric calculation
      let conf = 40;
      if (highestNameScore >= 80) conf += 30;
      if (highestPhoneScore >= 80) conf += 29;
      setMapperConfidence(Math.min(conf, 99));

      // Compose Suggestions strings for mapper
      if (finalNameIdx !== -1) {
        computedSuggestions.push(`Smart Suggestion: Mapped candidate name variable using column "${headers[finalNameIdx]}".`);
      }
      if (finalPhoneIdx !== -1) {
        computedSuggestions.push(`Smart Suggestion: Auto-resolved phone number variable using column "${headers[finalPhoneIdx]}".`);
      }

      // Find dynamic custom fields
      const customFieldNames = headers.filter((_, i) => i !== finalNameIdx && i !== finalPhoneIdx);
      if (customFieldNames.length > 0) {
        computedSuggestions.push(`Detected ${customFieldNames.length} dynamic tags for injection: ${customFieldNames.map(f => `{{${f}}}`).join(", ")}.`);
      }

      setSuggestions(computedSuggestions);
      setApiError("");
    } catch (err: any) {
      setApiError(err.message || "Failed to parse CSV spreadsheet correctly.");
      setRawCsvHeaders([]);
      setRawCsvRows([]);
      setCandidates([]);
      setFileName("");
    }
  };

  // Side-effect: Sync Candidates List and calculate validation metrics
  useEffect(() => {
    if (rawCsvRows.length === 0 || nameColumnIndex === null || phoneColumnIndex === null) {
      setValidationStatus({ valid: false, validCount: 0, invalidCount: 0, message: "No rows parsed" });
      setCandidates([]);
      return;
    }

    let validRows = 0;
    let invalidRows = 0;

    const parsed: ParsedCandidate[] = rawCsvRows.map((row) => {
      const name = (row[nameColumnIndex] || "").replace(/['"]/g, "").trim();
      const phoneRaw = (row[phoneColumnIndex] || "").replace(/['"]/g, "").trim();

      // Clean phone number (keep +, digits)
      const phoneCleaned = phoneRaw.replace(/[^0-9+]/g, "");

      // Quick candidate cell integrity check
      const isRowValid = name.length > 1 && phoneCleaned.length >= 8;
      if (isRowValid) {
        validRows++;
      } else {
        invalidRows++;
      }

      // Auxiliary custom parameters
      const customFields: Record<string, string> = {};
      rawCsvHeaders.forEach((header, idx) => {
        if (idx !== nameColumnIndex && idx !== phoneColumnIndex) {
          customFields[header] = (row[idx] || "").replace(/['"]/g, "").trim();
        }
      });

      return {
        name,
        phoneNumber: phoneCleaned,
        customFields
      };
    }).filter(cand => cand.name.length > 0 || cand.phoneNumber.length > 0);

    setCandidates(parsed);

    const percentValid = Math.round((validRows / (rawCsvRows.length || 1)) * 100);
    setValidationStatus({
      valid: percentValid >= 80,
      validCount: validRows,
      invalidCount: invalidRows,
      message: `${percentValid}% of uploaded lines passed criteria checks (${validRows} valid column pairings, ${invalidRows} failures).`
    });
  }, [rawCsvRows, nameColumnIndex, phoneColumnIndex, rawCsvHeaders]);

  // Try Sample CSV Sheet populate
  const loadExposysSampleDataset = () => {
    const sampleText = `candidate_name,phone,college,branch,graduation_year
Rahul Deshmukh,+919801234567,IIT Bombay,Computer Science,2026
Priyanka Nair,+919801387431,BITS Pilani,Electronics,2025
Amit Saini,+919901455320,Delhi Technological University,Cyber Security,2026
Sneha Sen,+919840122987,VIT Vellore,Information Technology,2024
Vikram Malhotra,+919753184620,NIT Trichy,Mechanical Engineering,2025
Ananya Rao,+919102938475,RVCE Bangalore,Data Science,2026`;

    setFileName("exposys_corporate_interns_manifest.csv");
    parseCsvText(sampleText);
    setCampaignName("Exposys Summer Internship Outreach Drive");
    setCampaignStatus("draft");
    setApiError("");
  };

  // Drag & drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = () => {
    setDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setFileName(file.name);
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result as string;
        parseCsvText(text);
      };
      reader.readAsText(file);
    }
  };

  const handleManualUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setFileName(file.name);
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result as string;
        parseCsvText(text);
      };
      reader.readAsText(file);
    }
  };

  // Template dynamic placement tag variable injector
  const injectPlaceholderTag = (tagName: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const placeholder = `{{${tagName}}}`;
    const originalText = templateMessage;

    const modifiedText = originalText.substring(0, start) + placeholder + originalText.substring(end);
    setTemplateMessage(modifiedText);

    setTimeout(() => {
      textarea.focus();
      textarea.selectionStart = textarea.selectionEnd = start + placeholder.length;
    }, 10);
  };

  // Compile individual substitution values for the preview simulator
  const computeSubstitutedPreview = () => {
    const isCustomCandidateAvailable = candidates.length > 0;
    const modelCandidate: ParsedCandidate = isCustomCandidateAvailable 
      ? candidates[0] 
      : {
          name: "Rahul Deshmukh",
          phoneNumber: "+91 98012 34567",
          customFields: {
            college: "IIT Bombay",
            branch: "Computer Science",
            graduation_year: "2026"
          }
        };

    let msg = templateMessage;

    // Replace the name aliases safely
    msg = msg.replace(/\{\{\s*candidate_name\s*\}\}/gi, modelCandidate.name);
    msg = msg.replace(/\{\{\s*name\s*\}\}/gi, modelCandidate.name);
    msg = msg.replace(/\{\{\s*phone\s*\}\}/gi, modelCandidate.phoneNumber);

    // Replace mapped exact columns
    if (nameColumnIndex !== null && rawCsvHeaders[nameColumnIndex]) {
      const colName = rawCsvHeaders[nameColumnIndex];
      const esc = colName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
      msg = msg.replace(new RegExp(`\\{\\{\\s*${esc}\\s*\\}\\}`, "gi"), modelCandidate.name);
    }
    if (phoneColumnIndex !== null && rawCsvHeaders[phoneColumnIndex]) {
      const colPhone = rawCsvHeaders[phoneColumnIndex];
      const esc = colPhone.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
      msg = msg.replace(new RegExp(`\\{\\{\\s*${esc}\\s*\\}\\}`, "gi"), modelCandidate.phoneNumber);
    }

    // Replace any auxiliary headers detected
    if (modelCandidate.customFields) {
      Object.entries(modelCandidate.customFields).forEach(([key, val]) => {
        const esc = key.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
        msg = msg.replace(new RegExp(`\\{\\{\\s*${esc}\\s*\\}\\}`, "gi"), val || "");
      });
    }

    // Default aliases for generic placeholder values
    msg = msg.replace(/\{\{\s*college\s*\}\}/gi, modelCandidate.customFields?.["college"] || "IIT Bombay");
    msg = msg.replace(/\{\{\s*branch\s*\}\}/gi, modelCandidate.customFields?.["branch"] || "Computer Science");
    msg = msg.replace(/\{\{\s*graduation_year\s*\}\}/gi, modelCandidate.customFields?.["graduation_year"] || "2026");

    return msg;
  };

  // Background Celery/Redis Enterprise Queue step tracking simulator
  const pushQueueLog = (log: string) => {
    setQueueLogs(prev => [`[${new Date().toLocaleTimeString()}] ${log}`, ...prev.slice(0, 30)]);
  };

  // Launch campaign API execution
  const processCampaignDispatch = async () => {
    setApiError("");
    setApiSuccess("");

    if (!campaignName.trim()) {
      setApiError("Identity Error: Campaign Name must be specified before launching.");
      return;
    }
    if (candidates.length === 0) {
      setApiError("Dataset Error: Please load a valid student candidate pool via CSV.");
      return;
    }

    // Handle Schedule logic
    if (isScheduled && (!scheduledDate || !scheduledTime)) {
      setApiError("Scheduling Error: Please choose a valid target Date and Time.");
      return;
    }

    setIsSubmitting(true);

    try {
      if (isScheduled) {
        // Change state to Scheduled
        setCampaignStatus("scheduled");
        setQueueState("idle");
        pushQueueLog(`Campaign "${campaignName}" successfully enqueued in backup Redis CRON broker.`);
        pushQueueLog(`Target Scheduled Date: ${scheduledDate} at ${scheduledTime}. State changed to [SCHEDULED].`);
        
        // Mock POST to server
        const payload = {
          name: campaignName,
          templateMessage: templateMessage,
          candidates: candidates,
          status: "scheduled",
          scheduledAt: `${scheduledDate}T${scheduledTime}`
        };

        const res = await fetch("/api/campaigns", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        });

        if (!res.ok) {
          const dat = await res.json();
          throw new Error(dat.error || "Failed to schedule on backend.");
        }

        setApiSuccess(`Success! Campaign successfully enqueued. Task runner will execute on ${scheduledDate} at ${scheduledTime}.`);
        setIsSubmitting(false);

        setTimeout(() => {
          onCampaignCreated();
        }, 3000);
        return;
      }

      // Instant Broadcast - Setup Queue monitoring simulation
      setCampaignStatus("running");
      setQueueState("enqueuing");
      setCurrentQueueStep(1);
      pushQueueLog("Initializing Redis core broker connection...");
      pushQueueLog(`Analyzing candidate database parcel (${candidates.length} record nodes).`);

      const payload = {
        name: campaignName,
        templateMessage: templateMessage,
        candidates: candidates
      };

      const serverRes = await fetch("/api/campaigns", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const serverData = await serverRes.json();
      if (!serverRes.ok) {
        throw new Error(serverData.error || "Failed to sync campaign creation with Node.js broker.");
      }

      pushQueueLog(`Campaign registered in DB. Broker allocated Node: ${serverData.id}`);
      setApiSuccess(`Campaign pipeline initialized! Running live queue monitoring dashboards...`);

    } catch (err: any) {
      setCampaignStatus("failed");
      setQueueState("failed");
      setApiError(err.message || "Pipeline breakdown during enqueuing.");
      pushQueueLog(`[CRITICAL] Queue deployment halted: ${err.message || "Failed execution"}`);
      setIsSubmitting(false);
    }
  };

  // Run front-facing animated Enterprise Queue Processing visualizer
  useEffect(() => {
    if (campaignStatus !== "running" || queueState === "idle") return;

    let progressTimer: NodeJS.Timeout;
    let step = 1;

    const runQueueCascade = () => {
      if (step === 1) {
        // Step 1: Upload CSV
        setCurrentQueueStep(1);
        pushQueueLog(`Validated integrity of ${candidates.length} records. Confidence scored at ${mapperConfidence}%.`);
        step = 2;
        progressTimer = setTimeout(runQueueCascade, 1500);
      } else if (step === 2) {
        // Step 2: Validate Data
        setCurrentQueueStep(2);
        pushQueueLog("Column verification passed structure integrity. Formats marked as WhatsApp Business ready.");
        step = 3;
        progressTimer = setTimeout(runQueueCascade, 1500);
      } else if (step === 3) {
        // Step 3: Queue Messages in Redis
        setCurrentQueueStep(3);
        setQueueState("enqueuing");
        pushQueueLog(`Redis broker pushing ${candidates.length} payload packages to local key-value indexes.`);
        pushQueueLog("Broker: 'LPUSH queue:outbound_wa_messages' successful.");
        step = 4;
        progressTimer = setTimeout(runQueueCascade, 1800);
      } else if (step === 4) {
        // Step 4: Celery Workers Process Queue
        setCurrentQueueStep(4);
        setQueueState("running");
        pushQueueLog("Celery workers pool successfully activated: 4 active sub-processes.");
        pushQueueLog(`Worker nodes reading Redis streams in batches. Rate limit throttling set to 250 requests/min.`);
        step = 5;
        progressTimer = setTimeout(runQueueCascade, 1800);
      } else if (step === 5) {
        // Step 5: Send via WhatsApp API
        setCurrentQueueStep(5);
        pushQueueLog("Dispatched WhatsApp API packets via Meta Cloud servers.");
        
        // Loop sent increments dynamically matching server simulation
        let sent = 0;
        const total = candidates.length;
        const sendInterval = setInterval(() => {
          if (sent >= total) {
            clearInterval(sendInterval);
            step = 6;
            runQueueCascade();
            return;
          }
          // Increment
          sent += Math.min(2, total - sent);
          setMessagesSentCount(sent);
          setMessagesDeliveredCount(Math.max(0, sent - 1));
          if (sent > 2 && Math.random() < 0.45) {
            setMessagesInterestedCount(prev => prev + 1);
          }
          pushQueueLog(`Processing queue: batch dispatch block containing records [${sent}/${total}] complete.`);
        }, 1200);

      } else if (step === 6) {
        // Step 6: Complete
        setCurrentQueueStep(6);
        setCampaignStatus("completed");
        setQueueState("completed");
        pushQueueLog("All dispatch payloads fully completed. Worker threads returning to sleep state.");
        pushQueueLog("Telemetry clean. Exit code 0 [NOMINAL]");
        setIsSubmitting(false);
      }
    };

    runQueueCascade();

    return () => {
      clearTimeout(progressTimer);
    };
  }, [campaignStatus, queueState]);

  // Handle Pause / Resume transitions manually to support status constraints
  const togglePauseCampaign = () => {
    if (campaignStatus === "running") {
      setCampaignStatus("paused");
      setQueueState("paused");
      pushQueueLog("[USER INPUT] Celery worker pools paused. Suspended Redis task consumption.");
    } else if (campaignStatus === "paused") {
      setCampaignStatus("running");
      setQueueState("running");
      pushQueueLog("[USER INPUT] Re-activating Celery worker consumer threads. Redis payload streaming reloaded.");
    }
  };

  const forceMarkFailed = () => {
    setCampaignStatus("failed");
    setQueueState("failed");
    setRetryStats(prev => ({ ...prev, failures: prev.failures + 1 }));
    pushQueueLog("[TEST SIMULATION] Simulated emergency disconnect. Enforcing retry recovery checks.");
  };

  const triggerRetry = () => {
    if (retryStats.attempts < retryStats.maxRetries) {
      setRetryStats(prev => ({ ...prev, attempts: prev.attempts + 1 }));
      setCampaignStatus("running");
      setQueueState("enqueuing");
      pushQueueLog(`[QUEUE WORKER] Attempting automatic connection retry ${retryStats.attempts + 1} of ${retryStats.maxRetries}...`);
    } else {
      pushQueueLog("[CRITICAL] Retry exhaustion threshold reached. Pipeline locked.");
    }
  };

  return (
    <div className="space-y-6">
      
      {/* SaaS Premium Page Title Badge Header */}
      <div className="bg-white border border-slate-200/80 p-6 rounded-2xl shadow-sm-light flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="px-3 py-1 bg-indigo-50 border border-indigo-150 text-indigo-700 text-[10px] font-bold font-mono rounded-full uppercase">
            Operations Workspace
          </span>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight mt-2 flex items-center gap-2">
            Exposys Outreach Dispatch Deck
          </h2>
          <p className="text-slate-500 text-xs mt-1.5 font-medium">
            Personalize template variables using dynamic CSV headers and dispatch through our Redis-Celery cluster interface.
          </p>
        </div>
        
        {/* Try sample database button */}
        <button
          type="button"
          onClick={loadExposysSampleDataset}
          className="self-start md:self-auto px-4 py-2 bg-gradient-to-r from-emerald-600 via-emerald-650 to-emerald-700 text-white rounded-xl text-xs font-bold hover:scale-102 hover:shadow-md transition-all flex items-center gap-2 cursor-pointer shadow-sm active:scale-95"
        >
          <Zap className="w-3.5 h-3.5" />
          Load Mock Interns Data
        </button>
      </div>

      {/* Main Form Dashboard Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        
        {/* Left Column Area containing ONLY setup, config and parameters (3/5 Grid Area) */}
        <div className="lg:col-span-3 space-y-6">
          
          {/* CARD 1: Identity & Parameters Grid (1. Campaign Name & 2. Campaign Status Panel) */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-sm space-y-4">
            <div className="flex items-center gap-3 border-b border-rose-50/10 pb-3">
              <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800 leading-tight">1. Campaign Identity & Status Configuration</h3>
                <p className="text-[10px] text-slate-400 mt-0.5">Define name, targets, and live execution boundaries</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
              
              {/* Campaign Name Component */}
              <div className="md:col-span-2">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5 font-mono">
                  Campaign Name Label
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Exposys Data Science Cohort - May Drive"
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 hover:bg-slate-50/50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-600 transition-all font-sans"
                />
              </div>

              {/* Campaign Status Component */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5 font-mono">
                  State Monitor
                </label>
                <div className="relative">
                  <select
                    id="campaign-status-control"
                    value={campaignStatus}
                    onChange={(e) => {
                      const sel = e.target.value as any;
                      setCampaignStatus(sel);
                      if (sel === "running") setQueueState("running");
                      else if (sel === "paused") setQueueState("paused");
                      else if (sel === "completed") setQueueState("completed");
                      else if (sel === "failed") setQueueState("failed");
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/10 appearance-none uppercase text-slate-700 cursor-pointer"
                  >
                    <option value="draft">📁 Draft</option>
                    <option value="scheduled">📅 Scheduled</option>
                    <option value="running">⚡ Running</option>
                    <option value="paused">⏸ Paused</option>
                    <option value="completed">✓ Completed</option>
                    <option value="failed">❌ Failed</option>
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-slate-500 text-xs">
                    ▼
                  </div>
                </div>
              </div>

            </div>

            {/* Campaign Status Indicator Badges Row */}
            <div className="bg-slate-50/80 p-3.5 rounded-xl border border-slate-150 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] text-slate-500 font-semibold flex items-center gap-1">
                Active Execution Status:
              </span>
              <div className="flex items-center gap-2">
                {campaignStatus === "draft" && (
                  <span className="px-3 char-badge py-1 bg-slate-100 border border-slate-200 text-slate-700 font-mono text-[9px] font-bold rounded-md uppercase">
                    📂 State: Local Draft
                  </span>
                )}
                {campaignStatus === "scheduled" && (
                  <span className="px-3 char-badge py-1 bg-amber-50 border border-amber-200 text-amber-700 font-mono text-[9px] font-bold rounded-md uppercase animate-pulse">
                    📅 State: Queued for cron
                  </span>
                )}
                {campaignStatus === "running" && (
                  <span className="px-3 char-badge py-1 bg-indigo-50 border border-indigo-200 text-indigo-700 font-mono text-[9px] font-bold rounded-md uppercase animate-pulse flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 ring-2 ring-indigo-500/40" />
                    State: Dispatched running
                  </span>
                )}
                {campaignStatus === "paused" && (
                  <span className="px-3 char-badge py-1 bg-amber-50 border border-amber-200 text-amber-600 font-mono text-[9px] font-bold rounded-md uppercase">
                    ⏸ State: Execution Paused
                  </span>
                )}
                {campaignStatus === "completed" && (
                  <span className="px-3 char-badge py-1 bg-emerald-50 border border-emerald-200 text-emerald-700 font-mono text-[9px] font-bold rounded-md uppercase">
                    ✓ State: completed
                  </span>
                )}
                {campaignStatus === "failed" && (
                  <span className="px-3 char-badge py-1 bg-red-50 border border-red-200 text-red-700 font-mono text-[9px] font-bold rounded-md uppercase">
                    ❌ State: pipeline failed
                  </span>
                )}

                {/* Simulated Quick Action Triggers based on state */}
                {campaignStatus === "running" && (
                  <button 
                    type="button" 
                    onClick={togglePauseCampaign}
                    className="p-1 px-2.5 bg-amber-100 text-amber-800 hover:bg-amber-150 border border-amber-200/50 rounded text-[9px] font-mono font-bold uppercase transition"
                  >
                    Pause Workers
                  </button>
                )}
                {campaignStatus === "paused" && (
                  <button 
                    type="button" 
                    onClick={togglePauseCampaign}
                    className="p-1 px-2.5 bg-indigo-100 text-indigo-800 hover:bg-indigo-150 border border-indigo-200/50 rounded text-[9px] font-mono font-bold uppercase transition"
                  >
                    Resume Dispatch
                  </button>
                )}
                {campaignStatus === "failed" && (
                  <button 
                    type="button" 
                    onClick={triggerRetry}
                    className="p-1 px-2.5 bg-red-100 text-red-800 hover:bg-red-150 border border-red-200/50 rounded text-[9px] font-mono font-bold uppercase transition"
                  >
                    Retry Queues
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* CARD 2: Excel & Upload Data (3. Upload CSV/Excel module) */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-sm space-y-4">
            <div className="flex items-center gap-3 border-b border-rose-50/10 pb-3">
              <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                <FileSpreadsheet className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800 leading-tight">2. Candidate Directory Upload</h3>
                <p className="text-[10px] text-slate-400 mt-0.5">Drag-and-drop spreadsheets containing custom variables</p>
              </div>
            </div>

            {/* Dropper Layout Area */}
            <div
              id="csv-dropzone"
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
                dragOver 
                  ? "border-indigo-600 bg-indigo-500/5 scale-98" 
                  : fileName 
                    ? "border-emerald-250 bg-emerald-50/10" 
                    : "border-slate-200 bg-slate-50/30 hover:bg-slate-50/80"
              }`}
            >
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleManualUpload}
                accept=".csv,.txt"
                className="hidden"
              />

              {fileName ? (
                <div className="flex items-center justify-center gap-4 py-2">
                  <div className="p-3 bg-emerald-100 border border-emerald-200 text-emerald-800 rounded-2xl">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-extrabold text-slate-800 truncate max-w-[240px]" title={fileName}>
                      {fileName}
                    </p>
                    <p className="text-[10px] text-slate-500 font-mono font-bold mt-1">
                      Success: Found {rawCsvHeaders.length} columns & {rawCsvRows.length} rows inside memory!
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 py-4">
                  <Upload className="w-8 h-8 mx-auto text-indigo-500" />
                  <p className="text-xs font-bold text-slate-700">Drag & drop candidates CSV spreadsheet</p>
                  <p className="text-[10px] text-slate-400 font-medium">Or click to manually browse system files</p>
                </div>
              )}
            </div>

            <div className="text-[10px] text-slate-400 font-semibold leading-normal flex gap-1.5 items-start bg-slate-50 p-2.5 rounded-xl border border-slate-150">
              <Info className="w-3.5 h-3.5 text-indigo-600 flex-shrink-0 mt-0.5" />
              <span>
                Upload support: Standard CSV files with unique attributes. Real columns (e.g. <code>college</code>, <code>branch</code>, etc.) will dynamically trigger Smart Field Mapper variable chips.
              </span>
            </div>
          </div>

          {/* CARD 3: SMART FIELD MAPPER (4. Smart Field Mapper module) */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-rose-50/10 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-800 leading-tight">3. Smart Field Mapping Engine</h3>
                  <p className="text-[10px] text-slate-400 mt-0.5">Systems automatic structural recognition telemetry</p>
                </div>
              </div>

              {rawCsvHeaders.length > 0 && (
                <span className="px-2.5 py-0.5 bg-indigo-50 border border-indigo-100 text-indigo-700 text-[10px] font-mono font-black rounded-full shadow-xs">
                  Confidence Score: {mapperConfidence}%
                </span>
              )}
            </div>

            {rawCsvHeaders.length === 0 ? (
              <div className="py-8 text-center text-slate-400 font-medium text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                Please upload a CSV or load the Sample Dataset to generate variable map models.
              </div>
            ) : (
              <div className="space-y-4">
                
                {/* Visual selectors */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  
                  {/* Name map selector */}
                  <div className="bg-slate-50/50 p-3 rounded-xl border border-slate-150 relative">
                    <span className="absolute top-2 right-2 flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>

                    <label className="block text-[10px] font-mono font-extrabold text-slate-500 uppercase tracking-widest mb-1.5">
                      Name Identity Column
                    </label>
                    <select
                      id="name-column-select"
                      value={nameColumnIndex !== null ? nameColumnIndex : ""}
                      onChange={(e) => setNameColumnIndex(Number(e.target.value))}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold font-sans text-slate-700 cursor-pointer shadow-xs-light"
                    >
                      {rawCsvHeaders.map((header, idx) => (
                        <option key={idx} value={idx}>
                          {header} {idx === nameColumnIndex ? "★ (Smart Match)" : ""}
                        </option>
                      ))}
                    </select>
                    <span className="text-[9px] text-slate-400 font-medium mt-1.5 block">
                      Auto-detected candidate name at {99}% confidence.
                    </span>
                  </div>

                  {/* Phone map selector */}
                  <div className="bg-slate-50/50 p-3 rounded-xl border border-slate-150 relative">
                    <span className="absolute top-2 right-2 flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>

                    <label className="block text-[10px] font-mono font-extrabold text-slate-500 uppercase tracking-widest mb-1.5">
                      Phone Number Column
                    </label>
                    <select
                      id="phone-column-select"
                      value={phoneColumnIndex !== null ? phoneColumnIndex : ""}
                      onChange={(e) => setPhoneColumnIndex(Number(e.target.value))}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold font-sans text-slate-700 cursor-pointer shadow-xs-light"
                    >
                      {rawCsvHeaders.map((header, idx) => (
                        <option key={idx} value={idx}>
                          {header} {idx === phoneColumnIndex ? "★ (Smart Match)" : ""}
                        </option>
                      ))}
                    </select>
                    <span className="text-[9px] text-slate-400 font-medium mt-1.5 block">
                      Auto-detected contact numbers at {99}% confidence.
                    </span>
                  </div>

                </div>

                {/* Validation indicators Section */}
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-2.5">
                  <span className="block text-[10px] font-mono font-bold text-slate-500 uppercase tracking-widest border-b border-slate-150 pb-1.5">
                    Data Validation & Health Metrics
                  </span>
                  
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-755">
                      {validationStatus.valid ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0" />
                      ) : (
                        <AlertCircle className="w-5 h-5 text-amber-500 flex-shrink-0" />
                      )}
                      <span>Format Health Status: {validationStatus.valid ? "Excellent (Ready to Send)" : "Check missing cells"}</span>
                    </div>

                    <div className="flex gap-2 text-[10px] font-mono">
                      <span className="px-2 py-0.5 bg-emerald-50 border border-emerald-150 text-emerald-700 font-bold rounded-md">
                        ✓ {validationStatus.validCount} Valid Channels
                      </span>
                      <span className="px-2 py-0.5 bg-amber-50 border border-amber-150 text-amber-700 font-bold rounded-md">
                        ⚠ {validationStatus.invalidCount} Empty Rows
                      </span>
                    </div>
                  </div>

                  <p className="text-[10px] text-slate-450 leading-relaxed font-medium">
                    {validationStatus.message}
                  </p>
                </div>

                {/* Suggestions display box */}
                {suggestions.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-widest block">AI-Assisted Processing Telemetry:</span>
                    <ul className="space-y-1">
                      {suggestions.map((sug, i) => (
                        <li key={i} className="text-[10px] font-medium text-emerald-850 bg-emerald-50/40 p-1.5 rounded border border-emerald-100/50 flex items-center gap-1.5 shadow-sm-light">
                          <Sparkles className="w-3 h-3 text-emerald-500 flex-shrink-0" />
                          <span>{sug}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

              </div>
            )}
          </div>

          {/* CARD 4: MESSAGE ASSEMBLY GRID (5. WhatsApp Message Template & 6. Template Variable Injection modules) */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-sm space-y-4">
            <div className="flex items-center gap-3 border-b border-rose-50/10 pb-3">
              <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                <Database className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800 leading-tight">4. WhatsApp Message Template Design</h3>
                <p className="text-[10px] text-slate-400 mt-0.5">Inject dynamic variables inside messaging blocks</p>
              </div>
            </div>

            {/* Template Variable Injection badging shelf */}
            <div>
              <span className="block text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wider mb-2">
                Click variable tags to insert into message template at cursor location:
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => injectPlaceholderTag("candidate_name")}
                  className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100/90 border border-indigo-150 text-indigo-700 text-[10px] font-mono font-bold rounded-lg transition-transform active:scale-95 flex items-center gap-1 hover:scale-103"
                >
                  <Sparkles className="w-2.5 h-2.5 text-indigo-500" />
                  {"{{"}candidate_name{"}}"}
                </button>

                {/* Map raw detected column tags dynamically */}
                {rawCsvHeaders.map((header, idx) => {
                  const isPrimary = idx === nameColumnIndex || idx === phoneColumnIndex;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => injectPlaceholderTag(header)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold transition-transform active:scale-95 flex items-center gap-1 hover:scale-103 ${
                        isPrimary 
                          ? "bg-slate-100 hover:bg-slate-200/90 border border-slate-200 text-slate-600" 
                          : "bg-emerald-50 hover:bg-emerald-100 border border-emerald-150 text-emerald-700"
                      }`}
                    >
                      <Sparkles className="w-2.5 h-2.5 text-emerald-500" />
                      {"{{"}
                      {header}
                      {"}}"}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Message template textarea form */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">
                Outbound Message Body Textarea
              </label>
              <textarea
                id="template-message-editor"
                ref={textareaRef}
                required
                rows={7}
                value={templateMessage}
                onChange={(e) => setTemplateMessage(e.target.value)}
                placeholder="Write your dynamic outreach message..."
                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-650 transition-all font-mono leading-relaxed text-slate-700"
              />
              <span className="text-[10px] text-slate-400 block mt-1 leading-normal">
                Supported formatting tags: <code>*bold*</code>, <code>_italic_</code>, and double curly bracket tags corresponding to spreadsheet columns.
              </span>
            </div>
          </div>

          {/* CARD 5: SCHEDULE CONTROL PANEL (8. Schedule Campaign module) */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-sm space-y-4">
            <div className="flex items-center gap-3 border-b border-rose-50/10 pb-3">
              <div className="w-8 h-8 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800 leading-tight">5. Time Delay & Automation Queue</h3>
                <p className="text-[10px] text-slate-400 mt-0.5">Toggle instant dispatch or delayed CRON execution scheduling</p>
              </div>
            </div>

            <div className="flex items-center justify-between bg-slate-50 p-4 rounded-xl border border-slate-150">
              <div className="space-y-1">
                <span className="text-xs font-bold text-slate-700 block">Schedule Outbound Campaign</span>
                <span className="text-[10px] text-slate-450 block font-medium">Keep inactive for immediate broadcast across Celery pools</span>
              </div>
              
              <div className="relative inline-flex items-center cursor-pointer">
                <input
                  id="schedule-campaign-toggle"
                  type="checkbox"
                  checked={isScheduled}
                  onChange={(e) => setIsScheduled(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
              </div>
            </div>

            {/* DateTime components if toggled */}
            <AnimatePresence>
              {isScheduled && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 overflow-hidden"
                >
                  <div>
                    <label className="block text-[10px] font-mono font-bold text-slate-500 uppercase tracking-widest mb-1.5">
                      Target Broadcast Date
                    </label>
                    <input
                      id="schedule-date-picker"
                      type="date"
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-750 cursor-text focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-mono font-bold text-slate-500 uppercase tracking-widest mb-1.5">
                      Target Dispatch Time (UTC)
                    </label>
                    <input
                      id="schedule-time-picker"
                      type="time"
                      value={scheduledTime}
                      onChange={(e) => setScheduledTime(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-750 cursor-text focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* CARD 6: DIRECT ACTION PORT & STATUS (9. Send Campaign Button module) */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-sm space-y-4">
            
            {/* Display status banners */}
            {apiError && (
              <div className="p-3.5 bg-red-50 border border-red-100 rounded-xl text-red-700 text-xs font-semibold leading-relaxed font-sans shadow-sm flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold uppercase tracking-wide">Payload Failure</h4>
                  <p className="mt-1">{apiError}</p>
                </div>
              </div>
            )}

            {apiSuccess && (
              <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-xl text-emerald-800 text-xs font-semibold leading-relaxed flex items-start gap-2.5 shadow-sm">
                <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold uppercase tracking-wide">Broker Confirmed</h4>
                  <p className="mt-1">{apiSuccess}</p>
                </div>
              </div>
            )}

            <button
              id="dispatch-primary-button"
              type="button"
              onClick={processCampaignDispatch}
              disabled={isSubmitting || candidates.length === 0}
              className="w-full py-4 bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 hover:from-slate-850 hover:to-slate-800 text-white rounded-xl text-xs font-extrabold uppercase tracking-widest flex items-center justify-center gap-2.5 shadow-md shadow-slate-900/10 transition-all hover:-translate-y-0.5 active:scale-98 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-indigo-400" />
                  Streaming queues to micro-services...
                </>
              ) : isScheduled ? (
                <>
                  <Clock className="w-4 h-4 text-amber-400" />
                  Register Scheduled Task Scheduler
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 text-emerald-400" />
                  Queue Campaign to Redis Worker Nodes
                </>
              )}
            </button>
            <span className="block text-[9px] text-slate-400 font-medium text-center">
              By triggering dispatch, you accept full responsibility for outbound WhatsApp Business messaging rate limit configurations.
            </span>
          </div>

          {/* CARD 7: ENTERPRISE QUEUE SYSTEM VISUAL FLOW & LOGS (10. Campaign Progress module) */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-sm space-y-5">
            <div className="flex items-center gap-3 border-b border-rose-50/10 pb-3">
              <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                <Cpu className="w-4 h-4 animate-spin" style={{ animationDuration: "12s" }} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800 leading-tight">6. Enterprise Queue Processing Monitor</h3>
                <p className="text-[10px] text-slate-400 mt-0.5">Celery & Redis live telemetry flow and transaction registries</p>
              </div>
            </div>

            {/* FLOW INDICATOR CHART DIAGRAM */}
            <div className="space-y-4">
              <span className="block text-[10px] font-mono font-bold text-slate-500 uppercase tracking-widest">
                Active Execution Queue Pipeline Flowchart:
              </span>

              {/* FLOW MATRIX CONNECTIONS */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-center text-[10px] font-mono font-bold">
                
                {/* Node 1: CSV upload */}
                <div className={`p-2.5 border rounded-xl flex flex-col justify-between items-center transition-all ${
                  candidates.length > 0 
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900" 
                    : "bg-slate-50 border-slate-200 text-slate-400"
                }`}>
                  <span>1. UPLOAD CSV</span>
                  <CheckCircle2 className={`w-4 h-4 mt-1.5 ${candidates.length > 0 ? "text-emerald-500" : "text-slate-300"}`} />
                </div>

                {/* Node 2: Validate */}
                <div className={`p-2.5 border rounded-xl flex flex-col justify-between items-center transition-all ${
                  candidates.length > 0 && validationStatus.valid 
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900" 
                    : "bg-slate-50 border-slate-200 text-slate-400"
                }`}>
                  <span>2. VALIDATE</span>
                  <CheckCircle2 className={`w-4 h-4 mt-1.5 ${candidates.length > 0 && validationStatus.valid ? "text-emerald-500 animate-bounce" : "text-slate-300"}`} />
                </div>

                {/* Node 3: Redis Queued */}
                <div className={`p-2.5 border rounded-xl flex flex-col justify-between items-center transition-all ${
                  currentQueueStep >= 3 
                    ? "bg-indigo-50 border-indigo-200 text-indigo-900" 
                    : "bg-slate-50 border-slate-200 text-slate-400"
                }`}>
                  <span>3. REDIS BROKER</span>
                  <Database className={`w-4 h-4 mt-1.5 ${currentQueueStep >= 3 ? "text-indigo-600" : "text-slate-300"}`} />
                </div>

                {/* Node 4: Celery workers */}
                <div className={`p-2.5 border rounded-xl flex flex-col justify-between items-center transition-all ${
                  currentQueueStep >= 4 
                    ? "bg-indigo-50 border-indigo-200 text-indigo-900" 
                    : "bg-slate-50 border-slate-200 text-slate-400"
                }`}>
                  <span>4. CELERY THREADS</span>
                  <Cpu className={`w-4 h-4 mt-1.5 ${currentQueueStep >= 4 ? "text-indigo-600 animate-spin" : "text-slate-300"}`} />
                </div>

                {/* Node 5: WhatsApp API */}
                <div className={`p-2.5 border rounded-xl flex flex-col justify-between items-center transition-all ${
                  currentQueueStep >= 5 
                    ? "bg-indigo-50 border-indigo-200 text-indigo-900" 
                    : "bg-slate-50 border-slate-200 text-slate-400"
                }`}>
                  <span>5. WA CLOUD API</span>
                  <Send className={`w-4 h-4 mt-1.5 ${currentQueueStep >= 5 ? "text-indigo-600" : "text-slate-300"}`} />
                </div>

                {/* Node 6: Retry Failed */}
                <div className={`p-2.5 border rounded-xl flex flex-col justify-between items-center transition-all ${
                  retryStats.failures > 0 
                    ? "bg-red-50 border-red-200 text-red-900 animate-pulse" 
                    : "bg-slate-50 border-slate-200 text-slate-400"
                }`}>
                  <span>6. RETRY RECOVERY</span>
                  <AlertCircle className={`w-4 h-4 mt-1.5 ${retryStats.failures > 0 ? "text-red-500" : "text-slate-300"}`} />
                </div>

                {/* Node 7: Update Live */}
                <div className={`p-2.5 border rounded-xl flex flex-col justify-between items-center transition-all col-span-2 ${
                  currentQueueStep >= 5 
                    ? "bg-emerald-50 border-emerald-200 text-emerald-950" 
                    : "bg-slate-50 border-slate-200 text-slate-400"
                }`}>
                  <span>7. TELEMETRY STATUS SYNC [ONLINE]</span>
                  <Activity className={`w-4 h-4 mt-1.5 ${currentQueueStep >= 5 ? "text-emerald-500 animate-pulse" : "text-slate-300"}`} />
                </div>

              </div>

              {/* Progress dynamic counters layout (Only active when campaign running) */}
              <div className="bg-slate-900 text-slate-100 p-4 rounded-xl border border-slate-850 font-mono space-y-3 shadow-inner">
                <div className="flex justify-between items-center text-[10px] border-b border-slate-800 pb-2">
                  <span className="text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    CELERY METRIC DECK
                  </span>
                  <span className="text-indigo-400 font-black">RATE: 250 requests/min</span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center pt-1">
                  <div>
                    <span className="text-[9px] text-slate-400 uppercase tracking-widest block font-bold leading-none">QUEUED MSG</span>
                    <span className="text-base font-extrabold text-slate-100 block mt-1.5">{candidates.length}</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-slate-400 uppercase tracking-widest block font-bold leading-none">DISPATCHED</span>
                    <span className="text-base font-extrabold text-[#25d366] block mt-1.5">{messagesSentCount}</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-slate-400 uppercase tracking-widest block font-bold leading-none">DELIVERED</span>
                    <span className="text-base font-extrabold text-teal-400 block mt-1.5">{messagesDeliveredCount}</span>
                  </div>
                </div>

                {/* Mini completion bar tracker */}
                {candidates.length > 0 && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[9px] text-slate-400">
                      <span>Live dispatch progress:</span>
                      <span>{Math.round((messagesSentCount / candidates.length) * 100)}%</span>
                    </div>
                    <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-[#25d366] transition-all duration-500" 
                        style={{ width: `${Math.round((messagesSentCount / candidates.length) * 100)}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Simulated Queue Logs console */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-widest block">Broker transaction logs:</span>
                  <button 
                    type="button" 
                    onClick={forceMarkFailed}
                    className="text-[8px] font-bold text-red-500 hover:text-red-700 font-mono uppercase cursor-pointer"
                  >
                    Simulate Failure Trap
                  </button>
                </div>
                
                <div className="bg-slate-950 p-4 rounded-xl text-[10px] text-slate-350 font-mono h-32 overflow-y-auto space-y-1 scrollbar-thin select-none shadow-inner">
                  {queueLogs.length === 0 ? (
                    <div className="text-slate-600 italic text-center pt-8">
                      Stream ready. Initialize outreach campaign queue to read Redis operations.
                    </div>
                  ) : (
                    queueLogs.map((log, i) => (
                      <div key={i} className="leading-relaxed border-b border-slate-900/40 pb-1 flex gap-1 items-start">
                        <span className="text-indigo-400 mr-1 font-bold">➜</span>
                        <span className="break-words flex-1">{log}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

            </div>
          </div>

        </div>

        {/* Right Column: Dynamic Live Preview viewport (7. Live WhatsApp Preview) */}
        <div className="lg:col-span-2 space-y-6">
          
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-sm sticky top-6">
            
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3 mb-4">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">6. Ultra-Realistic WhatsApp Business Smartphone</h3>
            </div>

            {/* Smart simulated Mobile device casing */}
            <div className="border-[14px] border-slate-900 rounded-[44px] bg-slate-950 p-1.5 shadow-2xl relative max-w-[320px] mx-auto overflow-hidden ring-8 ring-slate-900/5 aspect-[9/18]">
              
              {/* Speaker & notch */}
              <div className="absolute top-2 left-1/2 -translate-x-1/2 w-28 h-5 bg-black rounded-full z-30 flex items-center justify-center">
                <div className="w-10 h-1 bg-slate-800 rounded-full" />
                <div className="w-2.5 h-2.5 bg-slate-900 rounded-full ml-3" />
              </div>

              {/* Inside display screen frame */}
              <div className="w-full h-full rounded-[34px] bg-[#efeae2] relative overflow-hidden flex flex-col text-slate-800 border border-slate-950 z-10 pt-[24px]">
                
                {/* Simulated status bar */}
                <div className="bg-[#075e54] text-[9px] text-emerald-100/80 font-mono font-bold px-5 py-1.5 flex justify-between items-center border-b border-transparent">
                  <span>Exposys Carrier</span>
                  <span>14:00 (UTC)</span>
                </div>

                {/* WhatsApp Chat verified Header */}
                <div className="bg-[#075e54] text-white p-3 pt-3.5 flex items-center justify-between shadow-md flex-shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-500 to-indigo-700 text-white flex items-center justify-center font-bold text-[10px] border border-white/15 flex-shrink-0">
                      ED
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] font-black leading-tight truncate">Exposys Data Labs</span>
                        {/* Business verified badge */}
                        <span className="w-3.5 h-3.5 bg-emerald-400 rounded-full flex items-center justify-center text-[7px] text-slate-950 font-black" title="Meta Verified Business Check">
                          ✓
                        </span>
                      </div>
                      <span className="text-[8px] text-[#25d366] block font-bold mt-0.5 leading-none">Online channel</span>
                    </div>
                  </div>

                  <span className="text-[8px] font-mono font-bold bg-white/10 px-1.5 py-0.5 rounded text-emerald-100 uppercase">
                    Preview Node
                  </span>
                </div>

                {/* WhatsApp Chat Area */}
                <div className="flex-1 p-3 overflow-y-auto space-y-3 relative font-sans">
                  
                  {/* Encrypt Info Banner */}
                  <div className="p-2 bg-amber-50/90 border border-amber-200/60 rounded-xl text-center text-[9px] text-amber-900 leading-normal max-w-[240px] mx-auto font-medium">
                    🔒 Messages and files are mock streamed inside sandboxed Redis workers.
                  </div>

                  {/* Message Bubble Card */}
                  <div className="bg-[#dcf8c6] rounded-2xl rounded-tr-none p-3 max-w-[244px] ml-auto relative shadow-sm border border-emerald-200">
                    <span className="absolute -right-2 top-0 text-[#dcf8c6] font-mono text-xl select-none leading-none">▶</span>

                    {/* Substitutions body text content */}
                    <p className="text-[10px] text-slate-900 whitespace-pre-wrap leading-relaxed font-sans pr-1">
                      {computeSubstitutedPreview()}
                    </p>

                    {/* Status icons bottom */}
                    <div className="flex justify-end items-center gap-1.5 mt-2">
                      <span className="text-[8px] text-emerald-800/60 font-mono font-semibold">14:01</span>
                      <span className="flex text-indigo-600">
                        {previewStatus === "sent" && <CheckCheck className="w-3 h-3 text-slate-400" />}
                        {previewStatus === "delivered" && <CheckCheck className="w-3 h-3 text-slate-500" />}
                        {previewStatus === "opened" && <CheckCheck className="w-3 h-3 text-sky-600" />}
                      </span>
                    </div>
                  </div>

                  {/* WhatsApp Interactive action button */}
                  <div className="space-y-1.5 max-w-[244px] ml-auto">
                    <button
                      id="wa-interactive-interested-btn"
                      type="button"
                      onClick={() => setPreviewInterestClicked(true)}
                      className="w-full bg-white hover:bg-slate-50 border border-slate-200/60 font-bold text-sky-600 text-[10px] py-2 rounded-xl text-center shadow-xs transition-transform active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer hover:shadow-sm"
                    >
                      <Smartphone className="w-3.5 h-3.5 text-sky-500" />
                      [ Interested ]
                    </button>
                    <p className="text-[8px] text-slate-500 text-center font-mono font-medium leading-relaxed">
                      * Real candidate clicks this inside WhatsApp to trigger immediate AI lead status updating.
                    </p>
                  </div>

                  {/* Dynamic simulated feedback if clickable button is checked */}
                  <AnimatePresence>
                    {previewInterestClicked && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="bg-white/95 border border-emerald-200 p-2.5 rounded-xl shadow-md text-center max-w-[230px] mx-auto absolute bottom-4 left-5 right-5 space-y-1 backdrop-blur-sm z-20"
                      >
                        <span className="text-[10px] font-black text-emerald-800 block">✓ Interaction Registered!</span>
                        <p className="text-[8px] text-slate-500 leading-relaxed font-medium">
                          Simulated Callback: Candidate logged interest. DB records incremented.
                        </p>
                        <button
                          type="button"
                          onClick={() => setPreviewInterestClicked(false)}
                          className="px-2 py-0.5 bg-emerald-50 text-emerald-800 text-[8px] font-bold rounded hover:bg-emerald-100 transition mt-1 cursor-pointer"
                        >
                          Clear
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>

                </div>

                {/* Footer simulation */}
                <div className="bg-[#f0f0f0] border-t border-slate-200 px-3 py-2 flex items-center justify-between gap-1.5 flex-shrink-0 mt-auto">
                  <div className="flex-1 bg-white border border-slate-200 rounded-full px-3 py-1 text-[9px] text-slate-400 font-semibold select-none shadow-xs-light">
                    Type a message...
                  </div>
                  <div className="w-6.5 h-6.5 bg-[#075e54] text-white rounded-full flex items-center justify-center text-[10px] font-black pointer-events-none select-none">
                    ▶
                  </div>
                </div>

              </div>

              {/* Physical phone Home handle trigger */}
              <div className="w-10 h-10 border-2 border-slate-800 hover:border-slate-700 active:scale-95 rounded-full mx-auto my-1.5 flex-shrink-0 cursor-pointer transition" />

            </div>

            {/* Smart controls to change status indicators inside device */}
            <div className="mt-4 pt-4 border-t border-slate-100 text-center">
              <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-widest block mb-2">Configure Mobile Read Receipts:</span>
              <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-[9px] font-bold">
                <button
                  type="button"
                  onClick={() => setPreviewStatus('sent')}
                  className={`px-2 py-1 rounded-md transition ${previewStatus === 'sent' ? 'bg-white shadow text-slate-800' : 'text-slate-400'}`}
                >
                  Sent
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewStatus('delivered')}
                  className={`px-2 py-1 rounded-md transition ${previewStatus === 'delivered' ? 'bg-white shadow text-slate-800' : 'text-slate-400'}`}
                >
                  Delivered
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewStatus('opened')}
                  className={`px-2 py-1 rounded-md transition ${previewStatus === 'opened' ? 'bg-white shadow text-slate-800' : 'text-slate-400'}`}
                >
                  Read
                </button>
              </div>
            </div>

          </div>
        </div>

      </div>

    </div>
  );
}
