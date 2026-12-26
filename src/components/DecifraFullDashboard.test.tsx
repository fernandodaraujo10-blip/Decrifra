import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DecifraFullDashboard } from './DecifraFullDashboard';
import type { MovieAnalysis } from '../../types';

vi.mock('../core/image-search', () => ({
  fetchGalleryImages: vi.fn().mockResolvedValue({ poster: '', backdrop: '', stills: [] }),
}));

vi.mock('firebase/functions', () => ({
  httpsCallable: vi.fn(() => vi.fn().mockResolvedValue({ data: {} })),
}));

vi.mock('../firebase', () => ({
  functions: {},
}));

const sampleAnalysis: MovieAnalysis = {
  info: {
    originalTitle: 'The Matrix',
    year: 1999,
    genre: 'Ficção Científica',
    director: 'Lana Wachowski',
    synopsis: 'Um programador descobre que a realidade é uma simulação.',
  },
  whyWatch: 'Clássico filosófico sobre liberdade e percepção.',
  ratings: [
    { criterion: 'Profundidade', score: 9.8, explanation: 'Densidade filosófica exemplar.' },
  ],
  exegesis: {
    centralThesis: 'A libertação exige romper com a ilusão.',
    authorIntention: 'Questionar o simulacro contemporâneo.',
  },
  spoilers: {
    keyScenes: ['A escolha entre a pílula vermelha e a azul.'],
    twists: 'O mundo real é controlado por máquinas.',
    finalExplained: 'Neo desperta como O Escolhido.',
  },
  perspectives: [
    { name: 'Platão', source: 'Platão', interpretation: 'Uma transposição moderna da alegoria da caverna.' },
  ],
} as unknown as MovieAnalysis;

describe('DecifraFullDashboard PDF export', () => {
  it('gera e dispara o download do PDF sem depender de html2canvas', async () => {
    const createObjectURL = vi.fn(() => 'blob:decifra-pdf');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectURL, writable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURL, writable: true });

    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(
      <DecifraFullDashboard
        result={sampleAnalysis}
        title="The Matrix"
        imageUrl=""
        mediaType="movie"
        onBack={() => {}}
      />
    );

    const btn = screen.getByRole('button', { name: /baixar pdf/i });
    fireEvent.click(btn);

    await waitFor(() => {
      expect(screen.getByText(/PDF baixado com sucesso!/i)).toBeInTheDocument();
    });

    expect(screen.getByRole('link', { name: /abrir pdf/i })).toHaveAttribute('href', 'blob:decifra-pdf');
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);

    clickSpy.mockRestore();
  });
});
