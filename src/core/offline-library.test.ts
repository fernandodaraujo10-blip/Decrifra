import { afterEach, describe, expect, it } from 'vitest';
import {
  listOfflineAnalyses,
  removeOfflineAnalysis,
  saveOfflineAnalysis,
} from './offline-library';
import type { MovieAnalysis } from '../../types';

const SAMPLE = {
  info: { originalTitle: 'Matrix', year: 1999, synopsis: 'Simulação.' },
  ratings: [{ criterion: 'Roteiro', score: 9.5, explanation: 'Excelente' }],
} as unknown as MovieAnalysis;

afterEach(() => {
  localStorage.clear();
});

describe('offline-library (últimas 6 decifrações offline)', () => {
  it('salva, mantém no máximo 6 itens por categoria e permite remover', async () => {
    for (let i = 1; i <= 7; i++) {
      await saveOfflineAnalysis({
        category: 'movie',
        title: `Filme ${i}`,
        poster: '',
        year: '2020',
        rating: '9,0',
        analysis: SAMPLE,
      });
    }

    const list = await listOfflineAnalyses('movie');
    expect(list.length).toBe(6);
    expect(list[0].title).toBe('Filme 7');

    const afterRemove = await removeOfflineAnalysis('movie', list[0].id);
    expect(afterRemove.length).toBe(5);
    expect(afterRemove.some((item) => item.title === 'Filme 7')).toBe(false);
  });
});
