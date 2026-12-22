import {
    normalizeTMDB,
    normalizeOMDb,
    normalizeGoogleBook,
    normalizeOpenLibrary,
    normalizeItunesTrack,
} from './normalizer';
import { UnifiedSearchResult } from './types';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';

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
        const res = await fetch(
            `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=6`
        );
        if (!res.ok) return [];
        const data = await res.json();
        return (data.items || []).map(normalizeGoogleBook);
    } catch (e) {
        console.error("Google Books Search Error:", e);
        return [];
    }
}

export async function searchBooksOpenLibrary(query: string): Promise<UnifiedSearchResult[]> {
    if (!query) return [];
    try {
        const res = await fetch(
            `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=6`
        );
        if (!res.ok) return [];
        const data = await res.json();
        return (data.docs || []).map(normalizeOpenLibrary);
    } catch (e) {
        console.error("Open Library Search Error:", e);
        return [];
    }
}

export async function searchMusicItunes(query: string): Promise<UnifiedSearchResult[]> {
    if (!query) return [];
    try {
        const res = await fetch(
            `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=6`
        );
        if (!res.ok) return [];
        const data = await res.json();
        return (data.results || []).map(normalizeItunesTrack);
    } catch (e) {
        console.error("iTunes Search Error:", e);
        return [];
    }
}
