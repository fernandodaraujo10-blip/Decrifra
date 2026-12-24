import { onCall, HttpsError } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";

const tmdbApiKey = defineSecret("TMDB_API_KEY");

async function fetchJson<T = any>(url: string, timeoutMs = 4000): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Busca a franquia/coleção (continuidade: Filme 1, 2, 3...) de um filme no TMDB.
 */
export const getMovieFranchise = onCall(
  { secrets: [tmdbApiKey], region: "southamerica-east1" },
  async (request) => {
    const { query, tmdbId } = (request.data || {}) as { query?: string; tmdbId?: number };
    const apiKey = tmdbApiKey.value();

    let movieId = tmdbId;
    if (!movieId && query) {
      const search = await fetchJson<{ results?: any[] }>(
        `https://api.themoviedb.org/3/search/movie?api_key=${apiKey}&query=${encodeURIComponent(query)}&language=pt-BR`
      );
      movieId = search?.results?.[0]?.id;
    }

    if (!movieId) {
      return { collectionName: null, parts: [] };
    }

    const detail = await fetchJson<any>(
      `https://api.themoviedb.org/3/movie/${movieId}?api_key=${apiKey}&language=pt-BR`
    );
    const collectionId = detail?.belongs_to_collection?.id;
    if (!collectionId) {
      return { collectionName: null, parts: [] };
    }

    const col = await fetchJson<any>(
      `https://api.themoviedb.org/3/collection/${collectionId}?api_key=${apiKey}&language=pt-BR`
    );
    const parts = Array.isArray(col?.parts)
      ? col.parts
          .map((p: any) => ({
            id: p.id,
            title: p.title || p.original_title,
            year: (p.release_date || "").slice(0, 4),
            releaseDate: p.release_date || "9999",
            poster: p.poster_path ? `https://image.tmdb.org/t/p/w200${p.poster_path}` : null,
            rating: typeof p.vote_average === "number" ? p.vote_average.toFixed(1) : null,
          }))
          .sort((a: any, b: any) => a.releaseDate.localeCompare(b.releaseDate))
      : [];

    return {
      collectionName: col?.name || detail.belongs_to_collection.name || "Franquia",
      parts,
    };
  }
);

/**
 * Busca temporadas e episódios de uma série no TMDB (com sinopse oficial em pt-BR).
 */
export const getSeriesSeasons = onCall(
  { secrets: [tmdbApiKey], region: "southamerica-east1" },
  async (request) => {
    const { query, tmdbId, seasonNumber } = (request.data || {}) as {
      query?: string;
      tmdbId?: number;
      seasonNumber?: number;
    };
    const apiKey = tmdbApiKey.value();

    let tvId = tmdbId;
    if (!tvId && query) {
      const search = await fetchJson<{ results?: any[] }>(
        `https://api.themoviedb.org/3/search/tv?api_key=${apiKey}&query=${encodeURIComponent(query)}&language=pt-BR`
      );
      tvId = search?.results?.[0]?.id;
    }

    if (!tvId) {
      return { tvId: null, seriesName: null, seasons: [], episodes: [] };
    }

    const detail = await fetchJson<any>(
      `https://api.themoviedb.org/3/tv/${tvId}?api_key=${apiKey}&language=pt-BR`
    );
    const seasons = Array.isArray(detail?.seasons)
      ? detail.seasons
          .filter((s: any) => s.season_number >= 1)
          .map((s: any) => ({
            seasonNumber: s.season_number,
            name: s.name || `Temporada ${s.season_number}`,
            episodeCount: s.episode_count || 0,
            airYear: (s.air_date || "").slice(0, 4),
            overview: s.overview || "",
          }))
      : [];

    const targetSeason = seasonNumber ?? seasons[0]?.seasonNumber ?? 1;
    const seasonDetail = await fetchJson<any>(
      `https://api.themoviedb.org/3/tv/${tvId}/season/${targetSeason}?api_key=${apiKey}&language=pt-BR`
    );

    const episodes = Array.isArray(seasonDetail?.episodes)
      ? seasonDetail.episodes.map((ep: any) => ({
          episodeNumber: ep.episode_number,
          name: ep.name || `Episódio ${ep.episode_number}`,
          overview: ep.overview || "Sinopse ainda não disponível em português.",
          runtime: ep.runtime || null,
          rating: typeof ep.vote_average === "number" && ep.vote_average > 0 ? ep.vote_average.toFixed(1) : null,
          still: ep.still_path ? `https://image.tmdb.org/t/p/w300${ep.still_path}` : null,
        }))
      : [];

    return {
      tvId,
      seriesName: detail?.name || query || "",
      selectedSeason: targetSeason,
      seasons,
      episodes,
    };
  }
);

/**
 * Busca a lista de principais músicas de um cantor/banda usando Deezer API (gratuita e forte em catálogo BR/Indie)
 * com fallback para iTunes.
 */
export const getArtistTopTracks = onCall(
  { region: "southamerica-east1" },
  async (request) => {
    const { artistName } = (request.data || {}) as { artistName?: string };
    const clean = (artistName || "").trim();
    if (!clean) {
      throw new HttpsError("invalid-argument", "Informe o nome do artista.");
    }

    // 1. Tenta Deezer Artist + Top Tracks
    const artistSearch = await fetchJson<{ data?: any[] }>(
      `https://api.deezer.com/search/artist?q=${encodeURIComponent(clean)}&limit=1`
    );
    const artist = artistSearch?.data?.[0];

    if (artist?.id) {
      const topRes = await fetchJson<{ data?: any[] }>(
        `https://api.deezer.com/artist/${artist.id}/top?limit=15`
      );
      if (Array.isArray(topRes?.data) && topRes.data.length > 0) {
        return {
          artistName: artist.name,
          artistImage: artist.picture_medium || artist.picture || null,
          source: "deezer",
          tracks: topRes.data.map((t: any) => ({
            id: `dz-${t.id}`,
            title: t.title,
            artist: t.artist?.name || artist.name,
            album: t.album?.title || "",
            cover: t.album?.cover_medium || artist.picture_medium || null,
            previewUrl: t.preview || null,
          })),
        };
      }
    }

    // 2. Fallback: busca direta por faixas na Deezer
    const trackSearch = await fetchJson<{ data?: any[] }>(
      `https://api.deezer.com/search?q=${encodeURIComponent(clean)}&limit=12`
    );
    if (Array.isArray(trackSearch?.data) && trackSearch.data.length > 0) {
      return {
        artistName: clean,
        artistImage: trackSearch.data[0]?.artist?.picture_medium || null,
        source: "deezer_search",
        tracks: trackSearch.data.map((t: any) => ({
          id: `dz-${t.id}`,
          title: t.title,
          artist: t.artist?.name || clean,
          album: t.album?.title || "",
          cover: t.album?.cover_medium || null,
          previewUrl: t.preview || null,
        })),
      };
    }

    return { artistName: clean, artistImage: null, source: "none", tracks: [] };
  }
);

/**
 * Reconhecimento de áudio (Captador de Som estilo Shazam) via AudD API.
 * Configure a variável de ambiente AUDD_API_TOKEN no Firebase Functions para ativar em produção.
 */
export const recognizeAudio = onCall(
  { region: "southamerica-east1" },
  async (request) => {
    const { audioBase64 } = (request.data || {}) as { audioBase64?: string };
    if (!audioBase64 || audioBase64.length < 100) {
      throw new HttpsError("invalid-argument", "Áudio inválido ou muito curto. Tente gravar por 5 segundos.");
    }

    const token = process.env.AUDD_API_TOKEN || "";
    if (!token) {
      throw new HttpsError(
        "failed-precondition",
        "Captador de som pronto! Falta apenas configurar a chave AUDD_API_TOKEN nas variáveis do Firebase Functions."
      );
    }

    const body = new URLSearchParams();
    body.set("api_token", token);
    body.set("audio", audioBase64);
    body.set("return", "apple_music,spotify");

    const res = await fetch("https://api.audd.io/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });

    if (!res.ok) {
      throw new HttpsError("internal", "Falha ao consultar o serviço de reconhecimento de áudio.");
    }

    const json = (await res.json()) as {
      status?: string;
      result?: { title?: string; artist?: string; album?: string; song_link?: string } | null;
    };

    if (!json.result?.title) {
      return { found: false };
    }

    return {
      found: true,
      title: json.result.title,
      artist: json.result.artist || "",
      album: json.result.album || "",
      songLink: json.result.song_link || null,
    };
  }
);
