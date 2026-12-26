import React, { useMemo, useState, useEffect } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  Eye,
  Heart,
  Landmark,
  LayoutDashboard,
  Search,
  Share2,
  Sparkles,
  Star,
  Target,
  ChevronRight,
  Users,
  Zap,
} from 'lucide-react';
import { MovieAnalysis } from '../../types';
import { fetchDynamicImage, getCachedImage, setCachedImage } from '../core/image-search';
import { DecifraFullDashboard } from './DecifraFullDashboard';
import { MediaExtrasPanel } from './MediaExtrasPanel';
import { SpoilerVault } from './SpoilerVault';
import { useBackLayer } from '../core/navigation-history';
import { safeLocalGet, safeLocalSet } from '../core/safe-storage';

type SectionItem = {
  id: string;
  title: string;
  subtitle: string;
  detail: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  fullWidth?: boolean;
};

interface MusicResultScreenProps {
  result: MovieAnalysis;
  title: string;
  onNewSearch: () => void;
  bannerImage: string;
  artistImage: string;
  mediaType?: 'movie' | 'book' | 'music';
  isSeries?: boolean;
  spoilerMode?: boolean;
  onSelectRelatedQuery?: (nextQuery: string) => void;
}

const cleanText = (text?: string, fallback = 'Conteúdo indisponível no momento.') => {
  const normalized = (text || '').trim();
  return normalized || fallback;
};

const THINKER_PORTRAITS: Array<{ keys: string[]; path: string; axis: string }> = [
  { keys: ['paulo'], path: '/portraits/paulo.png', axis: 'Caridade Universal e Transformação.' },
  { keys: ['salomao'], path: '/portraits/salomao.png', axis: 'Sabedoria, Justiça e Prosperidade.' },
  { keys: ['dostoievski', 'dostoyevsky'], path: '/portraits/dostoievski.png', axis: 'Liberdade, Sofrimento e Redenção.' },
  { keys: ['freud'], path: '/portraits/freud.png', axis: 'Sublimação, Ilusão e Inconsciente.' },
  { keys: ['maquiavel', 'machiavelli'], path: '/portraits/maquiavel.png', axis: 'Realismo Político, Poder e Estratégia.' },
  { keys: ['socrates'], path: '/portraits/socrates.png', axis: 'Conhecimento, Autoconhecimento e Virtude.' },
  { keys: ['jung'], path: '/portraits/jung.png', axis: 'Arquétipos, Inconsciente Coletivo e Individuação.' },
  { keys: ['nietzsche'], path: '/portraits/nietzsche.png', axis: 'Vontade de Potência, Transvaloração e Superação.' },
  { keys: ['sartre'], path: '/portraits/sartre.png', axis: 'Existencialismo, Liberdade e Responsabilidade.' },
  { keys: ['frankl'], path: '/portraits/frankl.png', axis: 'Busca por Sentido, Resiliência e Realização.' },
  { keys: ['platao', 'plato'], path: '/portraits/platao.jpg', axis: 'Mundo das Ideias e Alegoria da Caverna.' },
  { keys: ['descartes'], path: '/portraits/descartes.jpg', axis: 'Dúvida Metódica e Consciência Racional.' },
  { keys: ['baudrillard'], path: '/portraits/baudrillard.jpg', axis: 'Simulacro, Hiper-realidade e Mídia.' },
  { keys: ['marx'], path: '/portraits/marx.jpg', axis: 'Materialismo, Alienação e Poder Estrutural.' },
  { keys: ['agostinho', 'augustine'], path: '/portraits/agostinho.jpg', axis: 'Iluminação Interior, Tempo e Verdade.' },
  { keys: ['heidegger'], path: '/portraits/heidegger.jpg', axis: 'Ser-no-Mundo, Técnica e Autenticidade.' },
  { keys: ['beauvoir'], path: '/portraits/beauvoir.jpg', axis: 'Alteridade, Liberdade e Condição Humana.' },
  { keys: ['kant'], path: '/portraits/kant.jpg', axis: 'Razão Crítica, Dever Moral e Autonomia.' },
];

const resolveThinkerMeta = (name?: string) => {
  const raw = (name || 'Pensador').trim();
  const normalized = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const match = THINKER_PORTRAITS.find((entry) => entry.keys.some((k) => normalized.includes(k)));
  return {
    portraitUrl:
      match?.path ||
      `https://ui-avatars.com/api/?name=${encodeURIComponent(raw)}&background=F5E6D3&color=8A6E4B&bold=true&font-size=0.33`,
    defaultAxis: match?.axis || null,
  };
};

const DecifraResultScreen: React.FC<MusicResultScreenProps> = ({
  result,
  title,
  onNewSearch,
  bannerImage,
  artistImage,
  mediaType,
  isSeries = false,
  spoilerMode = true,
  onSelectRelatedQuery,
}) => {
  const [viewMode, setViewMode] = useState<'editorial' | 'cards'>(() => {
    const saved = safeLocalGet('decifra_result_view_mode');
    return saved === 'cards' ? 'cards' : 'editorial';
  });
  const [spoilerRevealed, setSpoilerRevealed] = useState<boolean>(spoilerMode);
  const [topSectionId, setTopSectionId] = useState<string>('resumo');
  const [selectedSectionId, setSelectedSectionId] = useState<string>('essencia');
  const [isSectionOpen, setIsSectionOpen] = useState<boolean>(false);
  const [selectedThinkerIndex, setSelectedThinkerIndex] = useState<number | null>(null);
  const [showFullDashboard, setShowFullDashboard] = useState<boolean>(false);

  useEffect(() => {
    setSpoilerRevealed(spoilerMode);
  }, [spoilerMode, title]);

  const handleChangeViewMode = (next: 'editorial' | 'cards') => {
    setViewMode(next);
    safeLocalSet('decifra_result_view_mode', next);
    setIsSectionOpen(false);
    setSelectedThinkerIndex(null);
  };

  // Botão Voltar nativo do celular fecha apenas a camada atual (Dashboard → Pensador → Seção → Aba topo)
  useBackLayer(topSectionId !== 'resumo' && !isSectionOpen, 'result-top-tab', () => setTopSectionId('resumo'));
  useBackLayer(isSectionOpen, 'result-section', () => setIsSectionOpen(false));
  useBackLayer(selectedThinkerIndex !== null, 'result-thinker', () => setSelectedThinkerIndex(null));
  useBackLayer(showFullDashboard, 'result-dashboard', () => setShowFullDashboard(false));

  useEffect(() => {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [isSectionOpen, selectedThinkerIndex]);
  
  const [dynamicImage, setDynamicImage] = useState<string | null>(
    artistImage && artistImage.startsWith('http') ? artistImage : null
  );
  const [imageLoading, setImageLoading] = useState<boolean>(!(artistImage && artistImage.startsWith('http')));
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const handleShareAnalysis = async () => {
    const firstQuote = result.perspectives?.[0]?.impactPhrase || result.synthesis?.centralThesis || '';
    const shareText = `Decifra Da Vinci — ${title}\n\n"${firstQuote}"\n\nToda obra esconde um segredo: ${window.location.origin}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `Decifra Da Vinci: ${title}`, text: shareText, url: window.location.origin });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        setShareFeedback('Copiado!');
        setTimeout(() => setShareFeedback(null), 2200);
      }
    } catch {
      // Usuário cancelou o compartilhamento
    }
  };

  useEffect(() => {
    if (artistImage && artistImage.startsWith('http')) {
      setDynamicImage(artistImage);
      setImageLoading(false);
      return;
    }
    let isMounted = true;
    setImageLoading(true);

    const loadDynamicImage = async () => {
      try {
        // Detect mediaType if not passed explicitly, or use passed type
        const typeStr = result.info?.genre?.toLowerCase() || '';
        let detectedType = mediaType;
        if (!detectedType) {
          if (typeStr.includes('music') || typeStr.includes('rock') || typeStr.includes('pop')) detectedType = 'music';
          else if (result.info?.director || typeStr.includes('drama') || typeStr.includes('sci-fi')) detectedType = 'movie';
          else detectedType = 'book';
        }
        
        const cached = getCachedImage(title, detectedType!);
        if (cached && cached.startsWith('http')) {
          if (isMounted) {
            setDynamicImage(cached);
            setImageLoading(false);
          }
          return;
        }

        const url = await fetchDynamicImage(title, detectedType!);
        if (url && isMounted) {
          setDynamicImage(url);
          setCachedImage(title, detectedType!, url);
        }
      } catch (err) {
        console.warn('Failed to load dynamic image', err);
      } finally {
        if (isMounted) setImageLoading(false);
      }
    };

    loadDynamicImage();

    return () => { isMounted = false; };
  }, [title, mediaType, result]);

  const compactGenre = useMemo(() => {
    const raw = (result.info?.genre || 'Rock/Pop').trim();
    const parts = raw.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) return `${parts[0]}/${parts[1]}`;
    return parts[0] || 'Rock/Pop';
  }, [result.info?.genre]);

  const overallRating = useMemo(() => {
    if (!result.ratings?.length) return '9.8';
    return (result.ratings.reduce((acc, curr) => acc + Number(curr.score || 0), 0) / result.ratings.length).toFixed(1);
  }, [result]);

  const topContent = useMemo(() => {
    switch (topSectionId) {
      case 'resumo':
        return {
          label: 'Resumo da Obra',
          text: result.exegesis?.centralThesis || result.whyWatch || "Análise em processamento para extração dos pontos centrais da obra."
        };
      case 'essencia':
        return {
          label: 'A Essência',
          text: result.exegesis?.centralThesis || result.whyWatch || "Significado central e tese da obra."
        };
      case 'notas':
        return {
          label: `Notas (${overallRating})`,
          text: result.ratings?.map(r => `${r.criterion}: ${r.score}`).join(' | ') || "Avaliação detalhada dos critérios técnicos e artísticos."
        };
      case 'leitura':
        return {
          label: 'Leitura Crítica',
          text: result.info?.synopsis || "Análise da estrutura, recursos e narrativa da obra."
        };
      default:
        return { label: 'Resumo', text: '' };
    }
  }, [topSectionId, result, overallRating]);

  const sections = useMemo<SectionItem[]>(() => {
    const ratingExplain = result.ratings?.map((r) => `${r.criterion} (${r.score}): ${r.explanation}`).join(' ') || '';
    const symbols = result.symbols?.map((s) => `${s.name}: ${s.representation} ${s.reflection || ''}`).join(' ') || '';
    const conflicts = result.characterConflicts?.map((c) => `${c.name} — ${c.internalContradiction} (Desejo: ${c.centralDesire}; Medo: ${c.hiddenFear}).`).join(' ') || '';
    const lessons = [
      ...(result.lessons?.human || []),
      ...(result.lessons?.existential || []),
      ...(result.lessons?.reflectionQuestions || []),
    ].join(' ');
    const characters = result.characters?.map((c) => `${c.name} (${c.dramaticFunction}): ${c.description}`).join(' ') || '';
    const perspectives = result.perspectives?.map((p) => p.name).join(', ') || '';
    const curiositiesText = (result.curiosities || [])
      .map((c, idx) => `${idx + 1}. ${c.title}: ${c.detail}`)
      .join(' ');

    const topResumoDetail = cleanText(
      [result.exegesis?.centralThesis, result.info?.synopsis, result.whyWatch, result.info?.whereToWatch ? `Onde encontrar: ${result.info.whereToWatch}.` : '']
        .filter(Boolean)
        .join(' ')
    );
    const topLeituraDetail = cleanText(
      [result.info?.synopsis, ...(result.exegesis?.nuances || []), result.alternativeReadings?.philosophical, result.alternativeReadings?.psychological]
        .filter(Boolean)
        .join(' ')
    );

    return [
      { id: 'essencia', title: 'A Essência', subtitle: 'Significado central.', detail: cleanText([result.exegesis?.centralThesis, result.exegesis?.authorIntention, result.whyWatch].filter(Boolean).join(' ')), icon: Sparkles },
      { id: 'valoracao', title: `Notas (${overallRating})`, subtitle: 'Critérios e avaliação.', detail: cleanText(ratingExplain), icon: Star },
      { id: 'energia', title: 'Energia', subtitle: 'Carga emocional.', detail: cleanText(result.deepEssay), icon: Zap },
      { id: 'analise', title: 'Análise', subtitle: 'Estrutura e recursos.', detail: cleanText([result.info?.synopsis, ...(result.exegesis?.nuances || [])].filter(Boolean).join(' ')), icon: Search },
      { id: 'arquetipos', title: 'Arquétipos e Personagens', subtitle: 'Papéis e símbolos.', detail: cleanText(characters), icon: Users },
      { id: 'simbologia', title: 'Simbologia e Mensagens Ocultas', subtitle: 'Significados profundos.', detail: cleanText([symbols, ...(result.hiddenElements || [])].filter(Boolean).join(' ')), icon: Eye },
      { id: 'curiosidades', title: '5 Curiosidades', subtitle: 'Bastidores e fatos verificados.', detail: cleanText(curiositiesText || (result.hiddenElements || []).join(' ')), icon: Sparkles },
      { id: 'conflitos', title: 'Conflitos e Dilemas', subtitle: 'Tensões e contrapontos.', detail: cleanText(conflicts), icon: Heart },
      { id: 'licoes', title: 'Lições e Reflexões', subtitle: 'Aprendizados centrais.', detail: cleanText(lessons), icon: BookOpen },
      { id: 'leituras', title: 'Leituras Alternativas', subtitle: 'Outras perspectivas.', detail: cleanText([result.alternativeReadings?.psychological, result.alternativeReadings?.philosophical, result.alternativeReadings?.spiritual].filter(Boolean).join(' ')), icon: Target },
      { id: 'sintese', title: 'Síntese', subtitle: 'Conexões principais.', detail: cleanText([result.synthesis?.centralThesis, ...(result.synthesis?.arguments || []).map((a) => `${a.title}: ${a.paragraph}`), result.synthesis?.conclusion].filter(Boolean).join(' ')), icon: BookOpen },
      { id: 'visoes', title: 'Visões', subtitle: 'Percepções de 10 pensadores.', detail: cleanText(perspectives), icon: Landmark, fullWidth: true },
      { id: 'top-resumo', title: 'Resumo da Obra', subtitle: 'Tese, sinopse e visão geral.', detail: topResumoDetail, icon: Sparkles },
      { id: 'top-leitura', title: 'Leitura Crítica', subtitle: 'Nuances e profundidade.', detail: topLeituraDetail, icon: BookOpen },
    ];
  }, [result, overallRating]);

  const selected = useMemo(() => sections.find((s) => s.id === selectedSectionId) ?? sections[0], [sections, selectedSectionId]);
  const SelectedIcon = selected?.icon || Sparkles;

  const detailBlocks = useMemo(() => {
    const sentences = selected.detail
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (sentences.length <= 2) {
      return [{ id: `${selected.id}-0`, title: 'Leitura Principal', text: selected.detail }];
    }
    const third = Math.max(1, Math.ceil(sentences.length / 3));
    const groups = [
      sentences.slice(0, third).join(' '),
      sentences.slice(third, third * 2).join(' '),
      sentences.slice(third * 2).join(' '),
    ].filter(Boolean);
    const labels = ['Ponto Principal', 'Desenvolvimento & Camadas', 'Síntese & Insight Final'];
    return groups.map((text, idx) => ({
      id: `${selected.id}-${idx}`,
      title: labels[idx] || `Bloco ${idx + 1}`,
      text,
    }));
  }, [selected]);

  const isForceMobile = useMemo(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('view') === 'mobile',
    []
  );
  const gridSections = useMemo(
    () => sections.filter((s) => !s.id.startsWith('top-')),
    [sections]
  );
  const nonVisionSections = useMemo(
    () => gridSections.filter((s) => s.id !== 'visoes'),
    [gridSections]
  );
  const currentSectionIdx = nonVisionSections.findIndex((s) => s.id === selectedSectionId);

  const openTopTabCard = (tabId: string) => {
    setTopSectionId(tabId);
    const targetMap: Record<string, string> = {
      resumo: 'top-resumo',
      essencia: 'essencia',
      notas: 'valoracao',
      leitura: 'top-leitura',
    };
    setSelectedSectionId(targetMap[tabId] || 'top-resumo');
    setIsSectionOpen(true);
    setSelectedThinkerIndex(null);
  };

  if (showFullDashboard) {
    return (
      <DecifraFullDashboard
        result={result}
        title={title}
        imageUrl={dynamicImage || artistImage}
        mediaType={mediaType}
        onBack={() => setShowFullDashboard(false)}
      />
    );
  }

  return (
    <div className="min-h-full">
      <div className="flex flex-col gap-3">
        <div className="flex-none space-y-2.5">
          {/* 1. Topo: Nome da obra + botões compactos (somente ícones) */}
          <div className="flex items-start justify-between gap-2 pt-1">
            <h2 className="flex-1 min-w-0 serif text-[1.75rem] sm:text-[2.1rem] leading-[1.08] text-[var(--dv-text)] font-semibold break-words">
              {title}
            </h2>
            <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
              <button
                type="button"
                onClick={() => setShowFullDashboard(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#D4B475] bg-[#FAF3E6] px-3 text-xs font-semibold text-[#8D621F] shadow-sm hover:bg-[#F3E6CE] transition-colors cursor-pointer"
                aria-label="Abrir Dashboard Completo"
                title="Abrir Dashboard Completo"
              >
                <LayoutDashboard size={15} strokeWidth={1.9} />
                <span className="hidden sm:inline">Dashboard Completo</span>
              </button>
              <button
                type="button"
                onClick={handleShareAnalysis}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E4D4C1] bg-[#FFFDF8] text-[#8D621F] shadow-sm hover:bg-[#FAF3E6] transition-colors"
                aria-label="Compartilhar análise"
                title={shareFeedback || 'Compartilhar'}
              >
                <Share2 size={16} strokeWidth={1.9} />
              </button>
              <button
                type="button"
                onClick={onNewSearch}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E4D4C1] bg-[#FFFDF8] text-[#3A2D1F] shadow-sm hover:bg-[#FAF3E6] transition-colors"
                aria-label="Nova busca"
                title="Nova busca"
              >
                <Search size={16} strokeWidth={1.9} />
              </button>
            </div>
          </div>
          {shareFeedback && (
            <p className="text-right text-[11px] font-semibold text-[#8D621F] -mt-1">{shareFeedback}</p>
          )}

          {/* Seletor de 3 formatos de leitura: Editorial (Padrão) | Cards | Dossiê PDF */}
          <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[#EAE2D4] border border-[#D8CBB8] p-1">
            <button
              type="button"
              onClick={() => handleChangeViewMode('editorial')}
              className={`py-1.5 px-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                viewMode === 'editorial'
                  ? 'bg-[#642D2D] text-[#FAF7F1] shadow-sm'
                  : 'text-[#5A4736] hover:bg-[#F5EFE3]'
              }`}
            >
              Editorial
            </button>
            <button
              type="button"
              onClick={() => handleChangeViewMode('cards')}
              className={`py-1.5 px-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-[#642D2D] text-[#FAF7F1] shadow-sm'
                  : 'text-[#5A4736] hover:bg-[#F5EFE3]'
              }`}
            >
              Cards
            </button>
            <button
              type="button"
              onClick={() => setShowFullDashboard(true)}
              className="py-1.5 px-2 rounded-xl text-[11px] font-bold text-[#8D621F] hover:bg-[#F5EFE3] transition-all cursor-pointer"
            >
              Dossiê · PDF
            </button>
          </div>

          {/* ================= MODO EDITORIAL (PADRÃO — LEITURA FLUIDA ESTILO VALE A PENA?) ================= */}
          {viewMode === 'editorial' && !isSectionOpen && (
            <div className="space-y-3.5 pb-6">
              {/* Card Hero Editorial */}
              <section className="rounded-2xl border border-[#DFD4C4] bg-[#FAF7F1] p-4 shadow-sm space-y-3.5">
                <div className="flex gap-3.5 items-start">
                  <div className="w-20 sm:w-24 aspect-[2/3] shrink-0 rounded-xl overflow-hidden border border-[#D8CBB8] bg-[#1A1410] flex items-center justify-center">
                    <img
                      src={dynamicImage || artistImage || '/brand/logo-circular-512.png'}
                      alt={title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F5EFE3] border border-[#C1A477] text-[10px] font-bold text-[#8D621F]">
                        NOTAS ({overallRating})
                      </span>
                      {result.info?.year && (
                        <span className="text-[11px] font-semibold text-[#7D6B58]">{result.info.year}</span>
                      )}
                      {result.info?.duration && (
                        <span className="text-[11px] text-[#7D6B58]">· {result.info.duration}</span>
                      )}
                    </div>
                    <p className="text-xs text-[#5A4736] leading-snug">
                      <strong>Gênero:</strong> {compactGenre}
                    </p>
                    <p className="text-xs text-[#5A4736] leading-snug break-words">
                      <strong>Autor/Dir:</strong> {result.info?.director || result.info?.author || 'N/A'}
                    </p>
                    {result.info?.whereToWatch && (
                      <p className="text-[11px] text-[#8D621F] font-medium">
                        Onde encontrar: {result.info.whereToWatch}
                      </p>
                    )}
                  </div>
                </div>

                {result.exegesis?.centralThesis && (
                  <div className="rounded-xl border border-[#D4B475]/70 bg-[#F5EFE3] p-3">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#A32018] mb-1">
                      TESE CENTRAL
                    </p>
                    <p className="text-xs sm:text-sm font-medium text-[#2A2018] leading-relaxed">
                      {result.exegesis.centralThesis}
                    </p>
                  </div>
                )}

                {result.info?.synopsis && (
                  <p className="text-xs sm:text-sm text-[#2C241D] leading-relaxed">
                    {result.info.synopsis}
                  </p>
                )}

                {result.whyWatch && (
                  <p className="text-xs text-[#5A4736] italic border-l-2 border-[#C1A477] pl-3">
                    {result.whyWatch}
                  </p>
                )}
              </section>

              {/* Extras (Franquia / Temporadas / YouTube / Letra) */}
              <MediaExtrasPanel
                title={title}
                creator={result.info?.director || result.info?.author}
                mediaType={mediaType}
                isSeries={isSeries}
                lyrics={result.lyrics}
                onSelectQuery={onSelectRelatedQuery}
              />

              {/* Critérios & Notas */}
              {(result.ratings?.length || 0) > 0 && (
                <section className="rounded-2xl border border-[#DFD4C4] bg-[#FAF7F1] p-4 shadow-sm space-y-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#A32018]">
                    AVALIAÇÃO DETALHADA
                  </p>
                  <div className="space-y-2.5">
                    {(result.ratings || []).map((r, idx) => (
                      <div key={idx} className="space-y-1">
                        <div className="flex justify-between text-xs text-[#2C241D]">
                          <span className="font-semibold">{r.criterion}</span>
                          <strong className="text-[#9E650F]">{r.score}/10</strong>
                        </div>
                        <div className="h-2 rounded-full bg-[#E6DAC8] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#642D2D] to-[#C48F36]"
                            style={{ width: `${Math.min(100, Math.max(10, Number(r.score) * 10))}%` }}
                          />
                        </div>
                        {r.explanation && (
                          <p className="text-[11px] text-[#6B5D4D] leading-snug">{r.explanation}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Simbolismos & Camadas Ocultas */}
              {((result.symbols?.length || 0) > 0 || (result.hiddenElements?.length || 0) > 0) && (
                <section className="rounded-2xl border border-[#DFD4C4] bg-[#FAF7F1] p-4 shadow-sm space-y-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#A32018]">
                    SIMBOLISMOS & CAMADAS OCULTAS
                  </p>
                  {(result.symbols || []).map((sym, idx) => (
                    <div key={idx} className="rounded-xl border border-[#E6DAC8] bg-white p-3 space-y-1">
                      <p className="text-xs font-bold text-[#642D2D]">{sym.name}</p>
                      <p className="text-xs text-[#2C241D] leading-relaxed">{sym.representation}</p>
                      {sym.reflection && (
                        <p className="text-[11px] text-[#7D6B58] italic">{sym.reflection}</p>
                      )}
                    </div>
                  ))}
                  {(result.hiddenElements?.length || 0) > 0 && (
                    <ul className="space-y-1.5 text-xs text-[#2C241D] list-disc pl-4 pt-1">
                      {(result.hiddenElements || []).map((el, idx) => (
                        <li key={idx} className="leading-relaxed">{el}</li>
                      ))}
                    </ul>
                  )}
                </section>
              )}

              {/* Personagens & Conflitos */}
              {(result.characters?.length || 0) > 0 && (
                <section className="rounded-2xl border border-[#DFD4C4] bg-[#FAF7F1] p-4 shadow-sm space-y-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#A32018]">
                    PERSONAGENS & ARCO NARRATIVO
                  </p>
                  <div className="space-y-2">
                    {(result.characters || []).map((ch, idx) => (
                      <div key={idx} className="rounded-xl border border-[#E6DAC8] bg-white p-3 space-y-0.5">
                        <p className="text-xs font-bold text-[#1D1814]">
                          {ch.name}{' '}
                          <span className="font-normal text-[#8D621F]">· {ch.dramaticFunction}</span>
                        </p>
                        <p className="text-xs text-[#3A2D1F] leading-relaxed">{ch.description}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Final Explicado — Cofre Cinematográfico de Spoiler com Cadeado Dourado */}
              {(result.spoilers?.finalExplained || result.spoilers?.twists) && (
                <section className={spoilerRevealed ? 'rounded-2xl border border-[#A32018]/35 bg-[#FAF7F1] p-4 shadow-sm' : ''}>
                  <SpoilerVault
                    revealed={spoilerRevealed}
                    onReveal={() => setSpoilerRevealed(true)}
                    onLock={() => setSpoilerRevealed(false)}
                    title="FINAL EXPLICADO & REVIRAVOLTAS"
                  >
                    <div className="space-y-2 text-xs sm:text-sm leading-relaxed">
                      {result.spoilers?.twists && (
                        <p><strong>Virada central:</strong> {result.spoilers.twists}</p>
                      )}
                      {result.spoilers?.finalExplained && (
                        <p>{result.spoilers.finalExplained}</p>
                      )}
                      {result.spoilers?.postEndingSymbols && (
                        <p className="text-xs opacity-80 italic">{result.spoilers.postEndingSymbols}</p>
                      )}
                    </div>
                  </SpoilerVault>
                </section>
              )}

              {/* Curiosidades */}
              {(result.curiosities?.length || 0) > 0 && (
                <section className="rounded-2xl border border-[#DFD4C4] bg-[#FAF7F1] p-4 shadow-sm space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#A32018]">
                    CURIOSIDADES VERIFICADAS
                  </p>
                  <ul className="space-y-2 text-xs text-[#2C241D]">
                    {(result.curiosities || []).map((c, idx) => (
                      <li key={idx} className="rounded-xl border border-[#E6DAC8] bg-white p-2.5 leading-relaxed">
                        <strong className="text-[#642D2D]">{c.title}:</strong> {c.detail}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Grandes Pensadores */}
              {(result.perspectives?.length || 0) > 0 && (
                <section className="rounded-2xl border border-[#DFD4C4] bg-[#FAF7F1] p-4 shadow-sm space-y-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#A32018]">
                    VISÃO DOS GRANDES PENSADORES ({result.perspectives.length})
                  </p>
                  <div className="space-y-2">
                    {result.perspectives.map((p, idx) => {
                      const meta = resolveThinkerMeta(p.name || p.source);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setSelectedSectionId('visoes');
                            setIsSectionOpen(true);
                            setSelectedThinkerIndex(idx);
                          }}
                          className="w-full text-left rounded-xl border border-[#E6DAC8] bg-white p-3 hover:border-[#C8871A] transition-colors flex items-start gap-3 cursor-pointer"
                        >
                          <img
                            src={meta.portraitUrl}
                            alt={p.name}
                            className="w-11 h-11 rounded-full object-cover border border-[#C1A477] shrink-0"
                          />
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="text-xs font-bold text-[#642D2D]">{p.name}</p>
                            <p className="text-[11.5px] text-[#3A2D1F] line-clamp-2 leading-snug">
                              {p.impactPhrase || p.interpretation || p.intro}
                            </p>
                          </div>
                          <ChevronRight size={15} className="text-[#9E650F] shrink-0 mt-1" />
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* 2. Gênero / Ano / Autor/Dir (modo Cards quando nenhuma seção está aberta) */}
          {viewMode === 'cards' && !isSectionOpen && (
            <>
              <section className="rounded-[1.15rem] border border-[#E4D4C1] bg-[#FFFDF8] px-3 py-2 shadow-sm">
                <div className="space-y-0.5 text-[0.8rem] text-[#2C251F] leading-snug">
                  <p><strong>Gênero:</strong> {compactGenre} <span className="text-[#9A8B7A]">•</span> <strong>Ano:</strong> {result.info?.year || 'N/A'}</p>
                  <p className="break-words"><strong>Autor/Dir:</strong> {result.info?.director || result.info?.author || 'N/A'}</p>
                </div>
              </section>

              {/* 3. Abas (Resumo, Essência, Notas, Leitura Crítica) logo abaixo de Gênero e Autor/Dir */}
              <section className="grid grid-cols-4 rounded-[1.05rem] border border-[#E4D4C1] bg-[#FFFDF8] px-1 py-0.5 shadow-sm">
                {[
                  { id: 'resumo', label: 'RESUMO DA OBRA', icon: Sparkles },
                  { id: 'essencia', label: 'ESSÊNCIA', icon: Landmark },
                  { id: 'notas', label: `NOTAS (${overallRating})`, icon: Star },
                  { id: 'leitura', label: 'LEITURA CRÍTICA', icon: BookOpen },
                ].map((tab, idx) => {
                  const Icon = tab.icon;
                  const isActive = topSectionId === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => openTopTabCard(tab.id)}
                      className={`px-0.5 py-1 text-center transition-all ${idx < 3 ? 'border-r border-[#E7DACA]' : ''}`}
                    >
                      <div className={`mb-0.5 flex flex-col items-center justify-center gap-0.5 text-[0.58rem] font-bold tracking-tight ${isActive ? 'text-[#2A2018]' : 'text-[#8A7763]'}`}>
                        <Icon size={11} className={isActive ? 'text-[#C8871A]' : 'text-[#A56C1A]'} />
                        <span className="leading-tight">{tab.label}</span>
                      </div>
                      {isActive ? <div className="mx-auto h-[2px] w-12 rounded-full bg-[#C8871A]" /> : <div className="h-[2px]" />}
                    </button>
                  );
                })}
              </section>

              {/* 4. Card de Destaque + Pôster */}
              <section className="grid grid-cols-12 gap-2.5 items-stretch">
                <button
                  type="button"
                  onClick={() => openTopTabCard(topSectionId)}
                  className="col-span-7 rounded-[1.25rem] border border-[#E4D4C1] bg-[#FFFDF8] p-3 shadow-sm flex flex-col justify-between text-left min-h-[152px] hover:border-[#C8871A] transition-colors"
                >
                  <div>
                    <p className="text-[0.68rem] font-bold uppercase tracking-wider text-[#9E650F] mb-1">{topContent.label}</p>
                    {topSectionId === 'notas' && result.ratings?.length ? (
                      <div className="space-y-1">
                        {result.ratings.slice(0, 3).map((r, i) => (
                          <div key={i} className="flex items-center justify-between gap-2 text-[0.76rem] text-[#3A2D1F]">
                            <span className="truncate">{r.criterion}</span>
                            <span className="font-bold text-[#9E650F] shrink-0">{r.score}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[0.82rem] leading-relaxed text-[#3A2D1F] line-clamp-4">
                        {topContent.text}
                      </p>
                    )}
                  </div>
                  <span className="text-[0.68rem] font-bold text-[#9E650F] mt-1.5">Ler completo ›</span>
                </button>

                <div className="col-span-5 min-h-[152px] sm:min-h-[180px] rounded-[1.25rem] overflow-hidden border border-[#E4D4C1] shadow-md relative bg-[#1A1410]">
                  {imageLoading ? (
                    <div className="absolute inset-0 bg-[#E9DFD2] animate-pulse flex items-center justify-center">
                      <Sparkles size={24} className="text-[#C1B09F] opacity-50" />
                    </div>
                  ) : (
                    <img
                      src={dynamicImage || artistImage}
                      alt={`Poster de ${title}`}
                      className="h-full w-full object-cover object-[50%_15%] transition-opacity duration-300"
                    />
                  )}
                </div>
              </section>

              <MediaExtrasPanel
                title={title}
                creator={result.info?.director || result.info?.author}
                mediaType={mediaType}
                isSeries={isSeries}
                lyrics={result.lyrics}
                onSelectQuery={onSelectRelatedQuery}
              />
            </>
          )}

          <div className="h-px w-full bg-[#D8C9B8]" />
        </div>

        {(viewMode === 'cards' || isSectionOpen) && (
        <section className="rounded-[1.15rem] border border-[#DCCBB7] bg-[#EEE7DC] p-2">
          {!isSectionOpen ? (
            <div className="grid grid-cols-2 gap-2 content-start">
              {gridSections.map((section) => {
                const Icon = section.icon;
                const isActive = selectedSectionId === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => {
                      setSelectedSectionId(section.id);
                      setIsSectionOpen(true);
                      setSelectedThinkerIndex(null);
                    }}
                    className={`min-h-[74px] rounded-[0.95rem] border bg-[#FFFDF8] p-2.5 text-left transition-colors ${section.fullWidth ? 'col-span-2' : ''} ${isActive ? 'border-[#C8871A] ring-1 ring-[#C8871A]/35' : 'border-[#E4D4C1] hover:border-[#C8871A]/60'}`}
                  >
                    <div className="flex items-start gap-2">
                      <span className="inline-flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border border-[#E8DCCB] bg-white text-[#B87716]">
                        <Icon size={15} strokeWidth={1.8} />
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-1">
                          <h4 className="serif font-semibold text-[0.9rem] leading-tight text-[#1F1A17]">{section.title}</h4>
                          <ChevronDown size={14} className="mt-0.5 flex-shrink-0 text-[#6F6258]" />
                        </div>
                        <p className="mt-1 text-[0.72rem] leading-snug text-[#5A4D40]">{section.subtitle}</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            ) : selectedSectionId === 'visoes' ? (
            <div className="rounded-[0.95rem] border border-[#DCCBB7] bg-[#FFFDF8] p-2.5 flex flex-col">
              {selectedThinkerIndex === null ? (
                <>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="h-8 w-8 rounded-lg overflow-hidden border border-[#EADBC8] bg-[#1A1410] shrink-0">
                        <img
                          src={dynamicImage || artistImage}
                          alt={title}
                          className="h-full w-full object-cover object-[50%_15%]"
                        />
                      </div>
                      <div className="flex items-center gap-1 text-[#9E650F] min-w-0">
                        <Landmark size={13} strokeWidth={1.9} className="shrink-0" />
                        <span className="text-[0.68rem] font-bold uppercase tracking-[0.06em] leading-tight">10 Visões Exegéticas</span>
                      </div>
                    </div>
                    <button
                      onClick={() => setIsSectionOpen(false)}
                      className="inline-flex h-7 items-center gap-1 rounded-full border border-[#E5D6C5] bg-[#FFF8EC] px-2.5 text-[0.72rem] font-semibold text-[#5E4A35] shrink-0"
                    >
                      <ArrowLeft size={12} />
                      Voltar
                    </button>
                  </div>

                  {(!result.perspectives || result.perspectives.length === 0) ? (
                    <div className="rounded-xl border border-[#EADBC8] bg-white p-5 text-center space-y-2">
                      <div className="mx-auto h-6 w-6 rounded-full border-2 border-[#C8871A] border-t-transparent animate-spin" />
                      <p className="serif text-sm font-bold text-[#1F1A17]">
                        Convocando os 10 grandes pensadores...
                      </p>
                      <p className="text-xs text-[#6B5A49]">
                        As visões filosóficas estão sendo geradas em segundo plano com base nos fatos da obra.
                      </p>
                    </div>
                  ) : (
                  <div className={`grid grid-cols-1 ${isForceMobile ? '' : 'md:grid-cols-2'} gap-1.5`}>
                    {result.perspectives?.map((p, idx) => {
                      const meta = resolveThinkerMeta(p.name);
                      const axisText = p.subtitle || meta.defaultAxis || 'Visão Exegética';
                      return (
                        <button
                          key={idx}
                          onClick={() => setSelectedThinkerIndex(idx)}
                          className="flex items-center gap-2.5 rounded-xl border border-[#EADBC8] bg-white px-2.5 py-1.5 text-left shadow-sm transition-all active:scale-[0.98] hover:border-[#C8871A] hover:bg-[#FFFBF5] min-h-[54px]"
                        >
                          <div className="h-10 w-10 flex-none rounded-lg bg-[#F5E6D3] overflow-hidden shadow-sm border border-[#EADBC8]">
                            <img
                              src={meta.portraitUrl}
                              alt={p.name}
                              className="h-full w-full object-cover object-top"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(p.name)}&background=F5E6D3&color=8A6E4B&bold=true&font-size=0.33`;
                              }}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <h5 className="serif font-bold text-[0.95rem] text-[#1F1A17] leading-tight">{p.name}</h5>
                              <ChevronDown size={14} className="-rotate-90 text-[#9E650F] flex-none" />
                            </div>
                            <p className="text-[0.68rem] text-[#5C4E41] leading-snug line-clamp-1 mt-0.5 italic">{axisText}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  )}
                </>
              ) : (
                <div className="flex flex-col">
                  {/* Cabeçalho Horizontal Otimizado */}
                  <div className="flex items-center justify-between gap-2 pt-0 pb-3">
                    {/* Retrato à Esquerda */}
                    <div className="h-14 w-14 rounded-xl bg-white p-0.5 shadow-md ring-1 ring-[#EADBC8] flex-none">
                       <div className="h-full w-full rounded-lg overflow-hidden bg-[#F5E6D3]">
                        <img 
                              src={resolveThinkerMeta(result.perspectives?.[selectedThinkerIndex]?.name).portraitUrl} 
                              alt={result.perspectives?.[selectedThinkerIndex]?.name || 'Pensador'} 
                              className="h-full w-full object-cover object-top"
                              onError={(e) => {
                                const thinker = result.perspectives?.[selectedThinkerIndex];
                                const name = thinker?.name || 'Pensador';
                                (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=F5E6D3&color=8A6E4B&bold=true&font-size=0.33`;
                              }}
                          />
                       </div>
                    </div>

                    {/* Nome e Descrição Centralizados */}
                    <div className="text-center flex-1 px-2 min-w-0">
                      <h4 className="serif text-[1.25rem] font-bold leading-tight text-[#1F1A17] tracking-tight mb-0.5">
                        {result.perspectives?.[selectedThinkerIndex]?.name || 'Pensador'}
                      </h4>
                      <p className="text-[0.66rem] font-bold text-[#9E650F] uppercase tracking-[0.06em] leading-snug">
                        {result.perspectives?.[selectedThinkerIndex]?.subtitle || 'Visão Exegética'}
                      </p>
                    </div>

                    {/* Botão Voltar à Direita */}
                    <button
                      onClick={() => setSelectedThinkerIndex(null)}
                      className="flex-none inline-flex h-8 items-center gap-1 rounded-full border border-[#E5D6C5] bg-[#FFF8EC] px-3 text-[0.75rem] font-semibold text-[#5E4A35]"
                    >
                      <ArrowLeft size={13} />
                      Voltar
                    </button>
                  </div>

                  <div className="rounded-[1.2rem] border border-[#EADBC8] bg-white p-4 shadow-inner space-y-5">
                    {/* Texto Introdutório/Ensaio */}
                    <div className="relative">
                      <span className="float-left text-[3.4rem] leading-[0.72] font-serif text-[#9E650F] mr-3 mt-1 select-none opacity-85">
                        {(result.perspectives?.[selectedThinkerIndex]?.intro || ' ').charAt(0)}
                      </span>
                      <p className="text-[0.95rem] leading-[1.68] text-[#2F251C] font-medium">
                        {(result.perspectives?.[selectedThinkerIndex]?.intro || ' ').slice(1)}
                      </p>
                    </div>

                    {/* Seções de Análise */}
                    <div className="space-y-4 pt-2 border-t border-[#EADBC8]/50">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 text-[#9E650F]">
                          <div className="h-6 w-6 rounded-full bg-[#9E650F]/10 flex items-center justify-center">
                            <BookOpen size={13} strokeWidth={2.3} />
                          </div>
                          <h6 className="text-[0.74rem] font-black uppercase tracking-widest">Interpretação</h6>
                        </div>
                        <p className="text-[0.94rem] leading-[1.68] text-[#3A3026] pl-4 border-l-2 border-[#9E650F]/25">
                          {result.perspectives?.[selectedThinkerIndex]?.interpretation || result.perspectives?.[selectedThinkerIndex]?.commentary || 'Análise em processamento.'}
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 text-[#9E650F]">
                          <div className="h-6 w-6 rounded-full bg-[#9E650F]/10 flex items-center justify-center">
                            <Star size={13} strokeWidth={2.3} />
                          </div>
                          <h6 className="text-[0.74rem] font-black uppercase tracking-widest">Significado</h6>
                        </div>
                        <p className="text-[0.94rem] leading-[1.68] text-[#3A3026] pl-4 border-l-2 border-[#9E650F]/25">
                          {result.perspectives?.[selectedThinkerIndex]?.meaning || 'O impacto simbólico está sendo processado para esta obra.'}
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 text-[#9E650F]">
                          <div className="h-6 w-6 rounded-full bg-[#9E650F]/10 flex items-center justify-center">
                            <Zap size={13} strokeWidth={2.3} />
                          </div>
                          <h6 className="text-[0.74rem] font-black uppercase tracking-widest">Aplicação</h6>
                        </div>
                        <p className="text-[0.94rem] leading-[1.68] text-[#3A3026] pl-4 border-l-2 border-[#9E650F]/25">
                          {result.perspectives?.[selectedThinkerIndex]?.application || 'A aplicação prática está sendo delineada para sua reflexão.'}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-[1.2rem] bg-gradient-to-br from-[#FDF8F1] to-[#F8F1E5] p-4 border border-[#EADBC8] shadow-sm relative overflow-hidden">
                      <div className="relative z-10">
                        <p className="serif text-[1.12rem] leading-snug text-[#2C241D] text-center italic font-medium">
                          “{result.perspectives?.[selectedThinkerIndex]?.impactPhrase || result.perspectives?.[selectedThinkerIndex]?.quote || 'A sabedoria reside na busca constante pelo sentido.'}”
                        </p>
                        {result.perspectives?.[selectedThinkerIndex]?.source && (
                          <div className="mt-2.5 flex flex-col items-center">
                            <div className="h-px w-8 bg-[#9E650F]/35 mb-1" />
                            <p className="text-[0.72rem] font-bold text-[#9E650F] uppercase tracking-wide">
                              {result.perspectives?.[selectedThinkerIndex]?.source}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-[0.95rem] border border-[#DCCBB7] bg-[#FFFDF8] p-2.5 flex flex-col gap-2.5">
              {/* Cabeçalho estilo Platão com mini-banner do filme à esquerda, título no centro e Voltar à direita */}
              <div className="flex items-start justify-between gap-2">
                <div className="h-11 w-11 sm:h-12 sm:w-12 rounded-xl bg-white p-0.5 shadow-md ring-1 ring-[#EADBC8] flex-none">
                  <div className="h-full w-full rounded-lg overflow-hidden bg-[#1A1410]">
                    <img
                      src={dynamicImage || artistImage}
                      alt={title}
                      className="h-full w-full object-cover object-[50%_15%]"
                    />
                  </div>
                </div>

                <div className="text-center flex-1 px-1 min-w-0">
                  <h4 className="serif text-[1.06rem] sm:text-[1.22rem] font-bold leading-[1.15] text-[#1F1A17] tracking-tight mb-0.5 break-words">
                    {selected.title}
                  </h4>
                  <p className="text-[0.62rem] sm:text-[0.66rem] font-bold text-[#9E650F] uppercase tracking-[0.06em] leading-[1.3] break-words">
                    {selected.subtitle}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsSectionOpen(false)}
                  className="flex-none inline-flex h-7 items-center gap-1 rounded-full border border-[#E5D6C5] bg-[#FFF8EC] px-2 text-[0.68rem] font-semibold text-[#5E4A35] mt-0.5"
                >
                  <ArrowLeft size={11} />
                  Voltar
                </button>
              </div>

              {/* Corpo editorial unificado no mesmo estilo das Visões Exegéticas */}
              <div className="rounded-[1.2rem] border border-[#EADBC8] bg-white p-3.5 shadow-inner space-y-4">
                {selected.id === 'valoracao' && result.ratings?.length ? (
                  <div className="space-y-3">
                    {result.ratings.map((r, idx) => (
                      <div key={idx} className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-[#9E650F]">
                            <div className="h-5 w-5 rounded-full bg-[#9E650F]/10 flex items-center justify-center">
                              <Star size={11} strokeWidth={2.4} />
                            </div>
                            <h6 className="text-[0.72rem] font-black uppercase tracking-wider">{r.criterion}</h6>
                          </div>
                          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#FFF4DF] text-[#9E650F] border border-[#EADBC8]">
                            {r.score}/10
                          </span>
                        </div>
                        <p className="text-[0.88rem] leading-[1.6] text-[#3A3026] pl-3.5 border-l-2 border-[#9E650F]/25">
                          {r.explanation}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <>
                    {detailBlocks[0] && (
                      <div className="relative">
                        <span className="float-left text-[3.1rem] leading-[0.72] font-serif text-[#9E650F] mr-2.5 mt-1 select-none opacity-85">
                          {detailBlocks[0].text.charAt(0)}
                        </span>
                        <p className="text-[0.9rem] leading-[1.62] text-[#2F251C] font-medium">
                          {detailBlocks[0].text.slice(1)}
                        </p>
                      </div>
                    )}

                    {detailBlocks.slice(1).map((topic, idx) => {
                      const BlockIcon = idx === 0 ? BookOpen : Zap;
                      return (
                        <div key={topic.id} className="space-y-1.5 pt-2 border-t border-[#EADBC8]/45">
                          <div className="flex items-center gap-2 text-[#9E650F]">
                            <div className="h-5 w-5 rounded-full bg-[#9E650F]/10 flex items-center justify-center">
                              <BlockIcon size={11} strokeWidth={2.4} />
                            </div>
                            <h6 className="text-[0.7rem] font-black uppercase tracking-widest">{topic.title}</h6>
                          </div>
                          <p className="text-[0.88rem] leading-[1.62] text-[#3A3026] pl-3.5 border-l-2 border-[#9E650F]/25">
                            {topic.text}
                          </p>
                        </div>
                      );
                    })}
                  </>
                )}

                {currentSectionIdx >= 0 && (
                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#EFE5D8]">
                    <button
                      type="button"
                      disabled={currentSectionIdx === 0}
                      onClick={() => setSelectedSectionId(nonVisionSections[currentSectionIdx - 1].id)}
                      className="px-3 py-1 rounded-full border border-[#E5D6C5] bg-[#FAF7F2] text-xs font-semibold text-[#5E4A35] disabled:opacity-40"
                    >
                      ← Anterior
                    </button>
                    <span className="text-xs font-medium text-[#8A7763]">
                      {currentSectionIdx + 1} / {nonVisionSections.length}
                    </span>
                    <button
                      type="button"
                      disabled={currentSectionIdx === nonVisionSections.length - 1}
                      onClick={() => setSelectedSectionId(nonVisionSections[currentSectionIdx + 1].id)}
                      className="px-3 py-1 rounded-full border border-[#E5D6C5] bg-[#FFF8EC] text-xs font-semibold text-[#8D621F] disabled:opacity-40"
                    >
                      Próxima →
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
        )}
      </div>
    </div>
  );
};

export default DecifraResultScreen;
