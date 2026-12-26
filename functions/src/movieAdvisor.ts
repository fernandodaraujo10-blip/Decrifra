import { GoogleGenAI } from "@google/genai";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";
import { getFirestore, Timestamp } from "firebase-admin/firestore";

const geminiApiKey = defineSecret("GEMINI_API_KEY");
const tmdbApiKey = defineSecret("TMDB_API_KEY");
const omdbApiKey = defineSecret("OMDB_API_KEY");

const MODEL_CANDIDATES = [
  process.env.GEMINI_MODEL || "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-flash-latest",
];

const CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 dias

function slugifyCacheKey(parts: string[]): string {
  return parts
    .map((p) =>
      String(p || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")
    )
    .filter(Boolean)
    .join("__")
    .slice(0, 180);
}

function formatUsd(amount?: number): string {
  if (!amount || !Number.isFinite(amount) || amount <= 0) return "";
  if (amount >= 1_000_000_000) return `US$ ${(amount / 1_000_000_000).toFixed(2).replace(".", ",")} bi`;
  if (amount >= 1_000_000) return `US$ ${Math.round(amount / 1_000_000)} mi`;
  if (amount >= 1_000) return `US$ ${Math.round(amount / 1_000)} mil`;
  return `US$ ${amount}`;
}

interface TmdbMediaSnapshot {
  id: number;
  mediaType: "movie" | "tv";
  title: string;
  originalTitle: string;
  year: string;
  poster: string;
  backdrop: string;
  overview: string;
  genres: string[];
  voteAverage: number;
  voteCount: number;
  runtimeMinutes: number;
  budget: number;
  revenue: number;
  companies: string[];
  providersBR: string[];
}

interface OmdbRatingsSnapshot {
  imdbRating?: string;
  imdbVotes?: string;
  rottenTomatoes?: string;
  metacritic?: string;
  awards?: string;
  boxOffice?: string;
}

async function fetchJsonSafe(url: string, timeoutMs = 6000): Promise<any | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function resolveTmdbMedia(
  query: string,
  preferredType: "movie" | "series",
  apiKey: string
): Promise<TmdbMediaSnapshot | null> {
  const endpoint = preferredType === "series" ? "tv" : "movie";
  const searchData = await fetchJsonSafe(
    `https://api.themoviedb.org/3/search/${endpoint}?api_key=${apiKey}&query=${encodeURIComponent(query)}&language=pt-BR`
  );
  let first = searchData?.results?.[0];
  let resolvedType: "movie" | "tv" = endpoint;

  if (!first) {
    const multi = await fetchJsonSafe(
      `https://api.themoviedb.org/3/search/multi?api_key=${apiKey}&query=${encodeURIComponent(query)}&language=pt-BR`
    );
    const hit = (multi?.results || []).find(
      (r: any) => r && (r.media_type === "movie" || r.media_type === "tv")
    );
    if (!hit) return null;
    first = hit;
    resolvedType = hit.media_type === "tv" ? "tv" : "movie";
  }

  const [details, providersData] = await Promise.all([
    fetchJsonSafe(
      `https://api.themoviedb.org/3/${resolvedType}/${first.id}?api_key=${apiKey}&language=pt-BR`
    ),
    fetchJsonSafe(
      `https://api.themoviedb.org/3/${resolvedType}/${first.id}/watch/providers?api_key=${apiKey}`
    ),
  ]);

  const d = details || first;
  const br = providersData?.results?.BR;
  const providersBR: string[] = Array.from(
    new Set(
      [...(br?.flatrate || []), ...(br?.free || []), ...(br?.ads || [])]
        .map((p: any) => String(p?.provider_name || "").trim())
        .filter(Boolean)
    )
  ).slice(0, 5);

  const rawDate = String(d.release_date || d.first_air_date || "");
  const year = rawDate.slice(0, 4);
  const runtimeMinutes =
    resolvedType === "movie"
      ? Number(d.runtime || 0)
      : Number((Array.isArray(d.episode_run_time) && d.episode_run_time[0]) || 0);

  return {
    id: Number(d.id),
    mediaType: resolvedType,
    title: String(d.title || d.name || query),
    originalTitle: String(d.original_title || d.original_name || d.title || d.name || query),
    year,
    poster: d.poster_path ? `https://image.tmdb.org/t/p/w500${d.poster_path}` : "",
    backdrop: d.backdrop_path ? `https://image.tmdb.org/t/p/w780${d.backdrop_path}` : "",
    overview: String(d.overview || ""),
    genres: (d.genres || []).map((g: any) => String(g?.name || "")).filter(Boolean),
    voteAverage: Number(d.vote_average || 0),
    voteCount: Number(d.vote_count || 0),
    runtimeMinutes,
    budget: Number(d.budget || 0),
    revenue: Number(d.revenue || 0),
    companies: (d.production_companies || [])
      .slice(0, 3)
      .map((c: any) => String(c?.name || ""))
      .filter(Boolean),
    providersBR,
  };
}

async function resolveOmdbRatings(
  originalTitle: string,
  year: string,
  apiKey: string
): Promise<OmdbRatingsSnapshot> {
  if (!apiKey || !originalTitle) return {};
  const yearParam = /^\d{4}$/.test(year) ? `&y=${year}` : "";
  const data = await fetchJsonSafe(
    `https://www.omdbapi.com/?apikey=${apiKey}&t=${encodeURIComponent(originalTitle)}${yearParam}`
  );
  if (!data || data.Response !== "True") return {};
  const rt = (data.Ratings || []).find((r: any) => r.Source === "Rotten Tomatoes")?.Value;
  const mc = (data.Ratings || []).find((r: any) => r.Source === "Metacritic")?.Value;
  return {
    imdbRating: data.imdbRating && data.imdbRating !== "N/A" ? String(data.imdbRating) : undefined,
    imdbVotes: data.imdbVotes && data.imdbVotes !== "N/A" ? String(data.imdbVotes) : undefined,
    rottenTomatoes: rt || undefined,
    metacritic: mc || undefined,
    awards: data.Awards && data.Awards !== "N/A" ? String(data.Awards) : undefined,
    boxOffice: data.BoxOffice && data.BoxOffice !== "N/A" ? String(data.BoxOffice) : undefined,
  };
}

async function callGeminiJson(prompt: string, apiKey: string): Promise<any> {
  const ai = new GoogleGenAI({ apiKey });
  let lastError: any = null;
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
      if (!text) continue;
      const cleaned = text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
      return JSON.parse(cleaned);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error("Falha ao consultar Gemini.");
}

async function readCache(cacheKey: string): Promise<any | null> {
  try {
    const db = getFirestore();
    const snap = await db.collection("advisor_cache").doc(cacheKey).get();
    if (!snap.exists) return null;
    const data = snap.data();
    const updatedAt = data?.updatedAt?.toMillis?.() || 0;
    if (Date.now() - updatedAt > CACHE_TTL_MS) return null;
    return data?.payload || null;
  } catch {
    return null;
  }
}

async function writeCache(cacheKey: string, payload: any): Promise<void> {
  try {
    const db = getFirestore();
    await db.collection("advisor_cache").doc(cacheKey).set({
      payload,
      updatedAt: Timestamp.now(),
    });
  } catch {
    // Cache opcional
  }
}

/**
 * 1. MODO "VALE A PENA ASSISTIR?" (Raio-X rápido sem spoiler + orçamento/produção)
 */
export const evaluateMovieWorth = onCall(
  {
    secrets: [geminiApiKey, tmdbApiKey, omdbApiKey],
    region: "southamerica-east1",
    timeoutSeconds: 90,
    memory: "512MiB",
  },
  async (request) => {
    const title = String(request.data?.title || "").trim();
    const mediaType: "movie" | "series" = request.data?.mediaType === "series" ? "series" : "movie";
    if (!title) {
      throw new HttpsError("invalid-argument", "Informe o nome do filme ou série.");
    }

    const cacheKey = slugifyCacheKey(["worth-v1", mediaType, title]);
    const cached = await readCache(cacheKey);
    if (cached) return { ...cached, cached: true };

    const tmdb = await resolveTmdbMedia(title, mediaType, tmdbApiKey.value());
    const omdb = await resolveOmdbRatings(
      tmdb?.originalTitle || title,
      tmdb?.year || "",
      omdbApiKey.value()
    );

    const budgetText = formatUsd(tmdb?.budget);
    const revenueText = formatUsd(tmdb?.revenue) || omdb.boxOffice || "";
    const tmdbScoreText = tmdb?.voteAverage ? `${tmdb.voteAverage.toFixed(1)}/10 (${tmdb.voteCount} votos)` : "indisponível";

    const prompt = `Você é um curador de cinema honesto e direto. O usuário quer saber ANTES de dar play se vale a pena assistir "${tmdb?.title || title}" (${tmdb?.year || "ano desconhecido"}), SEM NENHUM SPOILER, para não perder tempo com filme fraco ou produção amadora.

DADOS VERIFICADOS:
- Título: ${tmdb?.title || title} (Original: ${tmdb?.originalTitle || title})
- Tipo: ${mediaType === "series" ? "Série" : "Filme"}
- Gêneros: ${tmdb?.genres?.join(", ") || "não informado"}
- Duração: ${tmdb?.runtimeMinutes ? `${tmdb.runtimeMinutes} min` : "não informado"}
- Orçamento TMDB: ${budgetText || "não divulgado"}
- Bilheteria: ${revenueText || "não divulgada"}
- Produtoras: ${tmdb?.companies?.join(", ") || "não informado"}
- Nota TMDB: ${tmdbScoreText}
- Nota IMDb: ${omdb.imdbRating || "não disponível"} (${omdb.imdbVotes || ""})
- Rotten Tomatoes: ${omdb.rottenTomatoes || "não disponível"}
- Metacritic: ${omdb.metacritic || "não disponível"}
- Prêmios: ${omdb.awards || "não informado"}
- Sinopse: ${tmdb?.overview || "não informada"}

REGRAS:
1. ZERO SPOILERS. Nunca revele finais ou viradas.
2. Seja honesto sobre orçamento e produção: diferencie claramente "baixo orçamento genial/indie aclamado" de "filme B / produção fraca".
3. Responda ESTRITAMENTE neste formato JSON válido em português do Brasil:
{
  "verdictBadge": "OBRIGATORIO" | "VALE_MUITO" | "SE_CURTIR_GENERO" | "PODE_PULAR",
  "verdictLabel": "frase curta de impacto (ex: Vale muito a pena assistir)",
  "decifraScore": 8.4,
  "productionScale": "SUPERPRODUCAO" | "GRANDE_ESTUDIO" | "MEDIO_PORTE" | "INDIE_GENIAL" | "BAIXO_ORCAMENTO_FRACO",
  "productionScaleLabel": "ex: Superprodução de estúdio",
  "productionNote": "1 ou 2 frases diretas avaliando acabamento técnico, orçamento e ritmo",
  "summaryNoSpoiler": "2 frases objetivas sem spoiler sobre a proposta da obra",
  "pros": ["ponto forte 1", "ponto forte 2", "ponto forte 3"],
  "cons": ["ponto de atenção 1", "ponto de atenção 2"],
  "forWho": "1 frase dizendo exatamente quem vai amar",
  "notForWho": "1 frase dizendo quem deve pular"
}`;

    const aiData = await callGeminiJson(prompt, geminiApiKey.value());

    const payload = {
      title: tmdb?.title || title,
      originalTitle: tmdb?.originalTitle || title,
      year: tmdb?.year || "",
      poster: tmdb?.poster || "",
      genres: tmdb?.genres || [],
      runtimeMinutes: tmdb?.runtimeMinutes || 0,
      budgetFormatted: budgetText || "",
      revenueFormatted: revenueText || "",
      providersBR: tmdb?.providersBR || [],
      ratings: {
        tmdb: tmdb?.voteAverage ? Number(tmdb.voteAverage.toFixed(1)) : null,
        tmdbVotes: tmdb?.voteCount || 0,
        imdb: omdb.imdbRating || null,
        rottenTomatoes: omdb.rottenTomatoes || null,
        metacritic: omdb.metacritic || null,
        decifra: Number(aiData?.decifraScore) || (tmdb?.voteAverage ? Number(tmdb.voteAverage.toFixed(1)) : 7.0),
      },
      verdictBadge: aiData?.verdictBadge || "SE_CURTIR_GENERO",
      verdictLabel: String(aiData?.verdictLabel || "Assista se curtir o gênero"),
      productionScale: aiData?.productionScale || "MEDIO_PORTE",
      productionScaleLabel: String(aiData?.productionScaleLabel || "Produção padrão"),
      productionNote: String(aiData?.productionNote || ""),
      summaryNoSpoiler: String(aiData?.summaryNoSpoiler || tmdb?.overview || ""),
      pros: Array.isArray(aiData?.pros) ? aiData.pros.slice(0, 4).map(String) : [],
      cons: Array.isArray(aiData?.cons) ? aiData.cons.slice(0, 3).map(String) : [],
      forWho: String(aiData?.forWho || ""),
      notForWho: String(aiData?.notForWho || ""),
    };

    await writeCache(cacheKey, payload);
    return payload;
  }
);

/**
 * 2. COMPARADOR DE SIMILARIDADE (% DE MATCH ENTRE 1 A 3 FILMES DE REFERÊNCIA E UM FILME ALVO)
 */
export const compareMoviesMatch = onCall(
  {
    secrets: [geminiApiKey, tmdbApiKey, omdbApiKey],
    region: "southamerica-east1",
    timeoutSeconds: 90,
    memory: "512MiB",
  },
  async (request) => {
    const rawRefs: string[] = Array.isArray(request.data?.referenceTitles)
      ? request.data.referenceTitles
      : request.data?.referenceTitle
      ? [request.data.referenceTitle]
      : [];
    const referenceTitles = rawRefs
      .map((t) => String(t || "").trim())
      .filter(Boolean)
      .slice(0, 3);
    const targetTitle = String(request.data?.targetTitle || "").trim();
    const mediaType: "movie" | "series" = request.data?.mediaType === "series" ? "series" : "movie";

    if (referenceTitles.length === 0 || !targetTitle) {
      throw new HttpsError(
        "invalid-argument",
        "Informe de 1 a 3 filmes de referência e o filme que deseja comparar."
      );
    }

    const cacheKey = slugifyCacheKey(["match-v1", mediaType, ...referenceTitles, "vs", targetTitle]);
    const cached = await readCache(cacheKey);
    if (cached) return { ...cached, cached: true };

    const tKey = tmdbApiKey.value();
    const oKey = omdbApiKey.value();

    const [targetTmdb, ...refTmdbs] = await Promise.all([
      resolveTmdbMedia(targetTitle, mediaType, tKey),
      ...referenceTitles.map((ref) => resolveTmdbMedia(ref, mediaType, tKey)),
    ]);

    const targetOmdb = await resolveOmdbRatings(
      targetTmdb?.originalTitle || targetTitle,
      targetTmdb?.year || "",
      oKey
    );

    const refsSummary = referenceTitles
      .map((refName, idx) => {
        const r = refTmdbs[idx];
        return `${idx + 1}. "${r?.title || refName}" (${r?.year || "?"}) | Gêneros: ${r?.genres?.join(", ") || "?"} | Nota TMDB: ${r?.voteAverage ? r.voteAverage.toFixed(1) : "?"} | Orçamento: ${formatUsd(r?.budget) || "n/d"} | Sinopse: ${(r?.overview || "").slice(0, 220)}`;
      })
      .join("\n");

    const prompt = `Você é um especialista em recomendação cinematográfica. O usuário GOSTOU destes ${referenceTitles.length} filme(s)/série(s) de referência:
${refsSummary}

E quer saber o quanto o filme/série ALVO abaixo é parecido com o gosto dele (em % de 0 a 100 e nota de 0 a 10), SEM DAR SPOILERS:
- ALVO: "${targetTmdb?.title || targetTitle}" (${targetTmdb?.year || "?"})
- Gêneros: ${targetTmdb?.genres?.join(", ") || "?"}
- Nota TMDB: ${targetTmdb?.voteAverage ? targetTmdb.voteAverage.toFixed(1) : "?"} | IMDb: ${targetOmdb.imdbRating || "n/d"} | RT: ${targetOmdb.rottenTomatoes || "n/d"}
- Orçamento: ${formatUsd(targetTmdb?.budget) || "n/d"} | Bilheteria: ${formatUsd(targetTmdb?.revenue) || targetOmdb.boxOffice || "n/d"}
- Sinopse: ${(targetTmdb?.overview || "").slice(0, 320)}

REGRAS:
1. ZERO SPOILERS.
2. Se o filme alvo tiver orçamento/qualidade muito inferior às referências, penalize a nota e avise com honestidade.
3. Responda ESTRITAMENTE neste JSON em português do Brasil:
{
  "matchPercent": 84,
  "matchScore": 8.4,
  "verdictLabel": "Altíssima compatibilidade",
  "perReferenceMatches": [
    { "title": "nome exato da referência", "matchPercent": 86, "reason": "1 frase curta explicando a conexão" }
  ],
  "dimensions": [
    { "label": "Clima e Atmosfera", "score": 88 },
    { "label": "Ritmo e Tensão", "score": 82 },
    { "label": "Nível de Produção", "score": 85 },
    { "label": "Profundidade do Roteiro", "score": 80 },
    { "label": "Fator Reviravolta", "score": 86 }
  ],
  "commonPoints": ["semelhança 1", "semelhança 2", "semelhança 3"],
  "keyDifferences": ["diferença 1", "diferença 2"],
  "recommendation": "2 frases diretas dizendo se vale dar play considerando o perfil das referências"
}`;

    const aiData = await callGeminiJson(prompt, geminiApiKey.value());

    const perRef = referenceTitles.map((refName, idx) => {
      const r = refTmdbs[idx];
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
        title: targetTmdb?.title || targetTitle,
        year: targetTmdb?.year || "",
        poster: targetTmdb?.poster || "",
        genres: targetTmdb?.genres || [],
        tmdbRating: targetTmdb?.voteAverage ? Number(targetTmdb.voteAverage.toFixed(1)) : null,
        imdbRating: targetOmdb.imdbRating || null,
        budgetFormatted: formatUsd(targetTmdb?.budget),
        providersBR: targetTmdb?.providersBR || [],
      },
      matchPercent: Math.max(0, Math.min(100, Math.round(Number(aiData?.matchPercent ?? 70)))),
      matchScore: Number((Number(aiData?.matchScore ?? (Number(aiData?.matchPercent ?? 70) / 10))).toFixed(1)),
      verdictLabel: String(aiData?.verdictLabel || "Boa compatibilidade"),
      perReferenceMatches: perRef,
      dimensions: Array.isArray(aiData?.dimensions) && aiData.dimensions.length > 0
        ? aiData.dimensions.slice(0, 5).map((d: any) => ({
            label: String(d?.label || "Dimensão"),
            score: Math.max(0, Math.min(100, Math.round(Number(d?.score ?? 70)))),
          }))
        : [
            { label: "Clima e Atmosfera", score: 75 },
            { label: "Ritmo e Tensão", score: 75 },
            { label: "Nível de Produção", score: 75 },
            { label: "Profundidade do Roteiro", score: 75 },
            { label: "Fator Reviravolta", score: 75 },
          ],
      commonPoints: Array.isArray(aiData?.commonPoints) ? aiData.commonPoints.slice(0, 4).map(String) : [],
      keyDifferences: Array.isArray(aiData?.keyDifferences) ? aiData.keyDifferences.slice(0, 3).map(String) : [],
      recommendation: String(aiData?.recommendation || ""),
    };

    await writeCache(cacheKey, payload);
    return payload;
  }
);

/**
 * 3. RECOMENDADOR DE FILMES/SÉRIES SEMELHANTES (1 A 3 REFERÊNCIAS + FILTRO ANTI-FILME-FRACO)
 */
export const getSimilarMovies = onCall(
  {
    secrets: [geminiApiKey, tmdbApiKey],
    region: "southamerica-east1",
    timeoutSeconds: 90,
    memory: "512MiB",
  },
  async (request) => {
    const rawRefs: string[] = Array.isArray(request.data?.referenceTitles)
      ? request.data.referenceTitles
      : request.data?.title
      ? [request.data.title]
      : [];
    const referenceTitles = rawRefs
      .map((t) => String(t || "").trim())
      .filter(Boolean)
      .slice(0, 3);
    const mediaType: "movie" | "series" = request.data?.mediaType === "series" ? "series" : "movie";
    const filter = String(request.data?.filter || "all");

    if (referenceTitles.length === 0) {
      throw new HttpsError("invalid-argument", "Informe de 1 a 3 filmes ou séries que você gostou.");
    }

    const cacheKey = slugifyCacheKey(["similar-v1", mediaType, filter, ...referenceTitles]);
    const cached = await readCache(cacheKey);
    if (cached) return { ...cached, cached: true };

    const tKey = tmdbApiKey.value();
    const resolvedRefs = (
      await Promise.all(referenceTitles.map((ref) => resolveTmdbMedia(ref, mediaType, tKey)))
    ).filter((r): r is TmdbMediaSnapshot => Boolean(r));

    const refIds = new Set(resolvedRefs.map((r) => r.id));

    // Coleta recomendações reais do TMDB para cada referência
    const candidateMap = new Map<number, any>();
    await Promise.all(
      resolvedRefs.map(async (ref) => {
        const [recs, sims] = await Promise.all([
          fetchJsonSafe(
            `https://api.themoviedb.org/3/${ref.mediaType}/${ref.id}/recommendations?api_key=${tKey}&language=pt-BR&page=1`
          ),
          fetchJsonSafe(
            `https://api.themoviedb.org/3/${ref.mediaType}/${ref.id}/similar?api_key=${tKey}&language=pt-BR&page=1`
          ),
        ]);
        const merged = [...(recs?.results || []), ...(sims?.results || [])];
        for (const item of merged) {
          if (!item?.id || refIds.has(item.id)) continue;
          const voteAvg = Number(item.vote_average || 0);
          const voteCnt = Number(item.vote_count || 0);
          const minRating = filter === "high_rated" ? 7.2 : 6.4;
          if (voteAvg < minRating || voteCnt < 120) continue;

          const existing = candidateMap.get(item.id);
          if (existing) {
            existing._hits += 1;
          } else {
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
      })
    );

    const topCandidates = Array.from(candidateMap.values())
      .sort((a, b) => b._hits - a._hits || b.voteAverage - a.voteAverage || b.voteCount - a.voteCount)
      .slice(0, 14);

    const filterHint: Record<string, string> = {
      all: "Equilibre altíssima semelhança de clima/roteiro com ótima qualidade de produção.",
      high_rated: "Priorize obras aclamadas pela crítica e público (nota alta 7.5+).",
      big_budget: "Priorize grandes produções com acabamento cinematográfico impecável e orçamento robusto.",
      twist: "Priorize obras com suspense intenso e reviravoltas inteligentes.",
      short: "Priorize obras ágeis, envolventes e sem enrolação.",
    };

    const candidatesText = topCandidates
      .map(
        (c, i) =>
          `${i + 1}. [id:${c.id}] "${c.title}" (${c.year}) | TMDB ${c.voteAverage}/10 (${c.voteCount} votos) | ${c.overview.slice(0, 160)}`
      )
      .join("\n");

    const prompt = `Você é um curador de cinema. O usuário gostou de: ${referenceTitles.map((t) => `"${t}"`).join(", ")}.
Preferência de filtro: ${filterHint[filter] || filterHint.all}

Abaixo estão candidatos reais já pré-filtrados do TMDB (sem filmes fracos):
${candidatesText || "Nenhum candidato TMDB retornado — sugira 6 obras reais excelentes e muito parecidas."}

Escolha os 6 MELHORES filmes/séries (priorizando fortemente os candidatos listados acima quando houver) e retorne ESTRITAMENTE este JSON em português do Brasil, ZERO SPOILERS:
{
  "tasteSummary": "1 frase curta resumindo o perfil de gosto do usuário com base nas referências",
  "recommendations": [
    {
      "tmdbId": 12345,
      "title": "Título em português",
      "year": "2010",
      "matchPercent": 91,
      "productionBadge": "Grande Estúdio" | "Superprodução" | "Indie Aclamado" | "Clássico Cult",
      "reasonNoSpoiler": "1 frase direta e empolgante explicando por que combina com o gosto dele sem dar spoiler"
    }
  ]
}`;

    const aiData = await callGeminiJson(prompt, geminiApiKey.value());
    const aiRecs = Array.isArray(aiData?.recommendations) ? aiData.recommendations.slice(0, 6) : [];

    const byId = new Map(topCandidates.map((c) => [c.id, c]));
    const recommendations = await Promise.all(
      aiRecs.map(async (rec: any) => {
        let matched = rec?.tmdbId ? byId.get(Number(rec.tmdbId)) : null;
        if (!matched && rec?.title) {
          const resolved = await resolveTmdbMedia(String(rec.title), mediaType, tKey);
          if (resolved) {
            matched = {
              id: resolved.id,
              title: resolved.title,
              year: resolved.year,
              poster: resolved.poster,
              voteAverage: Number(resolved.voteAverage.toFixed(1)),
              voteCount: resolved.voteCount,
            };
          }
        }
        return {
          title: matched?.title || String(rec?.title || ""),
          year: matched?.year || String(rec?.year || ""),
          poster: matched?.poster || "",
          tmdbRating: matched?.voteAverage || null,
          matchPercent: Math.max(0, Math.min(100, Math.round(Number(rec?.matchPercent ?? 82)))),
          productionBadge: String(rec?.productionBadge || "Alta Qualidade"),
          reasonNoSpoiler: String(rec?.reasonNoSpoiler || ""),
        };
      })
    );

    const payload = {
      references: resolvedRefs.map((r) => ({ title: r.title, year: r.year, poster: r.poster })),
      tasteSummary: String(aiData?.tasteSummary || ""),
      recommendations: recommendations.filter((r) => Boolean(r.title)),
    };

    await writeCache(cacheKey, payload);
    return payload;
  }
);
