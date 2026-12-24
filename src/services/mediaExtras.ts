import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';

export interface FranchisePart {
  id: number;
  title: string;
  year: string;
  poster: string | null;
  rating: string | null;
}

export interface FranchiseResponse {
  collectionName: string | null;
  parts: FranchisePart[];
}

export interface SeriesSeasonInfo {
  seasonNumber: number;
  name: string;
  episodeCount: number;
  airYear: string;
  overview: string;
}

export interface SeriesEpisodeInfo {
  episodeNumber: number;
  name: string;
  overview: string;
  runtime: number | null;
  rating: string | null;
  still: string | null;
}

export interface SeriesSeasonsResponse {
  tvId: number | null;
  seriesName: string | null;
  selectedSeason?: number;
  seasons: SeriesSeasonInfo[];
  episodes: SeriesEpisodeInfo[];
}

export interface ArtistTrackItem {
  id: string;
  title: string;
  artist: string;
  album: string;
  cover: string | null;
  previewUrl: string | null;
}

export interface ArtistTopTracksResponse {
  artistName: string;
  artistImage: string | null;
  source: string;
  tracks: ArtistTrackItem[];
}

export async function fetchMovieFranchise(query: string): Promise<FranchiseResponse> {
  try {
    const call = httpsCallable(functions, 'getMovieFranchise');
    const res = await call({ query });
    return res.data as FranchiseResponse;
  } catch {
    return { collectionName: null, parts: [] };
  }
}

export async function fetchSeriesSeasons(
  query: string,
  seasonNumber?: number,
  tmdbId?: number
): Promise<SeriesSeasonsResponse> {
  try {
    const call = httpsCallable(functions, 'getSeriesSeasons');
    const res = await call({ query, seasonNumber, tmdbId });
    return res.data as SeriesSeasonsResponse;
  } catch {
    return { tvId: null, seriesName: null, seasons: [], episodes: [] };
  }
}

export async function fetchArtistTopTracks(artistName: string): Promise<ArtistTopTracksResponse> {
  try {
    const call = httpsCallable(functions, 'getArtistTopTracks');
    const res = await call({ artistName });
    return res.data as ArtistTopTracksResponse;
  } catch {
    return { artistName, artistImage: null, source: 'error', tracks: [] };
  }
}

/**
 * Se o usuário colar um link do YouTube (ex.: música independente), extrai o título e o canal via noembed.
 */
export function isYoutubeUrl(input: string): boolean {
  return /(?:youtube\.com\/watch\?v=|youtu\.be\/|music\.youtube\.com\/watch\?v=)/i.test(input.trim());
}

export async function resolveYoutubeTitle(url: string): Promise<{ title: string; author: string } | null> {
  try {
    const res = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(url.trim())}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { title?: string; author_name?: string };
    if (!data?.title) return null;
    return {
      title: data.title.replace(/\(Official.*?\)|\[Official.*?\]/gi, '').trim(),
      author: data.author_name || '',
    };
  } catch {
    return null;
  }
}

export function buildYoutubeSearchUrl(title: string, artist?: string): string {
  const q = [title, artist].filter(Boolean).join(' ').trim();
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
}

/**
 * Grava um trecho de áudio do microfone (padrão 5,5s) e envia para a Cloud Function `recognizeAudio`.
 */
export async function recordAndRecognizeAudio(durationMs = 5500): Promise<{
  found: boolean;
  title?: string;
  artist?: string;
}> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    throw new Error('Seu navegador não suporta captura de áudio pelo microfone.');
  }

  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const chunks: Blob[] = [];
  const recorder = new MediaRecorder(stream);

  const blob = await new Promise<Blob>((resolve, reject) => {
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    recorder.onerror = () => reject(new Error('Falha durante a gravação do áudio.'));
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      resolve(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }));
    };
    recorder.start();
    setTimeout(() => {
      if (recorder.state !== 'inactive') recorder.stop();
    }, durationMs);
  });

  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Erro ao codificar o áudio gravado.'));
    reader.onloadend = () => {
      const str = String(reader.result || '');
      resolve(str.includes(',') ? str.split(',')[1] : str);
    };
    reader.readAsDataURL(blob);
  });

  const call = httpsCallable(functions, 'recognizeAudio');
  const res = await call({ audioBase64: base64 });
  return res.data as { found: boolean; title?: string; artist?: string };
}
