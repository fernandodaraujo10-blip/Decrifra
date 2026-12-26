import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';

export type AdvisorMediaType = 'movie' | 'series' | 'book' | 'music';
export type SimilarFilter = 'all' | 'high_rated' | 'big_budget' | 'twist' | 'short';

export interface MovieWorthResult {
  title: string;
  originalTitle: string;
  year: string;
  poster: string;
  genres: string[];
  runtimeMinutes: number;
  budgetFormatted: string;
  revenueFormatted: string;
  providersBR: string[];
  ratings: {
    tmdb: number | null;
    tmdbVotes: number;
    imdb: string | null;
    rottenTomatoes: string | null;
    metacritic: string | null;
    decifra: number;
  };
  verdictBadge: 'OBRIGATORIO' | 'VALE_MUITO' | 'SE_CURTIR_GENERO' | 'PODE_PULAR';
  verdictLabel: string;
  productionScale:
    | 'SUPERPRODUCAO'
    | 'GRANDE_ESTUDIO'
    | 'MEDIO_PORTE'
    | 'INDIE_GENIAL'
    | 'BAIXO_ORCAMENTO_FRACO';
  productionScaleLabel: string;
  productionNote: string;
  summaryNoSpoiler: string;
  pros: string[];
  cons: string[];
  forWho: string;
  notForWho: string;
  cached?: boolean;
}

export interface MovieMatchResult {
  target: {
    title: string;
    year: string;
    poster: string;
    genres: string[];
    tmdbRating: number | null;
    imdbRating: string | null;
    budgetFormatted: string;
    providersBR: string[];
  };
  matchPercent: number;
  matchScore: number;
  verdictLabel: string;
  perReferenceMatches: Array<{
    title: string;
    year: string;
    poster: string;
    tmdbRating: number | null;
    matchPercent: number;
    reason: string;
  }>;
  dimensions: Array<{ label: string; score: number }>;
  commonPoints: string[];
  keyDifferences: string[];
  recommendation: string;
  cached?: boolean;
}

export interface SimilarMoviesResult {
  references: Array<{ title: string; year: string; poster: string }>;
  tasteSummary: string;
  recommendations: Array<{
    title: string;
    year: string;
    poster: string;
    tmdbRating: number | null;
    matchPercent: number;
    productionBadge: string;
    reasonNoSpoiler: string;
  }>;
  cached?: boolean;
}

export async function evaluateMovieWorth(
  title: string,
  mediaType: AdvisorMediaType
): Promise<MovieWorthResult> {
  const call = httpsCallable(functions, 'evaluateMovieWorth');
  const res = await call({ title, mediaType });
  return res.data as MovieWorthResult;
}

export async function compareMoviesMatch(
  referenceTitles: string[],
  targetTitle: string,
  mediaType: AdvisorMediaType
): Promise<MovieMatchResult> {
  const call = httpsCallable(functions, 'compareMoviesMatch');
  const res = await call({ referenceTitles, targetTitle, mediaType });
  return res.data as MovieMatchResult;
}

export async function getSimilarMovies(
  referenceTitles: string[],
  mediaType: AdvisorMediaType,
  filter: SimilarFilter = 'all'
): Promise<SimilarMoviesResult> {
  const call = httpsCallable(functions, 'getSimilarMovies');
  const res = await call({ referenceTitles, mediaType, filter });
  return res.data as SimilarMoviesResult;
}
