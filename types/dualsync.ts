export type CoupleRole = 'HUSBAND' | 'WIFE';
export type CoupleStatus = 'PENDING' | 'PAIRED';
export type TrackingType = 'GPS' | 'PROVIDER' | 'OFFLINE';

export interface Couple {
  id: string;
  pairCode: string;
  status: CoupleStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface CoupleUser {
  id: string;
  coupleId: string;
  userId: string;
  role: CoupleRole;
  createdAt: Date;
}

export interface ConnectionLog {
  id: string;
  userId: string;
  trackingType: TrackingType;
  latitude: number | null;
  longitude: number | null;
  ipAddress: string | null;
  ispName: string | null;
  city: string | null;
  region: string | null;
  isOnline: boolean;
  lastSeen: Date | null;
  createdAt: Date;
  updatedAt: Date;
  user?: {
    id: string;
    name: string | null;
  };
}

export interface Message {
  id: string;
  coupleId: string;
  senderId: string;
  content: string;
  createdAt: Date | string;
  sender?: {
    id: string;
    name: string | null;
  };
}

export interface DashboardData {
  partnerStatus: ConnectionLog | null;
  partner: {
    id: string;
    name: string | null;
    role: CoupleRole;
  } | null;
  myRole: CoupleRole;
  myUserId: string;
  myName: string | null;
  coupleId: string;
}