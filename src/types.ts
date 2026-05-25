export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  createdAt: string;
}

export interface Campaign {
  id: string;
  name: string;
  templateMessage: string;
  status: 'draft' | 'scheduled' | 'running' | 'paused' | 'completed' | 'failed' | 'sending';
  createdAt: string;
  totalCandidates: number;
  messagesSent: number;
  messagesDelivered: number;
  interestedCount: number;
}

export interface Candidate {
  id: string;
  campaignId: string;
  name: string;
  phoneNumber: string;
  status: 'pending' | 'sent' | 'delivered' | 'opened' | 'interested';
  interestedAt?: string;
  lastActivity?: string;
  waMessageId?: string;
  customFields?: Record<string, string>;
}

export interface MessageLog {
  id: string;
  campaignId: string;
  candidateId: string;
  candidateName: string;
  phoneNumber: string;
  content: string;
  status: 'queued' | 'sent' | 'delivered' | 'failed';
  sentAt?: string;
  deliveredAt?: string;
}

export interface CandidateResponse {
  id: string;
  candidateId: string;
  campaignId: string;
  candidateName: string;
  phoneNumber: string;
  campaignName: string;
  receivedAt: string;
}

export interface RecentActivity {
  id: string;
  type: 'sent' | 'delivered' | 'opened' | 'interested';
  candidateName: string;
  phoneNumber: string;
  campaignName: string;
  timestamp: string;
  description: string;
}

export interface DashboardStats {
  totalCandidates: number;
  messagesSent: number;
  messagesDelivered: number;
  messagesOpened: number;
  interestedCandidates: number;
}

export interface AppSettings {
  whatsappApiToken: string;
  whatsappPhoneNumberId: string;
  senderName: string;
  notificationPreferences: {
    emailAlerts: boolean;
    browserAlerts: boolean;
  };
  theme: 'light' | 'dark';
}
