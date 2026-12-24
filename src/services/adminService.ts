import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';

export type AdminPeriod = '7d' | '30d' | '90d' | '180d' | '365d' | 'all';

const ADMIN_EMAILS = new Set(['fernando.daraujo10@gmail.com', 'fertaisetech@gmail.com']);

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.has(email.trim().toLowerCase());
}

export interface AdminUserRow {
  uid: string;
  firstName: string;
  lastName: string;
  displayName: string;
  email: string;
  whatsapp: string;
  whatsappOptIn: boolean;
  photoURL: string;
  plan: 'free' | 'premium';
  paymentProvider: string | null;
  voucherNote: string | null;
  totalSearches: number;
  searchesInPeriod: number;
  lastSearchQuery: string;
  profileCompleted: boolean;
  createdAt: string | null;
  lastActiveAt: string | null;
}

export interface AdminDashboardData {
  period: AdminPeriod;
  generatedAt: string;
  summary: {
    totalUsers: number;
    newUsersInPeriod: number;
    activeUsersInPeriod: number;
    premiumUsers: number;
    freeUsers: number;
    usersWithWhatsapp: number;
    completeProfiles: number;
    searchesInPeriod: number;
    totalSearchesAllTime: number;
  };
  categoryCounts: {
    filme: number;
    serie: number;
    livro: number;
    musica: number;
  };
  topQueries: Array<{ query: string; type: string; count: number }>;
  users: AdminUserRow[];
}

export async function fetchAdminDashboard(period: AdminPeriod): Promise<AdminDashboardData> {
  const call = httpsCallable(functions, 'getAdminDashboard');
  const res = await call({ period });
  return res.data as AdminDashboardData;
}

export async function updateUserPlanAsAdmin(
  targetUid: string,
  plan: 'free' | 'premium',
  voucherNote?: string
): Promise<void> {
  const call = httpsCallable(functions, 'adminUpdateUserPlan');
  await call({ targetUid, plan, voucherNote });
}

export function buildWhatsappLink(phoneDigits: string, message: string): string {
  const clean = phoneDigits.replace(/\D/g, '');
  const fullNumber = clean.startsWith('55') ? clean : `55${clean}`;
  return `https://wa.me/${fullNumber}?text=${encodeURIComponent(message)}`;
}
