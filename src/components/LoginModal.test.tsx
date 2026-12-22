import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LoginModal } from './LoginModal';

afterEach(() => {
  cleanup();
});

describe('LoginModal', () => {
  it('renders Google and email login options and toggles registration mode', () => {
    const onClose = vi.fn();
    const onSuccess = vi.fn();

    render(<LoginModal onClose={onClose} onSuccess={onSuccess} />);

    expect(screen.getByText(/entrar no decifra da vinci/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /continuar com google/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/seu@email\.com/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /cadastre-se/i }));
    expect(screen.getByText(/criar sua conta/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /cancelar/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('validates short passwords before submitting', () => {
    render(<LoginModal onClose={vi.fn()} onSuccess={vi.fn()} />);

    fireEvent.change(screen.getByPlaceholderText(/seu@email\.com/i), { target: { value: 'teste@decifra.app' } });
    fireEvent.change(screen.getByPlaceholderText(/senha/i), { target: { value: '123' } });
    fireEvent.click(screen.getByRole('button', { name: /^entrar$/i }));

    expect(screen.getByText(/pelo menos 6 caracteres/i)).toBeInTheDocument();
  });
});
