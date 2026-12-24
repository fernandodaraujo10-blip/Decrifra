
import { UnifiedSearchResult } from './types';

export function normalizeTMDB(item: any): UnifiedSearchResult {
    return {
        id: `tmdb-${item.id}`,
        tmdbID: item.id,
        source: 'tmdb',
        title: item.title || item.name,
        year: (item.release_date || item.first_air_date || '').split('-')[0],
        type: item.media_type === 'tv' ? 'series' : 'movie',
        poster: item.poster_path ? `https://image.tmdb.org/t/p/w200${item.poster_path}` : null,
        rating: item.vote_average?.toFixed(1)
    };
}

export function normalizeOMDb(item: any): UnifiedSearchResult {
    return {
        id: `omdb-${item.imdbID}`,
        imdbID: item.imdbID,
        source: 'omdb',
        title: item.Title,
        year: item.Year,
        type: item.Type === 'series' ? 'series' : 'movie',
        poster: item.Poster !== 'N/A' ? item.Poster : null,
        rating: item.imdbRating
    };
}

export function normalizeGoogleBook(item: any): UnifiedSearchResult {
    const info = item.volumeInfo || {};
    const thumb = info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail || null;
    return {
        id: `gbooks-${item.id}`,
        source: 'google_books',
        title: info.title || 'Livro sem título',
        year: (info.publishedDate || '').split('-')[0],
        type: 'book',
        poster: thumb ? thumb.replace('http://', 'https://') : null,
        authorOrArtist: Array.isArray(info.authors) ? info.authors.join(', ') : undefined,
        rating: typeof info.averageRating === 'number' ? info.averageRating.toFixed(1) : undefined,
    };
}

export function normalizeOpenLibrary(item: any): UnifiedSearchResult {
    return {
        id: `openlib-${item.key || item.cover_edition_key || item.title}`,
        source: 'open_library',
        title: item.title || 'Livro sem título',
        year: item.first_publish_year ? String(item.first_publish_year) : '',
        type: 'book',
        poster: item.cover_i ? `https://covers.openlibrary.org/b/id/${item.cover_i}-M.jpg` : null,
        authorOrArtist: Array.isArray(item.author_name) ? item.author_name.slice(0, 2).join(', ') : undefined,
    };
}

export function normalizeItunesTrack(item: any): UnifiedSearchResult {
    return {
        id: `itunes-${item.trackId || item.artistId || item.collectionId}`,
        source: 'itunes',
        title: item.trackName || item.artistName || item.collectionName || 'Faixa desconhecida',
        year: (item.releaseDate || '').split('-')[0],
        type: 'music',
        poster: item.artworkUrl100 ? item.artworkUrl100.replace('100x100bb', '300x300bb') : null,
        authorOrArtist: item.trackName ? item.artistName || undefined : item.primaryGenreName || 'Artista',
    };
}

export function normalizeLrclibTrack(item: any): UnifiedSearchResult {
    return {
        id: `lrclib-${item.id || `${item.trackName}-${item.artistName}`}`,
        source: 'itunes',
        title: item.trackName || item.name || 'Música',
        year: '',
        type: 'music',
        poster: null,
        authorOrArtist: item.artistName || undefined,
    };
}
