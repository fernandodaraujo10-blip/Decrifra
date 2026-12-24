import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  Crown,
  FileDown,
  Headphones,
  MessageSquare,
  Shield,
  Sparkles,
  Zap,
} from 'lucide-react';

export type StorePlanId = 'monthly' | 'quarterly' | 'semiannual' | 'annual';
export type StoreTier = 'vip' | 'premium';

interface StoreViewProps {
  selectedPlan: StorePlanId | null;
  userPlan: 'free' | 'premium';
  purchaseState: 'idle' | 'selectingPlan' | 'processingPayment' | 'success' | 'error';
  purchaseError: string | null;
  onSelectPlan: (planId: StorePlanId) => void;
  onSubscribe: (tier?: StoreTier, planId?: StorePlanId) => void;
  onOpenSupport: () => void;
  forceMobile?: boolean;
}

const CYCLES: Array<{
  id: StorePlanId;
  label: string;
  savings?: string;
  vipPrice: string;
  vipSuffix: string;
  premiumPrice: string;
  premiumSuffix: string;
  ctaLabel: string;
}> = [
  {
    id: 'monthly',
    label: 'MENSAL',
    vipPrice: 'R$ 7,90',
    vipSuffix: '/mês',
    premiumPrice: 'R$ 14,90',
    premiumSuffix: '/mês',
    ctaLabel: 'ASSINAR MENSAL',
  },
  {
    id: 'quarterly',
    label: 'TRIMESTRAL',
    savings: 'ECONOMIZE 15%',
    vipPrice: 'R$ 19,90',
    vipSuffix: '/3 meses',
    premiumPrice: 'R$ 37,90',
    premiumSuffix: '/3 meses',
    ctaLabel: 'ASSINAR TRIMESTRAL',
  },
  {
    id: 'semiannual',
    label: 'SEMESTRAL',
    savings: 'ECONOMIZE 30%',
    vipPrice: 'R$ 32,90',
    vipSuffix: '/6 meses',
    premiumPrice: 'R$ 59,90',
    premiumSuffix: '/6 meses',
    ctaLabel: 'ASSINAR SEMESTRAL',
  },
  {
    id: 'annual',
    label: 'ANUAL',
    savings: 'ECONOMIZE 45%',
    vipPrice: 'R$ 51,90',
    vipSuffix: '/ano',
    premiumPrice: 'R$ 97,90',
    premiumSuffix: '/ano',
    ctaLabel: 'ASSINAR ANUAL',
  },
];

export const StoreView: React.FC<StoreViewProps> = ({
  selectedPlan,
  userPlan,
  purchaseState,
  purchaseError,
  onSelectPlan,
  onSubscribe,
  onOpenSupport,
  forceMobile = false,
}) => {
  const activeCycleId: StorePlanId = selectedPlan || 'monthly';
  const activeCycle = CYCLES.find((c) => c.id === activeCycleId) || CYCLES[0];

  const [selectedTier, setSelectedTier] = useState<StoreTier>('premium');
  const [coupon, setCoupon] = useState('');
  const [couponFeedback, setCouponFeedback] = useState<string | null>(null);

  const handleApplyCoupon = () => {
    const code = coupon.trim().toUpperCase();
    if (!code) {
      setCouponFeedback('Digite um código de voucher ou cupom.');
      return;
    }
    setCouponFeedback(`Cupom "${code}" não encontrado ou expirado.`);
  };

  const handleChooseAndSubscribe = (tier: StoreTier) => {
    setSelectedTier(tier);
    onSelectPlan(activeCycle.id);
    onSubscribe(tier, activeCycle.id);
  };

  const isProcessing = purchaseState === 'processingPayment';

  const renderInlineCyclePills = (accent: StoreTier) => (
    <div className="grid grid-cols-4 gap-0.5 bg-[var(--dv-icon-bg)] p-0.5 rounded-full border border-[var(--dv-border)]">
      {CYCLES.map((cycle) => {
        const isActive = cycle.id === activeCycle.id;
        return (
          <button
            key={cycle.id}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectPlan(cycle.id);
            }}
            className={`py-1 px-0.5 rounded-full text-[8.5px] font-bold tracking-wide transition-all cursor-pointer ${
              isActive
                ? accent === 'premium'
                  ? 'bg-gradient-to-r from-[#C8921E] to-[#B07A12] text-white shadow-sm'
                  : 'bg-[#642D2D] text-[#E5D6BA] shadow-sm'
                : 'text-[var(--dv-text-muted)] hover:text-[var(--dv-text)]'
            }`}
          >
            {cycle.label}
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      className={`w-full ${
        forceMobile
          ? 'h-[calc(100dvh-80px)] overflow-hidden flex flex-col justify-between'
          : 'h-[calc(100dvh-80px)] overflow-hidden flex flex-col justify-between md:h-auto md:overflow-visible md:block md:max-w-5xl md:mx-auto md:pb-6'
      }`}
    >
      {/* Container principal estilo Exegese (1 tela sem scroll no Mobile, elevado no Desktop) */}
      <div
        className={`w-full flex flex-col justify-start h-full gap-1.5 ${
          forceMobile
            ? ''
            : 'md:h-auto md:gap-4 md:rounded-[2rem] md:bg-[var(--dv-surface)] md:border md:border-[var(--dv-border)] md:p-6 lg:p-8 md:shadow-[0_18px_50px_rgba(0,0,0,0.28)]'
        }`}
      >
        {/* Cabeçalho da Loja */}
        <div
          className={`rounded-2xl bg-[#29221B] border border-[#C1A477]/30 text-[#E5D6BA] px-3 py-2 md:py-3.5 flex items-center justify-between gap-2 shadow-sm shrink-0 ${
            forceMobile ? '' : 'md:bg-transparent md:border-0 md:border-b md:border-[var(--dv-border)] md:rounded-none md:px-0 md:pt-0 md:pb-4 md:shadow-none'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 md:w-10 md:h-10 rounded-xl bg-[#C1A477]/15 border border-[#C1A477]/40 flex items-center justify-center text-[#C1A477] shrink-0">
              <Crown size={16} strokeWidth={1.8} />
            </div>
            <div className="min-w-0">
              <h2
                className={`serif text-base md:text-2xl font-bold leading-tight text-[#E5D6BA] ${
                  forceMobile ? '' : 'md:text-[var(--dv-text)]'
                }`}
              >
                Loja do App
              </h2>
              {!forceMobile && (
                <p className="hidden md:block text-xs text-[var(--dv-text-muted)] truncate">
                  Escolha o plano ideal para decifrar filmes, séries, livros e músicas sem limites.
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenSupport}
            className={`inline-flex items-center gap-1 rounded-full border border-[#C1A477]/35 bg-[#C1A477]/15 hover:bg-[#C1A477]/25 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#E5D6BA] transition-colors shrink-0 cursor-pointer ${
              forceMobile ? '' : 'md:text-[var(--dv-text)] md:border-[var(--dv-border)] md:bg-[var(--dv-icon-bg)] md:px-3.5 md:py-1.5'
            }`}
          >
            <MessageSquare size={11} />
            <span>Suporte</span>
          </button>
        </div>

        {/* Barra de Periodicidade (Desktop) + Cupom (Mobile & Desktop) */}
        <div className={`flex flex-col shrink-0 ${forceMobile ? '' : 'md:flex-row md:items-center md:justify-between'} gap-2`}>
          {!forceMobile && (
            <div className="hidden md:grid grid-cols-4 gap-1.5 p-1 rounded-2xl bg-[var(--dv-icon-bg)] border border-[var(--dv-border)] flex-1">
              {CYCLES.map((cycle) => {
                const isActive = cycle.id === activeCycle.id;
                return (
                  <button
                    key={cycle.id}
                    type="button"
                    onClick={() => onSelectPlan(cycle.id)}
                    className={`rounded-xl px-2 py-2 text-center transition-all cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[#642D2D] text-[#E5D6BA] shadow-sm border border-[#C1A477]/40'
                        : 'text-[var(--dv-text-muted)] hover:text-[var(--dv-text)]'
                    }`}
                  >
                    <span className="block text-[10px] font-bold tracking-wide">{cycle.label}</span>
                    {cycle.savings && (
                      <span
                        className={`block text-[8.5px] font-semibold mt-0.5 ${
                          isActive ? 'text-[#E4C27A]' : 'text-emerald-500'
                        }`}
                      >
                        {cycle.savings}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Voucher / Cupom */}
          <div className={`flex items-center gap-1.5 rounded-xl md:rounded-2xl bg-[var(--dv-surface)] border border-[var(--dv-border)] p-1 shadow-sm ${forceMobile ? 'w-full' : 'w-full md:w-[270px] shrink-0'}`}>
            <input
              type="text"
              value={coupon}
              onChange={(e) => {
                setCoupon(e.target.value);
                if (couponFeedback) setCouponFeedback(null);
              }}
              placeholder="Inserir Voucher ou Cupom..."
              className="flex-1 min-w-0 bg-transparent px-2.5 py-1 text-xs md:text-sm text-[var(--dv-text)] placeholder:text-[var(--dv-text-muted)] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleApplyCoupon}
              className="rounded-lg md:rounded-xl bg-[#642D2D] hover:bg-[#7A3737] text-[#E5D6BA] text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 transition-colors cursor-pointer shrink-0"
            >
              Aplicar
            </button>
          </div>
        </div>

        {couponFeedback && (
          <p className="text-[11px] text-[#C1A477] bg-[var(--dv-icon-bg)] border border-[var(--dv-border)] rounded-lg px-2.5 py-1 shrink-0">
            {couponFeedback}
          </p>
        )}

        {/* Grade de 3 Planos (Free / VIP / Premium) — Encaixe exato em 1 tela no Mobile, 3 Colunas no Desktop */}
        <div className={`grid grid-cols-1 ${forceMobile ? '' : 'md:grid-cols-3'} gap-2 md:gap-5 items-stretch flex-1 min-h-0`}>
          {/* FREE */}
          <div className="rounded-2xl md:rounded-3xl bg-[var(--dv-surface)] border border-[var(--dv-border)] px-3 py-2 md:p-5 flex flex-col justify-between shadow-sm">
            <div className="space-y-1.5 md:space-y-3">
              <div className="flex items-center justify-between gap-2 pb-1.5 md:pb-2.5 border-b border-[var(--dv-border)]">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 md:w-9 md:h-9 rounded-lg md:rounded-xl bg-[var(--dv-icon-bg)] border border-[var(--dv-border)] text-[var(--dv-primary)] flex items-center justify-center shrink-0">
                    <BookOpen size={14} strokeWidth={1.7} />
                  </div>
                  <div>
                    <h3 className="serif text-base md:text-xl font-bold text-[var(--dv-text)] leading-none">Free</h3>
                    <p className="text-[9px] md:text-[10px] font-bold uppercase tracking-wider text-[var(--dv-text-muted)] mt-0.5">
                      3 Análises / Dia
                    </p>
                  </div>
                </div>
                <p className={`serif text-base font-bold text-[var(--dv-text)] ${forceMobile ? '' : 'md:hidden'}`}>
                  Grátis
                </p>
              </div>

              {!forceMobile && (
                <div className="hidden md:block">
                  <p className="serif text-2xl font-bold text-[var(--dv-text)] leading-none">Grátis</p>
                  <p className="text-[11px] text-[var(--dv-text-muted)] mt-1.5 leading-snug">
                    Ideal para conhecer o poder da interpretação cultural com IA.
                  </p>
                </div>
              )}

              <ul className={`grid grid-cols-2 ${forceMobile ? '' : 'md:grid-cols-1'} gap-x-2 gap-y-1 md:gap-y-2.5 text-[10px] md:text-[13px] text-[var(--dv-text)]/90`}>
                {[
                  'Filmes, Séries e Animes',
                  'Livros e Autores Clássicos',
                  'Músicas, Letras e Clipes',
                  'Resumo, Essência e Notas',
                  'Busca Inteligente Unificada',
                  'Histórico recente salvo',
                ].map((feat) => (
                  <li key={feat} className="flex items-center gap-1.5">
                    <Check size={12} className="text-[var(--dv-primary)] shrink-0" />
                    <span className="truncate">{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            {!forceMobile && (
              <div className="hidden md:block pt-5">
                <div className="w-full py-2.5 rounded-xl bg-[var(--dv-icon-bg)] border border-[var(--dv-border)] text-[var(--dv-text-muted)] text-center text-xs font-bold uppercase tracking-wider">
                  {userPlan === 'free' ? 'Plano Atual' : 'Incluído'}
                </div>
              </div>
            )}
          </div>

          {/* PLANO VIP */}
          <div
            onClick={() => setSelectedTier('vip')}
            className={`relative rounded-2xl md:rounded-3xl bg-[var(--dv-surface)] border px-3 py-2 md:p-5 flex flex-col justify-between shadow-sm transition-all cursor-pointer ${
              selectedTier === 'vip'
                ? 'border-[var(--dv-primary)] ring-1 ring-[var(--dv-primary)]/40'
                : 'border-[var(--dv-border)] hover:border-[var(--dv-primary)]/60'
            }`}
          >
            <span className="absolute -top-2 right-3 rounded-full bg-[#642D2D] text-[#E5D6BA] text-[8.5px] font-bold uppercase tracking-wider px-2 py-0.5 shadow border border-[#C1A477]/35">
              Popular
            </span>

            <div className="space-y-1.5 md:space-y-3">
              <div className="flex items-center justify-between gap-2 pb-1.5 md:pb-2.5 border-b border-[var(--dv-border)]">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 md:w-9 md:h-9 rounded-lg md:rounded-xl bg-[var(--dv-icon-bg)] border border-[var(--dv-border)] text-[var(--dv-primary)] flex items-center justify-center shrink-0">
                    <Crown size={14} strokeWidth={1.7} />
                  </div>
                  <div>
                    <h3 className="serif text-base md:text-xl font-bold text-[var(--dv-text)] leading-none">
                      Plano VIP
                    </h3>
                    <p className="text-[9px] md:text-[10px] font-bold uppercase tracking-wider text-[var(--dv-text-muted)] mt-0.5">
                      Tudo do Grátis +
                    </p>
                  </div>
                </div>
                <div className={`text-right ${forceMobile ? '' : 'md:hidden'}`}>
                  <p className="serif text-lg font-bold text-[var(--dv-text)] leading-none whitespace-nowrap">
                    {activeCycle.vipPrice}
                  </p>
                  <p className="text-[9.5px] text-[var(--dv-text-muted)] mt-0.5">{activeCycle.vipSuffix}</p>
                </div>
              </div>

              {!forceMobile && (
                <div className="hidden md:block">
                  <div className="flex items-baseline gap-1.5">
                    <span className="serif text-2xl font-bold text-[var(--dv-text)] leading-none whitespace-nowrap">
                      {activeCycle.vipPrice}
                    </span>
                    <span className="text-xs text-[var(--dv-text-muted)]">{activeCycle.vipSuffix}</span>
                  </div>
                  <p className="text-[11px] text-[var(--dv-text-muted)] mt-1.5 leading-snug">
                    Para quem quer ir além da superfície e desvendar cada obra.
                  </p>
                </div>
              )}

              {/* Seletor inline no Mobile */}
              <div className={forceMobile ? 'block' : 'md:hidden'}>
                {renderInlineCyclePills('vip')}
              </div>

              {/* Botão acima dos benefícios no Mobile */}
              <div className={forceMobile ? 'block' : 'md:hidden'}>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleChooseAndSubscribe('vip');
                  }}
                  className="w-full py-1.5 rounded-xl bg-[#642D2D] hover:bg-[#7A3737] text-[#E5D6BA] text-[11px] font-bold uppercase tracking-wider transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isProcessing && selectedTier === 'vip' ? 'PROCESSANDO...' : activeCycle.ctaLabel}
                </button>
              </div>

              <ul className={`grid grid-cols-2 ${forceMobile ? '' : 'md:grid-cols-1'} gap-x-2 gap-y-1 md:gap-y-2.5 text-[10px] md:text-[13px] text-[var(--dv-text)]/90`}>
                <li className="flex items-center gap-1.5">
                  <Sparkles size={12} className="text-[var(--dv-primary)] shrink-0" />
                  <span className="truncate"><strong>15 análises</strong> profundas/dia</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <BookOpen size={12} className="text-[var(--dv-primary)] shrink-0" />
                  <span className="truncate">Simbolismos e subtexto</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Crown size={12} className="text-[var(--dv-primary)] shrink-0" />
                  <span className="truncate">Dashboard Editorial</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check size={12} className="text-[var(--dv-primary)] shrink-0" />
                  <span className="truncate">Arquétipos e conflitos</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Shield size={12} className="text-[var(--dv-primary)] shrink-0" />
                  <span className="truncate">Notas na nuvem</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Headphones size={12} className="text-[var(--dv-primary)] shrink-0" />
                  <span className="truncate">Suporte prioritário</span>
                </li>
              </ul>
            </div>

            {!forceMobile && (
              <div className="hidden md:block pt-5">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleChooseAndSubscribe('vip');
                  }}
                  className="w-full py-3 rounded-xl bg-[#642D2D] hover:bg-[#7A3737] text-[#E5D6BA] text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isProcessing && selectedTier === 'vip' ? 'PROCESSANDO...' : activeCycle.ctaLabel}
                </button>
              </div>
            )}
          </div>

          {/* PLANO PREMIUM */}
          <div
            onClick={() => setSelectedTier('premium')}
            className={`relative rounded-2xl md:rounded-3xl bg-[var(--dv-surface)] border-2 px-3 py-2 md:p-5 flex flex-col justify-between shadow-md transition-all cursor-pointer ${
              selectedTier === 'premium'
                ? 'border-[#C8921E] ring-1 ring-[#C8921E]/30'
                : 'border-[#C1A477]'
            }`}
          >
            <span className="absolute -top-2 right-3 rounded-full bg-gradient-to-r from-[#C8921E] to-[#E0AC34] text-[#181511] text-[8.5px] font-extrabold uppercase tracking-wider px-2 py-0.5 shadow">
              ⚡ Recomendado
            </span>

            <div className="space-y-1.5 md:space-y-3">
              <div className="flex items-center justify-between gap-2 pb-1.5 md:pb-2.5 border-b border-[var(--dv-border)]">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 md:w-9 md:h-9 rounded-lg md:rounded-xl bg-gradient-to-br from-[#C8921E] to-[#A16E10] text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Zap size={14} strokeWidth={2} />
                  </div>
                  <div>
                    <h3 className="serif text-base md:text-xl font-bold text-[var(--dv-text)] leading-none">
                      Plano Premium
                    </h3>
                    <p className="text-[9px] md:text-[10px] font-bold uppercase tracking-wider text-[var(--dv-primary)] mt-0.5">
                      Tudo do VIP +
                    </p>
                  </div>
                </div>
                <div className={`text-right ${forceMobile ? '' : 'md:hidden'}`}>
                  <p className="serif text-lg font-bold text-[var(--dv-text)] leading-none whitespace-nowrap">
                    {activeCycle.premiumPrice}
                  </p>
                  <p className="text-[9.5px] text-[var(--dv-text-muted)] mt-0.5">{activeCycle.premiumSuffix}</p>
                </div>
              </div>

              {!forceMobile && (
                <div className="hidden md:block">
                  <div className="flex items-baseline gap-1.5">
                    <span className="serif text-2xl font-bold text-[var(--dv-text)] leading-none whitespace-nowrap">
                      {activeCycle.premiumPrice}
                    </span>
                    <span className="text-xs text-[var(--dv-text-muted)]">{activeCycle.premiumSuffix}</span>
                  </div>
                  <p className="text-[11px] text-[var(--dv-text-muted)] mt-1.5 leading-snug">
                    A biblioteca secreta completa, sem limites e com os 10 mestres.
                  </p>
                </div>
              )}

              {/* Seletor inline no Mobile */}
              <div className={forceMobile ? 'block' : 'md:hidden'}>
                {renderInlineCyclePills('premium')}
              </div>

              {/* Botão acima dos benefícios no Mobile */}
              <div className={forceMobile ? 'block' : 'md:hidden'}>
                {userPlan === 'premium' ? (
                  <div className="w-full py-1.5 rounded-xl bg-[var(--dv-icon-bg)] text-[var(--dv-text-muted)] text-center text-[11px] font-bold uppercase tracking-wider">
                    ATIVO
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleChooseAndSubscribe('premium');
                    }}
                    className="w-full py-1.5 rounded-xl bg-gradient-to-r from-[#C8921E] to-[#B07A12] hover:from-[#B58218] hover:to-[#9B6A0D] text-white text-[11px] font-bold uppercase tracking-wider shadow-sm transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {isProcessing && selectedTier === 'premium'
                      ? 'PROCESSANDO...'
                      : activeCycle.ctaLabel}
                  </button>
                )}
              </div>

              <ul className={`grid grid-cols-2 ${forceMobile ? '' : 'md:grid-cols-1'} gap-x-2 gap-y-1 md:gap-y-2.5 text-[10px] md:text-[13px] text-[var(--dv-text)]/90`}>
                <li className="flex items-center gap-1.5">
                  <Zap size={12} className="text-[#D4A64A] shrink-0" />
                  <span className="truncate"><strong>100% Ilimitado</strong> (Tudo)</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Crown size={12} className="text-[#D4A64A] shrink-0" />
                  <span className="truncate"><strong>10 Pensadores</strong> em 1ª pessoa</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <FileDown size={12} className="text-[#D4A64A] shrink-0" />
                  <span className="truncate">Exportação <strong>PDF Editorial</strong></span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Sparkles size={12} className="text-[#D4A64A] shrink-0" />
                  <span className="truncate">Final Explicado & Spoilers</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Shield size={12} className="text-[#D4A64A] shrink-0" />
                  <span className="truncate">Android + Web + Desktop</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Headphones size={12} className="text-[#D4A64A] shrink-0" />
                  <span className="truncate">Suporte VIP WhatsApp</span>
                </li>
              </ul>
            </div>

            {!forceMobile && (
              <div className="hidden md:block pt-5">
                {userPlan === 'premium' ? (
                  <div className="w-full py-3 rounded-xl bg-[var(--dv-icon-bg)] border border-[var(--dv-border)] text-[var(--dv-text-muted)] text-center text-xs font-bold uppercase tracking-wider">
                    ATIVO
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleChooseAndSubscribe('premium');
                    }}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-[#C8921E] to-[#B07A12] hover:from-[#B58218] hover:to-[#9B6A0D] text-white text-xs font-bold uppercase tracking-wider shadow-sm transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {isProcessing && selectedTier === 'premium'
                      ? 'PROCESSANDO...'
                      : activeCycle.ctaLabel}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Faixa inferior de segurança + suporte (Desktop completa / Mobile micro-linha) */}
        {!forceMobile && (
          <div className="hidden md:flex rounded-2xl bg-[var(--dv-icon-bg)] border border-[var(--dv-border)] px-4 py-3 items-center justify-between gap-2.5 shrink-0">
            <div className="flex items-center gap-3">
              <Shield size={22} strokeWidth={1.6} className="text-[var(--dv-primary)] shrink-0" />
              <div>
                <p className="text-sm font-bold text-[var(--dv-text)]">
                  Pagamento 100% seguro e flexível
                </p>
                <p className="text-xs text-[var(--dv-text-muted)]">
                  Cancele quando quiser, sem taxas ocultas. Mercado Pago (Pix/Cartão) e Google Play Billing no app oficial.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenSupport}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--dv-primary)] hover:underline transition-colors shrink-0 cursor-pointer"
            >
              <MessageSquare size={13} />
              <span>Suporte via WhatsApp</span>
            </button>
          </div>
        )}

        <p className={`text-center text-[10px] text-[var(--dv-text-muted)] shrink-0 ${forceMobile ? 'block' : 'md:hidden'}`}>
          Pagamento 100% seguro · Cancele quando quiser
        </p>

        {purchaseState === 'success' && (
          <p className="rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 px-3 py-1.5 text-xs shrink-0">
            Assinatura confirmada! Bem-vindo ao Decifra Da Vinci Premium.
          </p>
        )}
        {purchaseState === 'error' && (
          <div className="rounded-xl bg-red-950/60 border border-red-500/40 text-red-200 px-3 py-1.5 flex items-center justify-between gap-2 text-xs shrink-0">
            <span className="truncate">{purchaseError}</span>
            <button type="button" onClick={() => onSubscribe(selectedTier, activeCycle.id)} className="font-semibold underline shrink-0 cursor-pointer">
              Tentar novamente
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
