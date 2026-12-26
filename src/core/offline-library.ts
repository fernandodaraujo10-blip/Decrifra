import type { MovieAnalysis } from '../../types';
import { safeLocalGet, safeLocalSet } from './safe-storage';

export type OfflineMediaCategory = 'movie' | 'book' | 'music';

export interface OfflineAnalysisEntry {
  id: string;
  category: OfflineMediaCategory;
  title: string;
  poster: string;
  year: string;
  rating: string;
  isSeries?: boolean;
  savedAt: number;
  analysis: MovieAnalysis;
}

const DB_NAME = 'decifra_offline_library_v1';
const STORE_NAME = 'analyses';
const FALLBACK_KEY = 'decifra_offline_library_fallback_v1';
const MAX_PER_CATEGORY = 6;

export function buildOfflineEntryId(category: OfflineMediaCategory, title: string): string {
  const slug = String(title || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${category}:${slug || 'obra'}`;
}

export function computeOverallRating(analysis: MovieAnalysis): string {
  const list = analysis?.ratings || [];
  if (!list.length) return '9,0';
  const avg = list.reduce((sum, r) => sum + (Number(r.score) || 0), 0) / list.length;
  return Number.isFinite(avg) ? avg.toFixed(1).replace('.', ',') : '9,0';
}

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('category', 'category', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readFallbackAll(): OfflineAnalysisEntry[] {
  try {
    const raw = safeLocalGet(FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeFallbackAll(entries: OfflineAnalysisEntry[]) {
  try {
    safeLocalSet(FALLBACK_KEY, JSON.stringify(entries));
  } catch {
    // Se exceder quota do localStorage, mantém apenas as 3 mais recentes por categoria
    try {
      const compact: OfflineAnalysisEntry[] = [];
      (['movie', 'book', 'music'] as OfflineMediaCategory[]).forEach((cat) => {
        compact.push(
          ...entries
            .filter((e) => e.category === cat)
            .sort((a, b) => b.savedAt - a.savedAt)
            .slice(0, 3)
        );
      });
      safeLocalSet(FALLBACK_KEY, JSON.stringify(compact));
    } catch {
      // ignora silenciosamente
    }
  }
}

export async function listOfflineAnalyses(
  category: OfflineMediaCategory
): Promise<OfflineAnalysisEntry[]> {
  const db = await openDb();
  if (!db) {
    return readFallbackAll()
      .filter((e) => e.category === category)
      .sort((a, b) => b.savedAt - a.savedAt)
      .slice(0, MAX_PER_CATEGORY);
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const index = store.index('category');
      const req = index.getAll(category);
      req.onsuccess = () => {
        const items = ((req.result || []) as OfflineAnalysisEntry[])
          .sort((a, b) => b.savedAt - a.savedAt)
          .slice(0, MAX_PER_CATEGORY);
        db.close();
        resolve(items);
      };
      req.onerror = () => {
        db.close();
        resolve(
          readFallbackAll()
            .filter((e) => e.category === category)
            .sort((a, b) => b.savedAt - a.savedAt)
            .slice(0, MAX_PER_CATEGORY)
        );
      };
    } catch {
      db.close();
      resolve([]);
    }
  });
}

export async function saveOfflineAnalysis(
  input: Omit<OfflineAnalysisEntry, 'id' | 'savedAt'>
): Promise<OfflineAnalysisEntry[]> {
  const entry: OfflineAnalysisEntry = {
    ...input,
    id: buildOfflineEntryId(input.category, input.title),
    savedAt: Date.now(),
  };

  const db = await openDb();
  if (!db) {
    const all = readFallbackAll().filter((e) => e.id !== entry.id);
    const sameCat = [entry, ...all.filter((e) => e.category === entry.category)]
      .sort((a, b) => b.savedAt - a.savedAt)
      .slice(0, MAX_PER_CATEGORY);
    const others = all.filter((e) => e.category !== entry.category);
    writeFallbackAll([...sameCat, ...others]);
    return sameCat;
  }

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(entry);

      const index = store.index('category');
      const getAllReq = index.getAll(entry.category);
      getAllReq.onsuccess = () => {
        const list = ((getAllReq.result || []) as OfflineAnalysisEntry[]).sort(
          (a, b) => b.savedAt - a.savedAt
        );
        const overflow = list.slice(MAX_PER_CATEGORY);
        overflow.forEach((old) => store.delete(old.id));
      };

      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });

  return listOfflineAnalyses(entry.category);
}

export async function removeOfflineAnalysis(
  category: OfflineMediaCategory,
  id: string
): Promise<OfflineAnalysisEntry[]> {
  const db = await openDb();
  if (!db) {
    const next = readFallbackAll().filter((e) => e.id !== id);
    writeFallbackAll(next);
    return next
      .filter((e) => e.category === category)
      .sort((a, b) => b.savedAt - a.savedAt)
      .slice(0, MAX_PER_CATEGORY);
  }

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });

  return listOfflineAnalyses(category);
}
