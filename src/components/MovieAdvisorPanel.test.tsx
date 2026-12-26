import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MovieAdvisorPanel } from './MovieAdvisorPanel';

vi.mock('../services/movieAdvisor', () => ({
  evaluateMovieWorth: vi.fn().mockResolvedValue({
    title: 'Ilha do Medo',
    originalTitle: 'Shutter Island',
    year: '2010',
    poster: '',
    genres: ['Suspense', 'Mistério'],
    runtimeMinutes: 138,
    budgetFormatted: 'US$ 80 mi',
    revenueFormatted: 'US$ 294 mi',
    providersBR: ['Netflix', 'Prime Video'],
    ratings: {
      tmdb: 8.2,
      tmdbVotes: 23000,
      imdb: '8.2',
      rottenTomatoes: '69%',
      metacritic: '63/100',
      decifra: 8.7,
    },
    verdictBadge: 'OBRIGATORIO',
    verdictLabel: 'Obra-prima de suspense psicológico',
    productionScale: 'GRANDE_ESTUDIO',
    productionScaleLabel: 'Grande Estúdio',
    productionNote: 'Direção impecável de Scorsese e alto padrão técnico.',
    summaryNoSpoiler: 'Um detetive investiga um desaparecimento em um hospital psiquiátrico isolado.',
    pros: ['Atmosfera hipnótica', 'Atuação brilhante', 'Direção refinada'],
    cons: ['Ritmo denso no início'],
    forWho: 'Fãs de suspense psicológico inteligente.',
    notForWho: 'Quem busca ação leve.',
  }),
  compareMoviesMatch: vi.fn().mockResolvedValue({
    target: {
      title: 'Os Suspeitos',
      year: '2013',
      poster: '',
      genres: ['Suspense'],
      tmdbRating: 8.1,
      imdbRating: '8.2',
      budgetFormatted: 'US$ 46 mi',
      providersBR: ['Max'],
    },
    matchPercent: 91,
    matchScore: 9.1,
    verdictLabel: 'Altíssima compatibilidade',
    perReferenceMatches: [
      { title: 'Ilha do Medo', year: '2010', poster: '', tmdbRating: 8.2, matchPercent: 89, reason: 'Clima opressivo e investigação psicológica.' },
      { title: 'Seven', year: '1995', poster: '', tmdbRating: 8.4, matchPercent: 93, reason: 'Tensão moral e estética sombria.' },
    ],
    dimensions: [
      { label: 'Clima e Atmosfera', score: 94 },
      { label: 'Ritmo e Tensão', score: 90 },
    ],
    commonPoints: ['Investigação intensa', 'Direção autoral'],
    keyDifferences: ['Menos onírico e mais realista'],
    recommendation: 'Pode dar play sem medo: entrega o mesmo nível das suas referências.',
  }),
  getSimilarMovies: vi.fn().mockResolvedValue({
    references: [{ title: 'Seven', year: '1995', poster: '' }],
    tasteSummary: 'Você gosta de thrillers investigativos densos e sombrios.',
    recommendations: [
      {
        title: 'Zodíaco',
        year: '2007',
        poster: '',
        tmdbRating: 7.5,
        matchPercent: 92,
        productionBadge: 'Grande Estúdio',
        reasonNoSpoiler: 'Mesma obsessão investigativa e direção precisa de David Fincher.',
      },
    ],
  }),
}));

afterEach(() => {
  cleanup();
});

describe('MovieAdvisorPanel', () => {
  it('avalia se o filme vale a pena sem spoiler e exibe produção/veredito', async () => {
    const onDecipher = vi.fn();
    render(
      <MovieAdvisorPanel
        subMode="worth"
        mediaType="movie"
        onChangeSubMode={() => {}}
        onDecipherTitle={onDecipher}
      />
    );

    const input = screen.getByPlaceholderText(/digite o nome do filme/i);
    fireEvent.change(input, { target: { value: 'Ilha do Medo' } });
    fireEvent.click(screen.getByRole('button', { name: /avaliar/i }));

    await waitFor(() => {
      expect(screen.getByText(/OBRIGATÓRIO/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/US\$ 80 mi/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /decifrar obra completa/i }));
    expect(onDecipher).toHaveBeenCalledWith('Ilha do Medo');
  });

  it('permite comparar 1 a 3 filmes de referência e exibe % de Match', async () => {
    render(
      <MovieAdvisorPanel
        subMode="match"
        mediaType="movie"
        onChangeSubMode={() => {}}
        onDecipherTitle={() => {}}
      />
    );

    // Adiciona segunda referência (até 3)
    fireEvent.click(screen.getByRole('button', { name: /adicionar referência/i }));
    expect(screen.getByText(/\(2\/3\)/)).toBeInTheDocument();

    const ref1 = screen.getByPlaceholderText(/referência 1/i);
    const ref2 = screen.getByPlaceholderText(/referência 2/i);
    const target = screen.getByPlaceholderText(/digite o filme para comparar/i);

    fireEvent.change(ref1, { target: { value: 'Ilha do Medo' } });
    fireEvent.change(ref2, { target: { value: 'Seven' } });
    fireEvent.change(target, { target: { value: 'Os Suspeitos' } });

    fireEvent.click(screen.getByRole('button', { name: /calcular % de match/i }));

    await waitFor(() => {
      expect(screen.getByText('91%')).toBeInTheDocument();
    });
    expect(screen.getByText(/vs Ilha do Medo/i)).toBeInTheDocument();
    expect(screen.getByText(/vs Seven/i)).toBeInTheDocument();
  });

  it('indica filmes semelhantes com % de afinidade', async () => {
    render(
      <MovieAdvisorPanel
        subMode="similar"
        mediaType="movie"
        onChangeSubMode={() => {}}
        onDecipherTitle={() => {}}
      />
    );

    const input = screen.getByPlaceholderText(/obra 1/i);
    fireEvent.change(input, { target: { value: 'Seven' } });
    fireEvent.click(screen.getByRole('button', { name: /indicar obras semelhantes/i }));

    await waitFor(() => {
      expect(screen.getByText(/Zodíaco/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/92% parecido/i)).toBeInTheDocument();
  });
});
