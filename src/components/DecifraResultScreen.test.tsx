import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DecifraResultScreen from './DecifraResultScreen';
import { MovieAnalysis } from '../../types';

afterEach(() => {
  cleanup();
});

const MOCK_ANALYSIS: MovieAnalysis = {
  info: {
    originalTitle: 'The Matrix',
    year: 1999,
    director: 'Lana Wachowski, Lilly Wachowski',
    genre: 'Ficção Científica',
    duration: '136 min',
    country: 'EUA',
    whereToWatch: 'Max',
    synopsis: 'Um programador descobre que a realidade é uma simulação.',
  },
  ratings: [{ criterion: 'Roteiro', score: 9.8, explanation: 'Estrutura filosófica impecável.' }],
  characters: [{ name: 'Neo', dramaticFunction: 'Protagonista', description: 'O escolhido em busca da verdade.' }],
  whyWatch: 'Obra seminal sobre consciência e liberdade.',
  hiddenElements: ['Alegoria da Caverna de Platão'],
  symbols: [{ name: 'Pílula Vermelha', occurrence: 'Encontro com Morpheus', representation: 'Despertar', reflection: 'Escolher a verdade.' }],
  characterConflicts: [{ name: 'Neo', centralDesire: 'Verdade', hiddenFear: 'Insuficiência', internalContradiction: 'Dúvida vs Fé', symbolicRole: 'Libertador' }],
  exegesis: { authorIntention: 'Questionar ilusões.', nuances: ['Gnosticismo'], centralThesis: 'A verdade liberta.' },
  lessons: { human: ['Coragem'], existential: ['Autenticidade'], reflectionQuestions: ['Qual é a sua pílula vermelha?'] },
  alternativeReadings: { psychological: 'Individuação.', philosophical: 'Simulacro.', spiritual: 'Despertar.' },
  spoilers: { keyScenes: ['Parando balas'], twists: 'O mundo é virtual', finalExplained: 'Neo transcende o código.', postEndingSymbols: 'O voo final.' },
  deepEssay: 'Um tratado cinematográfico sobre a percepção humana.',
  similarMovies: [{ title: 'Dark City', reason: 'Realidade fabricada', category: 'tema' }],
  realLifeStory: { title: 'Alegoria de Platão', description: 'Prisioneiros na caverna.', connection: 'Sombras vs luz.' },
  synthesis: { centralThesis: 'Despertar exige coragem.', arguments: [{ title: 'Ilusão', paragraph: 'Conforto aprisiona.', connection: 'Liberdade' }], conclusion: 'Escolha ver.' },
  perspectives: [
    {
      name: 'Sócrates',
      subtitle: 'A MAIÊUTICA DA VERDADE',
      intro: 'Eu questiono o que vês.',
      interpretation: 'A simulação é a ignorância não examinada.',
      meaning: 'Conhece-te a ti mesmo.',
      application: 'Pergunte sempre.',
      impactPhrase: 'Uma vida não examinada não vale a pena ser vivida.',
      source: 'Apologia de Sócrates',
    },
  ],
};

describe('DecifraResultScreen', () => {
  it('renders title, share button, tabs, and triggers onNewSearch', () => {
    const onNewSearch = vi.fn();
    render(
      <DecifraResultScreen
        result={MOCK_ANALYSIS}
        title="The Matrix"
        onNewSearch={onNewSearch}
        bannerImage="/decifra-assets/movies-hero.png"
        artistImage="https://image.tmdb.org/t/p/w200/matrix.jpg"
        mediaType="movie"
      />
    );

    expect(screen.getByText('The Matrix')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /compartilhar análise/i })).toBeInTheDocument();
    expect(screen.getAllByText(/NOTAS \(9\.8\)/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /nova busca/i }));
    expect(onNewSearch).toHaveBeenCalledTimes(1);
  });
});
