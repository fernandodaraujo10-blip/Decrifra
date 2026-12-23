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

interface StoreViewProps {
  selectedPlan: StorePlanId | null;
  userPlan: 'free' | 'premium';
  purchaseState: 'idle' | 'selectingPlan' | 'processingPayment' | 'success' | 'error';
  purchaseError: string | null;
  onSelectPlan: (planId: StorePlanId) => void;
  onSubscribe: () => void;
  onOpenSupport: () => void;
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
    vipPrice: 'R$ 14,90',
    vipSuffix: '/mês',
    premiumPrice: 'R$ 24,90',
    premiumSuffix: '/mês',
    ctaLabel: 'ASSINAR MENSAL',
  },
  {
    id: 'quarterly',
    label: 'TRIMESTRAL',
    savings: 'ECONOMIZE 15%',
    vipPrice: 'R$ 37,90',
    vipSuffix: '/3 meses',
    premiumPrice: 'R$ 62,90',
    premiumSuffix: '/3 meses',
    ctaLabel: 'ASSINAR TRIMESTRAL',
  },
  {
    id: 'semiannual',
    label: 'SEMESTRAL',
    savings: 'ECONOMIZE 30%',
    vipPrice: 'R$ 59,90',
    vipSuffix: '/6 meses',
    premiumPrice: 'R$ 99,90',
    premiumSuffix: '/6 meses',
    ctaLabel: 'ASSINAR SEMESTRAL',
  },
  {
    id: 'annual',
    label: 'ANUAL',
    savings: 'ECONOMIZE 45%',
    vipPrice: 'R$ 99,90',
    vipSuffix: '/ano',
    premiumPrice: 'R$ 159,90',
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
}) => {
  const activeCycleId: StorePlanId = selectedPlan || 'monthly';
  const activeCycle = CYCLES.find((c) => c.id === activeCycleId) || CYCLES[0];

  const [selectedTier, setSelectedTier] = useState<'vip' | 'premium'>('premium');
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

  const handleChooseAndSubscribe = (tier: 'vip' | 'premium') => {
    setSelectedTier(tier);
    onSelectPlan(activeCycle.id);
    onSubscribe();
  };

  const isProcessing = purchaseState === 'processingPayment';

  return (
    <div className="w-full space-y-4 pb-6">
      {/* Cabeçalho da Loja */}
      <div className="rounded-2xl bg-[#3D281E] text-[#FAF3E8] px-4 sm:px-6 py-4 flex items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#FAF3E8]/10 border border-[#D4A64A]/40 flex items-center justify-center text-[#E4B85A] shrink-0">
            <Crown size={20} strokeWidth={1.8} />
          </div>
          <div className="min-w-0">
            <h2 className="serif text-xl sm:text-2xl font-bold leading-tight text-white">
              Loja do App
            </h2>
            <p className="text-xs text-[#E4D6C4] truncate">
              Escolha o plano ideal para decifrar filmes, séries, livros e músicas sem limites.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenSupport}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 hover:bg-white/20 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-white transition-colors shrink-0 cursor-pointer"
        >
          <MessageSquare size={13} />
          <span>Suporte</span>
        </button>
      </div>

      {/* Barra de Periodicidade + Cupom */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-[#EAE1D4] border border-[#DDD1C0] flex-1">
          {CYCLES.map((cycle) => {
            const isActive = cycle.id === activeCycle.id;
            return (
              <button
                key={cycle.id}
                type="button"
                onClick={() => onSelectPlan(cycle.id)}
                className={`rounded-xl px-2 py-2 text-center transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#4A3125] text-white shadow-sm'
                    : 'text-[#5C4939] hover:bg-white/60'
                }`}
              >
                <span className="block text-[10px] sm:text-xs font-bold tracking-wide">
                  {cycle.label}
                </span>
                {cycle.savings && (
                  <span
                    className={`block text-[9px] font-semibold mt-0.5 ${
                      isActive ? 'text-[#F0C86E]' : 'text-[#2F7A4D]'
                    }`}
                  >
                    {cycle.savings}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 rounded-2xl bg-white border border-[#DDD1C0] p-1.5 lg:w-[320px] shadow-sm">
          <input
            type="text"
            value={coupon}
            onChange={(e) => {
              setCoupon(e.target.value);
              if (couponFeedback) setCouponFeedback(null);
            }}
            placeholder="Inserir Voucher ou Cupom..."
            className="flex-1 min-w-0 bg-transparent px-3 py-1.5 text-xs sm:text-sm text-[#2A2119] placeholder:text-[#9A8B7A] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleApplyCoupon}
            className="rounded-xl bg-[#4A3125] hover:bg-[#3A251B] text-white text-[11px] font-bold uppercase tracking-wider px-4 py-2 transition-colors cursor-pointer shrink-0"
          >
            Aplicar
          </button>
        </div>
      </div>

      {couponFeedback && (
        <p className="text-xs text-[#8D621F] bg-[#FFF8EB] border border-[#E6D1A8] rounded-xl px-3.5 py-2">
          {couponFeedback}
        </p>
      )}

      {/* Grade de 3 Planos (Free / VIP / Premium) ocupando toda a tela no Desktop e empilhados no Mobile */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
        {/* FREE */}
        <div className="rounded-3xl bg-[#FFFCF7] border border-[#DFD4C4] p-5 flex flex-col justify-between shadow-sm">
          <div className="space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-[#EDE4D7]">
              <div className="w-10 h-10 rounded-xl bg-[#F3ECE0] text-[#7D6650] flex items-center justify-center shrink-0">
                <BookOpen size={19} strokeWidth={1.7} />
              </div>
              <div>
                <h3 className="serif text-xl font-bold text-[#2A2119] leading-tight">Free</h3>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#8C7A68]">
                  3 Análises / Dia
                </p>
              </div>
            </div>

            <p className="serif text-2xl font-bold text-[#2A2119]">Grátis</p>

            <ul className="space-y-2.5 text-xs sm:text-[13px] text-[#4A3D31]">
              {[
                'Filmes e Séries com IA',
                'Livros e Autores',
                'Músicas e Letras',
                'Acesso ao resumo e essência',
                'Histórico recente no dispositivo',
              ].map((feat) => (
                <li key={feat} className="flex items-center gap-2">
                  <Check size={14} className="text-[#9E650F] shrink-0" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-5">
            <div className="w-full py-2.5 rounded-xl bg-[#EFE8DC] text-[#7A6B5C] text-center text-xs font-bold uppercase tracking-wider">
              {userPlan === 'free' ? 'Plano Atual' : 'Incluído'}
            </div>
          </div>
        </div>

        {/* PLANO VIP */}
        <div
          onClick={() => setSelectedTier('vip')}
          className={`relative rounded-3xl bg-[#FFFCF7] border p-5 flex flex-col justify-between shadow-sm transition-all cursor-pointer ${
            selectedTier === 'vip'
              ? 'border-[#4A3125] ring-2 ring-[#4A3125]/20'
              : 'border-[#DFD4C4] hover:border-[#BFA98E]'
          }`}
        >
          <span className="absolute -top-3 right-5 rounded-full bg-[#4A3125] text-white text-[10px] font-bold uppercase tracking-wider px-3 py-1 shadow">
            Popular
          </span>

          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EDE4D7]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F3ECE0] text-[#4A3125] flex items-center justify-center shrink-0">
                  <Crown size={19} strokeWidth={1.7} />
                </div>
                <div>
                  <h3 className="serif text-xl font-bold text-[#2A2119] leading-tight">Plano VIP</h3>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#8C7A68]">
                    Tudo do Grátis +
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="serif text-2xl font-bold text-[#2A2119] leading-none">
                  {activeCycle.vipPrice}
                </p>
                <p className="text-[11px] text-[#7A6B5C] mt-0.5">{activeCycle.vipSuffix}</p>
              </div>
            </div>

            <ul className="space-y-2.5 text-xs sm:text-[13px] text-[#4A3D31]">
              <li className="flex items-center gap-2">
                <Sparkles size={14} className="text-[#9E650F] shrink-0" />
                <span>Análises profundas ampliadas</span>
              </li>
              <li className="flex items-center gap-2">
                <BookOpen size={14} className="text-[#9E650F] shrink-0" />
                <span>Dashboard Editorial Completo</span>
              </li>
              <li className="flex items-center gap-2">
                <Check size={14} className="text-[#9E650F] shrink-0" />
                <span>Caderno de notas sincronizado</span>
              </li>
              <li className="flex items-center gap-2">
                <Headphones size={14} className="text-[#9E650F] shrink-0" />
                <span>Suporte prioritário</span>
              </li>
            </ul>
          </div>

          <div className="pt-5">
            <button
              type="button"
              disabled={isProcessing}
              onClick={(e) => {
                e.stopPropagation();
                handleChooseAndSubscribe('vip');
              }}
              className="w-full py-3 rounded-xl bg-[#4A3125] hover:bg-[#3A251B] text-white text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isProcessing && selectedTier === 'vip' ? 'PROCESSANDO...' : activeCycle.ctaLabel}
            </button>
          </div>
        </div>

        {/* PLANO PREMIUM */}
        <div
          onClick={() => setSelectedTier('premium')}
          className={`relative rounded-3xl bg-[#FFFDF8] border-2 p-5 flex flex-col justify-between shadow-md transition-all cursor-pointer ${
            selectedTier === 'premium'
              ? 'border-[#C8921E] ring-2 ring-[#C8921E]/25'
              : 'border-[#D9B157]'
          }`}
        >
          <span className="absolute -top-3 right-5 rounded-full bg-gradient-to-r from-[#C8921E] to-[#E0AC34] text-[#23170A] text-[10px] font-extrabold uppercase tracking-wider px-3 py-1 shadow">
            ⚡ Recomendado
          </span>

          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EDE4D7]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#C8921E] text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Zap size={19} strokeWidth={2} />
                </div>
                <div>
                  <h3 className="serif text-xl font-bold text-[#2A2119] leading-tight">
                    Plano Premium
                  </h3>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#9E650F]">
                    Tudo do VIP +
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="serif text-2xl font-bold text-[#2A2119] leading-none">
                  {activeCycle.premiumPrice}
                </p>
                <p className="text-[11px] text-[#7A6B5C] mt-0.5">{activeCycle.premiumSuffix}</p>
              </div>
            </div>

            <ul className="space-y-2.5 text-xs sm:text-[13px] text-[#4A3D31]">
              <li className="flex items-center gap-2">
                <Zap size={14} className="text-[#C8921E] shrink-0" />
                <span><strong>Análises ilimitadas</strong> (Filmes, Livros e Músicas)</span>
              </li>
              <li className="flex items-center gap-2">
                <Crown size={14} className="text-[#C8921E] shrink-0" />
                <span><strong>10 Grandes Pensadores</strong> em todas as obras</span>
              </li>
              <li className="flex items-center gap-2">
                <FileDown size={14} className="text-[#C8921E] shrink-0" />
                <span>Exportação direta em <strong>PDF Editorial</strong></span>
              </li>
              <li className="flex items-center gap-2">
                <Shield size={14} className="text-[#C8921E] shrink-0" />
                <span>Sincronização Android + Desktop & Suporte VIP</span>
              </li>
            </ul>
          </div>

          <div className="pt-5">
            {userPlan === 'premium' ? (
              <div className="w-full py-3 rounded-xl bg-[#E9E0D2] text-[#7A6B5C] text-center text-xs font-bold uppercase tracking-wider">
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
        </div>
      </div>

      {/* Faixa inferior de segurança + suporte */}
      <div className="rounded-2xl bg-[#F7F1E6] border border-[#DFD4C4] px-4 py-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Shield size={26} strokeWidth={1.6} className="text-[#9E650F] shrink-0" />
          <div>
            <p className="text-sm font-bold text-[#2A2119]">
              Pagamento 100% seguro e flexível
            </p>
            <p className="text-xs text-[#6A5C4D]">
              Cancele quando quiser, sem taxas ocultas. Google Play Billing no Android e Mercado Pago na Web.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenSupport}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C4939] hover:text-[#9E650F] transition-colors shrink-0 cursor-pointer"
        >
          <MessageSquare size={14} />
          <span>Suporte (fertaisetech@gmail.com)</span>
        </button>
      </div>

      {purchaseState === 'success' && (
        <p className="rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-800 p-3 text-sm">
          Assinatura confirmada! Bem-vindo ao Decifra Da Vinci Premium.
        </p>
      )}
      {purchaseState === 'error' && (
        <div className="rounded-xl bg-red-100 border border-red-300 text-red-800 p-3 space-y-1.5 text-sm">
          <p>{purchaseError}</p>
          <button type="button" onClick={onSubscribe} className="text-xs font-semibold underline cursor-pointer">
            Tentar novamente
          </button>
        </div>
      )}
    </div>
  );
};
