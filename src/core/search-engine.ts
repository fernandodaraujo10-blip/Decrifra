import { getCachedResults, setCachedResults } from './cache-advanced';
import {
    searchTMDB,
    searchOMDb,
    searchBooksGoogle,
    searchBooksOpenLibrary,
    searchMusicItunes,
    searchMusicLrclib,
} from './api-multisource';
import { mergeResults } from './merger';
import { SearchCategory, UnifiedSearchResult } from './types';

export async function runUnifiedSearch(
    query: string,
    category: SearchCategory = 'movies_series',
    subType?: 'song' | 'artist' | 'book' | 'author' | 'movie' | 'series'
): Promise<UnifiedSearchResult[]> {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];

    // Autocomplete livre (o limite do plano gratuito é aplicado no backend em interpretMovie)
    const cacheKey = `${category}:${subType || 'default'}:${q}`;

    // 1. Verificar Cache Local (1 hora)
    const cached = getCachedResults(cacheKey);
    if (cached) return cached;

    // 2. Busca Multi-Fonte Paralela por Categoria
    const sources =
        category === 'books'
            ? [searchBooksOpenLibrary(q), searchBooksGoogle(q)]
            : category === 'music'
            ? subType === 'artist'
                ? [searchMusicItunes(q, 'artist')]
                : [searchMusicItunes(q, 'song'), searchMusicLrclib(q)]
            : [searchTMDB(q), searchOMDb(q)];

    const results = await Promise.allSettled(sources);

    const flatResults = results
        .filter((r): r is PromiseFulfilledResult<UnifiedSearchResult[]> => r.status === 'fulfilled')
        .map((r) => r.value)
        .flat();

    // 3. Merge e Deduplicação
    const finalResults = mergeResults(flatResults);

    // 4. Salvar Cache
    if (finalResults.length > 0) {
        setCachedResults(cacheKey, finalResults);
    }

    return finalResults.slice(0, 6);
}
