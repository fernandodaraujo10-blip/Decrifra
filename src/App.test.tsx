import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import App from '../App';

afterEach(() => {
  cleanup();
});

describe('App shell', () => {
  it('renders bottom navigation items', () => {
    render(<App />);
    const navigation = screen.getByRole('navigation');
    const nav = within(navigation);

    expect(nav.getByRole('button', { name: /home/i })).toBeInTheDocument();
    expect(nav.getByRole('button', { name: /filmes e séries/i })).toBeInTheDocument();
    expect(nav.getByRole('button', { name: /livros/i })).toBeInTheDocument();
    expect(nav.getByRole('button', { name: /músicas/i })).toBeInTheDocument();
    expect(nav.getByRole('button', { name: /loja/i })).toBeInTheDocument();
    expect(nav.getByRole('button', { name: /config\./i })).toBeInTheDocument();
  });

  it('renders home sections and navigates across main tabs', () => {
    render(<App />);

    expect(screen.getByText(/status de exploração/i)).toBeInTheDocument();
    expect(screen.getByText(/acesso rápido/i)).toBeInTheDocument();
    expect(screen.getByText(/sua descoberta hoje/i)).toBeInTheDocument();

    const navigation = screen.getByRole('navigation');
    const nav = within(navigation);

    fireEvent.click(nav.getByRole('button', { name: /loja/i }));
    expect(nav.getByRole('button', { name: /loja/i })).toHaveClass('active');

    fireEvent.click(nav.getByRole('button', { name: /config\./i }));
    expect(nav.getByRole('button', { name: /config\./i })).toHaveClass('active');

    fireEvent.click(nav.getByRole('button', { name: /home/i }));
    expect(nav.getByRole('button', { name: /home/i })).toHaveClass('active');
  });
});
