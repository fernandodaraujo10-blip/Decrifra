"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getSimilarMovies = exports.compareMoviesMatch = exports.evaluateMovieWorth = void 0;
const genai_1 = require("@google/genai");
const https_1 = require("firebase-functions/v2/https");
const params_1 = require("firebase-functions/params");
const firestore_1 = require("firebase-admin/firestore");
const geminiApiKey = (0, params_1.defineSecret)("GEMINI_API_KEY");
const tmdbApiKey = (0, params_1.defineSecret)("TMDB_API_KEY");
const omdbApiKey = (0, params_1.defineSecret)("OMDB_API_KEY");
const MODEL_CANDIDATES = [
    process.env.GEMINI_MODEL || "gemini-2.5-flash",
    "gemini-2.0-flash",
    "gemini-flash-latest",
];
const CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 dias
function normalizeMediaType(raw) {
    if (raw === "series" || raw === "book" || raw === "music")
        return raw;
    return "movie";
}
function slugifyCacheKey(parts) {
    return parts
        .map((p) => String(p || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, ""))
        .filter(Boolean)
        .join("__")
        .slice(0, 180);
}
function formatUsd(amount) {
    if (!amount || !Number.isFinite(amount) || amount <= 0)
        return "";
    if (amount >= 1_000_000_000)
        return `US$ ${(amount / 1_000_000_000).toFixed(2).replace(".", ",")} bi`;
    if (amount >= 1_000_000)
        return `US$ ${Math.round(amount / 1_000_000)} mi`;
    if (amount >= 1_000)
        return `US$ ${Math.round(amount / 1_000)} mil`;
    return `US$ ${amount}`;
}
async function fetchJsonSafe(url, timeoutMs = 6000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok)
            return null;
        return await res.json();
    }
    catch {
        return null;
    }
    finally {
        clearTimeout(timer);
    }
}
async function resolveBookMedia(query) {
    const gb = await fetchJsonSafe(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=3`);
    const item = (gb?.items || []).find((i) => i?.volumeInfo?.title);
    if (item) {
        const v = item.volumeInfo;
        const rawThumb = String(v.imageLinks?.thumbnail || v.imageLinks?.smallThumbnail || "").replace(/^http:/, "https:");
        const avg = Number(v.averageRating || 0);
        return {
            id: 0,
            mediaType: "book",
            title: String(v.title || query),
            originalTitle: String(v.title || query),
            creator: Array.isArray(v.authors) ? v.authors.join(", ") : "",
            year: String(v.publishedDate || "").slice(0, 4),
            poster: rawThumb,
            backdrop: "",
            overview: String(v.description || "").replace(/<[^>]+>/g, " ").slice(0, 400),
            genres: Array.isArray(v.categories) ? v.categories.slice(0, 3).map(String) : [],
            voteAverage: avg > 0 ? Number((avg * 2).toFixed(1)) : 0,
            voteCount: Number(v.ratingsCount || 0),
            runtimeMinutes: 0,
            pageCount: Number(v.pageCount || 0),
            budget: 0,
            revenue: 0,
            companies: v.publisher ? [String(v.publisher)] : [],
            providersBR: ["Kindle / Amazon", "Livrarias"],
        };
    }
    const ol = await fetchJsonSafe(`https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=2`);
    const doc = ol?.docs?.[0];
    if (!doc)
        return null;
    return {
        id: 0,
        mediaType: "book",
        title: String(doc.title || query),
        originalTitle: String(doc.title || query),
        creator: Array.isArray(doc.author_name) ? doc.author_name.slice(0, 2).join(", ") : "",
        year: String(doc.first_publish_year || ""),
        poster: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg` : "",
        backdrop: "",
        overview: "",
        genres: Array.isArray(doc.subject) ? doc.subject.slice(0, 3).map(String) : [],
        voteAverage: doc.ratings_average ? Number((Number(doc.ratings_average) * 2).toFixed(1)) : 0,
        voteCount: Number(doc.ratings_count || 0),
        runtimeMinutes: 0,
        pageCount: Number(doc.number_of_pages_median || 0),
        budget: 0,
        revenue: 0,
        companies: [],
        providersBR: ["Kindle / Amazon", "Livrarias"],
    };
}
async function resolveMusicMedia(query) {
    const data = await fetchJsonSafe(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=3`);
    const track = (data?.results || [])[0];
    if (!track)
        return null;
    const poster = String(track.artworkUrl100 || "").replace("100x100bb", "600x600bb");
    const minutes = track.trackTimeMillis ? Math.max(1, Math.round(Number(track.trackTimeMillis) / 60000)) : 0;
    return {
        id: Number(track.trackId || 0),
        mediaType: "music",
        title: track.artistName ? `${track.trackName} — ${track.artistName}` : String(track.trackName || query),
        originalTitle: String(track.trackName || query),
        creator: String(track.artistName || ""),
        year: String(track.releaseDate || "").slice(0, 4),
        poster,
        backdrop: "",
        overview: track.collectionName ? `Álbum: ${track.collectionName}` : "",
        genres: track.primaryGenreName ? [String(track.primaryGenreName)] : [],
        voteAverage: 0,
        voteCount: 0,
        runtimeMinutes: minutes,
        pageCount: 0,
        budget: 0,
        revenue: 0,
        companies: track.collectionName ? [String(track.collectionName)] : [],
        providersBR: ["Spotify", "YouTube Music", "Apple Music"],
    };
}
async function resolveTmdbMedia(query, preferredType, apiKey) {
    const endpoint = preferredType === "series" ? "tv" : "movie";
    const searchData = await fetchJsonSafe(`https://api.themoviedb.org/3/search/${endpoint}?api_key=${apiKey}&query=${encodeURIComponent(query)}&language=pt-BR`);
    let first = searchData?.results?.[0];
    let resolvedType = endpoint;
    if (!first) {
        const multi = await fetchJsonSafe(`https://api.themoviedb.org/3/search/multi?api_key=${apiKey}&query=${encodeURIComponent(query)}&language=pt-BR`);
        const hit = (multi?.results || []).find((r) => r && (r.media_type === "movie" || r.media_type === "tv"));
        if (!hit)
            return null;
        first = hit;
        resolvedType = hit.media_type === "tv" ? "tv" : "movie";
    }
    const [details, providersData] = await Promise.all([
        fetchJsonSafe(`https://api.themoviedb.org/3/${resolvedType}/${first.id}?api_key=${apiKey}&language=pt-BR`),
        fetchJsonSafe(`https://api.themoviedb.org/3/${resolvedType}/${first.id}/watch/providers?api_key=${apiKey}`),
    ]);
    const d = details || first;
    const br = providersData?.results?.BR;
    const providersBR = Array.from(new Set([...(br?.flatrate || []), ...(br?.free || []), ...(br?.ads || [])]
        .map((p) => String(p?.provider_name || "").trim())
        .filter(Boolean))).slice(0, 5);
    const rawDate = String(d.release_date || d.first_air_date || "");
    const year = rawDate.slice(0, 4);
    const runtimeMinutes = resolvedType === "movie"
        ? Number(d.runtime || 0)
        : Number((Array.isArray(d.episode_run_time) && d.episode_run_time[0]) || 0);
    return {
        id: Number(d.id),
        mediaType: resolvedType,
        title: String(d.title || d.name || query),
        originalTitle: String(d.original_title || d.original_name || d.title || d.name || query),
        creator: "",
        year,
        poster: d.poster_path ? `https://image.tmdb.org/t/p/w500${d.poster_path}` : "",
        backdrop: d.backdrop_path ? `https://image.tmdb.org/t/p/w780${d.backdrop_path}` : "",
        overview: String(d.overview || ""),
        genres: (d.genres || []).map((g) => String(g?.name || "")).filter(Boolean),
        voteAverage: Number(d.vote_average || 0),
        voteCount: Number(d.vote_count || 0),
        runtimeMinutes,
        pageCount: 0,
        budget: Number(d.budget || 0),
        revenue: Number(d.revenue || 0),
        companies: (d.production_companies || [])
            .slice(0, 3)
            .map((c) => String(c?.name || ""))
            .filter(Boolean),
        providersBR,
    };
}
async function resolveAnyMedia(query, mediaType, tmdbKey) {
    if (mediaType === "book")
        return resolveBookMedia(query);
    if (mediaType === "music")
        return resolveMusicMedia(query);
    return resolveTmdbMedia(query, mediaType, tmdbKey);
}
async function resolveOmdbRatings(originalTitle, year, apiKey) {
    if (!apiKey || !originalTitle)
        return {};
    const yearParam = /^\d{4}$/.test(year) ? `&y=${year}` : "";
    const data = await fetchJsonSafe(`https://www.omdbapi.com/?apikey=${apiKey}&t=${encodeURIComponent(originalTitle)}${yearParam}`);
    if (!data || data.Response !== "True")
        return {};
    const rt = (data.Ratings || []).find((r) => r.Source === "Rotten Tomatoes")?.Value;
    const mc = (data.Ratings || []).find((r) => r.Source === "Metacritic")?.Value;
    return {
        imdbRating: data.imdbRating && data.imdbRating !== "N/A" ? String(data.imdbRating) : undefined,
        imdbVotes: data.imdbVotes && data.imdbVotes !== "N/A" ? String(data.imdbVotes) : undefined,
        rottenTomatoes: rt || undefined,
        metacritic: mc || undefined,
        awards: data.Awards && data.Awards !== "N/A" ? String(data.Awards) : undefined,
        boxOffice: data.BoxOffice && data.BoxOffice !== "N/A" ? String(data.BoxOffice) : undefined,
    };
}
async function callGeminiJson(prompt, apiKey) {
    const ai = new genai_1.GoogleGenAI({ apiKey });
    let lastError = null;
    for (const model of MODEL_CANDIDATES) {
        try {
            const response = await ai.models.generateContent({
                model,
                contents: prompt,
                config: {
                    responseMimeType: "application/json",
                    temperature: 0.35,
                    ...(model.includes("2.5") ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
                },
            });
            const text = response.text?.trim() || "";
            if (!text)
                continue;
            const cleaned = text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
            return JSON.parse(cleaned);
        }
        catch (err) {
            lastError = err;
        }
    }
    throw lastError || new Error("Falha ao consultar Gemini.");
}
async function readCache(cacheKey) {
    try {
        const db = (0, firestore_1.getFirestore)();
        const snap = await db.collection("advisor_cache").doc(cacheKey).get();
        if (!snap.exists)
            return null;
        const data = snap.data();
        const updatedAt = data?.updatedAt?.toMillis?.() || 0;
        if (Date.now() - updatedAt > CACHE_TTL_MS)
            return null;
        return data?.payload || null;
    }
    catch {
        return null;
    }
}
async function writeCache(cacheKey, payload) {
    try {
        const db = (0, firestore_1.getFirestore)();
        await db.collection("advisor_cache").doc(cacheKey).set({
            payload,
            updatedAt: firestore_1.Timestamp.now(),
        });
    }
    catch {
        // Cache opcional
    }
}
/**
 * 1. MODO "VALE A PENA?" — Filmes, Séries, Livros e Músicas (100% sem spoiler)
 */
exports.evaluateMovieWorth = (0, https_1.onCall)({
    secrets: [geminiApiKey, tmdbApiKey, omdbApiKey],
    region: "southamerica-east1",
    timeoutSeconds: 90,
    memory: "512MiB",
}, async (request) => {
    const title = String(request.data?.title || "").trim();
    const mediaType = normalizeMediaType(request.data?.mediaType);
    if (!title) {
        throw new https_1.HttpsError("invalid-argument", "Informe o nome da obra.");
    }
    const cacheKey = slugifyCacheKey(["worth-v2", mediaType, title]);
    const cached = await readCache(cacheKey);
    if (cached)
        return { ...cached, cached: true };
    const meta = await resolveAnyMedia(title, mediaType, tmdbApiKey.value());
    const omdb = mediaType === "movie" || mediaType === "series"
        ? await resolveOmdbRatings(meta?.originalTitle || title, meta?.year || "", omdbApiKey.value())
        : {};
    const budgetText = mediaType === "book"
        ? meta?.pageCount
            ? `${meta.pageCount} páginas`
            : ""
        : formatUsd(meta?.budget);
    const revenueText = formatUsd(meta?.revenue) || omdb.boxOffice || "";
    const categoryLabel = mediaType === "book"
        ? "Livro"
        : mediaType === "music"
            ? "Música"
            : mediaType === "series"
                ? "Série"
                : "Filme";
    const extraInstruction = mediaType === "book"
        ? "Avalie clareza da escrita, ritmo de leitura, profundidade e nível de complexidade (ex: Leitura Fluida, Denso e Profundo, Clássico Essencial, Superficial)."
        : mediaType === "music"
            ? "Avalie qualidade da letra, produção sonora, impacto emocional e relevância artística (ex: Clássico Atemporal, Produção Primorosa, Hit Envolvente, Comum/Repetitiva)."
            : "Seja honesto sobre orçamento e produção: diferencie claramente 'baixo orçamento genial/indie aclamado' de 'filme B / produção fraca'.";
    const prompt = `Você é um curador cultural honesto e direto. O usuário quer saber ANTES de consumir se vale a pena investir tempo nesta obra (${categoryLabel}): "${meta?.title || title}" (${meta?.year || "ano desconhecido"}), SEM NENHUM SPOILER.

DADOS VERIFICADOS:
- Título: ${meta?.title || title}
- Criador/Autor/Artista: ${meta?.creator || "não informado"}
- Categoria: ${categoryLabel}
- Gêneros: ${meta?.genres?.join(", ") || "não informado"}
- Extensão/Duração: ${meta?.pageCount ? `${meta.pageCount} páginas` : meta?.runtimeMinutes ? `${meta.runtimeMinutes} min` : "não informado"}
- Orçamento / Escala: ${budgetText || "não divulgado"} | Bilheteria: ${revenueText || "n/d"}
- Nota base: ${meta?.voteAverage ? `${meta.voteAverage.toFixed(1)}/10` : "n/d"} | IMDb: ${omdb.imdbRating || "n/d"} | RT: ${omdb.rottenTomatoes || "n/d"}
- Sinopse/Contexto: ${meta?.overview || "não informado"}

REGRAS:
1. ZERO SPOILERS.
2. ${extraInstruction}
3. Responda ESTRITAMENTE neste JSON válido em português do Brasil:
{
  "verdictBadge": "OBRIGATORIO" | "VALE_MUITO" | "SE_CURTIR_GENERO" | "PODE_PULAR",
  "verdictLabel": "frase curta de impacto",
  "decifraScore": 8.4,
  "productionScale": "SUPERPRODUCAO" | "GRANDE_ESTUDIO" | "MEDIO_PORTE" | "INDIE_GENIAL" | "BAIXO_ORCAMENTO_FRACO",
  "productionScaleLabel": "rótulo adequado à categoria (ex: Superprodução / Clássico Literário / Produção Atemporal)",
  "productionNote": "1 ou 2 frases diretas avaliando acabamento técnico, ritmo e qualidade geral",
  "summaryNoSpoiler": "2 frases objetivas sem spoiler sobre a proposta da obra",
  "pros": ["ponto forte 1", "ponto forte 2", "ponto forte 3"],
  "cons": ["ponto de atenção 1", "ponto de atenção 2"],
  "forWho": "1 frase dizendo exatamente quem vai amar",
  "notForWho": "1 frase dizendo quem deve pular"
}`;
    const aiData = await callGeminiJson(prompt, geminiApiKey.value());
    const payload = {
        title: meta?.title || title,
        originalTitle: meta?.originalTitle || title,
        year: meta?.year || "",
        poster: meta?.poster || "",
        genres: meta?.genres || [],
        runtimeMinutes: meta?.runtimeMinutes || 0,
        budgetFormatted: budgetText || "",
        revenueFormatted: revenueText || "",
        providersBR: meta?.providersBR || [],
        ratings: {
            tmdb: meta?.voteAverage ? Number(meta.voteAverage.toFixed(1)) : null,
            tmdbVotes: meta?.voteCount || 0,
            imdb: omdb.imdbRating || null,
            rottenTomatoes: omdb.rottenTomatoes || null,
            metacritic: omdb.metacritic || null,
            decifra: Number(aiData?.decifraScore) || (meta?.voteAverage ? Number(meta.voteAverage.toFixed(1)) : 7.5),
        },
        verdictBadge: aiData?.verdictBadge || "SE_CURTIR_GENERO",
        verdictLabel: String(aiData?.verdictLabel || "Vale conhecer se curtir o estilo"),
        productionScale: aiData?.productionScale || "MEDIO_PORTE",
        productionScaleLabel: String(aiData?.productionScaleLabel || "Qualidade verificada"),
        productionNote: String(aiData?.productionNote || ""),
        summaryNoSpoiler: String(aiData?.summaryNoSpoiler || meta?.overview || ""),
        pros: Array.isArray(aiData?.pros) ? aiData.pros.slice(0, 4).map(String) : [],
        cons: Array.isArray(aiData?.cons) ? aiData.cons.slice(0, 3).map(String) : [],
        forWho: String(aiData?.forWho || ""),
        notForWho: String(aiData?.notForWho || ""),
    };
    await writeCache(cacheKey, payload);
    return payload;
});
/**
 * 2. COMPARADOR DE SIMILARIDADE (% DE MATCH ENTRE 1 A 3 OBRAS E UMA OBRA ALVO)
 */
exports.compareMoviesMatch = (0, https_1.onCall)({
    secrets: [geminiApiKey, tmdbApiKey, omdbApiKey],
    region: "southamerica-east1",
    timeoutSeconds: 90,
    memory: "512MiB",
}, async (request) => {
    const rawRefs = Array.isArray(request.data?.referenceTitles)
        ? request.data.referenceTitles
        : request.data?.referenceTitle
            ? [request.data.referenceTitle]
            : [];
    const referenceTitles = rawRefs
        .map((t) => String(t || "").trim())
        .filter(Boolean)
        .slice(0, 3);
    const targetTitle = String(request.data?.targetTitle || "").trim();
    const mediaType = normalizeMediaType(request.data?.mediaType);
    if (referenceTitles.length === 0 || !targetTitle) {
        throw new https_1.HttpsError("invalid-argument", "Informe de 1 a 3 obras de referência e a obra que deseja comparar.");
    }
    const cacheKey = slugifyCacheKey(["match-v2", mediaType, ...referenceTitles, "vs", targetTitle]);
    const cached = await readCache(cacheKey);
    if (cached)
        return { ...cached, cached: true };
    const tKey = tmdbApiKey.value();
    const oKey = omdbApiKey.value();
    const [targetMeta, ...refMetas] = await Promise.all([
        resolveAnyMedia(targetTitle, mediaType, tKey),
        ...referenceTitles.map((ref) => resolveAnyMedia(ref, mediaType, tKey)),
    ]);
    const targetOmdb = mediaType === "movie" || mediaType === "series"
        ? await resolveOmdbRatings(targetMeta?.originalTitle || targetTitle, targetMeta?.year || "", oKey)
        : {};
    const refsSummary = referenceTitles
        .map((refName, idx) => {
        const r = refMetas[idx];
        return `${idx + 1}. "${r?.title || refName}" (${r?.year || "?"}) | Criador: ${r?.creator || "?"} | Gêneros: ${r?.genres?.join(", ") || "?"} | Nota: ${r?.voteAverage ? r.voteAverage.toFixed(1) : "?"} | Sinopse: ${(r?.overview || "").slice(0, 200)}`;
    })
        .join("\n");
    const dimensionsTemplate = mediaType === "book"
        ? `    { "label": "Estilo e Escrita", "score": 88 },
    { "label": "Ritmo de Leitura", "score": 82 },
    { "label": "Profundidade Temática", "score": 85 },
    { "label": "Atmosfera e Imersão", "score": 84 },
    { "label": "Impacto Emocional", "score": 86 }`
        : mediaType === "music"
            ? `    { "label": "Vibe e Atmosfera", "score": 88 },
    { "label": "Letra e Mensagem", "score": 84 },
    { "label": "Ritmo e Energia", "score": 82 },
    { "label": "Produção Sonora", "score": 85 },
    { "label": "Carga Emocional", "score": 86 }`
            : `    { "label": "Clima e Atmosfera", "score": 88 },
    { "label": "Ritmo e Tensão", "score": 82 },
    { "label": "Nível de Produção", "score": 85 },
    { "label": "Profundidade do Roteiro", "score": 80 },
    { "label": "Fator Reviravolta", "score": 86 }`;
    const prompt = `Você é um especialista em curadoria cultural. O usuário GOSTOU destas ${referenceTitles.length} obra(s) de referência:
${refsSummary}

E quer saber o quanto a obra ALVO abaixo combina com o gosto dele (em % de 0 a 100 e nota de 0 a 10), SEM SPOILERS:
- ALVO: "${targetMeta?.title || targetTitle}" (${targetMeta?.year || "?"})
- Criador: ${targetMeta?.creator || "?"} | Gêneros: ${targetMeta?.genres?.join(", ") || "?"}
- Nota: ${targetMeta?.voteAverage ? targetMeta.voteAverage.toFixed(1) : "?"} | IMDb: ${targetOmdb.imdbRating || "n/d"}
- Sinopse/Contexto: ${(targetMeta?.overview || "").slice(0, 300)}

Responda ESTRITAMENTE neste JSON em português do Brasil (ZERO SPOILERS):
{
  "matchPercent": 84,
  "matchScore": 8.4,
  "verdictLabel": "Altíssima compatibilidade",
  "perReferenceMatches": [
    { "title": "nome da referência", "matchPercent": 86, "reason": "1 frase curta explicando a conexão" }
  ],
  "dimensions": [
${dimensionsTemplate}
  ],
  "commonPoints": ["semelhança 1", "semelhança 2", "semelhança 3"],
  "keyDifferences": ["diferença 1", "diferença 2"],
  "recommendation": "2 frases diretas dizendo se vale a pena considerando as referências"
}`;
    const aiData = await callGeminiJson(prompt, geminiApiKey.value());
    const perRef = referenceTitles.map((refName, idx) => {
        const r = refMetas[idx];
        const aiItem = (aiData?.perReferenceMatches || [])[idx] || {};
        return {
            title: r?.title || refName,
            year: r?.year || "",
            poster: r?.poster || "",
            tmdbRating: r?.voteAverage ? Number(r.voteAverage.toFixed(1)) : null,
            matchPercent: Math.max(0, Math.min(100, Math.round(Number(aiItem.matchPercent ?? aiData?.matchPercent ?? 70)))),
            reason: String(aiItem.reason || ""),
        };
    });
    const payload = {
        target: {
            title: targetMeta?.title || targetTitle,
            year: targetMeta?.year || "",
            poster: targetMeta?.poster || "",
            genres: targetMeta?.genres || [],
            tmdbRating: targetMeta?.voteAverage ? Number(targetMeta.voteAverage.toFixed(1)) : null,
            imdbRating: targetOmdb.imdbRating || null,
            budgetFormatted: mediaType === "book"
                ? targetMeta?.pageCount
                    ? `${targetMeta.pageCount} págs.`
                    : ""
                : formatUsd(targetMeta?.budget),
            providersBR: targetMeta?.providersBR || [],
        },
        matchPercent: Math.max(0, Math.min(100, Math.round(Number(aiData?.matchPercent ?? 70)))),
        matchScore: Number((Number(aiData?.matchScore ?? (Number(aiData?.matchPercent ?? 70) / 10))).toFixed(1)),
        verdictLabel: String(aiData?.verdictLabel || "Boa compatibilidade"),
        perReferenceMatches: perRef,
        dimensions: Array.isArray(aiData?.dimensions) && aiData.dimensions.length > 0
            ? aiData.dimensions.slice(0, 5).map((d) => ({
                label: String(d?.label || "Dimensão"),
                score: Math.max(0, Math.min(100, Math.round(Number(d?.score ?? 70)))),
            }))
            : [
                { label: "Atmosfera", score: 75 },
                { label: "Ritmo", score: 75 },
                { label: "Qualidade", score: 75 },
                { label: "Profundidade", score: 75 },
                { label: "Impacto", score: 75 },
            ],
        commonPoints: Array.isArray(aiData?.commonPoints) ? aiData.commonPoints.slice(0, 4).map(String) : [],
        keyDifferences: Array.isArray(aiData?.keyDifferences) ? aiData.keyDifferences.slice(0, 3).map(String) : [],
        recommendation: String(aiData?.recommendation || ""),
    };
    await writeCache(cacheKey, payload);
    return payload;
});
/**
 * 3. RECOMENDADOR DE OBRAS SEMELHANTES (Filmes, Séries, Livros e Músicas — 1 a 3 referências)
 */
exports.getSimilarMovies = (0, https_1.onCall)({
    secrets: [geminiApiKey, tmdbApiKey],
    region: "southamerica-east1",
    timeoutSeconds: 90,
    memory: "512MiB",
}, async (request) => {
    const rawRefs = Array.isArray(request.data?.referenceTitles)
        ? request.data.referenceTitles
        : request.data?.title
            ? [request.data.title]
            : [];
    const referenceTitles = rawRefs
        .map((t) => String(t || "").trim())
        .filter(Boolean)
        .slice(0, 3);
    const mediaType = normalizeMediaType(request.data?.mediaType);
    const filter = String(request.data?.filter || "all");
    if (referenceTitles.length === 0) {
        throw new https_1.HttpsError("invalid-argument", "Informe de 1 a 3 obras que você gostou.");
    }
    const cacheKey = slugifyCacheKey(["similar-v2", mediaType, filter, ...referenceTitles]);
    const cached = await readCache(cacheKey);
    if (cached)
        return { ...cached, cached: true };
    const tKey = tmdbApiKey.value();
    const resolvedRefs = (await Promise.all(referenceTitles.map((ref) => resolveAnyMedia(ref, mediaType, tKey)))).filter((r) => Boolean(r));
    const refIds = new Set(resolvedRefs.map((r) => r.id));
    const candidateMap = new Map();
    // Para filmes/séries, pré-busca candidatos reais do TMDB filtrando filmes fracos
    if (mediaType === "movie" || mediaType === "series") {
        await Promise.all(resolvedRefs.map(async (ref) => {
            const [recs, sims] = await Promise.all([
                fetchJsonSafe(`https://api.themoviedb.org/3/${ref.mediaType}/${ref.id}/recommendations?api_key=${tKey}&language=pt-BR&page=1`),
                fetchJsonSafe(`https://api.themoviedb.org/3/${ref.mediaType}/${ref.id}/similar?api_key=${tKey}&language=pt-BR&page=1`),
            ]);
            const merged = [...(recs?.results || []), ...(sims?.results || [])];
            for (const item of merged) {
                if (!item?.id || refIds.has(item.id))
                    continue;
                const voteAvg = Number(item.vote_average || 0);
                const voteCnt = Number(item.vote_count || 0);
                const minRating = filter === "high_rated" ? 7.2 : 6.4;
                if (voteAvg < minRating || voteCnt < 120)
                    continue;
                const existing = candidateMap.get(item.id);
                if (existing) {
                    existing._hits += 1;
                }
                else {
                    candidateMap.set(item.id, {
                        id: item.id,
                        mediaType: ref.mediaType,
                        title: String(item.title || item.name || ""),
                        year: String(item.release_date || item.first_air_date || "").slice(0, 4),
                        poster: item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : "",
                        voteAverage: Number(voteAvg.toFixed(1)),
                        voteCount: voteCnt,
                        overview: String(item.overview || ""),
                        _hits: 1,
                    });
                }
            }
        }));
    }
    const topCandidates = Array.from(candidateMap.values())
        .sort((a, b) => b._hits - a._hits || b.voteAverage - a.voteAverage || b.voteCount - a.voteCount)
        .slice(0, 14);
    const filterHint = {
        all: "Equilibre altíssima semelhança de clima/estilo com ótima qualidade.",
        high_rated: "Priorize obras amplamente aclamadas pela crítica e público.",
        big_budget: mediaType === "book"
            ? "Priorize clássicos consagrados ou obras literárias profundas."
            : mediaType === "music"
                ? "Priorize faixas com letras profundas e produção marcante."
                : "Priorize grandes produções com acabamento cinematográfico impecável.",
        twist: mediaType === "music"
            ? "Priorize músicas com a mesma atmosfera/vibe emocional."
            : "Priorize obras com suspense intenso e reviravoltas inteligentes.",
        short: mediaType === "book"
            ? "Priorize livros mais curtos e de leitura fluida."
            : mediaType === "music"
                ? "Priorize músicas envolventes com alta energia."
                : "Priorize obras ágeis, envolventes e sem enrolação.",
    };
    const categoryPlural = mediaType === "book"
        ? "livros"
        : mediaType === "music"
            ? "músicas (no formato 'Nome da Música — Artista')"
            : mediaType === "series"
                ? "séries"
                : "filmes";
    const candidatesText = topCandidates
        .map((c, i) => `${i + 1}. [id:${c.id}] "${c.title}" (${c.year}) | TMDB ${c.voteAverage}/10 (${c.voteCount} votos) | ${c.overview.slice(0, 160)}`)
        .join("\n");
    const prompt = `Você é um curador cultural. O usuário gostou de: ${referenceTitles.map((t) => `"${t}"`).join(", ")}.
Preferência de filtro: ${filterHint[filter] || filterHint.all}

${candidatesText ? `Candidatos reais já pré-filtrados:\n${candidatesText}\n\nEscolha os 6 MELHORES` : `Sugira os 6 MELHORES ${categoryPlural} reais, aclamados e muito parecidos (sem indicar obras fracas ou desconhecidas)`} e retorne ESTRITAMENTE este JSON em português do Brasil, ZERO SPOILERS:
{
  "tasteSummary": "1 frase curta resumindo o perfil de gosto do usuário",
  "recommendations": [
    {
      "tmdbId": 0,
      "title": "Título da obra",
      "year": "2010",
      "matchPercent": 91,
      "productionBadge": "Selo curto de qualidade (ex: Clássico Aclamado / Grande Estúdio / Obra Profunda / Hit Atemporal)",
      "reasonNoSpoiler": "1 frase direta explicando por que combina com o gosto dele sem dar spoiler"
    }
  ]
}`;
    const aiData = await callGeminiJson(prompt, geminiApiKey.value());
    const aiRecs = Array.isArray(aiData?.recommendations) ? aiData.recommendations.slice(0, 6) : [];
    const byId = new Map(topCandidates.map((c) => [c.id, c]));
    const recommendations = await Promise.all(aiRecs.map(async (rec) => {
        let matched = rec?.tmdbId ? byId.get(Number(rec.tmdbId)) : null;
        if (!matched && rec?.title) {
            const resolved = await resolveAnyMedia(String(rec.title), mediaType, tKey);
            if (resolved) {
                matched = {
                    id: resolved.id,
                    title: resolved.title,
                    year: resolved.year,
                    poster: resolved.poster,
                    voteAverage: resolved.voteAverage ? Number(resolved.voteAverage.toFixed(1)) : null,
                    voteCount: resolved.voteCount,
                };
            }
        }
        return {
            title: matched?.title || String(rec?.title || ""),
            year: matched?.year || String(rec?.year || ""),
            poster: matched?.poster || "",
            tmdbRating: matched?.voteAverage || null,
            matchPercent: Math.max(0, Math.min(100, Math.round(Number(rec?.matchPercent ?? 84)))),
            productionBadge: String(rec?.productionBadge || "Alta Qualidade"),
            reasonNoSpoiler: String(rec?.reasonNoSpoiler || ""),
        };
    }));
    const payload = {
        references: resolvedRefs.map((r) => ({ title: r.title, year: r.year, poster: r.poster })),
        tasteSummary: String(aiData?.tasteSummary || ""),
        recommendations: recommendations.filter((r) => Boolean(r.title)),
    };
    await writeCache(cacheKey, payload);
    return payload;
});
//# sourceMappingURL=movieAdvisor.js.map