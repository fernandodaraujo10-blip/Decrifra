import {
    normalizeTMDB,
    normalizeOMDb,
    normalizeGoogleBook,
    normalizeOpenLibrary,
    normalizeItunesTrack,
    normalizeLrclibTrack,
} from './normalizer';
import { UnifiedSearchResult } from './types';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';

async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
        return await fetch(url, controller ? { signal: controller.signal } : undefined);
    } finally {
        if (timer) clearTimeout(timer);
    }
}

export async function searchTMDB(query: string): Promise<UnifiedSearchResult[]> {
    if (!query) return [];
    try {
        const tmdbSearchCall = httpsCallable(functions, 'tmdbSearch');
        const res = await tmdbSearchCall({ query });
        const data = res.data as any;
        return (data.results || []).map(normalizeTMDB);
    } catch (e) {
        console.error("TMDB Search Error:", e);
        return [];
    }
}

export async function searchOMDb(query: string): Promise<UnifiedSearchResult[]> {
    if (!query) return [];
    try {
        const omdbSearchCall = httpsCallable(functions, 'omdbSearch');
        const res = await omdbSearchCall({ query });
        const data = res.data as any;
        return (data.Search || []).map(normalizeOMDb);
    } catch (e) {
        console.error("OMDb Search Error:", e);
        return [];
    }
}

export async function searchBooksGoogle(query: string): Promise<UnifiedSearchResult[]> {
    if (!query) return [];
    try {
        // Timeout curto (1.8s) para que um eventual 429/lentidão nunca atrase a Open Library
        const res = await fetchWithTimeout(
            `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=6`,
            1800
        );
        if (!res.ok) return [];
        const data = await res.json();
        return (data.items || []).map(normalizeGoogleBook);
    } catch {
        return [];
    }
}

export async function searchBooksOpenLibrary(query: string): Promise<UnifiedSearchResult[]> {
    if (!query) return [];
    try {
        const res = await fetchWithTimeout(
            `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=6`,
            3500
        );
        if (!res.ok) return [];
        const data = await res.json();
        return (data.docs || []).map(normalizeOpenLibrary);
    } catch {
        return [];
    }
}

export async function searchMusicItunes(
    query: string,
    subType: 'song' | 'artist' = 'song'
): Promise<UnifiedSearchResult[]> {
    if (!query) return [];
    try {
        const entity = subType === 'artist' ? 'musicArtist' : 'song';
        const res = await fetchWithTimeout(
            `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=${entity}&limit=6`,
            3000
        );
        if (!res.ok) return [];
        const data = await res.json();
        return (data.results || []).map(normalizeItunesTrack);
    } catch {
        return [];
    }
}

export async function searchMusicLrclib(query: string): Promise<UnifiedSearchResult[]> {
    if (!query || query.trim().length < 3) return [];
    try {
        const res = await fetchWithTimeout(
            `https://lrclib.net/api/search?q=${encodeURIComponent(query)}`,
            2000
        );
        if (!res.ok) return [];
        const data = await res.json();
        if (!Array.isArray(data)) return [];
        return data.slice(0, 5).map(normalizeLrclibTrack);
    } catch {
        return [];
    }
}
