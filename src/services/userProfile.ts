import type { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

export interface UserProfileData {
  firstName: string;
  lastName: string;
  displayName: string;
  email: string;
  whatsapp: string;
  whatsappOptIn: boolean;
  photoURL: string;
  profileCompleted: boolean;
}

export function normalizeWhatsapp(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 13);
}

export function formatWhatsappInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function isProfileComplete(profile: Partial<UserProfileData> | null | undefined): boolean {
  if (!profile) return false;
  const first = (profile.firstName || '').trim();
  const last = (profile.lastName || '').trim();
  const phone = normalizeWhatsapp(profile.whatsapp || '');
  const photo = (profile.photoURL || '').trim();
  return first.length >= 2 && last.length >= 2 && phone.length >= 10 && photo.length > 0;
}

export function splitDisplayName(displayName?: string | null): { firstName: string; lastName: string } {
  const clean = (displayName || '').trim();
  if (!clean) return { firstName: '', lastName: '' };
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

export async function loadAndSyncUserProfile(user: User): Promise<UserProfileData> {
  const ref = doc(db, 'users', user.uid);
  const snap = await getDoc(ref);
  const existing = snap.exists() ? (snap.data() as Record<string, any>) : {};

  const fromAuth = splitDisplayName(user.displayName);
  const firstName = String(existing.firstName || fromAuth.firstName || '').trim();
  const lastName = String(existing.lastName || fromAuth.lastName || '').trim();
  const displayName = [firstName, lastName].filter(Boolean).join(' ') || user.displayName || '';
  const email = String(existing.email || user.email || '').trim();
  const whatsapp = normalizeWhatsapp(String(existing.whatsapp || ''));
  const whatsappOptIn = Boolean(existing.whatsappOptIn);
  const photoURL = String(existing.photoURL || user.photoURL || '').trim();

  const merged: UserProfileData = {
    firstName,
    lastName,
    displayName,
    email,
    whatsapp,
    whatsappOptIn,
    photoURL,
    profileCompleted: isProfileComplete({ firstName, lastName, whatsapp, photoURL }),
  };

  // Mantém presença básica atualizada no Firestore sem alterar campos protegidos (plan/usage)
  try {
    await setDoc(
      ref,
      {
        email,
        ...(existing.createdAt ? {} : { createdAt: serverTimestamp() }),
        ...(existing.firstName ? {} : firstName ? { firstName } : {}),
        ...(existing.lastName ? {} : lastName ? { lastName } : {}),
        ...(existing.displayName ? {} : displayName ? { displayName } : {}),
        ...(existing.photoURL ? {} : photoURL ? { photoURL } : {}),
        authProvider: user.providerData?.[0]?.providerId || 'password',
        lastActiveAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // Offline ou restrição momentânea: não bloqueia o login
  }

  return merged;
}

export async function saveCompleteUserProfile(
  uid: string,
  input: {
    firstName: string;
    lastName: string;
    email: string;
    whatsapp: string;
    whatsappOptIn: boolean;
    photoURL: string;
  }
): Promise<UserProfileData> {
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const displayName = `${firstName} ${lastName}`.trim();
  const whatsapp = normalizeWhatsapp(input.whatsapp);
  const photoURL = input.photoURL.trim();

  const payload = {
    firstName,
    lastName,
    displayName,
    email: input.email.trim(),
    whatsapp,
    whatsappOptIn: Boolean(input.whatsappOptIn),
    photoURL,
    profileCompleted: true,
    updatedAt: serverTimestamp(),
    lastActiveAt: serverTimestamp(),
  };

  await setDoc(doc(db, 'users', uid), payload, { merge: true });

  return {
    firstName,
    lastName,
    displayName,
    email: input.email.trim(),
    whatsapp,
    whatsappOptIn: Boolean(input.whatsappOptIn),
    photoURL,
    profileCompleted: true,
  };
}

/**
 * Redimensiona uma imagem selecionada pelo usuário para 256x256 JPEG leve (data URL),
 * garantindo carregamento instantâneo no painel do gestor sem custo de Storage.
 */
export function resizeAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Não foi possível processar a imagem.'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
