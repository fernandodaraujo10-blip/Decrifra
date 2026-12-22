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
    <div className="fixed inset-0 z-[2000] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="max-w-sm w-full rounded-2xl bg-[#29221B] border border-[#C1A477]/35 text-[#E5D6BA] p-5 space-y-4 shadow-2xl">
        <div className="flex items-center gap-3">
          <img src="/brand/logo-circular-512.png" alt="Decifra Da Vinci" className="w-11 h-11 rounded-full border border-[#C1A477]/50 shrink-0" />
          <div>
            <p className="text-xl serif font-bold text-[#E5D6BA]">
              {mode === 'login' ? 'Entrar no Decifra Da Vinci' : 'Criar sua conta'}
            </p>
            <p className="text-xs text-[#AA9980] mt-0.5">
              Toda obra esconde um segredo. Acesse sua conta Premium.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleGoogle}
          className="w-full py-2.5 px-3 rounded-xl border border-[#C1A477]/35 bg-[#181511] hover:border-[#C1A477] text-sm font-medium text-[#E5D6BA] flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
        >
          <span>Continuar com Google</span>
        </button>

        <div className="flex items-center gap-2 text-xs text-[#AA9980]">
          <div className="flex-1 h-px bg-[#C1A477]/20" />
          <span>ou com e-mail</span>
          <div className="flex-1 h-px bg-[#C1A477]/20" />
        </div>

        <form onSubmit={handleEmailSubmit} className="space-y-2.5">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="seu@email.com"
            className="w-full px-3 py-2 rounded-xl bg-[#181511] border border-[#C1A477]/30 text-[#E5D6BA] placeholder:text-[#AA9980]/60 text-sm outline-none focus:border-[#C1A477]"
            required
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Senha (mín. 6 caracteres)"
            className="w-full px-3 py-2 rounded-xl bg-[#181511] border border-[#C1A477]/30 text-[#E5D6BA] placeholder:text-[#AA9980]/60 text-sm outline-none focus:border-[#C1A477]"
            required
          />
          {error && <p className="text-xs text-[#E5D6BA] bg-[#642D2D] px-2.5 py-1.5 rounded-lg">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-[#642D2D] hover:bg-[#7A3737] border border-[#C1A477]/45 text-[#E5D6BA] rounded-xl text-sm font-semibold disabled:opacity-60 transition-colors"
          >
            {loading ? 'Aguarde...' : mode === 'login' ? 'Entrar' : 'Criar conta'}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs text-[#AA9980] pt-1">
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError(null);
            }}
            className="underline hover:text-[#C1A477]"
          >
            {mode === 'login' ? 'Não tem conta? Cadastre-se' : 'Já tem conta? Entrar'}
          </button>
          <button type="button" onClick={onClose} className="hover:text-[#E5D6BA]">
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
};
