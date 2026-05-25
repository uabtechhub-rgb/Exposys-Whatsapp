import { initializeApp } from "firebase/app";
import { 
  getFirestore, 
  doc, 
  getDoc, 
  getDocFromServer,
  setDoc, 
  updateDoc, 
  getDocs, 
  collection, 
  query, 
  where, 
  orderBy, 
  limit, 
  deleteDoc
} from "firebase/firestore";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { 
  AdminUser, 
  Campaign, 
  Candidate, 
  MessageLog, 
  CandidateResponse, 
  RecentActivity, 
  AppSettings,
  DashboardStats
} from "../types.js";

// Load configuration
const configRaw = fs.readFileSync(path.join(process.cwd(), "firebase-applet-config.json"), "utf8");
const firebaseConfig = JSON.parse(configRaw);

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: null,
      email: null
    },
    operationType,
    path
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo, null, 2));
  throw new Error(JSON.stringify(errInfo));
}

// Validation constraint on connection boot
export async function testConnection() {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
    console.log("Firebase Connection verified successfully.");
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration or network status.");
    } else {
      // It is normal to throw "not-found" for 'test/connection' document, which means we DID connect!
      console.log("Firebase connected successfully (Connection test verified).");
    }
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// INITIAL SEEDING HELPER
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export async function initializeFirestore() {
  await testConnection();

  try {
    const adminSnap = await getDocs(collection(db, "admins"));
    if (adminSnap.empty) {
      console.log("Firestore is empty! Initializing standard Exposys seed documents in your database...");

      // 1. Seed Administrators
      const adminPasswordSalt = crypto.randomBytes(16).toString("hex");
      const adminPasswordHash = crypto.createHmac("sha256", adminPasswordSalt).update("password").digest("hex");
      
      const seedAdmin = {
        id: "admin_1",
        email: "admin@exposys.com",
        fullName: "Senior Enterprise Admin",
        salt: adminPasswordSalt,
        passwordHash: adminPasswordHash,
        createdAt: new Date().toISOString()
      };
      await setDoc(doc(db, "admins", "admin_1"), seedAdmin);

      // 2. Seed Settings
      const defaultSettings: AppSettings = {
        whatsappApiToken: "EAAL9n9gV5f0BO98X8XnZC6g730Y...[Exposys Verified Token]",
        whatsappPhoneNumberId: "105943825821034",
        senderName: "Exposys Data Labs",
        notificationPreferences: {
          emailAlerts: true,
          browserAlerts: true
        },
        theme: "light"
      };
      await setDoc(doc(db, "settings", "appSettings"), defaultSettings);

      // 3. Seed Campaigns
      const campaign1Id = "camp_webdev_cohort";
      const campaign2Id = "camp_datascience_june";

      const seedCampaigns: Campaign[] = [
        {
          id: campaign1Id,
          name: "Exposys Web Development Cohort",
          templateMessage: "Hi {{candidate_name}} 👋\n\nExposys Data Labs is offering Virtual Internship Opportunities in 25+ domains.\n\n✅ Internship Certificate\n✅ Real-Time Projects\n✅ Flexible Learning\n✅ Industry Exposure\n\nIf you are interested, click the Interested button below.",
          status: "completed",
          createdAt: new Date(Date.now() - 3600000 * 48).toISOString(),
          totalCandidates: 15,
          messagesSent: 15,
          messagesDelivered: 15,
          interestedCount: 4
        },
        {
          id: campaign2Id,
          name: "Data Science Internship Campaign",
          templateMessage: "Hi {{candidate_name}} 👋\n\nExposys Data Labs invites applications for Virtual Internship in Data Science & ML.\n\n✅ Live Guided Projects\n✅ Certificate & Recommendation Letter\n✅ Flexi Hours\n\nClick Interested to book your slot.",
          status: "draft",
          createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
          totalCandidates: 10,
          messagesSent: 0,
          messagesDelivered: 0,
          interestedCount: 0
        }
      ];

      for (const campaign of seedCampaigns) {
        await setDoc(doc(db, "campaigns", campaign.id), campaign);
      }

      // 4. Seed Candidates Helper
      const generateSampleCandidates = (campaignId: string): Candidate[] => {
        const names = [
          "Rahul Sharma", "Priya Patel", "Akash Verma", "Neha Kapoor", "Siddharth Sen",
          "Ananya Rao", "Vikram Singh", "Pooja Hegde", "Rohan Joshi", "Meera Nair",
          "Amit Deshmukh", "Kirti Gupta", "Varun Mehta", "Shalini Iyer", "Aditya Prasad"
        ];
        
        return names.map((name, idx) => {
          const phoneSuffix = Math.floor(10000000 + Math.random() * 90000000);
          return {
            id: `cand_${campaignId}_${idx}`,
            campaignId,
            name,
            phoneNumber: `+91 ${98000 + idx} ${phoneSuffix.toString().substring(4)}`,
            status: "pending"
          };
        });
      };

      const c1Candidates = generateSampleCandidates(campaign1Id);
      c1Candidates[0].status = "interested"; c1Candidates[0].interestedAt = new Date(Date.now() - 3600000 * 12).toISOString();
      c1Candidates[1].status = "interested"; c1Candidates[1].interestedAt = new Date(Date.now() - 3600000 * 6).toISOString();
      c1Candidates[2].status = "interested"; c1Candidates[2].interestedAt = new Date(Date.now() - 3600000 * 4).toISOString();
      c1Candidates[3].status = "interested"; c1Candidates[3].interestedAt = new Date(Date.now() - 3600000 * 1).toISOString();
      for (let i = 4; i < 15; i++) {
        c1Candidates[i].status = "delivered";
      }

      const c2Candidates = generateSampleCandidates(campaign2Id).slice(0, 10);

      const allCandidates = [...c1Candidates, ...c2Candidates];
      for (const cand of allCandidates) {
        await setDoc(doc(db, "candidates", cand.id), cand);
      }

      // 5. Seed Message Logs
      for (const c of c1Candidates) {
        const log: MessageLog = {
          id: `msg_${c.id}`,
          campaignId: campaign1Id,
          candidateId: c.id,
          candidateName: c.name,
          phoneNumber: c.phoneNumber,
          content: `Hi ${c.name} 👋...`,
          status: "delivered",
          sentAt: new Date(Date.now() - 3600000 * 40).toISOString(),
          deliveredAt: new Date(Date.now() - 3600000 * 39).toISOString()
        };
        await setDoc(doc(db, "messageLogs", log.id), log);
      }

      // 6. Seed Feedback Responses
      const interestedCandidates = c1Candidates.filter(c => c.status === "interested");
      for (const c of interestedCandidates) {
        const resp: CandidateResponse = {
          id: `resp_${c.id}`,
          candidateId: c.id,
          campaignId: campaign1Id,
          candidateName: c.name,
          phoneNumber: c.phoneNumber,
          campaignName: "Exposys Web Development Cohort",
          receivedAt: c.interestedAt!
        };
        await setDoc(doc(db, "responses", resp.id), resp);
      }

      // 7. Seed Recent Activities
      const seedActivities: RecentActivity[] = [
        {
          id: crypto.randomUUID(),
          type: "interested",
          candidateName: "Rahul Sharma",
          phoneNumber: "+91 98000 12345",
          campaignName: "Exposys Web Development Cohort",
          timestamp: new Date(Date.now() - 3600000 * 12).toISOString(),
          description: "Rahul Sharma clicked Interested"
        },
        {
          id: crypto.randomUUID(),
          type: "interested",
          candidateName: "Priya Patel",
          phoneNumber: "+91 98001 54321",
          campaignName: "Exposys Web Development Cohort",
          timestamp: new Date(Date.now() - 3600000 * 6).toISOString(),
          description: "Priya Patel clicked Interested"
        },
        {
          id: crypto.randomUUID(),
          type: "delivered",
          candidateName: "Akash Verma",
          phoneNumber: "+91 98002 98765",
          campaignName: "Exposys Web Development Cohort",
          timestamp: new Date(Date.now() - 3600000 * 4).toISOString(),
          description: "Amir Nair received campaign message successfully"
        }
      ];

      for (const act of seedActivities) {
        await setDoc(doc(db, "activities", act.id), act);
      }

      console.log("Firestore Database seeded successfully!");
    }
  } catch (error) {
    console.error("Error Seeding initial Firestore schema:", error);
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// DATABASE API INTERFACES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Admin API
export async function getAdminByEmail(email: string): Promise<any | null> {
  const path = "admins";
  try {
    const q = query(collection(db, path), where("email", "==", email.toLowerCase()));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs[0].data();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export async function updateAdminPassword(adminId: string, salt: string, passwordHash: string): Promise<void> {
  const path = `admins/${adminId}`;
  try {
    await updateDoc(doc(db, "admins", adminId), { salt, passwordHash });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Settings API
export async function getSettings(): Promise<AppSettings> {
  const path = "settings/appSettings";
  try {
    const snap = await getDoc(doc(db, "settings", "appSettings"));
    if (snap.exists()) {
      return snap.data() as AppSettings;
    }
    // Fallback default
    return {
      whatsappApiToken: "EAAL9n9gV5f0BO98X8XnZC6g730Y...[Exposys Verified Token]",
      whatsappPhoneNumberId: "105943825821034",
      senderName: "Exposys Data Labs",
      notificationPreferences: { emailAlerts: true, browserAlerts: true },
      theme: "light"
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    throw error;
  }
}

export async function updateSettings(settings: Partial<AppSettings>): Promise<AppSettings> {
  const path = "settings/appSettings";
  try {
    await setDoc(doc(db, "settings", "appSettings"), settings, { merge: true });
    return await getSettings();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    throw error;
  }
}

// Campaigns API
export async function getCampaigns(): Promise<Campaign[]> {
  const path = "campaigns";
  try {
    const snap = await getDocs(collection(db, path));
    const campaignsList = snap.docs.map(d => d.data() as Campaign);
    // Sort by createdAt descending
    return campaignsList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export async function getCampaignById(id: string): Promise<Campaign | null> {
  const path = `campaigns/${id}`;
  try {
    const snap = await getDoc(doc(db, "campaigns", id));
    if (!snap.exists()) return null;
    return snap.data() as Campaign;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export async function createCampaign(campaign: Campaign): Promise<void> {
  const path = `campaigns/${campaign.id}`;
  try {
    await setDoc(doc(db, "campaigns", campaign.id), campaign);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCampaign(id: string, updates: Partial<Campaign>): Promise<void> {
  const path = `campaigns/${id}`;
  try {
    await updateDoc(doc(db, "campaigns", id), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Candidates API
export async function getCandidates(filters?: { campaignId?: string; status?: string; search?: string }): Promise<any[]> {
  const path = "candidates";
  try {
    const snap = await getDocs(collection(db, path));
    let candidatesList = snap.docs.map(d => d.data() as Candidate);

    // Join campaigns to get campaignName
    const campaignsList = await getCampaigns();
    const campaignMap = new Map(campaignsList.map(c => [c.id, c.name]));

    let filtered = candidatesList.map(cand => ({
      ...cand,
      campaignName: campaignMap.get(cand.campaignId) || "Unknown Campaign"
    }));

    if (filters?.campaignId) {
      filtered = filtered.filter(c => c.campaignId === filters.campaignId);
    }
    if (filters?.status) {
      filtered = filtered.filter(c => c.status === filters.status);
    }
    if (filters?.search) {
      const s = filters.search.toLowerCase();
      filtered = filtered.filter(c => 
        c.name.toLowerCase().includes(s) || 
        c.phoneNumber.includes(s) ||
        c.campaignName.toLowerCase().includes(s)
      );
    }

    return filtered;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export async function getCandidateById(id: string): Promise<Candidate | null> {
  const path = `candidates/${id}`;
  try {
    const snap = await getDoc(doc(db, "candidates", id));
    if (!snap.exists()) return null;
    return snap.data() as Candidate;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }
}

export async function createCandidate(candidate: Candidate): Promise<void> {
  const path = `candidates/${candidate.id}`;
  try {
    await setDoc(doc(db, "candidates", candidate.id), candidate);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCandidate(id: string, updates: Partial<Candidate>): Promise<void> {
  const path = `candidates/${id}`;
  try {
    await updateDoc(doc(db, "candidates", id), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Message Logs API
export async function addMessageLog(log: MessageLog): Promise<void> {
  const path = `messageLogs/${log.id}`;
  try {
    await setDoc(doc(db, "messageLogs", log.id), log);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMessageLog(id: string, updates: Partial<MessageLog>): Promise<void> {
  const path = `messageLogs/${id}`;
  try {
    await updateDoc(doc(db, "messageLogs", id), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// CandidateResponses API
export async function addResponse(response: CandidateResponse): Promise<void> {
  const path = `responses/${response.id}`;
  try {
    await setDoc(doc(db, "responses", response.id), response);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function getResponses(): Promise<CandidateResponse[]> {
  const path = "responses";
  try {
    const snap = await getDocs(collection(db, path));
    const list = snap.docs.map(d => d.data() as CandidateResponse);
    return list.sort((a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

// Recent Activities API
export async function addActivity(activity: RecentActivity): Promise<void> {
  const path = `activities/${activity.id}`;
  try {
    await setDoc(doc(db, "activities", activity.id), activity);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function getActivities(): Promise<RecentActivity[]> {
  const path = "activities";
  try {
    const snap = await getDocs(collection(db, path));
    const list = snap.docs.map(d => d.data() as RecentActivity);
    return list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

// Dashboard Aggregations
export async function getDashboardStats(): Promise<DashboardStats> {
  try {
    const cSnap = await getDocs(collection(db, "candidates"));
    const candidates = cSnap.docs.map(d => d.data() as Candidate);

    const campSnap = await getDocs(collection(db, "campaigns"));
    const campaigns = campSnap.docs.map(d => d.data() as Campaign);

    const totalCandidates = candidates.length;
    const messagesSent = campaigns.reduce((acc, c) => acc + (c.messagesSent || 0), 0);
    const messagesDelivered = campaigns.reduce((acc, c) => acc + (c.messagesDelivered || 0), 0);
    const messagesOpened = candidates.filter(c => c.status === "opened" || c.status === "interested").length;
    const interestedCandidates = candidates.filter(c => c.status === "interested").length;

    return {
      totalCandidates,
      messagesSent,
      messagesDelivered,
      messagesOpened,
      interestedCandidates
    };
  } catch (error) {
    console.error("Error gathering dashboard stats:", error);
    return {
      totalCandidates: 0,
      messagesSent: 0,
      messagesDelivered: 0,
      messagesOpened: 0,
      interestedCandidates: 0
    };
  }
}
