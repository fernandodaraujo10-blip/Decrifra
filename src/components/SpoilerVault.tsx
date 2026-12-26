import React, { useState } from 'react';
import { Lock, Unlock } from 'lucide-react';

interface SpoilerVaultProps {
  revealed: boolean;
  onReveal: () => void;
  onLock: () => void;
  title?: string;
  children: React.ReactNode;
}

/**
 * Cofre Cinematográfico de Spoiler — efeito de desfoque profundo + selo/cadeado dourado
 * animado (Lock → Unlock) para desvendar finais e reviravoltas sob demanda.
 */
export const SpoilerVault: React.FC<SpoilerVaultProps> = ({
  revealed,
  onReveal,
  onLock,
  title = 'FINAL EXPLICADO & REVIRAVOLTAS',
  children,
}) => {
  const [unlocking, setUnlocking] = useState(false);

  const handleUnlockClick = () => {
    if (unlocking) return;
    setUnlocking(true);
    window.setTimeout(() => {
      onReveal();
      setUnlocking(false);
    }, 360);
  };

  if (revealed) {
    return (
      <div className="space-y-2.5 transition-all duration-500">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#A32018] flex items-center gap-1.5">
            <Unlock size={12} className="text-[#C8871A]" />
            {title}
          </p>
          <button
            type="button"
            onClick={onLock}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#D8CBB8] bg-white text-[10px] font-semibold text-[#6B5D4D] hover:border-[#A32018] hover:text-[#A32018] transition-colors cursor-pointer"
            title="Trancar spoiler novamente"
          >
            <Lock size={10} />
            Trancar
          </button>
        </div>
        <div className="transition-opacity duration-500">{children}</div>
      </div>
    );
  }

  return (
    <div className="relative rounded-2xl overflow-hidden border border-[#C1A477]/70 bg-[#181511] shadow-[0_14px_34px_rgba(20,14,8,0.28)]">
      {/* Conteúdo real desfocado ao fundo para efeito cinematográfico */}
      <div
        aria-hidden="true"
        className={`p-4 select-none pointer-events-none transition-all duration-500 ${
          unlocking ? 'blur-[2px] opacity-60 scale-[1.01]' : 'blur-md opacity-25'
        } text-[#E5D6BA] max-h-56 overflow-hidden`}
      >
        {children}
      </div>

      {/* Vinheta renascentista + Cadeado Dourado central */}
      <div
        className={`absolute inset-0 flex flex-col items-center justify-center text-center p-5 bg-gradient-to-b from-[#181511]/88 via-[#221812]/90 to-[#140F0B]/96 transition-opacity duration-300 ${
          unlocking ? 'opacity-70' : 'opacity-100'
        }`}
      >
        <div
          className={`w-14 h-14 rounded-full border-2 border-[#D4A44C] bg-gradient-to-br from-[#3A2918] to-[#1A130D] flex items-center justify-center shadow-[0_0_24px_rgba(212,164,76,0.35)] mb-3 transition-transform duration-300 ${
            unlocking ? 'scale-110 rotate-6 border-emerald-400' : ''
          }`}
        >
          {unlocking ? (
            <Unlock size={24} strokeWidth={1.8} className="text-[#F1CF85]" />
          ) : (
            <Lock size={24} strokeWidth={1.8} className="text-[#E6C07B]" />
          )}
        </div>

        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#D4A44C]">
          COFRE DE SPOILERS TRANCADO
        </p>
        <p className="serif text-base sm:text-lg font-semibold text-[#FAF3E6] mt-1">
          {unlocking ? 'Destrancando segredo...' : 'Desfecho e reviravoltas protegidos'}
        </p>
        <p className="text-[11px] text-[#BFB09C] max-w-xs mt-0.5 leading-snug">
          Modo Sem Spoiler ativo. Toque no cadeado apenas se quiser desvendar o final.
        </p>

        <button
          type="button"
          onClick={handleUnlockClick}
          disabled={unlocking}
          className="mt-3.5 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-[#8E5B1E] via-[#C18B34] to-[#9E6A22] text-[#1A120A] text-xs font-extrabold uppercase tracking-wider shadow-[0_6px_18px_rgba(193,139,52,0.35)] hover:brightness-110 active:scale-95 transition-all cursor-pointer"
        >
          {unlocking ? <Unlock size={14} strokeWidth={2.2} /> : <Lock size={14} strokeWidth={2.2} />}
          {unlocking ? 'Revelando...' : 'Destrancar segredo'}
        </button>
      </div>
    </div>
  );
};
