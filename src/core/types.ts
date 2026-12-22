
export type SearchCategory = 'movies_series' | 'books' | 'music';

export interface UnifiedSearchResult {
    id: string; // ID da fonte (ex: tmdb-123, omdb-tt123, gbooks-abc)
    source: 'tmdb' | 'omdb' | 'google_books' | 'open_library' | 'itunes' | 'watchmode' | 'justwatch';
    title: string;
    year: string;
    type: 'movie' | 'series' | 'book' | 'music';
    poster: string | null;
    authorOrArtist?: string;
    imdbID?: string;
    tmdbID?: number;
    rating?: string; // Nota IMDb ou TMDB
    streaming?: string[]; // Onde assistir
    similar?: string[];
}

export interface SearchCache {
    [query: string]: {
        timestamp: number;
        results: UnifiedSearchResult[];
    };
}
