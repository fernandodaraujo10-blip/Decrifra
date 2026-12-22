
import { getCachedResults, setCachedResults } from './cache-advanced';
import {
    searchTMDB,
    searchOMDb,
    searchBooksGoogle,
    searchBooksOpenLibrary,
    searchMusicItunes,
} from './api-multisource';
import { mergeResults } from './merger';
import { SearchCategory, UnifiedSearchResult } from './types';

import { canSearch, registerSearch } from './usage-free';

export async function runUnifiedSearch(
    query: string,
    category: SearchCategory = 'movies_series'
): Promise<UnifiedSearchResult[]> {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];

    if (!canSearch()) {
        console.warn("Limite atingido");
        return [];
    }

    const cacheKey = `${category}:${q}`;

    // 1. Verificar Cache
    const cached = getCachedResults(cacheKey);
    if (cached) return cached;

    // 2. Busca Multi-Fonte Paralela por Categoria
    const sources =
        category === 'books'
            ? [searchBooksGoogle(q), searchBooksOpenLibrary(q)]
            : category === 'music'
            ? [searchMusicItunes(q)]
            : [searchTMDB(q), searchOMDb(q)];

    const results = await Promise.allSettled(sources);

    const flatResults = results
        .filter((r): r is PromiseFulfilledResult<UnifiedSearchResult[]> => r.status === "fulfilled")
        .map(r => r.value)
        .flat();

    // 3. Merge e Deduplicação
    const finalResults = mergeResults(flatResults);

    // 4. Salvar Cache
    if (finalResults.length > 0) {
        setCachedResults(cacheKey, finalResults);
        registerSearch();
    }

    return finalResults.slice(0, 6); // Retornar top 6 para autocomplete
}
