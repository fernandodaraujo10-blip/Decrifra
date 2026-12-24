import { httpsCallable } from 'firebase/functions';
import { functions } from './src/firebase';
import { MovieAnalysis, ThinkerPerspective } from './types';

export type AnalysisMode = 'direto' | 'reflexivo' | 'profundo';
export type ContentType = 'filme' | 'serie' | 'livro' | 'musica';
export interface AnalysisContextOptions {
  mediaCategory?: 'movies_series' | 'books' | string;
  mediaType?: 'movie' | 'series' | string;
  searchType?: 'book' | 'author' | string;
  depthMode?: 'quick' | 'deep' | string;
  query?: string;
  mainFocus?: 'lyrics' | 'context' | 'emotion' | string;
  chipFocus?: string;
  spoilerMode?: boolean;
  analysisType?: string;
  focusChip?: string;
  userPlan?: string;
  userId?: string;
  stage?: 'core' | 'full';
}

export async function interpretMovie(
  movieName: string,
  mode: AnalysisMode = 'profundo',
  type: ContentType = 'filme',
  options?: AnalysisContextOptions
): Promise<MovieAnalysis> {
  const interpretMovieCall = httpsCallable(functions, 'interpretMovie');
  try {
    const result = await interpretMovieCall({
      movieName,
      mode,
      type,
      options: { ...options, stage: options?.stage || 'core' },
    });
    return result.data as MovieAnalysis;
  } catch (error) {
    console.error('Erro ao chamar a Cloud Function interpretMovie:', error);
    throw error;
  }
}

export async function interpretThinkers(
  movieName: string,
  mode: AnalysisMode = 'profundo',
  type: ContentType = 'filme',
  synopsis?: string
): Promise<ThinkerPerspective[]> {
  const call = httpsCallable(functions, 'interpretThinkers');
  try {
    const result = await call({ movieName, mode, type, synopsis });
    const data = result.data as { perspectives?: ThinkerPerspective[] };
    return Array.isArray(data?.perspectives) ? data.perspectives : [];
  } catch (error) {
    console.error('Erro ao chamar a Cloud Function interpretThinkers:', error);
    return [];
  }
}
