import React, { useState } from 'react';
import { loginWithEmail, loginWithGoogle, registerWithEmail } from '../services/authAndBilling';

interface LoginModalProps {
  onClose: () => void;
  onSuccess: (email: string) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({ onClose, onSuccess }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogle = async () => {
    setLoading(true);
    setError(null);
    try {
      const user = await loginWithGoogle();
      onSuccess(user.email || user.displayName || 'Usuário Google');
    } catch (err: any) {
      setError(err?.message || 'Não foi possível entrar com o Google.');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || password.length < 6) {
      setError('Informe um e-mail válido e senha com pelo menos 6 caracteres.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const user =
        mode === 'login'
          ? await loginWithEmail(email, password)
          : await registerWithEmail(email, password);
      onSuccess(user.email || email);
    } catch (err: any) {
      setError(err?.message || 'Falha na autenticação. Verifique os dados.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[2000] bg-black/50 flex items-center justify-center p-4">
      <div className="max-w-sm w-full rounded-2xl bg-white text-[#2A2119] p-5 space-y-4 shadow-2xl">
        <div>
          <p className="text-2xl serif">
            {mode === 'login' ? 'Entrar no Decifra' : 'Criar sua conta'}
          </p>
          <p className="text-xs text-[#6A5E52] mt-1">
            Acesse sua conta para sincronizar histórico, plano Premium e assinaturas.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleGoogle}
          className="w-full py-2.5 px-3 rounded-xl border border-[#DED7CB] bg-[#FAF7F2] hover:bg-[#F3EDE3] text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <span>Continuar com Google</span>
        </button>

        <div className="flex items-center gap-2 text-xs text-[#8C7E6E]">
          <div className="flex-1 h-px bg-[#E5DDD2]" />
          <span>ou com e-mail</span>
          <div className="flex-1 h-px bg-[#E5DDD2]" />
        </div>

        <form onSubmit={handleEmailSubmit} className="space-y-2.5">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="seu@email.com"
            className="w-full px-3 py-2 rounded-xl border border-[#DED7CB] text-sm outline-none focus:border-amber-600"
            required
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Senha (mín. 6 caracteres)"
            className="w-full px-3 py-2 rounded-xl border border-[#DED7CB] text-sm outline-none focus:border-amber-600"
            required
          />
          {error && <p className="text-xs text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-sm font-semibold disabled:opacity-60"
          >
            {loading ? 'Aguarde...' : mode === 'login' ? 'Entrar' : 'Criar conta'}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs text-[#6A5E52] pt-1">
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError(null);
            }}
            className="underline"
          >
            {mode === 'login' ? 'Não tem conta? Cadastre-se' : 'Já tem conta? Entrar'}
          </button>
          <button type="button" onClick={onClose} className="text-[#8C7E6E]">
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
};
