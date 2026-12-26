import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Compass,
  DollarSign,
  Film,
  Loader2,
  Plus,
  Scale,
  Search,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Tv,
} from 'lucide-react';
import { useBackLayer } from '../core/navigation-history';
import {
  compareMoviesMatch,
  evaluateMovieWorth,
  getSimilarMovies,
  type AdvisorMediaType,
  type MovieMatchResult,
  type MovieWorthResult,
  type SimilarFilter,
  type SimilarMoviesResult,
} from '../services/movieAdvisor';

export type AdvisorSubMode = 'worth' | 'match' | 'similar';

interface MovieAdvisorPanelProps {
  subMode: AdvisorSubMode;
  mediaType: AdvisorMediaType;
  onChangeSubMode: (mode: AdvisorSubMode) => void;
  onDecipherTitle: (title: string) => void;
  onHasResultChange?: (hasResult: boolean) => void;
}

const VERDICT_STYLES: Record<
  MovieWorthResult['verdictBadge'],
  { bg: string; text: string; border: string; short: string }
> = {
  OBRIGATORIO: {
    bg: 'bg-emerald-900/15',
    text: 'text-emerald-800',
    border: 'border-emerald-600/40',
    short: 'OBRIGATÓRIO',
  },
  VALE_MUITO: {
    bg: 'bg-amber-900/15',
    text: 'text-[#8C5B14]',
    border: 'border-[#C1A477]',
    short: 'VALE MUITO A PENA',
  },
  SE_CURTIR_GENERO: {
    bg: 'bg-[#EDE3D2]',
    text: 'text-[#5A4736]',
    border: 'border-[#CBBBA3]',
    short: 'SE CURTIR O GÊNERO',
  },
  PODE_PULAR: {
    bg: 'bg-red-900/12',
    text: 'text-[#9A231B]',
    border: 'border-[#A32018]/40',
    short: 'PODE PULAR',
  },
};

const getSimilarFilters = (mediaType: AdvisorMediaType): Array<{ id: SimilarFilter; label: string }> => {
  if (mediaType === 'book') {
    return [
      { id: 'all', label: 'Equilibrado' },
      { id: 'high_rated', label: 'Nota Alta' },
      { id: 'big_budget', label: 'Clássico / Profundo' },
      { id: 'twist', label: 'Suspense / Virada' },
      { id: 'short', label: 'Leitura Fluida' },
    ];
  }
  if (mediaType === 'music') {
    return [
      { id: 'all', label: 'Equilibrado' },
      { id: 'high_rated', label: 'Clássicos' },
      { id: 'big_budget', label: 'Letra Profunda' },
      { id: 'twist', label: 'Mesma Vibe' },
      { id: 'short', label: 'Alta Energia' },
    ];
  }
  return [
    { id: 'all', label: 'Equilibrado' },
    { id: 'high_rated', label: 'Nota Alta 7+' },
    { id: 'big_budget', label: 'Alto Orçamento' },
    { id: 'twist', label: 'Suspense / Virada' },
    { id: 'short', label: 'Ágil / Sem Enrolação' },
  ];
};

export const MovieAdvisorPanel: React.FC<MovieAdvisorPanelProps> = ({
  subMode,
  mediaType,
  onChangeSubMode,
  onDecipherTitle,
  onHasResultChange,
}) => {
  // Estado: Vale a Pena?
  const [worthQuery, setWorthQuery] = useState('');
  const [worthLoading, setWorthLoading] = useState(false);
  const [worthError, setWorthError] = useState<string | null>(null);
  const [worthResult, setWorthResult] = useState<MovieWorthResult | null>(null);
  const worthReqId = useRef(0);

  // Estado: Comparar % (1 a 3 filmes de referência + alvo)
  const [matchRefs, setMatchRefs] = useState<string[]>(['']);
  const [matchTarget, setMatchTarget] = useState('');
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [matchResult, setMatchResult] = useState<MovieMatchResult | null>(null);
  const matchReqId = useRef(0);

  // Estado: Indicar Semelhantes (1 a 3 filmes de referência)
  const [similarRefs, setSimilarRefs] = useState<string[]>(['']);
  const [similarFilter, setSimilarFilter] = useState<SimilarFilter>('all');
  const [similarLoading, setSimilarLoading] = useState(false);
  const [similarError, setSimilarError] = useState<string | null>(null);
  const [similarResult, setSimilarResult] = useState<SimilarMoviesResult | null>(null);
  const similarReqId = useRef(0);

  const hasActiveResult =
    (subMode === 'worth' && Boolean(worthResult)) ||
    (subMode === 'match' && Boolean(matchResult)) ||
    (subMode === 'similar' && Boolean(similarResult));

  const clearCurrentResult = () => {
    if (subMode === 'worth') setWorthResult(null);
    else if (subMode === 'match') setMatchResult(null);
    else if (subMode === 'similar') setSimilarResult(null);
  };

  useBackLayer(hasActiveResult, `advisor-result-${subMode}`, clearCurrentResult);

  useEffect(() => {
    onHasResultChange?.(hasActiveResult);
    if (hasActiveResult && typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [hasActiveResult, onHasResultChange]);

  useEffect(() => {
    return () => {
      onHasResultChange?.(false);
    };
  }, [onHasResultChange]);

  const entityLabel =
    mediaType === 'book'
      ? 'livro'
      : mediaType === 'music'
      ? 'música'
      : mediaType === 'series'
      ? 'série'
      : 'filme';
  const entityPluralLabel =
    mediaType === 'book'
      ? 'livros'
      : mediaType === 'music'
      ? 'músicas'
      : mediaType === 'series'
      ? 'séries'
      : 'filmes';
  const worthQuestionTitle =
    mediaType === 'book'
      ? 'Vale a pena ler?'
      : mediaType === 'music'
      ? 'Raio-X da música'
      : 'Vale a pena assistir?';
  const worthSubtitle =
    mediaType === 'book'
      ? 'Veja nota, extensão, ritmo de leitura e veredito honesto antes de começar.'
      : mediaType === 'music'
      ? 'Veja nota, produção sonora, atmosfera e impacto emocional da faixa.'
      : 'Veja nota real, nível de orçamento/produção e veredito honesto antes de dar play.';
  const similarFilters = getSimilarFilters(mediaType);
  const quickExamples =
    mediaType === 'book'
      ? ['1984', 'Dom Casmurro', 'O Hobbit', 'Crime e Castigo']
      : mediaType === 'music'
      ? ['Bohemian Rhapsody', 'Tempo Perdido', 'Imagine', 'Construção']
      : mediaType === 'series'
      ? ['Dark', 'Breaking Bad', 'Severance', 'True Detective']
      : ['Ilha do Medo', 'Seven', 'Interestelar', 'Parasita'];

  const handleEvaluateWorth = async (overrideTitle?: string) => {
    const q = (overrideTitle ?? worthQuery).trim();
    if (!q || worthLoading) return;
    if (overrideTitle) setWorthQuery(overrideTitle);
    const req = ++worthReqId.current;
    setWorthLoading(true);
    setWorthError(null);
    try {
      const data = await evaluateMovieWorth(q, mediaType);
      if (req !== worthReqId.current) return;
      setWorthResult(data);
    } catch (err: any) {
      if (req !== worthReqId.current) return;
      setWorthError(err?.message || 'Não foi possível avaliar agora. Tente novamente.');
    } finally {
      if (req === worthReqId.current) setWorthLoading(false);
    }
  };

  const handleCompareMatch = async () => {
    const refs = matchRefs.map((r) => r.trim()).filter(Boolean).slice(0, 3);
    const target = matchTarget.trim();
    if (refs.length === 0 || !target || matchLoading) return;
    const req = ++matchReqId.current;
    setMatchLoading(true);
    setMatchError(null);
    try {
      const data = await compareMoviesMatch(refs, target, mediaType);
      if (req !== matchReqId.current) return;
      setMatchResult(data);
    } catch (err: any) {
      if (req !== matchReqId.current) return;
      setMatchError(err?.message || 'Não foi possível calcular o Match agora. Tente novamente.');
    } finally {
      if (req === matchReqId.current) setMatchLoading(false);
    }
  };

  const handleGetSimilar = async () => {
    const refs = similarRefs.map((r) => r.trim()).filter(Boolean).slice(0, 3);
    if (refs.length === 0 || similarLoading) return;
    const req = ++similarReqId.current;
    setSimilarLoading(true);
    setSimilarError(null);
    try {
      const data = await getSimilarMovies(refs, mediaType, similarFilter);
      if (req !== similarReqId.current) return;
      setSimilarResult(data);
    } catch (err: any) {
      if (req !== similarReqId.current) return;
      setSimilarError(err?.message || 'Não foi possível buscar indicações agora. Tente novamente.');
    } finally {
      if (req === similarReqId.current) setSimilarLoading(false);
    }
  };

  const updateRefList = (
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    index: number,
    value: string
  ) => {
    const next = [...list];
    next[index] = value;
    setter(next);
  };

  const addRefSlot = (list: string[], setter: React.Dispatch<React.SetStateAction<string[]>>) => {
    if (list.length < 3) setter([...list, '']);
  };

  const removeRefSlot = (
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    index: number
  ) => {
    if (list.length <= 1) return;
    setter(list.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-4">
      {/* ================= MODO 1: VALE A PENA? ================= */}
      {subMode === 'worth' && (
        <div className="space-y-3">
          {!worthResult ? (
          <div className="rounded-2xl border border-[#DFD4C4] bg-[#FAF7F1] p-4 shadow-sm space-y-3">
            <div className="space-y-0.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#A32018]">
                RAIO-X SEM SPOILER
              </p>
              <h3 className="serif text-xl font-bold text-[#1D1814]">
                {worthQuestionTitle}
              </h3>
              <p className="text-xs text-[#6B5D4D]">
                {worthSubtitle}
              </p>
            </div>

            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8C7B68]"
                />
                <input
                  type="text"
                  value={worthQuery}
                  onChange={(e) => setWorthQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleEvaluateWorth()}
                  placeholder={`Digite o nome do ${entityLabel}...`}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#D8CBB8] bg-white text-sm text-[#1D1814] placeholder:text-[#9A8B7A] focus:outline-none focus:border-[#A32018]"
                />
              </div>
              <button
                type="button"
                disabled={!worthQuery.trim() || worthLoading}
                onClick={() => handleEvaluateWorth()}
                className="px-4 py-2.5 rounded-xl bg-[#642D2D] text-[#FAF7F1] text-xs font-bold tracking-wide hover:bg-[#7A3737] transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap flex items-center gap-1.5"
              >
                {worthLoading ? <Loader2 size={14} className="animate-spin" /> : <Star size={14} />}
                {worthLoading ? 'Avaliando...' : 'Avaliar'}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {quickExamples.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => handleEvaluateWorth(ex)}
                  className="px-2.5 py-1 rounded-full bg-[#EFE8DC] border border-[#DDD0BE] text-[11px] font-medium text-[#5A4736] hover:border-[#A32018] hover:text-[#A32018] transition-colors cursor-pointer"
                >
                  {ex}
                </button>
              ))}
            </div>

            {worthError && (
              <p className="text-xs text-[#9A231B] bg-red-900/10 border border-red-900/20 rounded-xl px-3 py-2">
                {worthError}
              </p>
            )}
          </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setWorthResult(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF7F1] border border-[#D8CBB8] text-xs font-semibold text-[#3A2D1F] hover:border-[#A32018] hover:text-[#A32018] transition-colors cursor-pointer"
                >
                  <ArrowLeft size={14} />
                  Nova pesquisa
                </button>
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#9E650F]">
                  RAIO-X SEM SPOILER
                </span>
              </div>
            <div className="rounded-2xl border border-[#DFD4C4] bg-[#FAF7F1] p-4 sm:p-5 shadow-md space-y-4">
              {/* Cabeçalho + Pôster + Selo */}
              <div className="flex gap-3.5 items-start">
                <div className="w-20 sm:w-24 aspect-[2/3] shrink-0 rounded-xl overflow-hidden border border-[#D8CBB8] bg-[#1A1410] flex items-center justify-center">
                  <img
                    src={worthResult.poster || '/brand/logo-circular-512.png'}
                    alt={worthResult.title}
                    className={worthResult.poster ? 'w-full h-full object-cover' : 'w-12 h-12 object-contain opacity-80'}
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10px] font-bold tracking-wider ${
                        VERDICT_STYLES[worthResult.verdictBadge].bg
                      } ${VERDICT_STYLES[worthResult.verdictBadge].text} ${
                        VERDICT_STYLES[worthResult.verdictBadge].border
                      }`}
                    >
                      <CheckCircle2 size={11} />
                      {VERDICT_STYLES[worthResult.verdictBadge].short}
                    </span>
                    <span className="text-xs font-bold text-[#9E650F]">
                      Nota {worthResult.ratings.decifra.toFixed(1).replace('.', ',')}/10
                    </span>
                  </div>
                  <h4 className="serif text-xl font-bold text-[#1D1814] leading-tight">
                    {worthResult.title}{' '}
                    {worthResult.year && (
                      <span className="text-sm font-normal text-[#7D6B58]">({worthResult.year})</span>
                    )}
                  </h4>
                  <p className="text-xs font-semibold text-[#642D2D]">{worthResult.verdictLabel}</p>
                  {worthResult.genres.length > 0 && (
                    <p className="text-[11px] text-[#7D6B58]">
                      {worthResult.genres.slice(0, 3).join(' · ')}
                      {worthResult.runtimeMinutes > 0 ? ` · ${worthResult.runtimeMinutes} min` : ''}
                    </p>
                  )}
                </div>
              </div>

              {/* Notas reais */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {worthResult.ratings.tmdb && (
                  <div className="rounded-xl border border-[#E5DAC8] bg-white px-2.5 py-2 text-center">
                    <p className="text-base font-bold text-[#9E650F]">
                      {worthResult.ratings.tmdb.toFixed(1).replace('.', ',')}/10
                    </p>
                    <p className="text-[10px] text-[#6D5E4E]">TMDB</p>
                  </div>
                )}
                {worthResult.ratings.imdb && (
                  <div className="rounded-xl border border-[#E5DAC8] bg-white px-2.5 py-2 text-center">
                    <p className="text-base font-bold text-[#9E650F]">{worthResult.ratings.imdb}/10</p>
                    <p className="text-[10px] text-[#6D5E4E]">IMDb</p>
                  </div>
                )}
                {worthResult.ratings.rottenTomatoes && (
                  <div className="rounded-xl border border-[#E5DAC8] bg-white px-2.5 py-2 text-center">
                    <p className="text-base font-bold text-[#9E650F]">{worthResult.ratings.rottenTomatoes}</p>
                    <p className="text-[10px] text-[#6D5E4E]">Rotten Tomatoes</p>
                  </div>
                )}
                {worthResult.ratings.metacritic && (
                  <div className="rounded-xl border border-[#E5DAC8] bg-white px-2.5 py-2 text-center">
                    <p className="text-base font-bold text-[#9E650F]">{worthResult.ratings.metacritic}</p>
                    <p className="text-[10px] text-[#6D5E4E]">Metacritic</p>
                  </div>
                )}
              </div>

              {/* Termômetro de Orçamento e Produção */}
              <div className="rounded-xl border border-[#D4B475]/70 bg-[#F5EFE3] p-3 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#642D2D]">
                    <DollarSign size={14} className="text-[#9E650F]" />
                    Produção: {worthResult.productionScaleLabel}
                  </span>
                  <div className="flex gap-2 text-[11px] text-[#6B5D4D]">
                    {worthResult.budgetFormatted && <span>Orç.: <strong>{worthResult.budgetFormatted}</strong></span>}
                    {worthResult.revenueFormatted && <span>Bilhet.: <strong>{worthResult.revenueFormatted}</strong></span>}
                  </div>
                </div>
                {worthResult.productionNote && (
                  <p className="text-xs text-[#3A2D1F] leading-relaxed">{worthResult.productionNote}</p>
                )}
              </div>

              {worthResult.summaryNoSpoiler && (
                <p className="text-xs sm:text-sm text-[#2C241D] leading-relaxed">
                  {worthResult.summaryNoSpoiler}
                </p>
              )}

              {/* Prós e Contras */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {worthResult.pros.length > 0 && (
                  <div className="rounded-xl border border-[#E5DAC8] bg-white p-3 space-y-1.5">
                    <p className="text-[11px] font-bold text-emerald-800 flex items-center gap-1">
                      <ThumbsUp size={12} /> Pontos fortes
                    </p>
                    <ul className="space-y-1 text-xs text-[#2C241D] list-disc pl-4">
                      {worthResult.pros.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {worthResult.cons.length > 0 && (
                  <div className="rounded-xl border border-[#E5DAC8] bg-white p-3 space-y-1.5">
                    <p className="text-[11px] font-bold text-[#9A231B] flex items-center gap-1">
                      <ThumbsDown size={12} /> Pontos de atenção
                    </p>
                    <ul className="space-y-1 text-xs text-[#2C241D] list-disc pl-4">
                      {worthResult.cons.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Para quem é / Não é */}
              {(worthResult.forWho || worthResult.notForWho) && (
                <div className="text-xs text-[#3A2D1F] space-y-1 border-t border-[#E6DAC8] pt-3">
                  {worthResult.forWho && (
                    <p>
                      <strong className="text-emerald-800">Para quem é:</strong> {worthResult.forWho}
                    </p>
                  )}
                  {worthResult.notForWho && (
                    <p>
                      <strong className="text-[#9A231B]">Quem pode pular:</strong> {worthResult.notForWho}
                    </p>
                  )}
                </div>
              )}

              {/* Onde assistir + Ações */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E6DAC8]">
                <div className="text-[11px] text-[#6B5D4D] flex items-center gap-1.5">
                  <Tv size={13} className="text-[#9E650F]" />
                  {worthResult.providersBR.length > 0
                    ? `Onde assistir: ${worthResult.providersBR.join(', ')}`
                    : 'Consulte disponibilidade no seu streaming'}
                </div>
                <button
                  type="button"
                  onClick={() => onDecipherTitle(worthResult.title)}
                  className="px-3.5 py-2 rounded-xl bg-[#221A13] text-[#F5EBDC] text-xs font-semibold hover:bg-[#3A2D22] transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Sparkles size={13} className="text-[#D4A44C]" />
                  Decifrar obra completa
                </button>
              </div>
            </div>
            </div>
          )}
        </div>
      )}

      {/* ================= MODO 2: COMPARAR % (1 A 3 FILMES) ================= */}
      {subMode === 'match' && (
        <div className="space-y-3">
          {!matchResult ? (
          <div className="rounded-2xl border border-[#DFD4C4] bg-[#FAF7F1] p-4 shadow-sm space-y-3">
            <div className="space-y-0.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#A32018]">
                COMPARADOR DE SIMILARIDADE (1 A 3 REFERÊNCIAS)
              </p>
              <h3 className="serif text-xl font-bold text-[#1D1814]">
                Quanto % esse {entityLabel} combina com seu gosto?
              </h3>
              <p className="text-xs text-[#6B5D4D]">
                Informe de 1 a 3 obras que você gostou e o {entityLabel} que está pensando em assistir.
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#6E5C4D]">
                  {mediaType === 'series'
                    ? 'Séries que você gostou'
                    : mediaType === 'book'
                    ? 'Livros que você gostou'
                    : mediaType === 'music'
                    ? 'Músicas que você gostou'
                    : 'Filmes que você gostou'}{' '}
                  ({matchRefs.length}/3)
                </label>
                {matchRefs.length < 3 && (
                  <button
                    type="button"
                    onClick={() => addRefSlot(matchRefs, setMatchRefs)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#A32018] hover:underline cursor-pointer"
                  >
                    <Plus size={13} /> Adicionar referência
                  </button>
                )}
              </div>

              {matchRefs.map((refVal, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    type="text"
                    value={refVal}
                    onChange={(e) => updateRefList(matchRefs, setMatchRefs, idx, e.target.value)}
                    placeholder={`Referência ${idx + 1} (ex.: ${quickExamples[idx] || 'Seven'})`}
                    className="flex-1 px-3 py-2 rounded-xl border border-[#D8CBB8] bg-white text-sm text-[#1D1814] placeholder:text-[#9A8B7A] focus:outline-none focus:border-[#A32018]"
                  />
                  {matchRefs.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeRefSlot(matchRefs, setMatchRefs, idx)}
                      aria-label={`Remover referência ${idx + 1}`}
                      className="px-2.5 rounded-xl border border-[#DFD4C4] text-[#7D6B58] hover:text-[#A32018] hover:border-[#A32018]/40 cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="space-y-1.5 pt-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#6E5C4D]">
                {mediaType === 'series'
                  ? 'Série que você quer avaliar'
                  : mediaType === 'book'
                  ? 'Livro que você quer avaliar'
                  : mediaType === 'music'
                  ? 'Música que você quer avaliar'
                  : 'Filme que você quer avaliar'}
              </label>
              <input
                type="text"
                value={matchTarget}
                onChange={(e) => setMatchTarget(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCompareMatch()}
                placeholder={`Digite o ${entityLabel} para comparar...`}
                className="w-full px-3 py-2.5 rounded-xl border border-[#C1A477] bg-white text-sm text-[#1D1814] placeholder:text-[#9A8B7A] focus:outline-none focus:border-[#A32018]"
              />
            </div>

            <button
              type="button"
              disabled={!matchTarget.trim() || !matchRefs.some((r) => r.trim()) || matchLoading}
              onClick={handleCompareMatch}
              className="w-full py-2.5 rounded-xl bg-[#642D2D] text-[#FAF7F1] text-xs font-bold tracking-wider uppercase hover:bg-[#7A3737] transition-colors disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
            >
              {matchLoading ? <Loader2 size={15} className="animate-spin" /> : <Scale size={15} />}
              {matchLoading ? 'Calculando compatibilidade...' : 'Calcular % de Match'}
            </button>

            {matchError && (
              <p className="text-xs text-[#9A231B] bg-red-900/10 border border-red-900/20 rounded-xl px-3 py-2">
                {matchError}
              </p>
            )}
          </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setMatchResult(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF7F1] border border-[#D8CBB8] text-xs font-semibold text-[#3A2D1F] hover:border-[#A32018] hover:text-[#A32018] transition-colors cursor-pointer"
                >
                  <ArrowLeft size={14} />
                  Nova comparação
                </button>
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#9E650F]">
                  MATCH DE SIMILARIDADE
                </span>
              </div>
            <div className="rounded-2xl border border-[#DFD4C4] bg-[#FAF7F1] p-4 sm:p-5 shadow-md space-y-4">
              {/* Placar principal */}
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 shrink-0 rounded-2xl bg-[#221A13] border-2 border-[#C1A477] flex flex-col items-center justify-center text-center shadow">
                  <span className="serif text-2xl font-bold text-[#E6C07B] leading-none">
                    {matchResult.matchPercent}%
                  </span>
                  <span className="text-[9px] uppercase tracking-widest text-[#BFB09C] mt-1">
                    MATCH
                  </span>
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#A32018]">
                    {matchResult.verdictLabel} · Nota {matchResult.matchScore.toFixed(1).replace('.', ',')}/10
                  </p>
                  <h4 className="serif text-xl font-bold text-[#1D1814] leading-tight">
                    {matchResult.target.title}{' '}
                    {matchResult.target.year && (
                      <span className="text-sm font-normal text-[#7D6B58]">({matchResult.target.year})</span>
                    )}
                  </h4>
                  <p className="text-[11px] text-[#6B5D4D]">
                    {matchResult.target.tmdbRating ? `TMDB ${matchResult.target.tmdbRating}/10` : ''}
                    {matchResult.target.imdbRating ? ` · IMDb ${matchResult.target.imdbRating}/10` : ''}
                    {matchResult.target.budgetFormatted ? ` · Orç. ${matchResult.target.budgetFormatted}` : ''}
                  </p>
                </div>
              </div>

              {/* Afinidade individual com cada referência (1 a 3) */}
              {matchResult.perReferenceMatches.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#6E5C4D]">
                    Comparação individual
                  </p>
                  <div className="space-y-2">
                    {matchResult.perReferenceMatches.map((ref, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-[#E5DAC8] bg-white px-3 py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-[#1D1814]">
                            vs {ref.title} {ref.year ? `(${ref.year})` : ''}
                          </p>
                          {ref.reason && <p className="text-[11px] text-[#6B5D4D] mt-0.5">{ref.reason}</p>}
                        </div>
                        <span className="shrink-0 px-2.5 py-1 rounded-full bg-[#F5EFE3] border border-[#C1A477] text-xs font-bold text-[#8C5B14]">
                          {ref.matchPercent}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 5 Dimensões */}
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#6E5C4D]">
                  Radar de afinidade
                </p>
                <div className="space-y-2">
                  {matchResult.dimensions.map((dim, idx) => (
                    <div key={idx} className="space-y-1">
                      <div className="flex justify-between text-xs text-[#2C241D]">
                        <span>{dim.label}</span>
                        <strong>{dim.score}%</strong>
                      </div>
                      <div className="h-2 rounded-full bg-[#E6DAC8] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#642D2D] to-[#C48F36]"
                          style={{ width: `${dim.score}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Semelhanças e Diferenças */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {matchResult.commonPoints.length > 0 && (
                  <div className="rounded-xl border border-[#E5DAC8] bg-white p-3 space-y-1.5">
                    <p className="text-[11px] font-bold text-emerald-800">O que têm em comum</p>
                    <ul className="space-y-1 text-xs text-[#2C241D] list-disc pl-4">
                      {matchResult.commonPoints.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {matchResult.keyDifferences.length > 0 && (
                  <div className="rounded-xl border border-[#E5DAC8] bg-white p-3 space-y-1.5">
                    <p className="text-[11px] font-bold text-[#9A231B]">Principais diferenças</p>
                    <ul className="space-y-1 text-xs text-[#2C241D] list-disc pl-4">
                      {matchResult.keyDifferences.map((df, i) => (
                        <li key={i}>{df}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {matchResult.recommendation && (
                <div className="rounded-xl border border-[#D4B475] bg-[#F5EFE3] p-3 text-xs text-[#2C241D] leading-relaxed">
                  <strong>Veredito:</strong> {matchResult.recommendation}
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => onDecipherTitle(matchResult.target.title)}
                  className="px-3.5 py-2 rounded-xl bg-[#221A13] text-[#F5EBDC] text-xs font-semibold hover:bg-[#3A2D22] transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Sparkles size={13} className="text-[#D4A44C]" />
                  Decifrar {matchResult.target.title}
                </button>
              </div>
            </div>
            </div>
          )}
        </div>
      )}

      {/* ================= MODO 3: INDICAR SEMELHANTES ================= */}
      {subMode === 'similar' && (
        <div className="space-y-3">
          {!similarResult ? (
          <div className="rounded-2xl border border-[#DFD4C4] bg-[#FAF7F1] p-4 shadow-sm space-y-3">
            <div className="space-y-0.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#A32018]">
                CURADORIA ANTI-FILME-FRACO
              </p>
              <h3 className="serif text-xl font-bold text-[#1D1814]">
                Indicar {entityPluralLabel} parecidos
              </h3>
              <p className="text-xs text-[#6B5D4D]">
                Coloque de 1 a 3 obras que você amou e receba indicações bem avaliadas com % de semelhança.
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#6E5C4D]">
                  Suas referências ({similarRefs.length}/3)
                </label>
                {similarRefs.length < 3 && (
                  <button
                    type="button"
                    onClick={() => addRefSlot(similarRefs, setSimilarRefs)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#A32018] hover:underline cursor-pointer"
                  >
                    <Plus size={13} /> Adicionar outra obra
                  </button>
                )}
              </div>

              {similarRefs.map((refVal, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    type="text"
                    value={refVal}
                    onChange={(e) => updateRefList(similarRefs, setSimilarRefs, idx, e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleGetSimilar()}
                    placeholder={`Obra ${idx + 1} (ex.: ${quickExamples[idx] || 'Ilha do Medo'})`}
                    className="flex-1 px-3 py-2 rounded-xl border border-[#D8CBB8] bg-white text-sm text-[#1D1814] placeholder:text-[#9A8B7A] focus:outline-none focus:border-[#A32018]"
                  />
                  {similarRefs.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeRefSlot(similarRefs, setSimilarRefs, idx)}
                      aria-label={`Remover obra ${idx + 1}`}
                      className="px-2.5 rounded-xl border border-[#DFD4C4] text-[#7D6B58] hover:text-[#A32018] cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Filtros rápidos */}
            <div className="flex flex-wrap gap-1.5">
              {similarFilters.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSimilarFilter(f.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                    similarFilter === f.id
                      ? 'bg-[#642D2D] text-[#FAF7F1] border-[#642D2D]'
                      : 'bg-white text-[#5A4736] border-[#DDD0BE] hover:border-[#A32018]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={!similarRefs.some((r) => r.trim()) || similarLoading}
              onClick={handleGetSimilar}
              className="w-full py-2.5 rounded-xl bg-[#642D2D] text-[#FAF7F1] text-xs font-bold tracking-wider uppercase hover:bg-[#7A3737] transition-colors disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
            >
              {similarLoading ? <Loader2 size={15} className="animate-spin" /> : <Compass size={15} />}
              {similarLoading ? 'Buscando indicações...' : 'Indicar Obras Semelhantes'}
            </button>

            {similarError && (
              <p className="text-xs text-[#9A231B] bg-red-900/10 border border-red-900/20 rounded-xl px-3 py-2">
                {similarError}
              </p>
            )}
          </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSimilarResult(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF7F1] border border-[#D8CBB8] text-xs font-semibold text-[#3A2D1F] hover:border-[#A32018] hover:text-[#A32018] transition-colors cursor-pointer"
                >
                  <ArrowLeft size={14} />
                  Alterar referências
                </button>
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#9E650F]">
                  OBRAS SEMELHANTES
                </span>
              </div>
              {similarResult.tasteSummary && (
                <div className="rounded-xl border border-[#D4B475] bg-[#FAF7F1] px-4 py-3 text-xs text-[#3A2D1F]">
                  <strong className="text-[#642D2D]">Seu perfil:</strong> {similarResult.tasteSummary}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {similarResult.recommendations.map((rec, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-[#DFD4C4] bg-[#FAF7F1] p-3.5 shadow-sm flex flex-col justify-between gap-3"
                  >
                    <div className="flex gap-3 items-start">
                      <div className="w-16 aspect-[2/3] shrink-0 rounded-lg overflow-hidden border border-[#D8CBB8] bg-[#1A1410] flex items-center justify-center">
                        <img
                          src={rec.poster || '/brand/logo-circular-512.png'}
                          alt={rec.title}
                          className={rec.poster ? 'w-full h-full object-cover' : 'w-10 h-10 object-contain opacity-80'}
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-full bg-[#642D2D] text-[#FAF7F1] text-[10px] font-bold">
                            {rec.matchPercent}% parecido
                          </span>
                          {rec.tmdbRating && (
                            <span className="text-[11px] font-bold text-[#9E650F]">
                              ★ {rec.tmdbRating.toFixed(1).replace('.', ',')}
                            </span>
                          )}
                        </div>
                        <h4 className="serif text-base font-bold text-[#1D1814] leading-snug">
                          {rec.title}{' '}
                          {rec.year && <span className="text-xs font-normal text-[#7D6B58]">({rec.year})</span>}
                        </h4>
                        <span className="inline-block text-[10px] font-semibold text-[#7D6B58] bg-[#EFE8DC] px-2 py-0.5 rounded-full">
                          {rec.productionBadge}
                        </span>
                        <p className="text-[11.5px] text-[#3A2D1F] leading-relaxed">
                          {rec.reasonNoSpoiler}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E6DAC8]">
                      <button
                        type="button"
                        onClick={() => {
                          onChangeSubMode('worth');
                          handleEvaluateWorth(rec.title);
                        }}
                        className="py-1.5 px-2 rounded-lg border border-[#C1A477] bg-white text-[11px] font-semibold text-[#642D2D] hover:bg-[#F5EFE3] transition-colors cursor-pointer flex items-center justify-center gap-1"
                      >
                        <Film size={12} /> Vale a pena?
                      </button>
                      <button
                        type="button"
                        onClick={() => onDecipherTitle(rec.title)}
                        className="py-1.5 px-2 rounded-lg bg-[#221A13] text-[#F5EBDC] text-[11px] font-semibold hover:bg-[#3A2D22] transition-colors cursor-pointer flex items-center justify-center gap-1"
                      >
                        <Sparkles size={12} className="text-[#D4A44C]" /> Decifrar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
