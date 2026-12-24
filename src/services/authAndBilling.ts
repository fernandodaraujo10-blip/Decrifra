import {
  GoogleAuthProvider,
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { auth, functions } from '../firebase';

export type FrontendPlanId = 'monthly' | 'quarterly' | 'semiannual' | 'annual';

const PLAN_MAP: Record<FrontendPlanId, 'mensal' | 'trimestral' | 'semestral' | 'anual'> = {
  monthly: 'mensal',
  quarterly: 'trimestral',
  semiannual: 'semestral',
  annual: 'anual',
};

export function subscribeToAuthState(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function loginWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  const credential = await signInWithPopup(auth, provider);
  return credential.user;
}

export async function loginWithEmail(email: string, password: string): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  return credential.user;
}

export async function registerWithEmail(email: string, password: string): Promise<User> {
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  return credential.user;
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

export async function startMercadoPagoCheckout(
  planId: FrontendPlanId,
  tier: 'vip' | 'premium' = 'premium'
): Promise<{
  checkoutUrl?: string;
  initPoint?: string;
  sandboxInitPoint?: string;
  preferenceId?: string;
}> {
  const call = httpsCallable(functions, 'createCheckout');
  const mappedCycle = PLAN_MAP[planId];
  const backendPlanId = tier === 'vip' ? `vip_${mappedCycle}` : mappedCycle;
  const res = await call({
    planId: backendPlanId,
    returnOrigin: typeof window !== 'undefined' ? window.location.origin : undefined,
  });
  return res.data as {
    checkoutUrl?: string;
    initPoint?: string;
    sandboxInitPoint?: string;
    preferenceId?: string;
  };
}

export async function checkUserPlan(): Promise<'free' | 'premium'> {
  if (!auth.currentUser) return 'free';
  const call = httpsCallable(functions, 'verifyPlan');
  const res = await call({});
  const data = res.data as { plan?: string };
  return data?.plan === 'premium' ? 'premium' : 'free';
}

export async function deleteUserAccount(): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('Faça login antes de excluir sua conta.');
  }
  const call = httpsCallable(functions, 'deleteAccount');
  await call({});
  try {
    await signOut(auth);
  } catch {
    // Sessão já invalidada após remoção no Firebase Auth
  }
}
