import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

export interface CloudUserProgress {
  recentMovies?: string[];
  recentSeries?: string[];
  recentBooks?: string[];
  recentAuthors?: string[];
  recentTracks?: string[];
  recentArtists?: string[];
}

export async function loadUserProgressFromCloud(uid: string): Promise<CloudUserProgress | null> {
  if (!uid) return null;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'history', 'progress'));
    if (!snap.exists()) return null;
    return snap.data() as CloudUserProgress;
  } catch {
    return null;
  }
}

export async function saveUserProgressToCloud(uid: string, progress: CloudUserProgress): Promise<void> {
  if (!uid) return;
  try {
    await setDoc(
      doc(db, 'users', uid, 'history', 'progress'),
      {
        ...progress,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // Falha silenciosa offline; localStorage continua como fallback
  }
}
