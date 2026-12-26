import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart2,
  Bell,
  BookOpen,
  Camera,
  ChevronRight,
  CircleHelp,
  Clock3,
  Compass,
  Eye,
  EyeOff,
  Film,
  Globe,
  Headphones,
  Heart,
  House,
  Info,
  Landmark,
  Languages,
  Moon,
  Music,
  Music2,
  PanelLeftClose,
  PanelLeftOpen,
  PlayCircle,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  User,
  Users
} from 'lucide-react';
import { AnalysisMode, ContentType, interpretMovie, interpretThinkers } from './geminiService';
import { MovieAnalysis } from './types';
import { runUnifiedSearch } from './src/core/search-engine';
import { UnifiedSearchResult } from './src/core/types';
import { useBackLayer } from './src/core/navigation-history';
import {
  safeLocalGet,
  safeLocalSet,
  safeSessionGet,
  safeSessionRemove,
  safeSessionSet,
} from './src/core/safe-storage';
import { LoginModal } from './src/components/LoginModal';
import { StoreView } from './src/components/StoreView';
import {
  checkUserPlan,
  deleteUserAccount,
  logoutUser,
  startMercadoPagoCheckout,
  subscribeToAuthState,
} from './src/services/authAndBilling';
import {
  confirmPlayPurchase,
  getPlayBillingService,
  isRunningInTwa,
  startPlayStorePurchase,
} from './src/services/playBilling';
import {
  loadUserProgressFromCloud,
  saveUserProgressToCloud,
} from './src/services/userSync';
import {
  loadAndSyncUserProfile,
  formatWhatsappInput,
  type UserProfileData,
} from './src/services/userProfile';
import { isAdminEmail } from './src/services/adminService';
import {
  fetchArtistTopTracks,
  isYoutubeUrl,
  recordAndRecognizeAudio,
  resolveYoutubeTitle,
  type ArtistTrackItem,
} from './src/services/mediaExtras';
import { CompleteProfileModal } from './src/components/CompleteProfileModal';
import { MovieAdvisorPanel, type AdvisorSubMode } from './src/components/MovieAdvisorPanel';
import { OfflineLibrarySection } from './src/components/OfflineLibrarySection';
import {
  computeOverallRating,
  listOfflineAnalyses,
  removeOfflineAnalysis,
  saveOfflineAnalysis,
  type OfflineAnalysisEntry,
} from './src/core/offline-library';
function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    try {
      const mod = await factory();
      safeSessionRemove('decifra_chunk_reloaded');
      return mod;
    } catch (err) {
      if (typeof window !== 'undefined' && !safeSessionGet('decifra_chunk_reloaded')) {
        safeSessionSet('decifra_chunk_reloaded', '1');
        window.location.reload();
      }
      throw err;
    }
  });
}

const DecifraResultScreen = lazyWithRetry(() => import('./src/components/DecifraResultScreen'));
const AdminDashboardModal = lazyWithRetry(() =>
  import('./src/components/AdminDashboardModal').then((m) => ({ default: m.AdminDashboardModal }))
);

type AppTab = 'home' | 'movies_series' | 'books' | 'music' | 'store' | 'settings';
type UserPlan = 'free' | 'pro' | 'premium';
type ThemeMode = 'light' | 'dark';
type SuggestionKind = 'history' | 'search';
type PurchaseState = 'idle' | 'selectingPlan' | 'processingPayment' | 'success' | 'error' | 'restored';

type MusicSearchType = 'track' | 'artist';
type MusicMainFocus = 'lyrics' | 'context' | 'emotion';
type MusicAnalysisTypeOption =
  | "Significado da letra e mensagem central"
  | "Simbologia e referências"
  | "Emoção principal e sentimento"
  | "Contexto da canção"
  | "Interpretação geral";
type MusicFocusChipOption = "Simbologia" | "Refrão" | "Sentimento" | "Referências";
type MoviesResponseStyle = 'resumido' | 'reflexivo' | 'profundo';
type MoviesSearchType = 'movie' | 'series';
type MoviesAnalysisTypeOption =
  | "Final explicado, símbolos e mensagem central"
  | "Personagens e arco narrativo"
  | "Simbolismos e temas ocultos"
  | "Contexto, mensagem e crítica"
  | "Interpretação geral da obra";
type MoviesFocusChipOption = "Personagens" | "Temas" | "Contexto" | "Arco final";
type BooksSearchType = 'book' | 'author';
type BooksAnalysisTypeOption =
  | "Tema central, personagens e simbolismos"
  | "Contexto histórico e mensagem"
  | "Camadas do texto e subtexto"
  | "Personagens e conflitos"
  | "Leitura geral da obra";
type BooksDepthMode = 'quick' | 'deep';
type BooksFocusChipOption = "Resumo" | "Personagens" | "Contexto" | "Citações";

type PlanId = 'monthly' | 'quarterly' | 'semiannual' | 'annual';
type BillingCycle = '/mês' | '/3 meses' | '/6 meses' | '/ano';

interface SearchSuggestionItem {
  id: string;
  title: string;
  subtitle: string;
  poster?: string;
  kind: SuggestionKind;
}

interface Plan {
  planId: PlanId;
  title: string;
  price: string;
  cycle: BillingCycle;
  billingCycle: 'monthly' | 'quarterly' | 'semiannual' | 'annual';
  bestValue?: boolean;
}

const BRAND_LOGO_URL = "/logo.png";
const ASSET_BASE = "/decifra-assets";
const HOME_HERO_BANNER_URL = `${ASSET_BASE}/home-hero.png`;
const HOME_DISCOVERY_FINAL_URL = `${ASSET_BASE}/home-final.png`;
const HOME_DISCOVERY_CAMADAS_URL = `${ASSET_BASE}/home-camadas.png`;
const HOME_DISCOVERY_MENSAGEM_URL = `${ASSET_BASE}/home-mensagem.png`;
const MOVIES_HERO_URL = `${ASSET_BASE}/movies-hero.png?v=dv3`;
const BOOKS_HERO_URL = `${ASSET_BASE}/books-hero.png?v=dv3`;
const MUSIC_HERO_URL = `${ASSET_BASE}/music-hero.png?v=dv3`;
const STORE_HERO_URL = `${ASSET_BASE}/store-hero.png`;
const SETTINGS_HERO_URL = `${ASSET_BASE}/books-hero.png?v=dv3`;
const MOVIES_SUGGESTION_FINAL_URL = `${ASSET_BASE}/movie-final-card.png`;
const MOVIES_SUGGESTION_SIMBOLOS_URL = `${ASSET_BASE}/movie-simbolismos-card.png`;
const MOVIES_SUGGESTION_ARCO_URL = `${ASSET_BASE}/movie-arco-card.png`;
const BOOKS_CARD_TEMA_URL = `${ASSET_BASE}/book-tema-card.png`;
const BOOKS_CARD_PERSONAGENS_URL = `${ASSET_BASE}/book-personagens-card.png`;
const BOOKS_CARD_CAMADAS_URL = `${ASSET_BASE}/book-camadas-card.png`;
const MUSIC_CARD_MENSAGEM_URL = `${ASSET_BASE}/music-mensagem-card.png`;
const MUSIC_CARD_SENTIMENTO_URL = `${ASSET_BASE}/music-sentimento-card.png`;
const MUSIC_CARD_CONTEXTO_URL = `${ASSET_BASE}/music-contexto-card.png`;
const PREMIUM_AVATAR_URL = `${ASSET_BASE}/premium-avatar.png`;
const APP_VERSION = '1.0.0';
const BOTTOM_NAV_HEIGHT = 66;

const MUSIC_ANALYSIS_TYPES: MusicAnalysisTypeOption[] = [
  "Significado da letra e mensagem central",
  "Simbologia e referências",
  "Emoção principal e sentimento",
  "Contexto da canção",
  "Interpretação geral",
];
const MOVIES_ANALYSIS_TYPES: MoviesAnalysisTypeOption[] = [
  "Final explicado, símbolos e mensagem central",
  "Personagens e arco narrativo",
  "Simbolismos e temas ocultos",
  "Contexto, mensagem e crítica",
  "Interpretação geral da obra",
];
const BOOKS_ANALYSIS_TYPES: BooksAnalysisTypeOption[] = [
  "Tema central, personagens e simbolismos",
  "Contexto histórico e mensagem",
  "Camadas do texto e subtexto",
  "Personagens e conflitos",
  "Leitura geral da obra",
];

const QUICK_SUGGESTIONS = {
  movies: {
    movie: ['Matrix', 'Interestelar', 'O Poderoso Chefão'],
    series: ['Dark', 'Breaking Bad', 'Lost'],
  },
  books: {
    book: ['1984', 'Dom Casmurro', 'O Hobbit'],
    author: ['Machado de Assis', 'Tolkien', 'George Orwell'],
  },
  music: {
    track: ['Bohemian Rhapsody', 'Imagine', 'Trem Bala'],
    artist: ['Queen', 'Djavan', 'Adele'],
  },
};

const PLANS: Plan[] = [
  { planId: 'monthly', title: 'Mensal', price: 'R$ 14,90', cycle: '/mês', billingCycle: 'monthly' },
  { planId: 'quarterly', title: 'Trimestral', price: 'R$ 37,90', cycle: '/3 meses', billingCycle: 'quarterly' },
  { planId: 'semiannual', title: 'Semestral', price: 'R$ 59,90', cycle: '/6 meses', billingCycle: 'semiannual' },
  { planId: 'annual', title: 'Anual', price: 'R$ 97,90', cycle: '/ano', billingCycle: 'annual', bestValue: true },
];

const HeaderBlock: React.FC<{ title: string; subtitle: string; image?: string; tall?: boolean }> = ({ title, subtitle, image, tall }) => (
  <section className={`relative rounded-[1.5rem] overflow-hidden border border-[#C1A477]/35 shadow-[0_12px_30px_rgba(0,0,0,0.34)] bg-[#181511] ${tall ? 'h-[132px] sm:h-[144px]' : 'h-[126px] sm:h-[138px]'}`}>
    {image && (
      <img src={image} alt={`${title} Decifra Da Vinci`} className="absolute inset-0 w-full h-full object-cover object-center" />
    )}
    <div className="absolute inset-0 bg-gradient-to-r from-[#181511]/95 via-[#181511]/75 to-[#181511]/20" />
    <div className="relative z-10 flex items-center gap-3.5 h-full px-4 sm:px-5">
      <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden border-2 border-[#C1A477] shadow-[0_6px_18px_rgba(0,0,0,0.5)] shrink-0 bg-[#181511]">
        <img src="/brand/logo-circular-512.png" alt="Decifra Da Vinci" className="w-full h-full object-cover" />
      </div>
      <div className="min-w-0">
        <span className="inline-block text-[10px] font-bold uppercase tracking-[0.18em] text-[#C1A477] leading-none">
          DECIFRA DA VINCI
        </span>
        <h2 className="text-[#E5D6BA] text-2xl sm:text-[1.8rem] leading-tight font-bold serif truncate">
          {title}
        </h2>
        <p className="text-[#E5D6BA]/85 text-xs sm:text-sm mt-0.5 leading-snug line-clamp-2 editorial italic">
          {subtitle}
        </p>
      </div>
    </div>
  </section>
);

const MoviesHeroBanner: React.FC = () => (
  <HeaderBlock
    title="Filmes e Séries"
    subtitle="Desvende finais, símbolos e camadas ocultas"
    image={MOVIES_HERO_URL}
    tall
  />
);

const SegmentedToggle: React.FC<{ options: { id: string; label: string }[]; value: string; onChange: (value: string) => void }> = ({ options, value, onChange }) => (
  <div className="grid gap-1.5 p-1.5 rounded-2xl bg-[#ECE9E4] border border-[#D9D1C6]" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
    {options.map((item) => (
      <button key={item.id} onClick={() => onChange(item.id)} className={`h-9 rounded-xl text-xs font-semibold tracking-wide transition-all flex items-center justify-center ${value === item.id ? 'bg-white border border-[#CFA14F] text-[#8D621F]' : 'text-[#9C9488]'}`}>
        {item.label}
      </button>
    ))}
  </div>
);

const SuggestionsSection: React.FC<{ onSelect: (id: string) => void; onViewAll: () => void }> = ({ onSelect, onViewAll }) => {
  const cards = [
    {
      id: 'final_explicado',
      title: 'FINAL EXPLICADO',
      image: MOVIES_SUGGESTION_FINAL_URL,
    },
    {
      id: 'simbolismos',
      title: 'SIMBOLISMOS',
      image: MOVIES_SUGGESTION_SIMBOLOS_URL,
    },
    {
      id: 'arco_personagens',
      title: 'ARCO DOS PERSONAGENS',
      image: MOVIES_SUGGESTION_ARCO_URL,
    },
  ];

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-[1.45rem] serif text-[var(--dv-text)] leading-none">Sugestões de hoje</h3>
        <button onClick={onViewAll} className="text-[var(--dv-primary)] text-sm serif cursor-pointer">Ver todas ›</button>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {cards.map((card) => (
          <button
            key={card.id}
            onClick={() => onSelect(card.id)}
            className="relative w-full aspect-[1.12] rounded-2xl overflow-hidden shadow-[0_8px_18px_rgba(25,18,11,0.18)] text-left"
          >
            <img src={card.image} alt={card.title} className="absolute inset-0 w-full h-full object-cover" />
            <div className="absolute top-2 right-2 text-white/95">
              <PlayCircle size={18} strokeWidth={1.5} />
            </div>
          </button>
        ))}
      </div>
    </section>
  );
};

const HomeHeroBanner: React.FC<{ onOpenSettings: () => void; onExplore?: () => void; forceMobile?: boolean }> = ({ onOpenSettings, onExplore, forceMobile }) => (
  <section className={`relative h-full rounded-[1.35rem] md:rounded-[1.6rem] overflow-hidden border border-[var(--dv-border)] bg-[var(--dv-surface)] shadow-[0_10px_28px_rgba(0,0,0,0.22)] ${forceMobile ? 'p-3' : 'p-3 md:p-6 md:min-h-[175px]'} flex items-center gap-3 md:gap-5 dv-parchment-texture`}>
    {!forceMobile && (
      <img
        src={BOOKS_HERO_URL}
        alt=""
        aria-hidden="true"
        className="hidden md:block absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
      />
    )}
    {!forceMobile && (
      <div className="hidden md:block absolute inset-0 bg-gradient-to-r from-[#181511]/95 via-[#181511]/80 to-transparent pointer-events-none" />
    )}
    <div className={`relative z-10 ${forceMobile ? 'w-[70px] h-[70px]' : 'w-[70px] h-[70px] md:w-24 md:h-24'} rounded-full overflow-hidden border-2 border-[var(--dv-primary)] shadow-[0_6px_18px_rgba(0,0,0,0.35)] shrink-0 bg-[var(--dv-icon-bg)]`}>
      <img src="/brand/logo-circular-512.png" alt="Decifra Da Vinci" className="w-full h-full object-cover" />
    </div>
    <div className="relative z-10 min-w-0 flex-1 pr-7">
      <span className="inline-block px-2 py-0.5 rounded-full bg-[#642D2D] text-[#E5D6BA] text-[9px] md:text-[10px] font-bold uppercase tracking-[0.14em] mb-0.5 md:mb-1.5">
        Biblioteca Secreta
      </span>
      <h1 className={`serif ${forceMobile ? 'text-[1.1rem]' : 'text-[1.1rem] md:text-[1.85rem]'} font-bold tracking-[0.06em] ${forceMobile ? 'text-[var(--dv-text)]' : 'text-[var(--dv-text)] md:text-[#E5D6BA]'} leading-tight`}>
        DECIFRA DA VINCI
      </h1>
      <p className={`editorial italic ${forceMobile ? 'text-[11px]' : 'text-[11px] md:text-sm'} text-[var(--dv-primary)] mt-0.5`}>
        Toda obra esconde um segredo.
      </p>
      <p className={`text-[10px] md:text-xs ${forceMobile ? 'text-[var(--dv-text-muted)]' : 'text-[var(--dv-text-muted)] md:text-[#E5D6BA]/80'} mt-0.5`}>
        Filmes • Séries • Livros • Música
      </p>
      {!forceMobile && onExplore && (
        <button
          type="button"
          onClick={onExplore}
          className="hidden md:inline-flex mt-3 items-center gap-2 rounded-xl bg-[#C1A477] hover:bg-[#D4B88A] text-[#181511] px-4 py-2 text-xs font-extrabold uppercase tracking-wider shadow-md transition-colors cursor-pointer"
        >
          <Sparkles size={14} />
          Decifrar uma Obra
        </button>
      )}
    </div>
    <button
      onClick={onOpenSettings}
      className={`absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-[var(--dv-icon-bg)] border border-[var(--dv-border)] text-[var(--dv-primary)] flex items-center justify-center hover:bg-[#642D2D] hover:text-[#E5D6BA] transition-colors ${forceMobile ? '' : 'md:hidden'}`}
      aria-label="Abrir configurações"
    >
      <Settings size={15} strokeWidth={1.8} />
    </button>
  </section>
);

const HomeStatusCard: React.FC<{ progress: number; onStatistics: () => void; onHistory: () => void; forceMobile?: boolean }> = ({ progress, onStatistics, onHistory, forceMobile }) => (
  <section className={`h-full rounded-[1.35rem] md:rounded-[1.5rem] bg-[var(--dv-surface)] border border-[var(--dv-border)] shadow-[0_8px_22px_rgba(0,0,0,0.16)] ${forceMobile ? 'px-4 py-3 flex flex-col justify-between gap-2' : 'px-4 py-3 flex flex-col justify-between gap-2 md:flex-row md:px-6 md:py-4 md:items-center md:justify-between md:gap-6'}`}>
    <div className={forceMobile ? '' : 'md:w-64 md:shrink-0'}>
      <p className="text-[var(--dv-text-muted)] text-[0.65rem] uppercase tracking-[0.18em] font-bold">STATUS DE EXPLORAÇÃO</p>
      <div className={`flex items-end justify-between gap-2 ${forceMobile ? '' : 'md:block'}`}>
        <p className="text-[1.05rem] md:text-[1.2rem] leading-tight serif text-[var(--dv-text)]">Seu progresso de descobertas</p>
        <p className={`text-[1.4rem] leading-none serif text-[var(--dv-primary)] ${forceMobile ? '' : 'md:hidden'}`}>{progress}%</p>
      </div>
    </div>

    <div className={forceMobile ? '' : 'md:flex-1 md:space-y-1.5'}>
      {!forceMobile && (
        <div className="hidden md:flex items-center justify-between text-xs">
          <span className="text-[var(--dv-text-muted)] uppercase tracking-wider font-semibold">Progresso Geral</span>
          <span className="serif text-lg font-bold text-[var(--dv-primary)]">{progress}%</span>
        </div>
      )}
      <div className="h-1.5 md:h-2 rounded-full bg-[var(--dv-icon-bg)] border border-[var(--dv-border)] overflow-hidden">
        <div className="h-full bg-gradient-to-r from-[#642D2D] to-[#C1A477] transition-all duration-300" style={{ width: `${Math.max(0, Math.min(100, progress))}%` }} />
      </div>
    </div>

    <div className={`grid grid-cols-2 border-t border-[var(--dv-border)] pt-1.5 ${forceMobile ? '' : 'md:border-t-0 md:border-l md:pt-0 md:pl-5 md:flex md:items-center md:gap-3 md:shrink-0'}`}>
      <button onClick={onStatistics} className="text-[var(--dv-text-muted)] hover:text-[var(--dv-text)] text-[0.72rem] font-bold flex items-center justify-center gap-1.5 border-r border-[var(--dv-border)] md:border-r-0 md:px-3 md:py-1.5 md:rounded-xl md:bg-[var(--dv-icon-bg)] py-0.5 cursor-pointer">
        <BarChart2 size={13} strokeWidth={1.5} />
        ESTATÍSTICAS
      </button>
      <button onClick={onHistory} className="text-[var(--dv-text-muted)] hover:text-[var(--dv-text)] text-[0.72rem] font-bold flex items-center justify-center gap-1.5 md:px-3 md:py-1.5 md:rounded-xl md:bg-[var(--dv-icon-bg)] py-0.5 cursor-pointer">
        <Clock3 size={13} strokeWidth={1.5} />
        HISTÓRICO <span className="opacity-80">›</span>
      </button>
    </div>
  </section>
);

const QuickSuggestionsRow: React.FC<{ items: string[]; onSelect: (value: string) => void }> = ({ items, onSelect }) => (
  <div className="flex items-center gap-2 overflow-x-auto px-1 mt-0.5 mb-0.5" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
    {items.map((item) => (
      <button
        key={item}
        type="button"
        onClick={() => onSelect(item)}
        className="text-[13px] leading-none whitespace-nowrap rounded-full bg-transparent border-0 px-2.5 py-1 font-semibold text-[#0B2545] shadow-[0_0_0_1px_rgba(11,37,69,0.16),0_3px_8px_rgba(11,37,69,0.14)] hover:text-[#081A33] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B2545]/50 focus-visible:ring-offset-1"
      >
        {item}
      </button>
    ))}
  </div>
);

const SearchInput: React.FC<{
  value: string;
  placeholder: string;
  loading: boolean;
  showSuggestions: boolean;
  suggestions: SearchSuggestionItem[];
  showCameraButton?: boolean;
  mediaKind?: 'movie' | 'book' | 'music';
  examples?: string[];
  onChange: (value: string) => void;
  onFocus: () => void;
  onBlur: () => void;
  onSubmit: () => void;
  onSelectSuggestion: (value: string, poster?: string | null) => void;
}> = ({ value, placeholder, loading, showSuggestions, suggestions, showCameraButton = false, mediaKind = 'music', examples, onChange, onFocus, onBlur, onSubmit, onSelectSuggestion }) => {
  const uploadInputRef = React.useRef<HTMLInputElement>(null);
  const cameraInputRef = React.useRef<HTMLInputElement>(null);
  const [imagePreview, setImagePreview] = React.useState<string | null>(null);
  const previewUrlRef = React.useRef<string | null>(null);
  const revokePreviewUrl = React.useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      revokePreviewUrl();
      const url = URL.createObjectURL(e.target.files[0]);
      previewUrlRef.current = url;
      setImagePreview(url);
    }
  };

  const handleClearImage = () => {
    revokePreviewUrl();
    setImagePreview(null);
    if (uploadInputRef.current) uploadInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  React.useEffect(() => () => {
    revokePreviewUrl();
  }, [revokePreviewUrl]);

  return (
  <div className="relative">
    {examples && examples.length > 0 && (
      <div className="flex gap-4 mb-2 overflow-x-auto pb-1 px-1" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
        {examples.map(ex => (
          <button
            key={ex}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => { onChange(ex); setTimeout(() => onSubmit(), 50); }}
            className="text-[13px] font-bold text-[#1e3a8a] whitespace-nowrap hover:opacity-70 transition-opacity"
          >
            {ex}
          </button>
        ))}
      </div>
    )}
    <div className="relative flex items-center w-full">
      <Search size={16} strokeWidth={1.7} className="absolute left-3 text-[#A59684] pointer-events-none" />
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onFocus={onFocus}
        onBlur={onBlur}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            onBlur();
            onSubmit();
          } else if (e.key === 'Escape') {
            onBlur();
          }
        }}
        className="w-full pl-9 pr-28 h-10 rounded-xl bg-white border border-[#DED7CB] text-[#3E3228] placeholder:text-[#A89D8E] outline-none text-sm"
      />
      <div className="absolute right-2 flex items-center gap-1.5">
        {value && (
          <button
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onChange('')}
            className="w-6 h-6 rounded-full text-[#A89D8E] text-sm font-bold hover:bg-[#F2EEE8] transition-colors"
            aria-label="Limpar campo"
          >
            ×
          </button>
        )}
        {showCameraButton && (
          <div className="flex items-center gap-1 ml-1 pr-1">
            <button
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => cameraInputRef.current?.click()}
              className="w-7 h-7 rounded-lg border border-[#D8CFBF] text-[#8D621F] flex items-center justify-center bg-[#FBF8F3]"
              aria-label="Capturar imagem"
            >
              <Camera size={14} strokeWidth={1.8} />
            </button>
            <button
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => uploadInputRef.current?.click()}
              className="w-7 h-7 rounded-lg border border-[#D8CFBF] text-[#8D621F] flex items-center justify-center bg-[#FBF8F3]"
              aria-label="Upload imagem"
            >
              <Plus size={16} strokeWidth={2} />
            </button>
          </div>
        )}
        {loading && <div className="w-4 h-4 border-2 border-[#CFA14F] border-t-transparent rounded-full animate-spin" />}
      </div>
    </div>
    {showSuggestions && suggestions.length > 0 && (
      <div className="absolute left-0 right-0 top-full mt-2 rounded-2xl border border-[#DED7CB] bg-white shadow-2xl overflow-hidden z-20">
        <div className="flex items-center justify-between px-3 py-1.5 bg-[#FAF7F2] border-b border-[#F0EAE0] text-[11px] text-[#7C6F61]">
          <span>Sugestões encontradas</span>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onBlur}
            className="font-semibold text-[#8D621F] hover:underline"
          >
            Fechar
          </button>
        </div>
        <div className="max-h-60 overflow-y-auto">
          {suggestions.map((item) => (
            <button key={item.id} onMouseDown={(e) => e.preventDefault()} onClick={() => onSelectSuggestion(item.title, item.poster)} className="w-full flex items-center gap-3 p-3 border-b border-[#F0EAE0] last:border-b-0 text-left hover:bg-[#FAF7F2] transition-colors">
              {item.poster ? (
                <img src={item.poster} alt={item.title} className="w-10 h-14 rounded-lg object-cover shrink-0" />
              ) : (
                <div className="w-10 h-14 rounded-lg bg-[#EFE7DB] flex items-center justify-center text-[#7C6F61] shrink-0">
                  {item.kind === 'history' ? (
                    <Clock3 size={14} strokeWidth={1.5} />
                  ) : mediaKind === 'book' ? (
                    <BookOpen size={14} strokeWidth={1.5} />
                  ) : mediaKind === 'movie' ? (
                    <Film size={14} strokeWidth={1.5} />
                  ) : (
                    <Music2 size={14} strokeWidth={1.5} />
                  )}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[#332A22] text-sm font-semibold leading-tight truncate">{item.title}</p>
                {item.subtitle && <p className="text-[#7C6F61] text-xs truncate mt-0.5">{item.subtitle}</p>}
              </div>
            </button>
          ))}
        </div>
      </div>
    )}

    <input type="file" accept="image/*" ref={uploadInputRef} onChange={handleFileChange} className="hidden" />
    <input type="file" accept="image/*" capture="environment" ref={cameraInputRef} onChange={handleFileChange} className="hidden" />

    {imagePreview && (
      <div className="flex items-center gap-3 p-2 mt-2 bg-white border border-[#DED7CB] rounded-2xl shadow-sm">
        <div className="relative w-10 h-10 rounded-xl overflow-hidden bg-gray-100 flex-shrink-0">
          <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
        </div>
        <div className="flex flex-col flex-grow overflow-hidden">
          <span className="text-xs font-bold text-[#3E3228] truncate">Imagem anexada</span>
        </div>
        <button onClick={handleClearImage} className="flex items-center justify-center w-8 h-8 rounded-full bg-red-50 text-red-500 hover:bg-red-100 transition-colors flex-shrink-0 mr-1">✕</button>
      </div>
    )}
  </div>
  );
};

const DropdownField: React.FC<{ label: string; value: string; isOpen: boolean; onToggle: () => void; options: string[]; onSelect: (value: string) => void }> = ({ label, value, isOpen, onToggle, options, onSelect }) => (
  <div className="relative">
    <label className="block text-[#3A2E24] text-sm font-semibold mb-1.5 leading-none">{label}</label>
    <button onClick={onToggle} className="w-full bg-white border border-[#D8D0C4] rounded-xl px-4 py-2.5 text-left text-[#3D3026] text-sm font-medium flex items-center justify-between">
      <span className="truncate pr-4">{value}</span>
      <span className={`transition-transform ${isOpen ? 'rotate-180' : ''}`}>⌄</span>
    </button>
    {isOpen && (
      <div className="absolute left-0 right-0 mt-2 bg-white border border-[#D8D0C4] rounded-2xl shadow-xl z-20 overflow-hidden">
        {options.map((option) => (
          <button key={option} onClick={() => onSelect(option)} className={`w-full px-4 py-3 text-left text-sm transition-colors ${value === option ? 'bg-[#F8F1E5] text-[#8D621F] font-semibold' : 'hover:bg-[#F8F5EF] text-[#524437]'}`}>{option}</button>
        ))}
      </div>
    )}
  </div>
);

const ChipsRow: React.FC<{ chips: string[]; value: string | null; onChange: (value: string | null) => void }> = ({ chips, value, onChange }) => (
  <div className="flex flex-wrap gap-2">
    {chips.map((chip) => (
      <button key={chip} onClick={() => onChange(value === chip ? null : chip)} className={`px-3 py-1.5 rounded-full border text-sm serif transition-all ${value === chip ? 'bg-[#F3E4CA] border-[#CFA14F] text-[#8D621F]' : 'bg-[#F4F0EA] border-[#D7D0C6] text-[#60554A]'}`}>{chip}</button>
    ))}
  </div>
);

const InterpretButton: React.FC<{ disabled: boolean; loading: boolean; onClick: () => void; label?: string }> = ({ disabled, loading, onClick, label = "INTERPRETAR AGORA" }) => (
  <button disabled={disabled} onClick={onClick} className="w-full h-11 rounded-2xl bg-gradient-to-r from-[#C99022] via-[#DCA63A] to-[#B87A17] text-[#181511] text-sm font-bold tracking-wide shadow-[0_10px_22px_rgba(179,123,22,0.32)] disabled:opacity-75 disabled:bg-none disabled:bg-[#4A4035] disabled:text-[#E5D6BA] disabled:cursor-not-allowed flex items-center justify-center gap-2">
    {loading ? "DECIFRANDO..." : <><Sparkles size={16} strokeWidth={2} />{label}</>}
  </button>
);

const DecipheringOverlay: React.FC<{ progress: number; message: string; theme: ThemeMode }> = ({ progress, message, theme }) => (
  <div className="absolute inset-0 z-[2000] flex flex-col items-center justify-center p-6 bg-black/40 backdrop-blur-md animate-in fade-in duration-300">
    <div className={`w-full max-w-[300px] p-6 rounded-[2rem] ${theme === 'dark' ? 'bg-[#2a241e]' : 'bg-[#f8f5f0]'} border border-amber-500/30 shadow-2xl flex flex-col items-center gap-6 text-center`}>
      <div className="relative w-24 h-24 flex items-center justify-center">
        <svg className="w-full h-full transform -rotate-90">
          <circle
            cx="48"
            cy="48"
            r="44"
            stroke="currentColor"
            strokeWidth="4"
            fill="transparent"
            className={theme === 'dark' ? 'text-zinc-800' : 'text-zinc-200'}
          />
          <circle
            cx="48"
            cy="48"
            r="44"
            stroke="#D5A54A"
            strokeWidth="4"
            fill="transparent"
            strokeDasharray={2 * Math.PI * 44}
            strokeDashoffset={2 * Math.PI * 44 * (1 - progress / 100)}
            strokeLinecap="round"
            className="transition-all duration-300 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center flex-col">
          <span className="text-2xl font-black serif text-[#D5A54A]">{progress}%</span>
        </div>
      </div>
      
      <div className="space-y-2">
        <h3 className="text-xl serif font-bold text-[#D5A54A] animate-pulse">DECIFRANDO</h3>
        <p className={`text-sm font-medium h-10 ${theme === 'dark' ? 'text-zinc-400' : 'text-zinc-600'}`}>{message}</p>
      </div>

      <div className="w-full h-1.5 bg-zinc-200 rounded-full overflow-hidden">
        <div 
          className="h-full bg-gradient-to-r from-[#C99022] to-[#DCA63A] transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  </div>
);

const CardsSection: React.FC<{ title: string; cards: { id: string; title: string; subtitle: string; image?: string; hideOverlay?: boolean }[]; onSelect: (id: string) => void }> = ({ title, cards, onSelect }) => (
  <section className="space-y-2">
    <h3 className="text-[1.45rem] sm:text-2xl serif text-[var(--dv-text)] leading-none">{title}</h3>
    <div className="grid grid-cols-3 gap-2.5">
      {cards.map((card) => (
        <button key={card.id} onClick={() => onSelect(card.id)} className="relative text-left rounded-2xl overflow-hidden bg-gradient-to-b from-[#3A2818] to-black border border-[#6A4A24]/60 shadow-xl min-h-[96px] aspect-[1.08] flex flex-col justify-end hover:-translate-y-0.5 transition-transform">
          {card.image && <img src={card.image} alt={card.title} className="absolute inset-0 w-full h-full object-cover" />}
          {!card.hideOverlay && (
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent p-2.5 pt-12">
              <p className="text-white text-[0.66rem] sm:text-xl leading-tight serif font-black text-center">{card.title}</p>
              {card.subtitle && <p className="text-[#E3D7C7] text-[0.55rem] sm:text-sm mt-1 leading-tight text-center">{card.subtitle}</p>}
            </div>
          )}
        </button>
      ))}
    </div>
  </section>
);

const StoreHeader = () => <HeaderBlock title="Loja" subtitle="Escolha o plano ideal para explorar mais" image={STORE_HERO_URL} tall />;
const SettingsHeader = () => <HeaderBlock title="Configurações" subtitle="Ajuste sua experiência de leitura e descoberta" image={SETTINGS_HERO_URL} tall />;

const PlanCard: React.FC<{ plan: Plan; selected: boolean; onSelect: () => void }> = ({ plan, selected, onSelect }) => (
  <div className={`rounded-2xl border px-2 py-2.5 bg-[#FFFCF7] shadow-[0_8px_18px_rgba(54,39,22,0.1)] relative ${selected || plan.bestValue ? 'border-amber-600 ring-1 ring-amber-400/45' : 'border-[#DED7CB]'}`}>
    {plan.bestValue && <div className="absolute -top-3 right-1 bg-amber-600 text-white text-[8px] px-2 py-1 rounded-full font-black">MELHOR VALOR</div>}
    <h4 className="text-[1.05rem] serif text-[#2A2119] text-center leading-none">{plan.title}</h4>
    <div className="mx-auto my-2 w-8 h-8 rounded-full bg-[#F2EBDD] flex items-center justify-center text-[#9B671A]">
      <Clock3 size={15} strokeWidth={1.7} />
    </div>
    <p className="text-center text-[1.06rem] serif mt-1 text-[#2A2119] leading-none">{plan.price}</p>
    <p className="text-center text-xs text-[#5C4E41]">{plan.cycle}</p>
    <div className="h-px bg-[#E8E0D3] my-2" />
    <ul className="space-y-1 text-[9px] text-[#463b31] leading-tight">
      <li>✓ Análises ilimitadas</li>
      <li>✓ Favoritos e histórico</li>
      <li>✓ Mais profundidade</li>
      <li>✓ Acesso premium</li>
    </ul>
    <button onClick={onSelect} className={`mt-3 w-full py-1.5 rounded-lg border font-black text-[9px] ${selected ? 'bg-gradient-to-b from-[#E6A82E] to-[#C47B00] text-white border-amber-600' : 'bg-white text-[#8D621F] border-amber-600'}`}>ESCOLHER</button>
  </div>
);

const PlansGrid: React.FC<{ selectedPlan: PlanId | null; onSelect: (planId: PlanId) => void }> = ({ selectedPlan, onSelect }) => (
  <section className="space-y-2">
    <h3 className="text-[1.55rem] serif text-[#2E241B] flex items-center gap-2"><Landmark size={18} className="text-[#9B671A]" />Planos disponíveis</h3>
    <div className="grid grid-cols-4 gap-2">
      {PLANS.map((plan) => <PlanCard key={plan.planId} plan={plan} selected={selectedPlan === plan.planId} onSelect={() => onSelect(plan.planId)} />)}
    </div>
  </section>
);

const BenefitsSection = () => (
  <section className="space-y-2">
    <h3 className="text-[1.35rem] serif text-[#2E241B]">Com qualquer plano, você tem:</h3>
    <div className="rounded-3xl bg-white border border-[#DED7CB] grid grid-cols-4 overflow-hidden">
      {[
        { icon: BarChart2, title: 'Análises ilimitadas', text: 'Interpretações sem limites.' },
        { icon: RotateCcw, title: 'Histórico completo', text: 'Acompanhe suas descobertas.' },
        { icon: Heart, title: 'Favoritos', text: 'Salve o que é importante.' },
        { icon: TrendingUp, title: 'Experiência premium', text: 'Recursos exclusivos e atualizações.' },
      ].map(({ icon: Icon, title, text }) => (
        <div key={title} className="p-2 border-r last:border-r-0 border-[#E8E0D3] text-center">
          <div className="mb-2 flex justify-center text-[#8A7763]">
            <span className="w-9 h-9 rounded-full bg-[#F2EBDD] flex items-center justify-center"><Icon size={17} strokeWidth={1.5} /></span>
          </div>
          <p className="text-[0.74rem] serif text-[#2A2119] leading-tight">{title}</p>
          <p className="text-[0.58rem] text-[#6E6256] leading-tight mt-1">{text}</p>
        </div>
      ))}
    </div>
  </section>
);

const SubscribeButton: React.FC<{ loading: boolean; onClick: () => void }> = ({ loading, onClick }) => (
  <button onClick={onClick} disabled={loading} className="px-3 py-2.5 rounded-xl bg-gradient-to-r from-[#C99022] to-[#B87A17] text-white font-black text-xs disabled:opacity-50 whitespace-nowrap">
    {loading ? 'PROCESSANDO...' : 'ASSINAR AGORA'}
  </button>
);

const SecurityFlexCard: React.FC<{ processing: boolean; onSubscribe: () => void }> = ({ processing, onSubscribe }) => (
  <section className="rounded-3xl bg-[#F7F1E6] border border-[#DED7CB] p-3 flex items-center justify-between gap-3">
    <Shield size={38} strokeWidth={1.4} className="text-[#9B671A] flex-shrink-0" />
    <div className="flex-1 min-w-0">
      <p className="text-[1.2rem] serif text-[#2A2119] leading-none">Segurança e flexibilidade</p>
      <p className="text-[#5F5449] text-xs leading-tight mt-1">Cancele quando quiser. Sem taxas ocultas.</p>
    </div>
    <SubscribeButton loading={processing} onClick={onSubscribe} />
  </section>
);

const ToggleSwitch: React.FC<{ checked: boolean; onChange: (value: boolean) => void }> = ({ checked, onChange }) => (
  <button onClick={() => onChange(!checked)} className={`w-16 h-9 rounded-full p-1 transition-colors ${checked ? 'bg-amber-600' : 'bg-zinc-300'}`}>
    <div className={`w-7 h-7 rounded-full bg-white transition-transform ${checked ? 'translate-x-7' : 'translate-x-0'}`} />
  </button>
);

const SettingsRow: React.FC<{
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  right?: React.ReactNode;
  onClick?: () => void;
}> = ({ icon, title, subtitle, right, onClick }) => (
  <div
    role={onClick ? 'button' : undefined}
    tabIndex={onClick ? 0 : undefined}
    onClick={onClick}
    onKeyDown={(e) => {
      if (onClick && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        onClick();
      }
    }}
    className={`w-full text-left flex items-center justify-between gap-3 py-2.5 border-b border-[#E8E0D3] last:border-b-0 ${onClick ? 'cursor-pointer' : ''}`}
  >
    <div className="flex items-center gap-3">
      <div className="w-8 h-8 rounded-full bg-[#EFE7DB] flex items-center justify-center">{icon}</div>
      <div>
        <p className="text-[1.28rem] sm:text-2xl serif text-[#2A2119] leading-none">{title}</p>
        <p className="text-[#6A5E52] text-xs">{subtitle}</p>
      </div>
    </div>
    {right ?? <ChevronRight size={18} strokeWidth={1.5} className="text-[#9D8D7A]" />}
  </div>
);

const PremiumAccountCard: React.FC<{ userPlan: UserPlan; onClick: () => void }> = ({ userPlan, onClick }) => (
  <button onClick={onClick} className="w-[calc(100%-16px)] mx-auto -mt-12 relative z-10 rounded-3xl bg-[#FFF9EF] border border-[#DED7CB] p-3 flex items-center justify-between shadow-[0_12px_28px_rgba(50,33,18,0.12)]">
    <div className="flex items-center gap-3">
      <div className="w-12 h-12 rounded-full overflow-hidden border border-amber-500/40">
        <img src={PREMIUM_AVATAR_URL} alt="Conta" className="w-full h-full object-cover" />
      </div>
      <div>
        <p className="text-[1.45rem] serif text-[#2A2119] leading-none">{userPlan === 'free' ? 'Conta Free' : 'Conta Premium'}</p>
        <p className="text-[#6A5E52] text-sm">Gerencie sua conta e preferências</p>
      </div>
    </div>
    <span className="text-2xl text-[#9D8D7A]">›</span>
  </button>
);

const SupportCard: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button onClick={onClick} className="w-full rounded-3xl bg-white border border-[#DED7CB] p-3 flex items-center justify-between">
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 rounded-full bg-[#EFE7DB] flex items-center justify-center text-[#8A7763]">
        <Headphones size={16} strokeWidth={1.5} />
      </div>
      <div>
        <p className="text-[1.3rem] sm:text-2xl serif text-[#2A2119] leading-none">Fale com o suporte</p>
        <p className="text-[#6A5E52] text-xs">Estamos aqui para ajudar você</p>
      </div>
    </div>
    <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700">Online</span>
  </button>
);

const BottomNav: React.FC<{ activeTab: AppTab; onChange: (tab: AppTab) => void; forceMobile?: boolean }> = ({ activeTab, onChange, forceMobile = false }) => {
  const items: { id: AppTab; label: string; icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }> }[] = [
    { id: 'home', label: 'HOME', icon: House },
    { id: 'movies_series', label: 'FILMES E SÉRIES', icon: Film },
    { id: 'books', label: 'LIVROS', icon: BookOpen },
    { id: 'music', label: 'MÚSICAS', icon: Music },
    { id: 'store', label: 'LOJA', icon: ShoppingBag },
    { id: 'settings', label: 'CONFIG.', icon: Settings },
  ];
  return (
    <nav className={`${forceMobile ? 'fixed left-1/2 -translate-x-1/2 w-full max-w-[390px]' : 'md:hidden fixed left-0 right-0'} bottom-0 z-[1000] border-t bg-[#211C16] border-[#C1A477]/25 rounded-t-[1.2rem]`} style={{ height: `${BOTTOM_NAV_HEIGHT}px`, paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="max-w-5xl mx-auto w-full h-full flex justify-around items-center">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.id} onClick={() => onChange(item.id)} className={`nav-tab ${activeTab === item.id ? 'active' : ''}`}>
              <div className="tab-icon-wrapper">
                <Icon size={19} strokeWidth={1.6} />
              </div>
              <span className="tab-label">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [userPlan, setUserPlan] = useState<UserPlan>('free');
  const [userId, setUserId] = useState('');
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [selectedMoviePoster, setSelectedMoviePoster] = useState<string | null>(null);
  const [selectedBookPoster, setSelectedBookPoster] = useState<string | null>(null);
  const [selectedMusicPoster, setSelectedMusicPoster] = useState<string | null>(null);
  const [showPaywallModal, setShowPaywallModal] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeToAuthState(async (user) => {
      if (user) {
        setIsLoggedIn(true);
        setUserId(user.uid);
        setUserEmail(user.email || user.displayName || 'Usuário conectado');
        try {
          const [plan, cloudProgress, profile] = await Promise.all([
            checkUserPlan().catch(() => 'free' as const),
            loadUserProgressFromCloud(user.uid).catch(() => null),
            loadAndSyncUserProfile(user).catch(() => null),
          ]);
          setUserPlan(plan);
          localStorage.setItem('cine_exegese_plan', plan);
          if (profile) {
            setUserProfile(profile);
            if (!profile.profileCompleted && !isAdminEmail(user.email)) {
              setEditingProfile(false);
              setShowCompleteProfileModal(true);
            }
          }
          if (cloudProgress) {
            if (cloudProgress.recentMovies?.length) setRecentMovies(cloudProgress.recentMovies);
            if (cloudProgress.recentSeries?.length) setRecentSeries(cloudProgress.recentSeries);
            if (cloudProgress.recentBooks?.length) setRecentBooks(cloudProgress.recentBooks);
            if (cloudProgress.recentAuthors?.length) setRecentAuthors(cloudProgress.recentAuthors);
            if (cloudProgress.recentTracks?.length) setRecentTracks(cloudProgress.recentTracks);
            if (cloudProgress.recentArtists?.length) setRecentArtists(cloudProgress.recentArtists);
          }
        } catch {
          // Mantém plano em cache caso offline
        }
      } else {
        setIsLoggedIn(false);
        setUserEmail(null);
        setUserProfile(null);
        setShowCompleteProfileModal(false);
        setShowAdminDashboard(false);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paymentStatus = params.get('payment');
    if (!paymentStatus) return;

    if (paymentStatus === 'success') {
      setPurchaseState('success');
      setToast('Pagamento confirmado! Sincronizando seu plano Premium...');
      checkUserPlan()
        .then((plan) => {
          setUserPlan(plan);
          localStorage.setItem('cine_exegese_plan', plan);
        })
        .catch(() => {});
    } else if (paymentStatus === 'pending') {
      setToast('Pagamento em análise pelo Mercado Pago. Assim que aprovar, seu Premium será ativado.');
    } else if (paymentStatus === 'failure') {
      setPurchaseState('error');
      setPurchaseError('O pagamento não foi concluído. Você pode tentar novamente quando quiser.');
    }

    const cleanUrl = `${window.location.pathname}${window.location.hash}`;
    window.history.replaceState(window.history.state || {}, document.title, cleanUrl);
  }, [isLoggedIn]);
  const [toast, setToast] = useState<string | null>(null);

  const [moviesQuery, setMoviesQuery] = useState('');
  const [moviesSubMode, setMoviesSubMode] = useState<'decipher' | AdvisorSubMode>('decipher');
  const [advisorHasResult, setAdvisorHasResult] = useState(false);
  const [moviesSearchType, setMoviesSearchType] = useState<MoviesSearchType>('movie');
  const [moviesAnalysisType, setMoviesAnalysisType] = useState<MoviesAnalysisTypeOption>("Final explicado, símbolos e mensagem central");
  const [moviesResponseStyle] = useState<MoviesResponseStyle>('profundo');
  const [moviesFocusChip, setMoviesFocusChip] = useState<MoviesFocusChipOption | null>(null);
  const [moviesSpoilerMode, setMoviesSpoilerMode] = useState(false);
  const [moviesShowDropdown, setMoviesShowDropdown] = useState(false);
  const [moviesLoading, setMoviesLoading] = useState(false);
  const [moviesResult, setMoviesResult] = useState<MovieAnalysis | null>(null);
  const [moviesError, setMoviesError] = useState<string | null>(null);
  const [moviesSearchResults, setMoviesSearchResults] = useState<UnifiedSearchResult[]>([]);
  const [moviesSearchLoading, setMoviesSearchLoading] = useState(false);
  const [moviesShowResults, setMoviesShowResults] = useState(false);
  const [moviesShowHistory, setMoviesShowHistory] = useState(false);
  const [recentMovies, setRecentMovies] = useState<string[]>([]);
  const [recentSeries, setRecentSeries] = useState<string[]>([]);

  const [booksQuery, setBooksQuery] = useState('');
  const [booksSubMode, setBooksSubMode] = useState<'decipher' | AdvisorSubMode>('decipher');
  const [booksAdvisorHasResult, setBooksAdvisorHasResult] = useState(false);
  const [booksSpoilerMode, setBooksSpoilerMode] = useState(false);
  const [booksSearchType, setBooksSearchType] = useState<BooksSearchType>('book');
  const [musicSubMode, setMusicSubMode] = useState<'decipher' | AdvisorSubMode>('decipher');
  const [musicAdvisorHasResult, setMusicAdvisorHasResult] = useState(false);
  const [offlineMovies, setOfflineMovies] = useState<OfflineAnalysisEntry[]>([]);
  const [offlineBooks, setOfflineBooks] = useState<OfflineAnalysisEntry[]>([]);
  const [offlineMusic, setOfflineMusic] = useState<OfflineAnalysisEntry[]>([]);
  const [booksAnalysisType, setBooksAnalysisType] = useState<BooksAnalysisTypeOption>("Tema central, personagens e simbolismos");
  const [booksDepthMode, setBooksDepthMode] = useState<BooksDepthMode>('deep');
  const [booksFocusChip, setBooksFocusChip] = useState<BooksFocusChipOption | null>(null);
  const [booksShowDropdown, setBooksShowDropdown] = useState(false);
  const [booksLoading, setBooksLoading] = useState(false);
  const [booksResult, setBooksResult] = useState<MovieAnalysis | null>(null);
  const [booksError, setBooksError] = useState<string | null>(null);
  const [booksSearchResults, setBooksSearchResults] = useState<UnifiedSearchResult[]>([]);
  const [booksSearchLoading, setBooksSearchLoading] = useState(false);
  const [booksShowResults, setBooksShowResults] = useState(false);
  const [booksShowHistory, setBooksShowHistory] = useState(false);
  const [recentBooks, setRecentBooks] = useState<string[]>([]);
  const [recentAuthors, setRecentAuthors] = useState<string[]>([]);

  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<UnifiedSearchResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [recentTracks, setRecentTracks] = useState<string[]>([]);
  const [recentArtists, setRecentArtists] = useState<string[]>([]);
  const [musicSearchType, setMusicSearchType] = useState<MusicSearchType>('track');
  const [musicAnalysisType, setMusicAnalysisType] = useState<MusicAnalysisTypeOption>("Significado da letra e mensagem central");
  const [musicMainFocus, setMusicMainFocus] = useState<MusicMainFocus>('lyrics');
  const [musicChipFocus, setMusicChipFocus] = useState<MusicFocusChipOption | null>(null);
  const [showMusicDropdown, setShowMusicDropdown] = useState(false);
  const [musicLoading, setMusicLoading] = useState(false);
  const [musicResult, setMusicResult] = useState<MovieAnalysis | null>(null);
  const [musicError, setMusicError] = useState<string | null>(null);

  const [selectedPlan, setSelectedPlan] = useState<PlanId | null>('monthly');
  const [purchaseState, setPurchaseState] = useState<PurchaseState>('idle');
  const [purchaseError, setPurchaseError] = useState<string | null>(null);
  const [showLoginModal, setShowLoginModal] = useState(false);

  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [themeMode, setThemeMode] = useState<ThemeMode>('dark');
  const [language, setLanguage] = useState('Português (Brasil)');
  const [restorePurchasesState, setRestorePurchasesState] = useState<PurchaseState>('idle');
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(null);
  const [showCompleteProfileModal, setShowCompleteProfileModal] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [showAdminDashboard, setShowAdminDashboard] = useState(false);
  const [artistTracks, setArtistTracks] = useState<ArtistTrackItem[]>([]);
  const [loadingArtistTracks, setLoadingArtistTracks] = useState(false);
  const [listeningAudio, setListeningAudio] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const musicSearchRequestId = useRef(0);
  const moviesSearchRequestId = useRef(0);
  const booksSearchRequestId = useRef(0);
  const musicAnalysisRequestId = useRef(0);
  const moviesAnalysisRequestId = useRef(0);
  const booksAnalysisRequestId = useRef(0);
  const [isOffline, setIsOffline] = useState<boolean>(
    () => typeof navigator !== 'undefined' && navigator.onLine === false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Histórico real de abas visitadas + scroll automático ao topo em trocas de tela
  const tabBackStackRef = useRef<AppTab[]>([]);
  const prevTabRef = useRef<AppTab>('home');
  const isPoppingTabRef = useRef(false);

  useEffect(() => {
    const prev = prevTabRef.current;
    if (prev !== activeTab) {
      if (isPoppingTabRef.current) {
        isPoppingTabRef.current = false;
      } else if (activeTab === 'home') {
        tabBackStackRef.current = [];
      } else {
        const stack = tabBackStackRef.current;
        if (stack[stack.length - 1] !== prev) {
          stack.push(prev);
          if (stack.length > 15) stack.shift();
        }
      }
      prevTabRef.current = activeTab;
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    }
  }, [activeTab]);

  useEffect(() => {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [moviesResult, booksResult, musicResult]);

  // Suporte completo ao botão Voltar nativo do celular (History API) — volta sempre um passo por vez
  useBackLayer(activeTab !== 'home', `app-tab-${activeTab}`, () => {
    const prevTab = tabBackStackRef.current.pop() || 'home';
    isPoppingTabRef.current = true;
    setActiveTab(prevTab);
  });
  useBackLayer(
    Boolean((moviesShowResults || moviesShowHistory) && activeTab === 'movies_series' && !moviesResult),
    'movies-search-list',
    () => {
      setMoviesShowResults(false);
      setMoviesShowHistory(false);
    }
  );
  useBackLayer(
    Boolean((booksShowResults || booksShowHistory) && activeTab === 'books' && !booksResult),
    'books-search-list',
    () => {
      setBooksShowResults(false);
      setBooksShowHistory(false);
    }
  );
  useBackLayer(
    Boolean((showResults || showHistory) && activeTab === 'music' && !musicResult),
    'music-search-list',
    () => {
      setShowResults(false);
      setShowHistory(false);
    }
  );
  useBackLayer(
    Boolean(artistTracks.length > 0 && activeTab === 'music' && !musicResult),
    'music-artist-tracks',
    () => setArtistTracks([])
  );
  useBackLayer(Boolean(moviesResult && activeTab === 'movies_series'), 'movies-result', () => setMoviesResult(null));
  useBackLayer(
    Boolean(moviesSubMode !== 'decipher' && activeTab === 'movies_series' && !moviesResult),
    'movies-submode',
    () => setMoviesSubMode('decipher')
  );
  useBackLayer(Boolean(booksResult && activeTab === 'books'), 'books-result', () => setBooksResult(null));
  useBackLayer(
    Boolean(booksSubMode !== 'decipher' && activeTab === 'books' && !booksResult),
    'books-submode',
    () => setBooksSubMode('decipher')
  );
  useBackLayer(Boolean(musicResult && activeTab === 'music'), 'music-result', () => setMusicResult(null));
  useBackLayer(
    Boolean(musicSubMode !== 'decipher' && activeTab === 'music' && !musicResult),
    'music-submode',
    () => setMusicSubMode('decipher')
  );
  useBackLayer(showLoginModal, 'modal-login', () => setShowLoginModal(false));
  useBackLayer(showAccountModal, 'modal-account', () => {
    setConfirmDeleteAccount(false);
    setShowAccountModal(false);
  });
  useBackLayer(confirmDeleteAccount, 'modal-confirm-delete', () => setConfirmDeleteAccount(false));
  useBackLayer(showPaywallModal, 'modal-paywall', () => setShowPaywallModal(false));
  useBackLayer(showAboutModal, 'modal-about', () => setShowAboutModal(false));
  useBackLayer(showPrivacyModal, 'modal-privacy', () => setShowPrivacyModal(false));
  useBackLayer(showCompleteProfileModal, 'modal-profile', () => setShowCompleteProfileModal(false));
  useBackLayer(showAdminDashboard, 'modal-admin', () => setShowAdminDashboard(false));

  // Novos estados para barra de progresso
  const [decipherProgress, setDecipherProgress] = useState(0);
  const [decipherMessage, setDecipherMessage] = useState('');
  const progressTimerRef = useRef<number | null>(null);

  const startProgressAnimation = (category: string) => {
    setDecipherProgress(0);
    const messages = {
      movies: ["Iniciando decifração do filme...", "Consultando fontes cinematográficas...", "Analisando arco dos personagens...", "Decifrando simbolismos ocultos...", "Preparando sua análise profunda..."],
      books: ["Abrindo os portais da literatura...", "Consultando registros históricos...", "Analisando subtexto e camadas...", "Interpretando a visão do autor...", "Finalizando sua decifração..."],
      music: ["Sintonizando na frequência da obra...", "Analisando a lírica e melodia...", "Interpretando emoções centrais...", "Buscando referências musicais...", "Quase pronto..."]
    }[category as 'movies' | 'books' | 'music'] || ["Iniciando...", "Analisando...", "Interpretando...", "Finalizando..."];

    setDecipherMessage(messages[0]);
    let currentProgress = 0;
    let messageIndex = 0;

    if (progressTimerRef.current) window.clearInterval(progressTimerRef.current);

    progressTimerRef.current = window.setInterval(() => {
      // Se já passou de 90%, desacelera drasticamente o progresso
      const increment = currentProgress < 90 
        ? (Math.random() * 3 + 1) 
        : (Math.random() * 0.1 + 0.02); // Incremento minúsculo após 90%
      
      currentProgress += increment;
      
      // Limite suave em 99% para nunca parecer "travado" mas indicar que está no fim
      if (currentProgress >= 99.5) {
        currentProgress = 99.5;
      }
      
      setDecipherProgress(Math.floor(currentProgress));

      // Mudar mensagem a cada ~20%
      const newMessageIndex = Math.min(
        Math.floor((currentProgress / 100) * messages.length),
        messages.length - 1
      );
      if (newMessageIndex !== messageIndex && messages[newMessageIndex]) {
        messageIndex = newMessageIndex;
        setDecipherMessage(messages[messageIndex]);
      }
    }, 200);
  };

  const completeProgress = () => {
    if (progressTimerRef.current) window.clearInterval(progressTimerRef.current);
    setDecipherProgress(100);
    setDecipherMessage("Decifração concluída!");
    setTimeout(() => {
      setDecipherProgress(0);
    }, 500);
  };

  const normalize = (v: string) => v.replace(/\s+/g, ' ').trim();
  const buildLocalAutocomplete = (queryText: string, pool: string[], idPrefix: string): UnifiedSearchResult[] => {
    const cleaned = normalize(queryText).toLowerCase();
    if (cleaned.length < 2) return [];
    const deduped = Array.from(new Set(pool.map((item) => normalize(item)).filter(Boolean)));
    return deduped
      .filter((item) => item.toLowerCase().includes(cleaned))
      .slice(0, 6)
      .map((title, index) => ({
        id: `${idPrefix}-${index}-${title.toLowerCase()}`,
        source: 'omdb',
        title,
        year: '',
        type: 'movie',
        poster: null,
      }));
  };
  const selectedPlanData = PLANS.find((p) => p.planId === (selectedPlan ?? 'annual')) ?? PLANS[3];

  useEffect(() => {
    const uid = safeLocalGet('decifra_user_id') || `decifra-${Math.random().toString(36).slice(2, 10)}`;
    safeLocalSet('decifra_user_id', uid);
    setUserId(uid);
    const savedPlan = safeLocalGet('cine_exegese_plan') as UserPlan | null;
    if (savedPlan) setUserPlan(savedPlan);
    setIsLoggedIn(safeLocalGet('decifra_logged_in') === 'true');
    setNotificationsEnabled(safeLocalGet('decifra_notifications_enabled') !== 'false');
    setThemeMode((safeLocalGet('decifra_theme_v2') as ThemeMode | null) || 'dark');
    setLanguage(safeLocalGet('decifra_language') || 'Português (Brasil)');
    try {
      setRecentTracks(JSON.parse(safeLocalGet('decifra_recent_track_queries') || '[]'));
      setRecentArtists(JSON.parse(safeLocalGet('decifra_recent_music_artist_queries') || '[]'));
      setRecentMovies(JSON.parse(safeLocalGet('decifra_recent_movie_queries') || '[]'));
      setRecentSeries(JSON.parse(safeLocalGet('decifra_recent_series_queries') || '[]'));
      setRecentBooks(JSON.parse(safeLocalGet('decifra_recent_book_queries') || '[]'));
      setRecentAuthors(JSON.parse(safeLocalGet('decifra_recent_author_queries') || '[]'));
    } catch { }
    Promise.all([
      listOfflineAnalyses('movie'),
      listOfflineAnalyses('book'),
      listOfflineAnalyses('music'),
    ])
      .then(([m, b, mu]) => {
        setOfflineMovies(m);
        setOfflineBooks(b);
        setOfflineMusic(mu);
      })
      .catch(() => {});
  }, []);

  useEffect(() => { safeLocalSet('decifra_notifications_enabled', String(notificationsEnabled)); }, [notificationsEnabled]);
  useEffect(() => { safeLocalSet('decifra_theme_v2', themeMode); }, [themeMode]);
  useEffect(() => { safeLocalSet('decifra_language', language); }, [language]);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const t = setTimeout(async () => {
      const requestId = ++musicSearchRequestId.current;
      const n = normalize(query);
      if (n.length < 2) {
        if (requestId !== musicSearchRequestId.current) return;
        setSearchResults([]);
        setShowResults(false);
        setSearchLoading(false);
        return;
      }
      setSearchLoading(true);
      try {
        const remote = await runUnifiedSearch(n, 'music', musicSearchType === 'artist' ? 'artist' : 'song');
        const pool = musicSearchType === 'track'
          ? [...QUICK_SUGGESTIONS.music.track, ...recentTracks]
          : [...QUICK_SUGGESTIONS.music.artist, ...recentArtists];
        const rs = remote.length > 0 ? remote : buildLocalAutocomplete(n, pool, `music-${musicSearchType}`);
        if (requestId !== musicSearchRequestId.current) return;
        setSearchResults(rs);
        setShowResults(rs.length > 0);
      } catch {
        if (requestId !== musicSearchRequestId.current) return;
        setSearchResults([]);
        setShowResults(false);
      } finally {
        if (requestId !== musicSearchRequestId.current) return;
        setSearchLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [query, musicSearchType, recentTracks, recentArtists]);

  useEffect(() => {
    const t = setTimeout(async () => {
      const requestId = ++moviesSearchRequestId.current;
      const n = normalize(moviesQuery);
      if (n.length < 2) {
        if (requestId !== moviesSearchRequestId.current) return;
        setMoviesSearchResults([]);
        setMoviesShowResults(false);
        setMoviesSearchLoading(false);
        return;
      }
      setMoviesSearchLoading(true);
      try {
        const rs = await runUnifiedSearch(n);
        if (requestId !== moviesSearchRequestId.current) return;
        setMoviesSearchResults(rs);
        setMoviesShowResults(rs.length > 0);
      } catch {
        if (requestId !== moviesSearchRequestId.current) return;
        setMoviesSearchResults([]);
        setMoviesShowResults(false);
      } finally {
        if (requestId !== moviesSearchRequestId.current) return;
        setMoviesSearchLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [moviesQuery]);

  useEffect(() => {
    const t = setTimeout(async () => {
      const requestId = ++booksSearchRequestId.current;
      const n = normalize(booksQuery);
      if (n.length < 2) {
        if (requestId !== booksSearchRequestId.current) return;
        setBooksSearchResults([]);
        setBooksShowResults(false);
        setBooksSearchLoading(false);
        return;
      }
      setBooksSearchLoading(true);
      try {
        const remote = await runUnifiedSearch(n, 'books');
        const pool = booksSearchType === 'book'
          ? [...QUICK_SUGGESTIONS.books.book, ...recentBooks]
          : [...QUICK_SUGGESTIONS.books.author, ...recentAuthors];
        const rs = remote.length > 0 ? remote : buildLocalAutocomplete(n, pool, `books-${booksSearchType}`);
        if (requestId !== booksSearchRequestId.current) return;
        setBooksSearchResults(rs);
        setBooksShowResults(rs.length > 0);
      } catch {
        if (requestId !== booksSearchRequestId.current) return;
        setBooksSearchResults([]);
        setBooksShowResults(false);
      } finally {
        if (requestId !== booksSearchRequestId.current) return;
        setBooksSearchLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [booksQuery, booksSearchType, recentBooks, recentAuthors]);

  const suggestions = useMemo<SearchSuggestionItem[]>(() => {
    const n = normalize(query);
    if (showHistory && n.length === 0) {
      const hist = musicSearchType === 'track' ? recentTracks : recentArtists;
      return hist.map((v, i) => ({ id: `h-${i}-${v}`, title: v, subtitle: musicSearchType === 'track' ? 'Música recente' : 'Artista recente', kind: 'history' }));
    }
    return searchResults.map((r) => ({ id: r.id, title: r.title, subtitle: r.year ? `${r.year} • ${musicSearchType === 'track' ? 'Faixa' : 'Artista'}` : musicSearchType === 'track' ? 'Faixa sugerida' : 'Artista sugerido', poster: r.poster, kind: 'search' }));
  }, [query, showHistory, musicSearchType, recentTracks, recentArtists, searchResults]);

  const moviesSuggestions = useMemo<SearchSuggestionItem[]>(() => {
    const n = normalize(moviesQuery);
    if (moviesShowHistory && n.length === 0) {
      const hist = moviesSearchType === 'movie' ? recentMovies : recentSeries;
      return hist.map((v, i) => ({ id: `m-${i}-${v}`, title: v, subtitle: moviesSearchType === 'movie' ? 'Filme recente' : 'Série recente', kind: 'history' }));
    }
    return moviesSearchResults.map((r) => ({ id: r.id, title: r.title, subtitle: `${r.year} • ${r.type === 'movie' ? 'Filme' : 'Série'}`, poster: r.poster, kind: 'search' }));
  }, [moviesQuery, moviesShowHistory, moviesSearchType, recentMovies, recentSeries, moviesSearchResults]);

  const booksSuggestions = useMemo<SearchSuggestionItem[]>(() => {
    const n = normalize(booksQuery);
    if (booksShowHistory && n.length === 0) {
      const hist = booksSearchType === 'book' ? recentBooks : recentAuthors;
      return hist.map((v, i) => ({ id: `b-${i}-${v}`, title: v, subtitle: booksSearchType === 'book' ? 'Livro recente' : 'Autor recente', kind: 'history' }));
    }
    return booksSearchResults.map((r) => ({ id: r.id, title: r.title, subtitle: r.year ? `${r.year} • referência` : booksSearchType === 'book' ? 'Livro sugerido' : 'Autor sugerido', poster: r.poster, kind: 'search' }));
  }, [booksQuery, booksShowHistory, booksSearchType, recentBooks, recentAuthors, booksSearchResults]);

  const runMusicAnalysis = async (overrideQuery?: string) => {
    let cleaned = normalize(typeof overrideQuery === 'string' ? overrideQuery : query);
    if (!cleaned || musicLoading) return;

    // Se o usuário colar um link do YouTube (ex.: artista independente), resolve título e canal automaticamente
    if (isYoutubeUrl(cleaned)) {
      setMusicLoading(true);
      setToast('Identificando música do link do YouTube...');
      const resolved = await resolveYoutubeTitle(cleaned);
      if (resolved?.title) {
        cleaned = resolved.author ? `${resolved.title} — ${resolved.author}` : resolved.title;
        setQuery(cleaned);
      }
      setMusicLoading(false);
    }

    const payload = {
      mediaCategory: "music",
      searchType: musicSearchType,
      query: cleaned,
      analysisType: musicAnalysisType,
      mainFocus: musicMainFocus,
      chipFocus: musicChipFocus ?? undefined,
      userPlan,
      userId,
    };
    setMusicLoading(true);
    setMusicError(null);
    startProgressAnimation('music');
    const reqId = ++musicAnalysisRequestId.current;
    try {
      const mode: AnalysisMode = musicMainFocus === 'emotion' ? 'reflexivo' : musicAnalysisType === "Interpretação geral" ? 'direto' : 'profundo';
      const result = await interpretMovie(cleaned, mode, 'musica', { ...payload, focusChip: payload.chipFocus });
      if (reqId !== musicAnalysisRequestId.current) return;
      setMusicResult(result);
      const displayMusicTitle = musicSearchType === 'track' ? result?.info?.originalTitle || cleaned : cleaned;
      saveOfflineAnalysis({
        category: 'music',
        title: displayMusicTitle,
        poster: selectedMusicPoster || '',
        year: String(result?.info?.year || ''),
        rating: computeOverallRating(result),
        analysis: result,
      }).then(setOfflineMusic);
      if (!result.perspectives || result.perspectives.length === 0) {
        interpretThinkers(cleaned, mode, 'musica', result.info?.synopsis).then((perspectives) => {
          if (reqId !== musicAnalysisRequestId.current) return;
          if (perspectives.length > 0) {
            const enriched = { ...result, perspectives };
            setMusicResult((prev) => (prev ? { ...prev, perspectives } : prev));
            saveOfflineAnalysis({
              category: 'music',
              title: displayMusicTitle,
              poster: selectedMusicPoster || '',
              year: String(result?.info?.year || ''),
              rating: computeOverallRating(enriched),
              analysis: enriched,
            }).then(setOfflineMusic);
          }
        });
      }
      const hist = musicSearchType === 'track'
        ? [cleaned, ...recentTracks.filter((x) => x.toLowerCase() !== cleaned.toLowerCase())].slice(0, 8)
        : [cleaned, ...recentArtists.filter((x) => x.toLowerCase() !== cleaned.toLowerCase())].slice(0, 8);
      if (musicSearchType === 'track') {
        setRecentTracks(hist);
        safeLocalSet('decifra_recent_track_queries', JSON.stringify(hist));
      } else {
        setRecentArtists(hist);
        safeLocalSet('decifra_recent_music_artist_queries', JSON.stringify(hist));
      }
    } catch (e) {
      setMusicError(e instanceof Error ? e.message : 'Erro desconhecido');
      setToast('Falha ao interpretar música/artista. Tente novamente.');
    } finally {
      completeProgress();
      setMusicLoading(false);
    }
  };

  const handleLoadArtistTracks = async (artistName: string) => {
    const clean = normalize(artistName);
    if (!clean) return;
    setLoadingArtistTracks(true);
    try {
      const res = await fetchArtistTopTracks(clean);
      setArtistTracks(res.tracks || []);
      if (!res.tracks?.length) {
        setToast(`Não encontramos faixas listadas para "${clean}". Você pode decifrar o artista diretamente.`);
      }
    } finally {
      setLoadingArtistTracks(false);
    }
  };

  const handleListenMusic = async () => {
    if (listeningAudio || musicLoading) return;
    setListeningAudio(true);
    setMusicError(null);
    setToast('Ouvindo música ambiente por 5 segundos...');
    try {
      const res = await recordAndRecognizeAudio(5500);
      if (res.found && res.title) {
        const foundQuery = res.artist ? `${res.title} — ${res.artist}` : res.title;
        setMusicSearchType('track');
        setQuery(foundQuery);
        setToast(`Música identificada: ${foundQuery}`);
        setListeningAudio(false);
        await runMusicAnalysis(foundQuery);
        return;
      }
      setToast('Não foi possível identificar a música. Tente aproximar do som ou digite um trecho da letra.');
    } catch (err: any) {
      setMusicError(err?.message || 'Não foi possível usar o microfone agora.');
    } finally {
      setListeningAudio(false);
    }
  };

  const runMoviesAnalysis = async (overrideQuery?: string) => {
    const cleaned = normalize(typeof overrideQuery === 'string' ? overrideQuery : moviesQuery);
    if (!cleaned || moviesLoading) return;
    const payload = {
      mediaCategory: 'movies_series',
      mediaType: moviesSearchType,
      title: cleaned,
      spoilerMode: moviesSpoilerMode,
      responseStyle: moviesResponseStyle,
      analysisType: moviesAnalysisType,
      focusChip: moviesFocusChip ?? undefined,
      userPlan,
      userId,
    };
    setMoviesLoading(true);
    setMoviesError(null);
    startProgressAnimation('movies');
    const reqId = ++moviesAnalysisRequestId.current;
    try {
      const modeByStyle: Record<MoviesResponseStyle, AnalysisMode> = {
        resumido: 'direto',
        reflexivo: 'reflexivo',
        profundo: 'profundo',
      };
      const mode: AnalysisMode = modeByStyle[moviesResponseStyle];
      const contentType: ContentType = moviesSearchType === 'movie' ? 'filme' : 'serie';
      const result = await interpretMovie(cleaned, mode, contentType, payload);
      if (reqId !== moviesAnalysisRequestId.current) return;
      setMoviesResult(result);
      const displayMovieTitle = result?.info?.originalTitle || cleaned;
      saveOfflineAnalysis({
        category: 'movie',
        title: displayMovieTitle,
        poster: selectedMoviePoster || '',
        year: String(result?.info?.year || ''),
        rating: computeOverallRating(result),
        isSeries: moviesSearchType === 'series',
        analysis: result,
      }).then(setOfflineMovies);
      if (!result.perspectives || result.perspectives.length === 0) {
        interpretThinkers(cleaned, mode, contentType, result.info?.synopsis).then((perspectives) => {
          if (reqId !== moviesAnalysisRequestId.current) return;
          if (perspectives.length > 0) {
            const enriched = { ...result, perspectives };
            setMoviesResult((prev) => (prev ? { ...prev, perspectives } : prev));
            saveOfflineAnalysis({
              category: 'movie',
              title: displayMovieTitle,
              poster: selectedMoviePoster || '',
              year: String(result?.info?.year || ''),
              rating: computeOverallRating(enriched),
              isSeries: moviesSearchType === 'series',
              analysis: enriched,
            }).then(setOfflineMovies);
          }
        });
      }
      const hist = moviesSearchType === 'movie'
        ? [cleaned, ...recentMovies.filter((x) => x.toLowerCase() !== cleaned.toLowerCase())].slice(0, 8)
        : [cleaned, ...recentSeries.filter((x) => x.toLowerCase() !== cleaned.toLowerCase())].slice(0, 8);
      if (moviesSearchType === 'movie') {
        setRecentMovies(hist);
        safeLocalSet('decifra_recent_movie_queries', JSON.stringify(hist));
      } else {
        setRecentSeries(hist);
        safeLocalSet('decifra_recent_series_queries', JSON.stringify(hist));
      }
    } catch (e) {
      setMoviesError(e instanceof Error ? e.message : 'Erro desconhecido');
      setToast('Falha ao interpretar filme/série. Tente novamente.');
    } finally {
      completeProgress();
      setMoviesLoading(false);
    }
  };

  const runBooksAnalysis = async (overrideQuery?: string) => {
    const cleaned = normalize(typeof overrideQuery === 'string' ? overrideQuery : booksQuery);
    if (!cleaned || booksLoading) return;
    const payload = {
      mediaCategory: 'books',
      searchType: booksSearchType,
      query: cleaned,
      analysisType: booksAnalysisType,
      depthMode: booksDepthMode,
      focusChip: booksFocusChip ?? undefined,
      userPlan,
      userId,
    };
    setBooksLoading(true);
    setBooksError(null);
    startProgressAnimation('books');
    const reqId = ++booksAnalysisRequestId.current;
    try {
      const mode: AnalysisMode = booksDepthMode === 'quick' ? 'direto' : booksAnalysisType === 'Contexto histórico e mensagem' ? 'reflexivo' : 'profundo';
      const result = await interpretMovie(cleaned, mode, 'livro', payload);
      if (reqId !== booksAnalysisRequestId.current) return;
      setBooksResult(result);
      const displayBookTitle = booksSearchType === 'book' ? result?.info?.originalTitle || cleaned : cleaned;
      saveOfflineAnalysis({
        category: 'book',
        title: displayBookTitle,
        poster: selectedBookPoster || '',
        year: String(result?.info?.year || ''),
        rating: computeOverallRating(result),
        analysis: result,
      }).then(setOfflineBooks);
      if (!result.perspectives || result.perspectives.length === 0) {
        interpretThinkers(cleaned, mode, 'livro', result.info?.synopsis).then((perspectives) => {
          if (reqId !== booksAnalysisRequestId.current) return;
          if (perspectives.length > 0) {
            const enriched = { ...result, perspectives };
            setBooksResult((prev) => (prev ? { ...prev, perspectives } : prev));
            saveOfflineAnalysis({
              category: 'book',
              title: displayBookTitle,
              poster: selectedBookPoster || '',
              year: String(result?.info?.year || ''),
              rating: computeOverallRating(enriched),
              analysis: enriched,
            }).then(setOfflineBooks);
          }
        });
      }
      const hist = booksSearchType === 'book'
        ? [cleaned, ...recentBooks.filter((x) => x.toLowerCase() !== cleaned.toLowerCase())].slice(0, 8)
        : [cleaned, ...recentAuthors.filter((x) => x.toLowerCase() !== cleaned.toLowerCase())].slice(0, 8);
      if (booksSearchType === 'book') {
        setRecentBooks(hist);
        safeLocalSet('decifra_recent_book_queries', JSON.stringify(hist));
      } else {
        setRecentAuthors(hist);
        safeLocalSet('decifra_recent_author_queries', JSON.stringify(hist));
      }
    } catch (e) {
      setBooksError(e instanceof Error ? e.message : 'Erro desconhecido');
      setToast('Falha ao interpretar livro/autor. Tente novamente.');
    } finally {
      completeProgress();
      setBooksLoading(false);
    }
  };

  const processCheckout = async (tier: 'vip' | 'premium' = 'premium', overridePlanId?: PlanId) => {
    const planIdToCharge = overridePlanId || selectedPlanData.planId;
    setPurchaseState('processingPayment');
    setPurchaseError(null);
    let usingPlayBilling = false;
    try {
      // Só usa Google Play Billing se a Digital Goods API responder ativamente (TWA instalado pela Play Store)
      const playService = isRunningInTwa() ? await getPlayBillingService() : null;
      if (playService) {
        usingPlayBilling = true;
        const { sku, purchaseToken } = await startPlayStorePurchase(planIdToCharge);
        const plan = await confirmPlayPurchase(sku, purchaseToken);
        setUserPlan(plan);
        localStorage.setItem('cine_exegese_plan', plan);
        setPurchaseState('success');
        setToast('Assinatura Google Play confirmada! Bem-vindo ao Decifra Da Vinci Premium.');
        return;
      }

      // Na Web (Desktop e navegador/PWA Mobile), segue direto para o Mercado Pago sem erro de Play Billing
      const checkout = await startMercadoPagoCheckout(planIdToCharge, tier);
      const checkoutUrl = checkout.checkoutUrl || checkout.initPoint || checkout.sandboxInitPoint;
      if (checkoutUrl) {
        window.location.assign(checkoutUrl);
        return;
      }
      setPurchaseState('error');
      setPurchaseError('Link de pagamento indisponível no momento.');
    } catch (err: any) {
      setPurchaseState('error');
      setPurchaseError(
        err?.message ||
          (usingPlayBilling
            ? 'Não foi possível concluir a assinatura na Google Play agora.'
            : 'Não foi possível iniciar o pagamento no Mercado Pago agora.')
      );
    }
  };

  const handleSubscribe = async (tier: 'vip' | 'premium' = 'premium', overridePlanId?: PlanId) => {
    const targetPlan = overridePlanId || selectedPlan || 'monthly';
    if (!selectedPlan) setSelectedPlan(targetPlan);
    if (!isLoggedIn) {
      setShowLoginModal(true);
      setPurchaseState('idle');
      return;
    }
    await processCheckout(tier, targetPlan);
  };

  const handleRestorePurchases = async () => {
    setRestorePurchasesState('processingPayment');
    try {
      const plan = await checkUserPlan();
      setUserPlan(plan);
      localStorage.setItem('cine_exegese_plan', plan);
      setRestorePurchasesState('restored');
      setToast(plan === 'premium' ? 'Plano Premium restaurado com sucesso.' : 'Nenhuma assinatura ativa encontrada.');
    } catch {
      setRestorePurchasesState('error');
      setToast('Não foi possível verificar sua assinatura agora.');
    }
  };

  const openSupport = () => {
    window.open('https://wa.me/5511978055321?text=Ol%C3%A1!%20Preciso%20de%20suporte%20no%20app%20Decifra.', '_blank');
  };

  const renderDesktopEmptyState = (categoryLabel: string, IconComponent: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>, cardsNode: React.ReactNode) => (
    <div className="space-y-5">
      <div className="rounded-[1.75rem] border border-[var(--dv-border)] bg-[var(--dv-surface)]/80 min-h-[340px] flex flex-col items-center justify-center text-center p-8 shadow-inner">
        <div className="w-16 h-16 rounded-2xl bg-[var(--dv-icon-bg)] border border-[var(--dv-border)] flex items-center justify-center text-[var(--dv-primary)] mb-4">
          <IconComponent size={28} strokeWidth={1.5} />
        </div>
        <h3 className="serif text-2xl font-bold text-[var(--dv-text)]">Aguardando sua Seleção</h3>
        <p className="text-sm text-[var(--dv-text-muted)] max-w-md mt-2 leading-relaxed">
          Escolha {categoryLabel} ao lado, ajuste o foco desejado e clique em{' '}
          <strong className="text-[var(--dv-primary)]">Interpretar Agora</strong> para revelar símbolos,
          camadas ocultas e a visão dos 10 grandes pensadores.
        </p>
      </div>
      {cardsNode}
    </div>
  );

  const renderMusic = () => {
    const musicCards = (
      <OfflineLibrarySection
        entries={offlineMusic}
        emptySuggestions={QUICK_SUGGESTIONS.music[musicSearchType]}
        onOpenEntry={(entry) => {
          setQuery(entry.title);
          setSelectedMusicPoster(entry.poster || null);
          setMusicResult(entry.analysis);
        }}
        onRemoveEntry={(id) => {
          removeOfflineAnalysis('music', id).then(setOfflineMusic);
        }}
        onSelectSuggestion={(title) => {
          setQuery(title);
          runMusicAnalysis(title);
        }}
      />
    );

    const hideMusicChrome = musicSubMode !== 'decipher' && musicAdvisorHasResult;

    return (
      <div className={forceMobileView ? (musicResult ? "h-full" : "h-full flex flex-col gap-2") : (musicSubMode === 'decipher' ? "md:grid md:grid-cols-[410px_1fr] lg:grid-cols-[430px_1fr] md:gap-6 md:items-start flex flex-col gap-2" : "flex flex-col gap-3 max-w-4xl mx-auto w-full")}>
        <div className={`${musicResult ? (forceMobileView ? 'hidden' : 'hidden md:flex') : 'flex'} flex-col gap-2.5`}>
          {!hideMusicChrome && <HeaderBlock title="Músicas" subtitle="Interprete letras, emoções e significados" image={MUSIC_HERO_URL} tall />}
          {!hideMusicChrome && (
          <div className="grid grid-cols-4 gap-1.5 rounded-2xl bg-[#EAE2D4] border border-[#D8CBB8] p-1">
            {[
              { id: 'decipher' as const, label: 'Decifrar' },
              { id: 'worth' as const, label: 'Vale a Pena?' },
              { id: 'match' as const, label: 'Match %' },
              { id: 'similar' as const, label: 'Parecidos' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMusicAdvisorHasResult(false);
                  setMusicSubMode(tab.id);
                }}
                className={`py-1.5 px-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer truncate ${
                  musicSubMode === tab.id
                    ? 'bg-[#642D2D] text-[#FAF7F1] shadow-sm'
                    : 'text-[#5A4736] hover:bg-[#F5EFE3]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          )}
          {musicSubMode !== 'decipher' ? (
            <MovieAdvisorPanel
              subMode={musicSubMode}
              mediaType="music"
              onChangeSubMode={(next) => {
                setMusicAdvisorHasResult(false);
                setMusicSubMode(next);
              }}
              onHasResultChange={setMusicAdvisorHasResult}
              onDecipherTitle={(chosenTitle) => {
                setMusicAdvisorHasResult(false);
                setMusicSubMode('decipher');
                setMusicSearchType('track');
                setQuery(chosenTitle);
                runMusicAnalysis(chosenTitle);
              }}
            />
          ) : (
          <section className="rounded-[1.6rem] bg-[#F2EEE8] border border-[#DED7CB] shadow-[0_12px_26px_rgba(0,0,0,0.12)] p-3 space-y-2.5">
            <SegmentedToggle value={musicSearchType} onChange={(v) => setMusicSearchType(v as MusicSearchType)} options={[{ id: 'track', label: 'MÚSICA' }, { id: 'artist', label: 'ARTISTA' }]} />
            <QuickSuggestionsRow
              items={QUICK_SUGGESTIONS.music[musicSearchType]}
              onSelect={(value) => {
                setQuery(value);
                setShowHistory(false);
                setShowResults(false);
              }}
            />
            <SearchInput
              value={query}
              placeholder={
                musicSearchType === 'track'
                  ? "Música, trecho da letra ou link do YouTube..."
                  : "Digite o cantor/banda para ver as músicas..."
              }
              loading={searchLoading}
              showCameraButton
              showSuggestions={(showResults || showHistory) && !musicLoading}
              suggestions={suggestions}
              onChange={(v) => {
                const n = v.replace(/^\s+/, '').replace(/\s{2,}/g, ' ');
                setQuery(n);
                if (normalize(n).length === 0) {
                  setShowResults(false);
                  setShowHistory(false);
                  setArtistTracks([]);
                }
              }}
              onFocus={() => {
                const n = normalize(query);
                const hist = musicSearchType === 'track' ? recentTracks : recentArtists;
                if (n.length === 0 && hist.length > 0) { setShowHistory(true); setShowResults(false); }
                else if (n.length >= 2 && searchResults.length > 0) setShowResults(true);
              }}
              onBlur={() => window.setTimeout(() => { setShowResults(false); setShowHistory(false); }, 100)}
              onSubmit={() => runMusicAnalysis()}
              onSelectSuggestion={(title, poster) => {
                setQuery(title);
                setSelectedMusicPoster(poster || null);
                setShowHistory(false);
                setShowResults(false);
                if (musicSearchType === 'artist') {
                  handleLoadArtistTracks(title);
                }
              }}
            />

            {/* Ações extras de Música: Captador de Som + Ver músicas do artista */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={listeningAudio || musicLoading}
                onClick={handleListenMusic}
                className="flex-1 min-w-[155px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#C1A477]/60 bg-[#FFFDF9] hover:bg-[#F7EFE4] px-3 py-2 text-xs font-semibold text-[#3A2E24] disabled:opacity-60 transition-colors"
              >
                <Music size={14} className={listeningAudio ? 'animate-pulse text-[#B91C1C]' : 'text-[#9E650F]'} />
                <span>{listeningAudio ? 'Ouvindo som (5s)...' : 'Ouvir música tocando'}</span>
              </button>
              {musicSearchType === 'artist' && normalize(query).length >= 2 && (
                <button
                  type="button"
                  disabled={loadingArtistTracks}
                  onClick={() => handleLoadArtistTracks(query)}
                  className="flex-1 min-w-[155px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#29221B] hover:bg-[#3B3127] px-3 py-2 text-xs font-semibold text-[#E5D6BA] disabled:opacity-60 transition-colors"
                >
                  <span>{loadingArtistTracks ? 'Buscando faixas...' : 'Ver músicas do artista'}</span>
                </button>
              )}
            </div>

            {/* Lista de Músicas do Cantor selecionado */}
            {musicSearchType === 'artist' && artistTracks.length > 0 && (
              <div className="rounded-xl border border-[#DED7CB] bg-[#FFFDF9] p-2.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#9E650F]">
                    Músicas encontradas ({artistTracks.length}) — toque para decifrar
                  </p>
                  <button
                    type="button"
                    onClick={() => setArtistTracks([])}
                    className="text-[11px] text-[#7A6855] underline"
                  >
                    Fechar
                  </button>
                </div>
                <div className="max-h-44 overflow-y-auto space-y-1">
                  {artistTracks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        const full = `${t.title} — ${t.artist}`;
                        setMusicSearchType('track');
                        setQuery(full);
                        setSelectedMusicPoster(t.cover || null);
                        setArtistTracks([]);
                        runMusicAnalysis(full);
                      }}
                      className="w-full flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-[#F5EFE6] transition-colors"
                    >
                      {t.cover ? (
                        <img src={t.cover} alt={t.title} className="w-8 h-8 rounded object-cover shrink-0" />
                      ) : (
                        <div className="w-8 h-8 rounded bg-[#29221B] flex items-center justify-center shrink-0">
                          <Music size={13} className="text-[#C1A477]" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#1F1A17] truncate">{t.title}</p>
                        <p className="text-[10px] text-[#7A6855] truncate">{t.artist}{t.album ? ` · ${t.album}` : ''}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <p className="text-[11px] text-[#7D6B58] leading-snug">
              Análise completa automática: significado da letra, emoções, referências, curiosidades e 10 grandes pensadores.
            </p>
            <InterpretButton disabled={musicLoading || normalize(query).length === 0} loading={musicLoading} onClick={runMusicAnalysis} />
            {musicError && <p className="text-red-700 bg-red-100 border border-red-200 rounded-xl px-4 py-3 text-sm">{musicError}</p>}
          </section>
          )}
          {!musicResult && musicSubMode === 'decipher' && <div className={forceMobileView ? '' : 'md:hidden'}>{musicCards}</div>}
        </div>

        {(musicResult || musicSubMode === 'decipher') && (
        <div className={musicResult ? 'w-full' : (forceMobileView ? 'hidden' : 'hidden md:block w-full')}>
          {musicResult ? (
            <DecifraResultScreen
              result={musicResult}
              title={musicSearchType === 'track' ? musicResult?.info?.originalTitle || query : query}
              onNewSearch={() => setMusicResult(null)}
              bannerImage={MUSIC_HERO_URL}
              artistImage={selectedMusicPoster || PREMIUM_AVATAR_URL}
              mediaType="music"
            />
          ) : (
            renderDesktopEmptyState('uma música ou artista', Music2, musicCards)
          )}
        </div>
        )}
      </div>
    );
  };

  const renderMovies = () => {
    const movieSuggestionsNode = (
      <OfflineLibrarySection
        entries={offlineMovies}
        emptySuggestions={QUICK_SUGGESTIONS.movies[moviesSearchType]}
        onOpenEntry={(entry) => {
          setMoviesQuery(entry.title);
          setSelectedMoviePoster(entry.poster || null);
          if (entry.isSeries) setMoviesSearchType('series');
          setMoviesResult(entry.analysis);
        }}
        onRemoveEntry={(id) => {
          removeOfflineAnalysis('movie', id).then(setOfflineMovies);
        }}
        onSelectSuggestion={(title) => {
          setMoviesQuery(title);
          runMoviesAnalysis(title);
        }}
      />
    );

    const hideMoviesChrome = moviesSubMode !== 'decipher' && advisorHasResult;

    return (
      <div className={forceMobileView ? (moviesResult ? "h-full" : "h-full flex flex-col gap-2") : (moviesSubMode === 'decipher' ? "md:grid md:grid-cols-[410px_1fr] lg:grid-cols-[430px_1fr] md:gap-6 md:items-start flex flex-col gap-2" : "flex flex-col gap-3 max-w-4xl mx-auto w-full")}>
        <div className={`${moviesResult ? (forceMobileView ? 'hidden' : 'hidden md:flex') : 'flex'} flex-col gap-2.5`}>
          {!hideMoviesChrome && <MoviesHeroBanner />}
          {!hideMoviesChrome && (
          <div className="grid grid-cols-4 gap-1.5 rounded-2xl bg-[#EAE2D4] border border-[#D8CBB8] p-1">
            {[
              { id: 'decipher' as const, label: 'Decifrar' },
              { id: 'worth' as const, label: 'Vale a Pena?' },
              { id: 'match' as const, label: 'Match %' },
              { id: 'similar' as const, label: 'Parecidos' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setAdvisorHasResult(false);
                  setMoviesSubMode(tab.id);
                }}
                className={`py-1.5 px-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer truncate ${
                  moviesSubMode === tab.id
                    ? 'bg-[#642D2D] text-[#FAF7F1] shadow-sm'
                    : 'text-[#5A4736] hover:bg-[#F5EFE3]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          )}
          {moviesSubMode !== 'decipher' ? (
            <div className="space-y-3">
              {!hideMoviesChrome && (
              <SegmentedToggle
                value={moviesSearchType}
                onChange={(v) => setMoviesSearchType(v as MoviesSearchType)}
                options={[
                  { id: 'movie', label: 'FILME' },
                  { id: 'series', label: 'SÉRIE' }
                ]}
              />
              )}
              <MovieAdvisorPanel
                subMode={moviesSubMode}
                mediaType={moviesSearchType}
                onChangeSubMode={(next) => {
                  setAdvisorHasResult(false);
                  setMoviesSubMode(next);
                }}
                onHasResultChange={setAdvisorHasResult}
                onDecipherTitle={(chosenTitle) => {
                  setAdvisorHasResult(false);
                  setMoviesSubMode('decipher');
                  setMoviesQuery(chosenTitle);
                  runMoviesAnalysis(chosenTitle);
                }}
              />
            </div>
          ) : (
          <section className="rounded-[1.6rem] bg-[#F6F3EE] border border-[#DED7CB] shadow-[0_12px_26px_rgba(0,0,0,0.1)] px-3 py-3 space-y-2.5">
            <SegmentedToggle
              value={moviesSearchType}
              onChange={(v) => setMoviesSearchType(v as MoviesSearchType)}
              options={[
                { id: 'movie', label: 'FILME' },
                { id: 'series', label: 'SÉRIE' }
              ]}
            />
            <QuickSuggestionsRow
              items={QUICK_SUGGESTIONS.movies[moviesSearchType]}
              onSelect={(value) => {
                setMoviesQuery(value);
                setMoviesShowHistory(false);
                setMoviesShowResults(false);
              }}
            />
            <SearchInput
              value={moviesQuery}
              placeholder={moviesSearchType === 'movie' ? "Ex.: Matrix, Interestelar, O Poderoso Chefão..." : "Ex.: Dark, Breaking Bad, Lost..."}
              loading={moviesSearchLoading}
              showCameraButton
              mediaKind="movie"
              showSuggestions={(moviesShowResults || moviesShowHistory) && !moviesLoading}
              suggestions={moviesSuggestions}
              onChange={(v) => {
                const n = v.replace(/^\s+/, '').replace(/\s{2,}/g, ' ');
                setMoviesQuery(n);
                if (normalize(n).length === 0) { setMoviesShowResults(false); setMoviesShowHistory(false); }
              }}
              onFocus={() => {
                const n = normalize(moviesQuery);
                const hist = moviesSearchType === 'movie' ? recentMovies : recentSeries;
                if (n.length === 0 && hist.length > 0) { setMoviesShowHistory(true); setMoviesShowResults(false); }
                else if (n.length >= 2 && moviesSearchResults.length > 0) setMoviesShowResults(true);
              }}
              onBlur={() => window.setTimeout(() => { setMoviesShowResults(false); setMoviesShowHistory(false); }, 100)}
              onSubmit={runMoviesAnalysis}
              onSelectSuggestion={(title, poster) => { setMoviesQuery(title); setSelectedMoviePoster(poster || null); setMoviesShowHistory(false); setMoviesShowResults(false); }}
            />
            <div className="space-y-2">
              <label className="block text-[#3A2E24] text-sm font-semibold">Modo spoiler</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setMoviesSpoilerMode(false)}
                  className={`h-9 rounded-xl border flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${!moviesSpoilerMode ? 'bg-[#F3E4CA] border-[#CFA14F] text-[#8D621F]' : 'bg-white border-[#DED7CB] text-[#8F8478]'}`}
                >
                  <Eye size={16} strokeWidth={1.6} />
                  SEM SPOILER
                </button>
                <button
                  onClick={() => setMoviesSpoilerMode(true)}
                  className={`h-9 rounded-xl border flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${moviesSpoilerMode ? 'bg-[#F3E4CA] border-[#CFA14F] text-[#8D621F]' : 'bg-white border-[#DED7CB] text-[#8F8478]'}`}
                >
                  <EyeOff size={16} strokeWidth={1.6} />
                  COM SPOILER
                </button>
              </div>
            </div>
            <p className="text-[11px] text-[#7D6B58] leading-snug">
              Análise completa automática: essência, notas, personagens, simbolismos, curiosidades e 10 grandes pensadores.
            </p>
            <InterpretButton disabled={moviesLoading || normalize(moviesQuery).length === 0} loading={moviesLoading} onClick={runMoviesAnalysis} />
            {moviesError && <p className="text-red-700 bg-red-100 border border-red-200 rounded-xl px-4 py-3 text-sm">{moviesError}</p>}
          </section>
          )}
          {!moviesResult && moviesSubMode === 'decipher' && <div className={forceMobileView ? '' : 'md:hidden'}>{movieSuggestionsNode}</div>}
        </div>

        {(moviesResult || moviesSubMode === 'decipher') && (
        <div className={moviesResult ? 'w-full' : (forceMobileView ? 'hidden' : 'hidden md:block w-full')}>
          {moviesResult ? (
            <DecifraResultScreen
              result={moviesResult}
              title={moviesResult?.info?.originalTitle || moviesQuery}
              onNewSearch={() => setMoviesResult(null)}
              bannerImage={MOVIES_HERO_URL}
              artistImage={selectedMoviePoster || PREMIUM_AVATAR_URL}
              mediaType="movie"
              isSeries={moviesSearchType === 'series'}
              spoilerMode={moviesSpoilerMode}
              onSelectRelatedQuery={(nextTitle) => {
                setMoviesQuery(nextTitle);
                runMoviesAnalysis(nextTitle);
              }}
            />
          ) : (
            renderDesktopEmptyState('um filme ou série', Film, movieSuggestionsNode)
          )}
        </div>
        )}
      </div>
    );
  };

  const renderBooks = () => {
    const booksCards = (
      <OfflineLibrarySection
        entries={offlineBooks}
        emptySuggestions={QUICK_SUGGESTIONS.books[booksSearchType]}
        onOpenEntry={(entry) => {
          setBooksQuery(entry.title);
          setSelectedBookPoster(entry.poster || null);
          setBooksResult(entry.analysis);
        }}
        onRemoveEntry={(id) => {
          removeOfflineAnalysis('book', id).then(setOfflineBooks);
        }}
        onSelectSuggestion={(title) => {
          setBooksQuery(title);
        }}
      />
    );

    const hideBooksChrome = booksSubMode !== 'decipher' && booksAdvisorHasResult;

    return (
      <div className={forceMobileView ? (booksResult ? "h-full" : "h-full flex flex-col gap-2") : (booksSubMode === 'decipher' ? "md:grid md:grid-cols-[410px_1fr] lg:grid-cols-[430px_1fr] md:gap-6 md:items-start flex flex-col gap-2" : "flex flex-col gap-3 max-w-4xl mx-auto w-full")}>
        <div className={`${booksResult ? (forceMobileView ? 'hidden' : 'hidden md:flex') : 'flex'} flex-col gap-2.5`}>
          {!hideBooksChrome && <HeaderBlock title="Livros" subtitle="Descubra temas, símbolos e camadas da leitura" image={BOOKS_HERO_URL} tall />}
          {!hideBooksChrome && (
          <div className="grid grid-cols-4 gap-1.5 rounded-2xl bg-[#EAE2D4] border border-[#D8CBB8] p-1">
            {[
              { id: 'decipher' as const, label: 'Decifrar' },
              { id: 'worth' as const, label: 'Vale a Pena?' },
              { id: 'match' as const, label: 'Match %' },
              { id: 'similar' as const, label: 'Parecidos' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setBooksAdvisorHasResult(false);
                  setBooksSubMode(tab.id);
                }}
                className={`py-1.5 px-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer truncate ${
                  booksSubMode === tab.id
                    ? 'bg-[#642D2D] text-[#FAF7F1] shadow-sm'
                    : 'text-[#5A4736] hover:bg-[#F5EFE3]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          )}
          {booksSubMode !== 'decipher' ? (
            <MovieAdvisorPanel
              subMode={booksSubMode}
              mediaType="book"
              onChangeSubMode={(next) => {
                setBooksAdvisorHasResult(false);
                setBooksSubMode(next);
              }}
              onHasResultChange={setBooksAdvisorHasResult}
              onDecipherTitle={(chosenTitle) => {
                setBooksAdvisorHasResult(false);
                setBooksSubMode('decipher');
                setBooksSearchType('book');
                setBooksQuery(chosenTitle);
                runBooksAnalysis(chosenTitle);
              }}
            />
          ) : (
          <section className="rounded-[1.6rem] bg-[#F2EEE8] border border-[#DED7CB] shadow-[0_12px_26px_rgba(0,0,0,0.12)] p-3 space-y-2.5">
            <SegmentedToggle value={booksSearchType} onChange={(v) => setBooksSearchType(v as BooksSearchType)} options={[{ id: 'book', label: 'LIVRO' }, { id: 'author', label: 'AUTOR' }]} />
            <QuickSuggestionsRow
              items={QUICK_SUGGESTIONS.books[booksSearchType]}
              onSelect={(value) => {
                setBooksQuery(value);
                setBooksShowHistory(false);
                setBooksShowResults(false);
              }}
            />
            <SearchInput
              value={booksQuery}
              placeholder={booksSearchType === 'book' ? "Ex.: 1984, Dom Casmurro, O Hobbit..." : "Ex.: Machado de Assis, Tolkien, C. S. Lewis..."}
              loading={booksSearchLoading}
              showCameraButton
              mediaKind="book"
              showSuggestions={(booksShowResults || booksShowHistory) && !booksLoading}
              suggestions={booksSuggestions}
              onChange={(v) => {
                const n = v.replace(/^\s+/, '').replace(/\s{2,}/g, ' ');
                setBooksQuery(n);
                if (normalize(n).length === 0) { setBooksShowResults(false); setBooksShowHistory(false); }
              }}
              onFocus={() => {
                const n = normalize(booksQuery);
                const hist = booksSearchType === 'book' ? recentBooks : recentAuthors;
                if (n.length === 0 && hist.length > 0) { setBooksShowHistory(true); setBooksShowResults(false); }
                else if (n.length >= 2 && booksSearchResults.length > 0) setBooksShowResults(true);
              }}
              onBlur={() => window.setTimeout(() => { setBooksShowResults(false); setBooksShowHistory(false); }, 100)}
              onSubmit={runBooksAnalysis}
              onSelectSuggestion={(title, poster) => { setBooksQuery(title); setSelectedBookPoster(poster || null); setBooksShowHistory(false); setBooksShowResults(false); }}
            />
            <div className="space-y-2">
              <label className="block text-[#3A2E24] text-sm font-semibold">Modo spoiler</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setBooksSpoilerMode(false)}
                  className={`h-9 rounded-xl border flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${!booksSpoilerMode ? 'bg-[#F3E4CA] border-[#CFA14F] text-[#8D621F]' : 'bg-white border-[#DED7CB] text-[#8F8478]'}`}
                >
                  <Eye size={16} strokeWidth={1.6} />
                  SEM SPOILER
                </button>
                <button
                  type="button"
                  onClick={() => setBooksSpoilerMode(true)}
                  className={`h-9 rounded-xl border flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${booksSpoilerMode ? 'bg-[#F3E4CA] border-[#CFA14F] text-[#8D621F]' : 'bg-white border-[#DED7CB] text-[#8F8478]'}`}
                >
                  <EyeOff size={16} strokeWidth={1.6} />
                  COM SPOILER
                </button>
              </div>
            </div>
            <p className="text-[11px] text-[#7D6B58] leading-snug">
              Análise literária completa automática: tese, personagens, simbolismos, contexto, curiosidades e 10 pensadores.
            </p>
            <InterpretButton disabled={booksLoading || normalize(booksQuery).length === 0} loading={booksLoading} onClick={runBooksAnalysis} />
            {booksError && <p className="text-red-700 bg-red-100 border border-red-200 rounded-xl px-4 py-3 text-sm">{booksError}</p>}
          </section>
          )}
          {!booksResult && booksSubMode === 'decipher' && <div className={forceMobileView ? '' : 'md:hidden'}>{booksCards}</div>}
        </div>

        {(booksResult || booksSubMode === 'decipher') && (
        <div className={booksResult ? 'w-full' : (forceMobileView ? 'hidden' : 'hidden md:block w-full')}>
          {booksResult ? (
            <DecifraResultScreen
              result={booksResult}
              title={booksSearchType === 'book' ? booksResult?.info?.originalTitle || booksQuery : booksQuery}
              onNewSearch={() => setBooksResult(null)}
              bannerImage={BOOKS_HERO_URL}
              artistImage={selectedBookPoster || PREMIUM_AVATAR_URL}
              mediaType="book"
              spoilerMode={booksSpoilerMode}
            />
          ) : (
            renderDesktopEmptyState('um livro ou autor', BookOpen, booksCards)
          )}
        </div>
        )}
      </div>
    );
  };

  const renderStore = () => (
    <StoreView
      selectedPlan={selectedPlan}
      userPlan={userPlan === 'free' ? 'free' : 'premium'}
      purchaseState={purchaseState === 'restored' ? 'success' : purchaseState}
      purchaseError={purchaseError}
      onSelectPlan={(planId) => {
        setSelectedPlan(planId);
        setPurchaseState('selectingPlan');
      }}
      onSubscribe={handleSubscribe}
      onOpenSupport={openSupport}
      forceMobile={forceMobileView}
    />
  );

  const renderSettings = () => (
    <div className="h-full flex flex-col gap-3 max-w-3xl mx-auto w-full">
      <SettingsHeader />
      <PremiumAccountCard userPlan={userPlan} onClick={() => setShowAccountModal(true)} />
      <section className="space-y-2">
        <h3 className="text-[1.45rem] serif text-[var(--dv-text)] leading-none">Preferências</h3>
        <div className="rounded-3xl bg-white border border-[#DED7CB] px-4">
          {isLoggedIn && isAdminEmail(userEmail) && (
            <SettingsRow
              icon={<Shield size={16} strokeWidth={1.8} className="text-[#642D2D]" />}
              title="Painel do Gestor (Admin)"
              subtitle="Usuários, pesquisas, vouchers e WhatsApp"
              onClick={() => setShowAdminDashboard(true)}
            />
          )}
          <SettingsRow icon={<User size={16} strokeWidth={1.5} className="text-[#8A7763]" />} title="Conta" subtitle="Gerencie seus dados e assinatura" onClick={() => setShowAccountModal(true)} />
          <SettingsRow icon={<Bell size={16} strokeWidth={1.5} className="text-[#8A7763]" />} title="Notificações" subtitle="Receba alertas e novidades" right={<ToggleSwitch checked={notificationsEnabled} onChange={setNotificationsEnabled} />} />
          <SettingsRow icon={<Moon size={16} strokeWidth={1.5} className="text-[#8A7763]" />} title="Tema" subtitle="Escolha entre claro ou escuro" right={<ToggleSwitch checked={themeMode === 'dark'} onChange={(v) => setThemeMode(v ? 'dark' : 'light')} />} />
          <SettingsRow
            icon={<Languages size={16} strokeWidth={1.5} className="text-[#8A7763]" />}
            title="Idioma"
            subtitle={language}
            onClick={() => {
              setLanguage('Português (Brasil)');
              setToast('Idioma atual: Português (Brasil)');
            }}
          />
          <SettingsRow icon={<Shield size={16} strokeWidth={1.5} className="text-[#8A7763]" />} title="Privacidade" subtitle="Gerencie sua privacidade e dados" onClick={() => setShowPrivacyModal(true)} />
          <SettingsRow icon={<RotateCcw size={16} strokeWidth={1.5} className="text-[#8A7763]" />} title="Restaurar compras" subtitle="Recupere suas compras anteriores" onClick={handleRestorePurchases} />
          <SettingsRow icon={<CircleHelp size={16} strokeWidth={1.5} className="text-[#8A7763]" />} title="Ajuda" subtitle="Dúvidas frequentes e suporte" onClick={openSupport} />
          <SettingsRow icon={<Info size={16} strokeWidth={1.5} className="text-[#8A7763]" />} title="Sobre o app" subtitle={`Versão ${APP_VERSION}`} onClick={() => setShowAboutModal(true)} />
        </div>
      </section>
      <section className="space-y-2">
        <h3 className="text-[1.45rem] serif text-[var(--dv-text)] leading-none">Suporte</h3>
        <SupportCard onClick={openSupport} />
      </section>
      {restorePurchasesState === 'processingPayment' && <p className="text-sm text-[var(--dv-text-muted)]">Restaurando compras...</p>}
    </div>
  );

  const renderHome = () => {
    const discoveries = [
      { id: 'final', title: 'FINAL EXPLICADO', subtitle: 'Desvende desfechos e viradas ocultas', image: HOME_DISCOVERY_FINAL_URL, targetTab: 'movies_series' as AppTab },
      { id: 'camadas', title: 'CAMADAS OCULTAS', subtitle: 'Símbolos e referências nas entrelinhas', image: HOME_DISCOVERY_CAMADAS_URL, targetTab: 'books' as AppTab },
      { id: 'mensagem', title: 'MENSAGEM CENTRAL', subtitle: 'A tese profunda por trás da obra', image: HOME_DISCOVERY_MENSAGEM_URL, targetTab: 'music' as AppTab },
    ];

    const progress = Math.min(100, Math.round(((recentMovies.length + recentSeries.length + recentBooks.length + recentTracks.length) / 12) * 100));

    return (
      <div className={`flex flex-col ${forceMobileView ? 'h-[calc(100dvh-84px)] overflow-hidden gap-2.5' : 'h-[calc(100dvh-84px)] overflow-hidden gap-2.5 md:h-auto md:overflow-visible md:gap-5'}`}>
        {/* Topo: Hero Wide no Desktop / Proporcional no Mobile */}
        <div className={forceMobileView ? 'flex-[1.2] min-h-[112px]' : 'flex-[1.2] min-h-[112px] md:flex-none'}>
          <HomeHeroBanner
            onOpenSettings={() => setActiveTab('settings')}
            onExplore={() => setActiveTab('movies_series')}
            forceMobile={forceMobileView}
          />
        </div>

        {/* Barra Horizontal de Status */}
        <div className={forceMobileView ? 'flex-[1.05] min-h-[100px]' : 'flex-[1.05] min-h-[100px] md:flex-none'}>
          <HomeStatusCard
            progress={progress}
            onStatistics={() => setToast('Abrindo estatísticas...')}
            onHistory={() => setToast('Abrindo histórico...')}
            forceMobile={forceMobileView}
          />
        </div>

        {/* Acesso Rápido */}
        <section className={`flex flex-col gap-1.5 ${forceMobileView ? 'flex-[1.55] min-h-0' : 'flex-[1.55] min-h-0 md:flex-none md:gap-2.5'}`}>
          <h3 className="text-[1.12rem] md:text-xs md:uppercase md:tracking-[0.16em] serif md:font-sans font-semibold text-[var(--dv-text)] md:text-[var(--dv-text-muted)] leading-none shrink-0">
            Acesso Rápido
          </h3>
          <div className={`grid grid-cols-3 ${forceMobileView ? 'flex-1 min-h-0 grid-rows-2 gap-2.5' : 'flex-1 min-h-0 grid-rows-2 gap-2.5 md:flex-none md:grid-cols-6 md:grid-rows-1 md:gap-3'}`}>
            {[
              { title: 'Filmes e Séries', sub: 'Cinema e séries', icon: Film, tab: 'movies_series' },
              { title: 'Livros', sub: 'Literatura e subtexto', icon: BookOpen, tab: 'books' },
              { title: 'Músicas', sub: 'Letras e emoção', icon: Music2, tab: 'music' },
              { title: 'Favoritos', sub: 'Obras salvas', icon: Heart, tab: 'home' },
              { title: 'Tendências', sub: 'Em alta hoje', icon: TrendingUp, tab: 'home' },
              { title: 'Loja', sub: 'Planos Premium', icon: ShoppingBag, tab: 'store' },
            ].map(({ title, sub, icon: Icon, tab }) => (
              <button
                key={title}
                onClick={() => {
                  if (tab === 'home' && title === 'Favoritos') setToast('Abrindo favoritos...');
                  else if (tab === 'home' && title === 'Tendências') setToast('Abrindo tendências...');
                  else setActiveTab(tab as AppTab);
                }}
                className={`${forceMobileView ? 'h-full' : 'h-full md:h-auto md:min-h-[104px]'} rounded-[1rem] md:rounded-2xl bg-[var(--dv-surface)] border border-[var(--dv-border)] shadow-[0_4px_12px_rgba(0,0,0,0.14)] p-2 md:p-3 flex flex-col items-center justify-center gap-1.5 hover:border-[var(--dv-primary)] transition-colors cursor-pointer`}
              >
                <span className="w-8 h-8 md:w-10 md:h-10 rounded-full md:rounded-xl bg-[var(--dv-icon-bg)] border border-[var(--dv-border)] flex items-center justify-center text-[var(--dv-primary)]">
                  <Icon size={16} strokeWidth={1.6} />
                </span>
                <span className="text-[0.68rem] md:text-xs leading-tight text-center serif font-semibold text-[var(--dv-text)]">{title}</span>
                {!forceMobileView && (
                  <span className="hidden md:block text-[10px] text-[var(--dv-text-muted)] text-center leading-tight">{sub}</span>
                )}
              </button>
            ))}
          </div>
        </section>

        {/* Sua Descoberta Hoje */}
        <section className={`flex flex-col gap-1.5 shrink-0 ${forceMobileView ? '' : 'md:gap-2.5'}`}>
          <h3 className="text-[1.12rem] md:text-xs md:uppercase md:tracking-[0.16em] serif md:font-sans font-semibold text-[var(--dv-text)] md:text-[var(--dv-text-muted)] leading-none shrink-0">
            Sua Descoberta Hoje
          </h3>
          <div className={`grid grid-cols-3 gap-2.5 ${forceMobileView ? '' : 'md:gap-4'}`}>
            {discoveries.map((card) => (
              <button
                key={card.id}
                onClick={() => {
                  setActiveTab(card.targetTab);
                  setToast(`Sugestão "${card.title}" aplicada.`);
                }}
                className={`relative w-full ${forceMobileView ? 'aspect-square' : 'aspect-square md:aspect-[16/9]'} rounded-2xl overflow-hidden shadow-md text-left bg-[var(--dv-surface)] border border-[var(--dv-border)] hover:border-[var(--dv-primary)] group cursor-pointer`}
              >
                <img src={card.image} alt={card.title} className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300" />
                {!forceMobileView && (
                  <div className="hidden md:flex absolute inset-0 bg-gradient-to-t from-[#181511]/90 via-[#181511]/25 to-transparent flex-col justify-end p-4">
                    <div className="flex items-end justify-between gap-2">
                      <div>
                        <p className="serif text-base font-bold text-[#E5D6BA] leading-tight">{card.title}</p>
                        <p className="text-xs text-[#E5D6BA]/80 mt-0.5">{card.subtitle}</p>
                      </div>
                      <span className="w-7 h-7 rounded-full border border-[#C1A477]/50 bg-[#181511]/60 flex items-center justify-center text-[#C1A477] shrink-0">
                        <ChevronRight size={14} />
                      </span>
                    </div>
                  </div>
                )}
              </button>
            ))}
          </div>
        </section>

        {!forceMobileView && (
          <footer className="hidden md:block text-center pt-4 pb-2 border-t border-[var(--dv-border)]/50">
            <p className="editorial italic text-xs text-[var(--dv-text-muted)]">
              “Toda obra esconde um segredo.”
            </p>
            <p className="text-[10px] tracking-[0.22em] uppercase text-[var(--dv-text-muted)]/70 mt-1">
              FERTAISE TECH
            </p>
          </footer>
        )}
      </div>
    );
  };

  useEffect(() => {
    if (!isLoggedIn || !userId) return;
    saveUserProgressToCloud(userId, {
      recentMovies,
      recentSeries,
      recentBooks,
      recentAuthors,
      recentTracks,
      recentArtists,
    });
  }, [isLoggedIn, userId, recentMovies, recentSeries, recentBooks, recentAuthors, recentTracks, recentArtists]);

  const [showSplash, setShowSplash] = useState<boolean>(() => {
    if (typeof window === 'undefined' || import.meta.env.MODE === 'test') return false;
    if (safeSessionGet('dv_splash_seen') === '1') return false;
    return true;
  });
  const [splashFading, setSplashFading] = useState(false);

  useEffect(() => {
    if (!showSplash) return;
    const t1 = window.setTimeout(() => setSplashFading(true), 1000);
    const t2 = window.setTimeout(() => {
      setShowSplash(false);
      try { sessionStorage.setItem('dv_splash_seen', '1'); } catch {}
    }, 1450);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [showSplash]);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const forceMobileView = useMemo(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('view') === 'mobile',
    []
  );

  const sidebarItems: Array<{ id: AppTab; label: string; icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }> }> = [
    { id: 'home', label: 'Início', icon: House },
    { id: 'movies_series', label: 'Filmes e Séries', icon: Film },
    { id: 'books', label: 'Livros', icon: BookOpen },
    { id: 'music', label: 'Músicas', icon: Music2 },
    { id: 'store', label: 'Loja Premium', icon: ShoppingBag },
    { id: 'settings', label: 'Configurações', icon: Settings },
  ];

  return (
    <div className={`min-h-dvh w-full ${themeMode === 'dark' ? 'theme-dark' : 'theme-light'} bg-[var(--dv-bg)] text-[var(--dv-text)] flex flex-col ${forceMobileView ? '' : 'md:flex-row'} dv-parchment-texture`}>
      {isOffline && (
        <div
          role="status"
          className="fixed top-0 inset-x-0 z-[4500] bg-[#642D2D] text-[#FAF7F1] text-center text-xs font-semibold py-1.5 px-3 shadow-md"
        >
          Sem conexão com a internet. Algumas funções exigem rede.
        </div>
      )}
      {showSplash && (
        <div
          className={`fixed inset-0 z-[5000] bg-[#181511] flex items-center justify-center transition-opacity duration-500 ${splashFading ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
          aria-hidden="true"
        >
          <img
            src="/brand/splash-full.png?v=dv2"
            alt="Decifra Da Vinci"
            className="w-full h-full object-cover"
          />
        </div>
      )}

      {/* Sidebar Lateral Desktop estilo Exegese Pura & Simples */}
      {!forceMobileView && (
        <aside
          className={`hidden md:flex flex-col justify-between shrink-0 sticky top-0 h-dvh border-r border-[var(--dv-border)] bg-[var(--dv-nav-bg)] transition-all duration-200 z-[900] ${
            sidebarCollapsed ? 'w-[78px] px-2.5 py-4' : 'w-64 px-4 py-5'
          }`}
        >
          <div className="space-y-4">
            {/* Marca + Botão recolher */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('home')}
                className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
              >
                <img
                  src="/brand/logo-circular-512.png"
                  alt="Decifra Da Vinci"
                  className="w-10 h-10 rounded-full object-cover border border-[var(--dv-primary)] shrink-0 shadow"
                />
                {!sidebarCollapsed && (
                  <div className="min-w-0">
                    <span className="serif text-base font-bold tracking-[0.08em] text-[var(--dv-text)] block leading-none truncate">
                      DECIFRA
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--dv-primary)] block mt-1">
                      DA VINCI
                    </span>
                  </div>
                )}
              </button>
              <button
                type="button"
                onClick={() => setSidebarCollapsed((c) => !c)}
                className="w-8 h-8 rounded-lg border border-[var(--dv-border)] bg-[var(--dv-surface)] text-[var(--dv-text-muted)] hover:text-[var(--dv-primary)] flex items-center justify-center shrink-0 cursor-pointer"
                aria-label={sidebarCollapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'}
              >
                {sidebarCollapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
              </button>
            </div>

            {/* Card do Usuário */}
            <button
              type="button"
              onClick={() => (isLoggedIn ? setShowAccountModal(true) : setShowLoginModal(true))}
              className={`w-full rounded-2xl bg-[var(--dv-surface)] border border-[var(--dv-border)] hover:border-[var(--dv-primary)] transition-colors flex items-center gap-3 text-left cursor-pointer ${
                sidebarCollapsed ? 'p-1.5 justify-center' : 'p-2.5'
              }`}
            >
              <img
                src={userProfile?.photoURL || PREMIUM_AVATAR_URL}
                alt="Usuário"
                className="w-9 h-9 rounded-full object-cover border border-[var(--dv-primary)]/60 shrink-0"
              />
              {!sidebarCollapsed && (
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[var(--dv-text)] truncate">
                    {isLoggedIn ? (userProfile?.displayName || userEmail || 'Minha Conta') : 'Entrar na conta'}
                  </p>
                  <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-[var(--dv-icon-bg)] border border-[var(--dv-border)] text-[9px] font-extrabold uppercase tracking-wider text-[var(--dv-primary)]">
                    {userPlan === 'premium' ? 'PREMIUM' : 'FREE'}
                  </span>
                </div>
              )}
            </button>

            {/* Navegação Vertical */}
            <div className="space-y-1 pt-1">
              {sidebarItems.map(({ id, label, icon: Icon }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    title={sidebarCollapsed ? label : undefined}
                    className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all cursor-pointer ${
                      sidebarCollapsed ? 'justify-center px-2' : ''
                    } ${
                      isActive
                        ? 'bg-[#C1A477]/20 text-[var(--dv-primary)] border border-[#C1A477]/45 font-semibold shadow-sm'
                        : 'text-[var(--dv-text-muted)] hover:text-[var(--dv-text)] hover:bg-[var(--dv-surface)] border border-transparent'
                    }`}
                  >
                    <Icon size={18} strokeWidth={1.7} className="shrink-0" />
                    {!sidebarCollapsed && <span className="truncate">{label}</span>}
                  </button>
                );
              })}

              {isLoggedIn && isAdminEmail(userEmail) && (
                <button
                  type="button"
                  onClick={() => setShowAdminDashboard(true)}
                  title={sidebarCollapsed ? 'Painel Admin' : undefined}
                  className={`w-full mt-2 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold border border-[var(--dv-border)] bg-[var(--dv-surface)] text-[var(--dv-text)] hover:border-[var(--dv-primary)] transition-colors cursor-pointer ${
                    sidebarCollapsed ? 'justify-center px-2' : ''
                  }`}
                >
                  <Shield size={18} strokeWidth={1.7} className="text-[var(--dv-primary)] shrink-0" />
                  {!sidebarCollapsed && <span className="truncate">Painel Admin</span>}
                </button>
              )}
            </div>
          </div>

          {!sidebarCollapsed && (
            <div className="pt-4 border-t border-[var(--dv-border)] text-center">
              <p className="editorial italic text-[11px] text-[var(--dv-text-muted)]">
                “Toda obra esconde um segredo.”
              </p>
              <p className="text-[9px] tracking-[0.22em] uppercase text-[var(--dv-text-muted)]/70 mt-1">
                FERTAISE TECH
              </p>
            </div>
          )}
        </aside>
      )}

      <div className={`w-full ${forceMobileView ? 'max-w-[390px] shadow-2xl border-x border-[#DED7CB] mx-auto' : 'flex-1 min-w-0'} flex flex-col mobile-shell`}>
        <main
          className={`w-full ${
            forceMobileView
              ? 'px-3.5 pt-2.5 pb-20'
              : activeTab === 'home' || activeTab === 'store'
              ? 'px-3.5 pt-2.5 pb-[70px] md:max-w-7xl md:mx-auto md:px-8 md:py-6'
              : 'px-3.5 pt-3 pb-24 md:max-w-7xl md:mx-auto md:px-8 md:py-6'
          } flex-1`}
        >
          {(musicLoading || moviesLoading || booksLoading) && (
            <DecipheringOverlay 
              progress={decipherProgress} 
              message={decipherMessage} 
              theme={themeMode} 
            />
          )}
          <Suspense fallback={<div className="py-12 text-center text-sm opacity-70">Carregando...</div>}>
            {activeTab === 'home' && renderHome()}
            {activeTab === 'music' && renderMusic()}
            {activeTab === 'store' && renderStore()}
            {activeTab === 'settings' && renderSettings()}
            {activeTab === 'movies_series' && renderMovies()}
            {activeTab === 'books' && renderBooks()}
          </Suspense>
        </main>
      </div>
      <BottomNav activeTab={activeTab} onChange={setActiveTab} forceMobile={forceMobileView} />

      {showPaywallModal && (
        <div className="fixed inset-0 z-[2000] bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-sm w-full rounded-2xl bg-white text-[#2A2119] p-5 space-y-3 shadow-2xl">
            <p className="text-2xl serif">Limite diário atingido</p>
            <p className="text-sm text-[#6A5E52]">
              Você usou suas análises gratuitas de hoje. Desbloqueie análises ilimitadas e os 10 pensadores com o Decifra Premium.
            </p>
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => setShowPaywallModal(false)} className="flex-1 py-2 border rounded-xl text-sm">Depois</button>
              <button
                type="button"
                onClick={() => {
                  setShowPaywallModal(false);
                  setActiveTab('store');
                }}
                className="flex-1 py-2 bg-amber-600 text-white rounded-xl text-sm font-semibold"
              >
                Ver Planos
              </button>
            </div>
          </div>
        </div>
      )}

      {showLoginModal && (
        <LoginModal
          onClose={() => setShowLoginModal(false)}
          onSuccess={(email) => {
            setShowLoginModal(false);
            setToast(`Bem-vindo, ${email}!`);
          }}
        />
      )}

      {showAccountModal && (
        <div className="fixed inset-0 z-[2000] bg-black/40 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-white text-[#2A2119] p-5 space-y-3">
            <p className="text-2xl serif text-[#2A2119]">Conta</p>
            {userProfile?.photoURL && (
              <div className="flex items-center gap-3">
                <img
                  src={userProfile.photoURL}
                  alt={userProfile.displayName || 'Avatar'}
                  className="w-12 h-12 rounded-full object-cover border border-[#C1A477]"
                />
                <div className="text-sm">
                  <p className="font-semibold text-[#2A2119]">{userProfile.displayName || 'Usuário'}</p>
                  {userProfile.whatsapp && (
                    <p className="text-xs text-[#6A5E52]">WhatsApp: {formatWhatsappInput(userProfile.whatsapp)}</p>
                  )}
                </div>
              </div>
            )}
            <p>E-mail: {userEmail || 'Visitante (não autenticado)'}</p>
            <p>Plano: {userPlan.toUpperCase()}</p>
            <p>Status da assinatura: {userPlan === 'free' ? 'Inativo' : 'Ativo'}</p>
            {isLoggedIn && (
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => {
                    setShowAccountModal(false);
                    setEditingProfile(true);
                    setShowCompleteProfileModal(true);
                  }}
                  className="flex-1 py-2 text-xs font-medium border border-[#C1A477] text-[#2A2119] rounded-lg hover:bg-[#F7F3EC]"
                >
                  Editar perfil / WhatsApp
                </button>
                {isAdminEmail(userEmail) && (
                  <button
                    onClick={() => {
                      setShowAccountModal(false);
                      setShowAdminDashboard(true);
                    }}
                    className="flex-1 py-2 text-xs font-semibold bg-[#642D2D] text-[#E5D6BA] rounded-lg hover:bg-[#7A3737]"
                  >
                    Painel do Gestor
                  </button>
                )}
              </div>
            )}
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setConfirmDeleteAccount(false);
                  setShowAccountModal(false);
                }}
                className="flex-1 py-2 border rounded-lg"
              >
                Fechar
              </button>
              {isLoggedIn ? (
                <button
                  onClick={async () => {
                    await logoutUser();
                    setUserPlan('free');
                    localStorage.setItem('cine_exegese_plan', 'free');
                    setConfirmDeleteAccount(false);
                    setShowAccountModal(false);
                    setToast('Logout realizado.');
                  }}
                  className="flex-1 py-2 bg-zinc-800 text-white rounded-lg"
                >
                  Logout
                </button>
              ) : (
                <button
                  onClick={() => {
                    setShowAccountModal(false);
                    setShowLoginModal(true);
                  }}
                  className="flex-1 py-2 bg-amber-600 text-white rounded-lg"
                >
                  Entrar
                </button>
              )}
            </div>
            {isLoggedIn && (
              <div className="pt-3 border-t border-[#E6DFD3] space-y-2">
                {!confirmDeleteAccount ? (
                  <button
                    onClick={() => setConfirmDeleteAccount(true)}
                    className="w-full py-2 text-sm text-red-700 border border-red-200 rounded-lg hover:bg-red-50 transition-colors"
                  >
                    Excluir minha conta e dados
                  </button>
                ) : (
                  <div className="rounded-xl bg-red-50 border border-red-200 p-3 space-y-2">
                    <p className="text-xs text-red-900">
                      Esta ação é irreversível e apagará sua conta e todo o histórico de interpretações imediatamente.
                    </p>
                    <div className="flex gap-2">
                      <button
                        disabled={deletingAccount}
                        onClick={() => setConfirmDeleteAccount(false)}
                        className="flex-1 py-1.5 text-xs border border-red-300 text-red-900 rounded-lg bg-white"
                      >
                        Cancelar
                      </button>
                      <button
                        disabled={deletingAccount}
                        onClick={async () => {
                          setDeletingAccount(true);
                          try {
                            await deleteUserAccount();
                            localStorage.clear();
                            setUserPlan('free');
                            setConfirmDeleteAccount(false);
                            setShowAccountModal(false);
                            setToast('Conta e dados excluídos com sucesso.');
                          } catch (err: any) {
                            setToast(err?.message || 'Erro ao excluir conta. Tente novamente.');
                          } finally {
                            setDeletingAccount(false);
                          }
                        }}
                        className="flex-1 py-1.5 text-xs bg-red-700 text-white font-semibold rounded-lg disabled:opacity-50"
                      >
                        {deletingAccount ? 'Excluindo...' : 'Confirmar exclusão'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {showPrivacyModal && (
        <div className="fixed inset-0 z-[2000] bg-black/40 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-white text-[#2A2119] p-5 space-y-3">
            <p className="text-2xl serif text-[#2A2119]">Privacidade e Termos</p>
            <p className="text-sm text-[#5F5449]">
              Consulte nossos documentos oficiais, solicite exclusão de dados ou reporte conteúdo gerado pela IA.
            </p>
            <div className="flex flex-col gap-2 text-sm">
              <a
                href="/politica-de-privacidade.html"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-3 rounded-lg border border-[#DED7CB] text-[#2A2119] hover:bg-[#F7F3EC] text-center font-medium"
              >
                Política de Privacidade
              </a>
              <a
                href="/termos-de-uso.html"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-3 rounded-lg border border-[#DED7CB] text-[#2A2119] hover:bg-[#F7F3EC] text-center font-medium"
              >
                Termos de Uso
              </a>
              <a
                href="/excluir-conta.html"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-3 rounded-lg border border-[#DED7CB] text-[#2A2119] hover:bg-[#F7F3EC] text-center font-medium"
              >
                Exclusão de Conta e Dados
              </a>
              <a
                href="mailto:familiaaraujoft@gmail.com?subject=Reportar%20conte%C3%BAdo%20gerado%20por%20IA%20%E2%80%94%20Decifra"
                className="w-full py-2.5 px-3 rounded-lg border border-[#B87A17] bg-[#FFF4DC] text-[#5A3408] hover:bg-[#FDE9BE] text-center font-semibold"
              >
                Reportar conteúdo gerado por IA
              </a>
            </div>
            <button onClick={() => setShowPrivacyModal(false)} className="w-full py-2 border rounded-lg">Fechar</button>
          </div>
        </div>
      )}

      {showAboutModal && (
        <div className="fixed inset-0 z-[2000] bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-white text-[#2A2119] p-5 space-y-3 shadow-2xl">
            <p className="text-2xl serif font-bold text-[#2A2119]">Sobre o app</p>
            <p className="text-sm text-[#2A2119]">Versão: <strong>{APP_VERSION}</strong></p>
            <p className="text-sm text-[#2A2119]">Build: <strong>decifra-mobile</strong></p>
            <p className="text-sm text-[#5F5449]">Termos de Uso e Política de Privacidade disponíveis em Privacidade.</p>
            <button
              onClick={() => setShowAboutModal(false)}
              className="w-full py-2 border border-[#DED7CB] text-[#2A2119] font-medium rounded-lg hover:bg-[#F7F3EC]"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {showCompleteProfileModal && isLoggedIn && userId && userProfile && (
        <CompleteProfileModal
          uid={userId}
          initialProfile={userProfile}
          allowDismiss={editingProfile}
          onComplete={(updated) => {
            setUserProfile(updated);
            setShowCompleteProfileModal(false);
            setEditingProfile(false);
            setToast('Perfil atualizado com sucesso!');
          }}
          onDismiss={() => {
            setShowCompleteProfileModal(false);
            setEditingProfile(false);
          }}
        />
      )}

      {showAdminDashboard && isLoggedIn && isAdminEmail(userEmail) && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-[2200] bg-black/75 flex items-center justify-center text-[#E5D6BA] text-sm">
              Carregando Painel do Gestor...
            </div>
          }
        >
          <AdminDashboardModal onClose={() => setShowAdminDashboard(false)} />
        </Suspense>
      )}

      {toast && <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-[#2A2119] text-[#F6ECDD] px-4 py-2 rounded-full text-sm shadow-2xl z-[1500]">{toast}</div>}

      <style>{`
        .nav-tab {
          flex: 1;
          height: 100%;
          border: none;
          background: transparent;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 4px;
          color: var(--dv-text-muted);
          transition: all .2s ease;
          position: relative;
        }
        .nav-tab.active { color: var(--dv-primary); }
        .nav-tab.active::after {
          content: '';
          position: absolute;
          width: 46px;
          height: 2px;
          border-radius: 999px;
          background: var(--dv-primary);
          bottom: 2px;
        }
        .tab-icon-wrapper {
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .tab-label {
          font-size: 10px;
          font-weight: 700;
          letter-spacing: .04em;
          line-height: 1;
        }
        @media (max-width: 420px) {
          .tab-label { font-size: 10px; }
        }
        .mobile-shell {
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        .mobile-shell::-webkit-scrollbar {
          width: 0;
          height: 0;
          display: none;
        }
      `}</style>
    </div>
  );
};

export default App;
