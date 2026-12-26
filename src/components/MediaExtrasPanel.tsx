import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, Film, Layers, Music2, Sparkles } from 'lucide-react';
import {
  buildYoutubeSearchUrl,
  fetchMovieFranchise,
  fetchSeriesSeasons,
  type FranchiseResponse,
  type SeriesSeasonsResponse,
} from '../services/mediaExtras';
import { useBackLayer } from '../core/navigation-history';

interface MediaExtrasPanelProps {
  title: string;
  creator?: string;
  mediaType?: 'movie' | 'book' | 'music';
  isSeries?: boolean;
  lyrics?: string;
  onSelectQuery?: (nextQuery: string) => void;
}

export const MediaExtrasPanel: React.FC<MediaExtrasPanelProps> = ({
  title,
  creator,
  mediaType,
  isSeries = false,
  lyrics,
  onSelectQuery,
}) => {
  const [franchise, setFranchise] = useState<FranchiseResponse | null>(null);
  const [seriesData, setSeriesData] = useState<SeriesSeasonsResponse | null>(null);
  const [loadingSeason, setLoadingSeason] = useState(false);
  const [showEpisodes, setShowEpisodes] = useState(false);
  const [showLyrics, setShowLyrics] = useState(false);

  useBackLayer(showEpisodes, 'media-episodes', () => setShowEpisodes(false));
  useBackLayer(showLyrics, 'media-lyrics', () => setShowLyrics(false));

  useEffect(() => {
    let active = true;
    setFranchise(null);
    setSeriesData(null);
    setShowEpisodes(false);
    setShowLyrics(false);

    if (mediaType === 'movie' && !isSeries && title) {
      fetchMovieFranchise(title).then((res) => {
        if (active && res.parts.length >= 2) setFranchise(res);
      });
    } else if (mediaType === 'movie' && isSeries && title) {
      fetchSeriesSeasons(title, 1).then((res) => {
        if (active && res.seasons.length > 0) setSeriesData(res);
      });
    }

    return () => {
      active = false;
    };
  }, [title, mediaType, isSeries]);

  const handleSelectSeason = async (seasonNum: number) => {
    if (!seriesData?.tvId) return;
    setLoadingSeason(true);
    try {
      const updated = await fetchSeriesSeasons(title, seasonNum, seriesData.tvId);
      if (updated.seasons.length > 0) setSeriesData(updated);
    } finally {
      setLoadingSeason(false);
    }
  };

  // 1. MÚSICAS: YouTube + Letra Real
  if (mediaType === 'music') {
    const ytUrl = buildYoutubeSearchUrl(title, creator);
    return (
      <section className="rounded-[1.15rem] border border-[#E4D4C1] bg-[#FFFDF9] p-3 space-y-2.5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[#9E650F]">
            <Music2 size={14} />
            <span className="text-[0.7rem] font-bold uppercase tracking-[0.06em]">
              Ouvir & Letra Original
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <a
              href={ytUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] px-3 py-1 text-[0.72rem] font-semibold text-white transition-colors"
            >
              <span>Abrir no YouTube</span>
              <ExternalLink size={11} />
            </a>
            {lyrics && (
              <button
                type="button"
                onClick={() => setShowLyrics((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full border border-[#DEC9B1] bg-[#FFF8EC] px-2.5 py-1 text-[0.72rem] font-semibold text-[#5E4A35]"
              >
                <span>{showLyrics ? 'Ocultar letra' : 'Ver letra'}</span>
                {showLyrics ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              </button>
            )}
          </div>
        </div>

        {showLyrics && lyrics && (
          <pre className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#EADBC8] bg-[#FAF6F0] p-3 font-sans text-xs leading-relaxed text-[#2F261F]">
            {lyrics}
          </pre>
        )}
      </section>
    );
  }

  // 2. FILMES COM CONTINUIDADE / FRANQUIA
  if (franchise && franchise.parts.length >= 2) {
    return (
      <section className="rounded-[1.15rem] border border-[#E4D4C1] bg-[#FFFDF9] p-3 space-y-2 shadow-sm">
        <div className="flex items-center gap-1.5 text-[#9E650F]">
          <Film size={14} />
          <span className="text-[0.7rem] font-bold uppercase tracking-[0.06em]">
            Continuidade · {franchise.collectionName} ({franchise.parts.length} filmes)
          </span>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {franchise.parts.map((part, idx) => (
            <button
              key={part.id}
              type="button"
              onClick={() => onSelectQuery?.(part.title)}
              className="flex-none w-36 rounded-xl border border-[#EADBC8] bg-[#FAF6F0] hover:border-[#C8871A] p-2 text-left transition-all flex items-center gap-2"
            >
              <div className="w-9 h-12 rounded-md overflow-hidden bg-[#29221B] shrink-0">
                {part.poster ? (
                  <img src={part.poster} alt={part.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[10px] text-[#C1A477] font-bold">
                    #{idx + 1}
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#1F1A17] line-clamp-2 leading-tight">
                  {part.title}
                </p>
                <p className="text-[10px] text-[#7A6855] mt-0.5">
                  {part.year || `Parte ${idx + 1}`}{part.rating ? ` · ★ ${part.rating}` : ''}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>
    );
  }

  // 3. SÉRIES: TEMPORADAS & EPISÓDIOS
  if (seriesData && seriesData.seasons.length > 0) {
    const activeSeason = seriesData.selectedSeason || 1;
    return (
      <section className="rounded-[1.15rem] border border-[#E4D4C1] bg-[#FFFDF9] p-3 space-y-2.5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[#9E650F]">
            <Layers size={14} />
            <span className="text-[0.7rem] font-bold uppercase tracking-[0.06em]">
              Temporadas & Episódios ({seriesData.seasons.length}T)
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {onSelectQuery && (
              <button
                type="button"
                onClick={() => onSelectQuery(`${title} — Temporada ${activeSeason}`)}
                className="inline-flex items-center gap-1 rounded-full bg-[#642D2D] hover:bg-[#7A3737] px-2.5 py-1 text-[0.68rem] font-semibold text-[#F7EFE4]"
              >
                <Sparkles size={11} />
                <span>Refletir T{activeSeason}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowEpisodes((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full border border-[#DEC9B1] bg-[#FFF8EC] px-2.5 py-1 text-[0.7rem] font-semibold text-[#5E4A35]"
            >
              <span>{showEpisodes ? 'Ocultar episódios' : `Ver ${seriesData.episodes.length} episódios`}</span>
              {showEpisodes ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            </button>
          </div>
        </div>

        {/* Pílulas de Temporadas */}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {seriesData.seasons.map((s) => (
            <button
              key={s.seasonNumber}
              type="button"
              onClick={() => handleSelectSeason(s.seasonNumber)}
              className={`flex-none px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                activeSeason === s.seasonNumber
                  ? 'bg-[#C8871A] text-white'
                  : 'bg-[#F3ECE2] text-[#5E4A35] hover:bg-[#E7DAC8]'
              }`}
            >
              T{s.seasonNumber} {s.airYear ? `(${s.airYear})` : ''}
            </button>
          ))}
        </div>

        {/* Lista de Episódios */}
        {showEpisodes && (
          <div className="max-h-64 overflow-y-auto space-y-1.5 pr-0.5">
            {loadingSeason ? (
              <p className="text-xs text-[#7A6855] py-3 text-center">Carregando episódios...</p>
            ) : (
              seriesData.episodes.map((ep) => (
                <div
                  key={ep.episodeNumber}
                  className="rounded-xl border border-[#EADBC8] bg-[#FAF6F0] p-2.5 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-bold text-[#1F1A17]">
                      E{String(ep.episodeNumber).padStart(2, '0')} · {ep.name}
                      {ep.runtime ? <span className="font-normal text-[#7A6855]"> ({ep.runtime}m)</span> : null}
                    </p>
                    <p className="text-[11px] text-[#5C4E41] leading-snug line-clamp-3">
                      {ep.overview}
                    </p>
                  </div>
                  {onSelectQuery && (
                    <button
                      type="button"
                      onClick={() =>
                        onSelectQuery(`${title} T${activeSeason}E${ep.episodeNumber} — ${ep.name}`)
                      }
                      className="flex-none rounded-lg border border-[#C8871A]/50 bg-white px-2 py-1 text-[10px] font-bold text-[#9E650F] hover:bg-[#FFF8EC]"
                    >
                      Decifrar
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </section>
    );
  }

  return null;
};
