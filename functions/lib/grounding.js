"use strict";
/**
 * Grounding Factual: busca dados reais da obra (sinopse oficial, elenco, letra real da música,
 * ficha literária) antes de chamar o Gemini, eliminando respostas genéricas ou alucinadas.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.fetchFactualGrounding = fetchFactualGrounding;
async function fetchJsonWithTimeout(url, timeoutMs = 2500) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok)
            return null;
        return (await res.json());
    }
    catch {
        return null;
    }
    finally {
        clearTimeout(timer);
    }
}
async function groundMovieOrSeries(query, type, tmdbApiKey) {
    if (!tmdbApiKey) {
        return { found: false, source: "none", contextText: "" };
    }
    const searchUrl = `https://api.themoviedb.org/3/search/multi?api_key=${tmdbApiKey}&query=${encodeURIComponent(query)}&language=pt-BR`;
    const searchData = await fetchJsonWithTimeout(searchUrl, 2200);
    const candidates = (searchData?.results || []).filter((r) => r.media_type === "movie" || r.media_type === "tv");
    const preferredType = type === "serie" ? "tv" : "movie";
    const match = candidates.find((c) => c.media_type === preferredType) || candidates[0];
    if (!match?.id) {
        return { found: false, source: "tmdb", contextText: "" };
    }
    const mediaType = match.media_type === "tv" ? "tv" : "movie";
    const detailUrl = `https://api.themoviedb.org/3/${mediaType}/${match.id}?api_key=${tmdbApiKey}&language=pt-BR&append_to_response=credits`;
    const detail = await fetchJsonWithTimeout(detailUrl, 2200);
    if (!detail) {
        return { found: false, source: "tmdb", contextText: "" };
    }
    const title = detail.title || detail.name || query;
    const originalTitle = detail.original_title || detail.original_name || title;
    const year = (detail.release_date || detail.first_air_date || "").slice(0, 4);
    const genres = Array.isArray(detail.genres) ? detail.genres.map((g) => g.name).join(", ") : "";
    const overview = detail.overview || match.overview || "";
    const cast = Array.isArray(detail.credits?.cast)
        ? detail.credits.cast
            .slice(0, 6)
            .map((c) => `${c.name}${c.character ? ` (${c.character})` : ""}`)
            .join(", ")
        : "";
    const directors = Array.isArray(detail.credits?.crew)
        ? detail.credits.crew
            .filter((c) => c.job === "Director")
            .map((c) => c.name)
            .join(", ")
        : "";
    const creators = Array.isArray(detail.created_by)
        ? detail.created_by.map((c) => c.name).join(", ")
        : "";
    const collection = detail.belongs_to_collection?.name || "";
    const seasons = detail.number_of_seasons ? `${detail.number_of_seasons} temporadas (${detail.number_of_episodes || "?"} episódios)` : "";
    const runtime = detail.runtime ? `${detail.runtime} min` : "";
    const vote = typeof detail.vote_average === "number" ? `${detail.vote_average.toFixed(1)}/10` : "";
    const lines = [
        `FONTE OFICIAL VERIFICADA (TMDB):`,
        `- Título: ${title} (Original: ${originalTitle})`,
        year ? `- Ano: ${year}` : "",
        directors || creators ? `- Direção/Criação: ${directors || creators}` : "",
        genres ? `- Gêneros: ${genres}` : "",
        runtime ? `- Duração: ${runtime}` : "",
        seasons ? `- Estrutura: ${seasons}` : "",
        vote ? `- Nota TMDB: ${vote}` : "",
        collection ? `- Franquia/Coleção: ${collection}` : "",
        cast ? `- Elenco principal: ${cast}` : "",
        overview ? `- Sinopse oficial: ${overview}` : "",
    ].filter(Boolean);
    return {
        found: true,
        source: "tmdb",
        contextText: lines.join("\n"),
    };
}
async function groundMusic(query) {
    const [lrclibData, deezerData] = await Promise.all([
        fetchJsonWithTimeout(`https://lrclib.net/api/search?q=${encodeURIComponent(query)}`, 2500),
        fetchJsonWithTimeout(`https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=3`, 2500),
    ]);
    const lrcMatch = Array.isArray(lrclibData)
        ? lrclibData.find((item) => item?.plainLyrics && item.plainLyrics.trim().length > 40) || lrclibData[0]
        : null;
    const dzMatch = Array.isArray(deezerData?.data) ? deezerData.data[0] : null;
    if (!lrcMatch && !dzMatch) {
        return { found: false, source: "none", contextText: "" };
    }
    const trackTitle = lrcMatch?.trackName || dzMatch?.title || query;
    const artistName = lrcMatch?.artistName || dzMatch?.artist?.name || "";
    const albumName = lrcMatch?.albumName || dzMatch?.album?.title || "";
    const rawLyrics = String(lrcMatch?.plainLyrics || "").trim();
    const clippedLyrics = rawLyrics.length > 3200 ? `${rawLyrics.slice(0, 3200)}\n[...]` : rawLyrics;
    const lines = [
        `FONTE OFICIAL VERIFICADA (DEEZER / LRCLIB):`,
        `- Música: ${trackTitle}`,
        artistName ? `- Artista: ${artistName}` : "",
        albumName ? `- Álbum: ${albumName}` : "",
        clippedLyrics
            ? `- LETRA REAL DA MÚSICA (USE ESTES VERSOS NA ANÁLISE, NÃO INVENTE LETRA):\n"""\n${clippedLyrics}\n"""`
            : `- Nota: letra integral indisponível no banco; analise apenas fatos verificáveis sem inventar versos.`,
    ].filter(Boolean);
    return {
        found: true,
        source: clippedLyrics ? "lrclib+deezer" : "deezer",
        contextText: lines.join("\n"),
        ...(rawLyrics ? { lyrics: rawLyrics } : {}),
    };
}
async function groundBook(query) {
    const searchData = await fetchJsonWithTimeout(`https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=3`, 2500);
    const doc = Array.isArray(searchData?.docs) ? searchData.docs[0] : null;
    if (!doc) {
        return { found: false, source: "open_library", contextText: "" };
    }
    let description = "";
    if (doc.key && String(doc.key).startsWith("/works/")) {
        const workData = await fetchJsonWithTimeout(`https://openlibrary.org${doc.key}.json`, 1800);
        if (typeof workData?.description === "string") {
            description = workData.description;
        }
        else if (typeof workData?.description?.value === "string") {
            description = workData.description.value;
        }
    }
    const lines = [
        `FONTE OFICIAL VERIFICADA (OPEN LIBRARY):`,
        `- Livro: ${doc.title || query}`,
        Array.isArray(doc.author_name) ? `- Autor(a): ${doc.author_name.join(", ")}` : "",
        doc.first_publish_year ? `- Primeira publicação: ${doc.first_publish_year}` : "",
        Array.isArray(doc.subject) ? `- Temas principais: ${doc.subject.slice(0, 8).join(", ")}` : "",
        description ? `- Descrição da obra: ${description.slice(0, 1200)}` : "",
    ].filter(Boolean);
    return {
        found: true,
        source: "open_library",
        contextText: lines.join("\n"),
    };
}
async function fetchFactualGrounding(query, type, tmdbApiKey) {
    try {
        if (type === "musica")
            return await groundMusic(query);
        if (type === "livro")
            return await groundBook(query);
        return await groundMovieOrSeries(query, type, tmdbApiKey);
    }
    catch {
        return { found: false, source: "none", contextText: "" };
    }
}
//# sourceMappingURL=grounding.js.map