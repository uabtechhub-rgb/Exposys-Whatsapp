import express from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { createServer as createViteServer } from "vite";
import { WebSocketServer, WebSocket } from "ws";
import { 
  Campaign, 
  Candidate, 
  MessageLog, 
  CandidateResponse, 
  RecentActivity, 
  AppSettings,
  DashboardStats
} from "./src/types.js";

const PORT = 3000;
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SECURE ENVIRONMENT VARIABLES & FALLBACK ENGINES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const JWT_SECRET = process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? crypto.randomBytes(32).toString('hex') : "exposys_enterprise_jwt_secret_key_2026");
const REFRESH_SECRET = process.env.REFRESH_SECRET || (process.env.NODE_ENV === 'production' ? crypto.randomBytes(32).toString('hex') : "exposys_enterprise_refresh_token_secret_2026");

// Whitelist of active valid refresh token JTIs to protect against replay attacks
const activeRefreshTokens = new Map<string, { email: string; userId: string; exp: number }>();

import { 
  initializeFirestore,
  getAdminByEmail,
  updateAdminPassword,
  getSettings,
  updateSettings,
  getCampaigns,
  getCampaignById,
  createCampaign as baseCreateCampaign,
  updateCampaign as baseUpdateCampaign,
  getCandidates,
  getCandidateById,
  createCandidate as baseCreateCandidate,
  updateCandidate as baseUpdateCandidate,
  addMessageLog,
  updateMessageLog,
  addResponse as baseAddResponse,
  getResponses,
  addActivity as baseAddActivity,
  getActivities,
  getDashboardStats
} from "./src/lib/firebaseStore.js";

// Simulating authentic Redis Pub/Sub framework for system microservices
class RedisPubSub {
  private channels: Map<string, Array<(data: any) => void>> = new Map();

  subscribe(channel: string, callback: (data: any) => void) {
    if (!this.channels.has(channel)) {
      this.channels.set(channel, []);
    }
    this.channels.get(channel)!.push(callback);
    return () => {
      const listeners = this.channels.get(channel);
      if (listeners) {
        this.channels.set(channel, listeners.filter(cb => cb !== callback));
      }
    };
  }

  publish(channel: string, message: any) {
    const listeners = this.channels.get(channel);
    if (listeners) {
      listeners.forEach(cb => {
        try {
          cb(message);
        } catch (err) {
          console.error(`[Redis Pub/Sub] Error routing message on channel ${channel}:`, err);
        }
      });
    }
  }
}

const redisPubSub = new RedisPubSub();

// Helper: Generate deterministic UUIDs if needed
function generateId() {
  return crypto.randomUUID();
}

// Global live update broadcaster mimicking FastAPI endpoints linked to Redis events
async function notifyLiveUpdate() {
  try {
    const stats = await getDashboardStats();
    redisPubSub.publish("channel:dashboard:stats", stats);

    const responses = await getResponses();
    const activities = await getActivities();
    redisPubSub.publish("channel:activities", {
      responses: responses.slice(0, 15),
      activities: activities.slice(0, 30),
      stats
    });

    const campaigns = await getCampaigns();
    redisPubSub.publish("channel:campaigns", campaigns);

    const candidates = await getCandidates();
    redisPubSub.publish("channel:candidates", candidates);
  } catch (err) {
    console.error("FastAPI/Redis broad-update routing failure:", err);
  }
}

// Wrapper actions for automatic-broadcast pipelines on mutation triggers
async function updateCampaign(id: string, updates: Partial<Campaign>): Promise<void> {
  await baseUpdateCampaign(id, updates);
  notifyLiveUpdate();
}

async function createCampaign(campaign: Campaign): Promise<void> {
  await baseCreateCampaign(campaign);
  notifyLiveUpdate();
}

async function updateCandidate(id: string, updates: Partial<Candidate>): Promise<void> {
  await baseUpdateCandidate(id, updates);
  notifyLiveUpdate();
}

async function createCandidate(candidate: Candidate): Promise<void> {
  await baseCreateCandidate(candidate);
  notifyLiveUpdate();
}

async function addActivity(activity: RecentActivity): Promise<void> {
  await baseAddActivity(activity);
  notifyLiveUpdate();
}

async function addResponse(response: CandidateResponse): Promise<void> {
  await baseAddResponse(response);
  notifyLiveUpdate();
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Cryptographic JWT & Refresh Token Rotation Helpers
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function generateToken(payload: object, durationSeconds: number = 600): string {
  // Access Token defaults to 10 minutes (600 seconds)
  const exp = Math.floor(Date.now() / 1000) + durationSeconds;
  const fullPayload = { ...payload, exp };
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const data = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", JWT_SECRET)
    .update(`${header}.${data}`)
    .digest("base64url");
  return `${header}.${data}.${signature}`;
}

function verifyToken(token: string): any {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [header, data, signature] = parts;
    const computedSignature = crypto
      .createHmac("sha256", JWT_SECRET)
      .update(`${header}.${data}`)
      .digest("base64url");
    if (computedSignature !== signature) return null;
    
    const decoded = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (decoded.exp && decoded.exp < Math.floor(Date.now() / 1000)) {
      console.warn("[JWT Verify] Access token has expired.");
      return null;
    }
    return decoded;
  } catch (err) {
    return null;
  }
}

function generateRefreshToken(payload: object, durationSeconds: number = 7 * 24 * 3600): string {
  // Refresh Token defaults to 7 days
  const jti = crypto.randomUUID();
  const exp = Math.floor(Date.now() / 1000) + durationSeconds;
  const fullPayload = { ...payload, exp, jti };
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const data = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", REFRESH_SECRET)
    .update(`${header}.${data}`)
    .digest("base64url");
  return `${header}.${data}.${signature}`;
}

function verifyRefreshToken(token: string): any {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [header, data, signature] = parts;
    const computedSignature = crypto
      .createHmac("sha256", REFRESH_SECRET)
      .update(`${header}.${data}`)
      .digest("base64url");
    if (computedSignature !== signature) return null;
    
    const decoded = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (decoded.exp && decoded.exp < Math.floor(Date.now() / 1000)) {
      console.warn("[JWT Verify] Refresh token has expired.");
      return null;
    }
    return decoded;
  } catch (err) {
    return null;
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// INPUT VALIDATION & REQUEST SANITIZATION (XSS & PROTOTYPE POLLUTION DEFENSES)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function sanitizeObject(obj: any): any {
  if (!obj || typeof obj !== "object") return obj;

  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeObject(item));
  }

  const sanitized: any = {};
  for (const key of Object.keys(obj)) {
    // Stop Prototype Pollution
    if (key === "__proto__" || key === "constructor" || key === "prototype") {
      console.warn(`[Security Alert] Prototype pollution key blocked: ${key}`);
      continue;
    }

    const value = obj[key];
    if (typeof value === "string") {
      // Escape critical HTML elements to mitigate Cross-Site Scripting (XSS)
      sanitized[key] = value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#x27;")
        .replace(/\//g, "&#x2F;");
    } else if (typeof value === "object" && value !== null) {
      sanitized[key] = sanitizeObject(value);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

const reqSanitizer = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (req.body) req.body = sanitizeObject(req.body);
  if (req.query) req.query = sanitizeObject(req.query);
  if (req.params) req.params = sanitizeObject(req.params);
  next();
};

// SQL-style parameter cleansing to shield query parameters
function sanitizeQueryParam(val: any): string {
  if (typeof val !== "string") {
    if (val === null || val === undefined) return "";
    return String(val);
  }
  return val.replace(/['";\\-]/g, "");
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CROSS-SITE REQUEST FORGERY (CSRF) MITIGATION KEY MIDDLEWARE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const csrfProtection = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    return next();
  }

  const origin = req.headers.origin;
  const referer = req.headers.referer;
  const host = req.headers.host;

  if (origin) {
    try {
      const originUrl = new URL(origin);
      if (host && originUrl.host !== host && !originUrl.hostname.endsWith(".run.app") && originUrl.hostname !== "localhost") {
        return res.status(403).json({ error: "CSRF check failed: Request Origin mismatch." });
      }
    } catch {
      return res.status(400).json({ error: "CSRF check failed: Malformed Origin Header." });
    }
  } else if (referer) {
    try {
      const refererUrl = new URL(referer);
      if (host && refererUrl.host !== host && !refererUrl.hostname.endsWith(".run.app") && refererUrl.hostname !== "localhost") {
        return res.status(403).json({ error: "CSRF check failed: Request Referer Host mismatch." });
      }
    } catch {
      return res.status(400).json({ error: "CSRF check failed: Malformed Referer Header." });
    }
  } else if (process.env.NODE_ENV === "production") {
    return res.status(403).json({ error: "CSRF protection: Strict browser context required." });
  }

  next();
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// API RATE LIMITING INFRASTRUCTURE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
interface RateLimitTrack {
  count: number;
  resetTime: number;
}
const rateLimitCache = new Map<string, RateLimitTrack>();

function createRateLimiter(options: { max: number; windowMs: number }) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const ip = (req.ip || req.headers["x-forwarded-for"] || req.socket.remoteAddress || "anonymous").toString();
    const key = `${req.path}:${ip}`;
    const now = Date.now();

    let track = rateLimitCache.get(key);
    if (!track || now > track.resetTime) {
      track = {
        count: 1,
        resetTime: now + options.windowMs
      };
      rateLimitCache.set(key, track);
    } else {
      track.count++;
    }

    const remaining = Math.max(0, options.max - track.count);
    res.set("X-RateLimit-Limit", String(options.max));
    res.set("X-RateLimit-Remaining", String(remaining));
    res.set("X-RateLimit-Reset", String(Math.ceil(track.resetTime / 1000)));

    if (track.count > options.max) {
      return res.status(429).json({
        error: "Too many requests. Please slow down and try again later.",
        retryAfter: Math.ceil((track.resetTime - now) / 1000)
      });
    }
    next();
  };
}

function formatTemplateMessage(template: string, candidate: any): string {
  let text = template;
  // Replace legacy candidate_name
  text = text.replace(/\{\{\s*candidate_name\s*\}\}/gi, candidate.name || "");
  text = text.replace(/\{\{\s*name\s*\}\}/gi, candidate.name || "");
  text = text.replace(/\{\{\s*phone\s*\}\}/gi, candidate.phoneNumber || "");
  text = text.replace(/\{\{\s*phoneNumber\s*\}\}/gi, candidate.phoneNumber || "");

  // Replace any key in customFields
  if (candidate.customFields && typeof candidate.customFields === 'object') {
    Object.entries(candidate.customFields).forEach(([key, val]) => {
      const escapedKey = key.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
      const regex = new RegExp(`\\{\\{\\s*${escapedKey}\\s*\\}\\}`, 'gi');
      text = text.replace(regex, String(val) || "");
    });
  }
  
  // also replace any key directly on candidate (flat mapping)
  Object.entries(candidate).forEach(([key, val]) => {
    if (typeof val === 'string' || typeof val === 'number') {
      const escapedKey = key.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
      const regex = new RegExp(`\\{\\{\\s*${escapedKey}\\s*\\}\\}`, 'gi');
      text = text.replace(regex, String(val) || "");
    }
  });

  return text;
}

// Campaign simulation runner engine
const activeSimulations = new Map<string, NodeJS.Timeout>();

async function runCampaignSimulation(campaignId: string) {
  // Clear any existing simulation just in case
  if (activeSimulations.has(campaignId)) {
    clearInterval(activeSimulations.get(campaignId)!);
  }

  const campaign = await getCampaignById(campaignId);
  if (!campaign) return;

  await updateCampaign(campaignId, {
    status: "sending",
    messagesSent: 0,
    messagesDelivered: 0
  });

  const campaignCandidates = await getCandidates({ campaignId });
  let currentIndex = 0;

  const intervalId = setInterval(async () => {
    const liveCampaign = await getCampaignById(campaignId);
    if (!liveCampaign || liveCampaign.status !== "sending") {
      clearInterval(intervalId);
      activeSimulations.delete(campaignId);
      return;
    }

    // Process a batch of 2 candidates
    const batchSize = 2;
    for (let i = 0; i < batchSize; i++) {
      if (currentIndex >= campaignCandidates.length) {
        // Complete the campaign after everyone is sent
        await updateCampaign(campaignId, { status: "completed" });
        await addActivity({
          id: generateId(),
          type: "delivered",
          candidateName: "System",
          phoneNumber: "Broadcast",
          campaignName: liveCampaign.name,
          timestamp: new Date().toISOString(),
          description: `Campaign "${liveCampaign.name}" broadcast complete.`
        });
        clearInterval(intervalId);
        activeSimulations.delete(campaignId);
        return;
      }

      const candidate = campaignCandidates[currentIndex];
      const localCandId = candidate.id;

      await updateCandidate(localCandId, {
        status: "sent",
        lastActivity: new Date().toISOString()
      });

      const updatedCampaign = await getCampaignById(campaignId);
      if (updatedCampaign) {
        await updateCampaign(campaignId, {
          messagesSent: (updatedCampaign.messagesSent || 0) + 1
        });
      }

      // Add actual Message Log record
      const messageContent = formatTemplateMessage(liveCampaign.templateMessage, candidate);
      const msgLogId = `msg_${candidate.id}`;
      await addMessageLog({
        id: msgLogId,
        campaignId,
        candidateId: candidate.id,
        candidateName: candidate.name,
        phoneNumber: candidate.phoneNumber,
        content: messageContent,
        status: "sent",
        sentAt: new Date().toISOString()
      });

      // Add custom Activity Log
      await addActivity({
        id: generateId(),
        type: "sent",
        candidateName: candidate.name,
        phoneNumber: candidate.phoneNumber,
        campaignName: liveCampaign.name,
        timestamp: new Date().toISOString(),
        description: `Sent message to ${candidate.name}`
      });

      // Simulation cascade: deliver after a tiny delay
      setTimeout(async () => {
        const liveCand = await getCandidateById(localCandId);
        if (liveCand) {
          await updateCandidate(localCandId, { status: "delivered" });
          await updateMessageLog(`msg_${localCandId}`, {
            status: "delivered",
            deliveredAt: new Date().toISOString()
          });

          const campObj = await getCampaignById(campaignId);
          if (campObj) {
            await updateCampaign(campaignId, {
              messagesDelivered: (campObj.messagesDelivered || 0) + 1
            });
          }

          await addActivity({
            id: generateId(),
            type: "delivered",
            candidateName: liveCand.name,
            phoneNumber: liveCand.phoneNumber,
            campaignName: liveCampaign.name,
            timestamp: new Date().toISOString(),
            description: `${liveCand.name} received message`
          });

          // Simulate "Open" around 1.5 seconds after delivery
          setTimeout(async () => {
            const afterDeliveryCand = await getCandidateById(localCandId);
            if (afterDeliveryCand && afterDeliveryCand.status === "delivered") {
              await updateCandidate(localCandId, { status: "opened" });
              await addActivity({
                id: generateId(),
                type: "opened",
                candidateName: liveCand.name,
                phoneNumber: liveCand.phoneNumber,
                campaignName: liveCampaign.name,
                timestamp: new Date().toISOString(),
                description: `${liveCand.name} opened WhatsApp message`
              });

              // Response auto-simulation: Click "Interested" with ~45% probability 3-7 seconds later
              if (Math.random() < 0.45) {
                const randomDelay = 3000 + Math.random() * 4000;
                setTimeout(async () => {
                  const resCand = await getCandidateById(localCandId);
                  if (resCand && resCand.status === "opened") {
                    await recordResponse(localCandId);
                  }
                }, randomDelay);
              }
            }
          }, 1500);
        }
      }, 1500);

      currentIndex++;
    }
  }, 2500);

  activeSimulations.set(campaignId, intervalId);
}

async function recordResponse(candidateId: string) {
  const candidate = await getCandidateById(candidateId);
  if (!candidate || candidate.status === "interested") return;

  await updateCandidate(candidateId, {
    status: "interested",
    interestedAt: new Date().toISOString(),
    lastActivity: new Date().toISOString()
  });

  const campaign = await getCampaignById(candidate.campaignId);
  if (campaign) {
    await updateCampaign(candidate.campaignId, {
      interestedCount: (campaign.interestedCount || 0) + 1
    });
  }

  await addResponse({
    id: `resp_${generateId()}`,
    candidateId,
    campaignId: candidate.campaignId,
    candidateName: candidate.name,
    phoneNumber: candidate.phoneNumber,
    campaignName: campaign ? campaign.name : "Awareness Campaign",
    receivedAt: new Date().toISOString()
  });

  await addActivity({
    id: generateId(),
    type: "interested",
    candidateName: candidate.name,
    phoneNumber: candidate.phoneNumber,
    campaignName: campaign ? campaign.name : "Awareness Campaign",
    timestamp: new Date().toISOString(),
    description: `${candidate.name} clicked Interested`
  });
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // Initialize Firestore collections (test connection, and seed database if first run)
  await initializeFirestore();

  // Define specific, robust rate limit profiles
  const authRateLimiter = createRateLimiter({ max: 15, windowMs: 60 * 1000 }); // 15 requests/min for Auth
  const apiRateLimiter = createRateLimiter({ max: 200, windowMs: 60 * 1000 });  // 200 requests/min for general API

  // 1. Apply secure dynamic CORS
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    const host = req.headers.host;
    
    let allowedOrigin = "";
    if (origin) {
      try {
        const originUrl = new URL(origin);
        // Safely permit same-origin, local testing, and specific Google Cloud Run dev/preview runtimes
        if (host && (originUrl.host === host || originUrl.hostname.endsWith(".run.app") || originUrl.hostname === "localhost" || originUrl.hostname === "127.0.0.1")) {
          allowedOrigin = origin;
        }
      } catch {
        // Safe skip on invalid URL headers
      }
    }
    
    if (allowedOrigin) {
      res.header("Access-Control-Allow-Origin", allowedOrigin);
      res.header("Access-Control-Allow-Credentials", "true");
    } else {
      // Direct hits or non-browser agents
      res.header("Access-Control-Allow-Origin", "");
    }

    res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization, X-CSRF-Token");
    
    if (req.method === "OPTIONS") {
      return res.sendStatus(204);
    }
    next();
  });

  // 2. Install Request Sanitizer to automatically parse and filter XSS payloads and Prototype Pollution hacks
  app.use(reqSanitizer);

  // 3. Enable anti-CSRF verification on state-changing methods
  app.use(csrfProtection);

  // 4. Attach General Core API Rate Limiter
  app.use("/api/", apiRateLimiter);

  // Middleware: Auth Guard for /api/ routes
  const authGuard = (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Access denied. Token missing." });
    }
    const token = authHeader.split(" ")[1];
    const user = verifyToken(token);
    if (!user) {
      return res.status(401).json({ error: "Invalid or expired token." });
    }
    (req as any).user = user;
    next();
  };

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 1. AUTHENTICATION MODULE ENDPOINTS
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  app.post("/api/auth/login", authRateLimiter, async (req, res) => {
    let { email, password } = req.body;
    
    // Strict Input Validation & Type Assertion
    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({ error: "Email and password must be alphanumeric string values." });
    }
    
    email = email.trim();
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required fields." });
    }

    // Email schema check
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: "Invalid email format entered." });
    }

    try {
      const admin = await getAdminByEmail(email);
      if (!admin) {
        return res.status(401).json({ error: "Invalid email or password." });
      }

      // Verify password hash safely
      const computedHash = crypto.createHmac("sha256", admin.salt).update(password).digest("hex");
      if (computedHash !== admin.passwordHash) {
        return res.status(401).json({ error: "Invalid email or password." });
      }

      // Generate pristine tokens (Access token is 10 minutes)
      const token = generateToken({ id: admin.id, email: admin.email, fullName: admin.fullName }, 600);
      const refreshToken = generateRefreshToken({ id: admin.id, email: admin.email, fullName: admin.fullName }, 7 * 24 * 3600);

      // Whitelist the new active refresh token JTI
      const payload = verifyRefreshToken(refreshToken);
      if (payload && payload.jti) {
        activeRefreshTokens.set(payload.jti, {
          email: admin.email,
          userId: admin.id,
          exp: payload.exp
        });
      }

      res.json({
        token,
        refreshToken,
        admin: {
          id: admin.id,
          email: admin.email,
          fullName: admin.fullName
        }
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Database login failure." });
    }
  });

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // REFRESH TOKEN ROTATION PIPELINE
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  app.post("/api/auth/refresh", authRateLimiter, async (req, res) => {
    const { refreshToken } = req.body;
    if (typeof refreshToken !== "string" || !refreshToken) {
      return res.status(400).json({ error: "Valid refresh token string is required." });
    }

    const payload = verifyRefreshToken(refreshToken);
    if (!payload || !payload.jti) {
      return res.status(401).json({ error: "Invalid or expired session. Please login again." });
    }

    // Search JTI in active whitelist
    const savedMeta = activeRefreshTokens.get(payload.jti);
    if (!savedMeta) {
      // REPLAY ATTACK DETECTION / COMPROMISED CHAIN CACHE REVOCATION
      // Revoke all tokens in family of user credentials
      console.warn(`[Security Alert] Replay attack detected for Refresh JTI ${payload.jti}. Revoking all tokens for User ID ${payload.id}`);
      for (const [jti, meta] of activeRefreshTokens.entries()) {
        if (meta.userId === payload.id) {
          activeRefreshTokens.delete(jti);
        }
      }
      return res.status(403).json({ error: "Compromised credentials flow detected. Session terminated." });
    }

    // Invalidate old token as we are rotating it immediately
    activeRefreshTokens.delete(payload.jti);

    try {
      const admin = await getAdminByEmail(payload.email);
      if (!admin) {
        return res.status(401).json({ error: "Authentication records indicate identifier mismatch." });
      }

      // Formulate fresh access-token and rotated refresh-token
      const newAccessToken = generateToken({ id: admin.id, email: admin.email, fullName: admin.fullName }, 600);
      const newRefreshToken = generateRefreshToken({ id: admin.id, email: admin.email, fullName: admin.fullName }, 7 * 24 * 3600);

      // Install new JTI reference in validation whitelist
      const newPayload = verifyRefreshToken(newRefreshToken);
      if (newPayload && newPayload.jti) {
        activeRefreshTokens.set(newPayload.jti, {
          email: admin.email,
          userId: admin.id,
          exp: newPayload.exp
        });
      }

      // Housekeep: Remove expired whitelisted tokens
      const curTimeSecs = Math.floor(Date.now() / 1000);
      for (const [jti, tokenMeta] of activeRefreshTokens.entries()) {
        if (tokenMeta.exp < curTimeSecs) {
          activeRefreshTokens.delete(jti);
        }
      }

      res.json({
        token: newAccessToken,
        refreshToken: newRefreshToken,
        admin: {
          id: admin.id,
          email: admin.email,
          fullName: admin.fullName
        }
      });
    } catch (err) {
      res.status(500).json({ error: "Refresh token rotation validation pipeline failure." });
    }
  });

  app.post("/api/auth/forgot-password", authRateLimiter, async (req, res) => {
    let { email } = req.body;
    if (typeof email !== "string") {
      return res.status(400).json({ error: "Email must be a clean string." });
    }
    
    email = email.trim();
    if (!email) {
      return res.status(400).json({ error: "Email address is required to reset." });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: "Malformed email address formatted." });
    }

    try {
      const admin = await getAdminByEmail(email);
      if (!admin) {
        return res.status(404).json({ error: "No administrator found matching this email." });
      }
      res.json({ message: "Password reset instructions sent. Please check your email inbox.", resetToken: "exposys_reset_token_sim" });
    } catch (err: any) {
      res.status(500).json({ error: "Forgot password state lookup error" });
    }
  });

  app.post("/api/auth/reset-password", authRateLimiter, async (req, res) => {
    let { email, token, newPassword } = req.body;
    
    if (typeof email !== "string" || typeof newPassword !== "string") {
      return res.status(400).json({ error: "Required fields must be string inputs." });
    }
    
    email = email.trim();
    if (!email || !newPassword) {
      return res.status(400).json({ error: "Missing required fields: email and newPassword." });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters long for adequate entropy." });
    }

    try {
      const admin = await getAdminByEmail(email);
      if (!admin) {
        return res.status(404).json({ error: "Admin identity records unfound." });
      }

      const newSalt = crypto.randomBytes(16).toString("hex");
      const newHash = crypto.createHmac("sha256", newSalt).update(newPassword).digest("hex");
      await updateAdminPassword(admin.id, newSalt, newHash);

      res.json({ message: "Password has been updated perfectly. You can now login safely." });
    } catch (err: any) {
      res.status(500).json({ error: "Password update failure" });
    }
  });

  app.get("/api/auth/me", authGuard, (req, res) => {
    const userPayload = (req as any).user;
    res.json(userPayload);
  });

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 2. DASHBOARD MODULE ENDPOINTS
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  app.get("/api/dashboard/stats", authGuard, async (req, res) => {
    try {
      const stats = await getDashboardStats();
      res.json(stats);
    } catch (err) {
      res.status(500).json({ error: "Dashboard stats retrieval failure" });
    }
  });

  app.get("/api/dashboard/recent", authGuard, async (req, res) => {
    try {
      const responses = await getResponses();
      const activities = await getActivities();
      res.json({
        responses: responses.slice(0, 15),
        activities: activities.slice(0, 30)
      });
    } catch (err) {
      res.status(500).json({ error: "Recent feed error" });
    }
  });

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 3. CAMPAIGN MANAGEMENT MODULE ENDPOINTS
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  app.get("/api/campaigns", authGuard, async (req, res) => {
    try {
      const campaigns = await getCampaigns();
      res.json(campaigns);
    } catch (err) {
      res.status(500).json({ error: "Campaigns list retrieval error" });
    }
  });

  app.get("/api/campaigns/:id", authGuard, async (req, res) => {
    try {
      const campaign = await getCampaignById(req.params.id);
      if (!campaign) {
        return res.status(404).json({ error: "Campaign not found" });
      }
      const campaignCandidates = await getCandidates({ campaignId: req.params.id });
      res.json({
        campaign,
        candidates: campaignCandidates
      });
    } catch (err) {
      res.status(500).json({ error: "Campaign detail retrieval error" });
    }
  });

  app.post("/api/campaigns", authGuard, async (req, res) => {
    const { name, templateMessage, candidates } = req.body;
    if (!name || !templateMessage || !candidates || !Array.isArray(candidates) || candidates.length === 0) {
      return res.status(400).json({ error: "Please provide campaign name, template message, and candidate lists." });
    }

    try {
      const campaignId = `camp_${generateId().substring(0, 8)}`;
      const newCampaign: Campaign = {
        id: campaignId,
        name,
        templateMessage,
        status: "draft",
        createdAt: new Date().toISOString(),
        totalCandidates: candidates.length,
        messagesSent: 0,
        messagesDelivered: 0,
        interestedCount: 0
      };

      const newCandidates: Candidate[] = candidates.map((c: any, index: number) => ({
        id: `cand_${campaignId}_${index}_${generateId().substring(0, 4)}`,
        campaignId,
        name: c.name || `Candidate ${index + 1}`,
        phoneNumber: c.phoneNumber || `+91 99000 00${index.toString().padStart(2, '0')}`,
        status: "pending",
        customFields: c.customFields || {}
      }));

      await createCampaign(newCampaign);
      for (const cand of newCandidates) {
        await createCandidate(cand);
      }

      // Track launch event
      await addActivity({
        id: generateId(),
        type: "sent",
        candidateName: "System",
        phoneNumber: "Broadcast",
        campaignName: name,
        timestamp: new Date().toISOString(),
        description: `Campaign "${name}" created with ${candidates.length} candidates`
      });

      // Trigger Campaign broadcast background Simulation immediately!
      runCampaignSimulation(campaignId);

      res.status(201).json(newCampaign);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to create campaign." });
    }
  });

  // Direct simulation trigger for draft campaigns
  app.post("/api/campaigns/:id/send", authGuard, async (req, res) => {
    try {
      const campaign = await getCampaignById(req.params.id);
      if (!campaign) {
        return res.status(404).json({ error: "Campaign not found" });
      }
      if (campaign.status === "sending") {
        return res.status(400).json({ error: "Campaign is already broadcasting currently." });
      }

      runCampaignSimulation(campaign.id);
      res.json({ message: "Simulated Campaign send initialized successfully." });
    } catch (err) {
      res.status(500).json({ error: "Failed to broadcast campaign." });
    }
  });

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 4. INTERESTED CANDIDATES MODULE ENDPOINTS
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  app.get("/api/candidates", authGuard, async (req, res) => {
    const { campaignId, status, search } = req.query;
    try {
      const filtered = await getCandidates({
        campaignId: campaignId as string,
        status: status as string,
        search: search as string
      });
      res.json(filtered);
    } catch (err) {
      res.status(500).json({ error: "Candidates list retrieval failure." });
    }
  });

  // Export CSV
  app.get("/api/candidates/export", authGuard, async (req, res) => {
    try {
      const candidates = await getCandidates({ status: "interested" });
      
      let csvContent = "Name,Phone Number,Campaign Name,Time Logged\n";
      candidates.forEach(row => {
        csvContent += `"${row.name.replace(/"/g, '""')}","${row.phoneNumber}","${row.campaignName.replace(/"/g, '""')}","${row.interestedAt || ""}"\n`;
      });

      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", "attachment; filename=exposys_interested_candidates.csv");
      res.status(200).send(csvContent);
    } catch (err) {
      res.status(500).send("CSV compilation failed.");
    }
  });

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 5. PUBLIC CANDIDATE INTERACTION LINK ENTRYPOINT
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  // Landing page get details
  app.get("/api/public/candidate-info", async (req, res) => {
    const { ref } = req.query;
    if (!ref) {
      return res.status(400).json({ error: "Reference missing" });
    }
    try {
      const candidate = await getCandidateById(ref as string);
      if (!candidate) {
        return res.status(404).json({ error: "Candidate not found" });
      }
      const campaign = await getCampaignById(candidate.campaignId);
      res.json({
        name: candidate.name,
        phoneNumber: candidate.phoneNumber,
        campaignName: campaign ? campaign.name : "Exposys Internship Campaign",
        templateMessage: campaign ? campaign.templateMessage : "",
        status: candidate.status
      });
    } catch (err) {
      res.status(404).json({ error: "Candidate not found in campaigns registries." });
    }
  });

  // Public submission of interested response
  app.post("/api/public/candidate-interested", async (req, res) => {
    const { ref } = req.body;
    if (!ref) {
      return res.status(400).json({ error: "Reference key is required" });
    }
    try {
      const candidate = await getCandidateById(ref);
      if (!candidate) {
        return res.status(404).json({ error: "Candidate record not found" });
      }

      await recordResponse(candidate.id);
      res.json({ success: true, name: candidate.name });
    } catch (err) {
      res.status(500).json({ error: "Submission logged error" });
    }
  });

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 6. SETTINGS MODULE ENDPOINTS
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  app.get("/api/settings", authGuard, async (req, res) => {
    try {
      const sets = await getSettings();
      res.json(sets);
    } catch (err) {
      res.status(500).json({ error: "Settings query failed." });
    }
  });

  app.post("/api/settings", authGuard, async (req, res) => {
    try {
      const updated = await updateSettings(req.body);
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: "Settings saving failed." });
    }
  });

  // Vite Integration for Spa Routing + Production Handlers
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server is booted successfully on port ${PORT}`);
  });

  // FastAPI styled Websocket Router utilizing the Redis Pub/Sub backend
  const wss = new WebSocketServer({ server });

  wss.on("connection", (ws, req) => {
    console.log(`[FastAPI WS Gateway] Socket connection opened from ${req.socket.remoteAddress}`);

    // Standard hand-shake event format
    ws.send(JSON.stringify({
      type: "SYSTEM_CONNECT",
      payload: {
        engine: "FastAPI WebSocket Gateway v2.8",
        messageBroker: "Redis Resource Pub/Sub Stream Engine",
        status: "active",
        timestamp: new Date().toISOString()
      }
    }));

    // Local subscription clean-ups
    const unsubDashboard = redisPubSub.subscribe("channel:dashboard:stats", (stats) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "LIVE_DASHBOARD_STATS", payload: stats }));
      }
    });

    const unsubCandidates = redisPubSub.subscribe("channel:candidates", (candidates) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "LIVE_CANDIDATE_FEED", payload: candidates }));
      }
    });

    const unsubCampaigns = redisPubSub.subscribe("channel:campaigns", (campaigns) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "LIVE_CAMPAIGN_PROGRESS", payload: campaigns }));
      }
    });

    const unsubActivities = redisPubSub.subscribe("channel:activities", (activityData) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "LIVE_DELIVERY_ANALYTICS", payload: activityData }));
      }
    });

    // Provide testing triggers so the user can see client-generated logs or client requests
    ws.on("message", (msg) => {
      console.log(`[FastAPI WS Gateway] Received payload: ${msg.toString()}`);
    });

    ws.on("close", () => {
      console.log(`[FastAPI WS Gateway] Socket connection closed.`);
      unsubDashboard();
      unsubCandidates();
      unsubCampaigns();
      unsubActivities();
    });
  });
}

startServer();
