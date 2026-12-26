import React, { useState } from 'react';
import { HardDrive, Sparkles, Star, X } from 'lucide-react';
import type { OfflineAnalysisEntry } from '../core/offline-library';

interface OfflineLibrarySectionProps {
  entries: OfflineAnalysisEntry[];
  emptySuggestions: string[];
  onOpenEntry: (entry: OfflineAnalysisEntry) => void;
  onRemoveEntry: (id: string) => void;
  onSelectSuggestion: (title: string) => void;
}

/**
 * Substitui "Sugestões de Hoje" pelas últimas 3 a 6 obras decifradas e salvas
 * localmente no dispositivo para abertura instantânea (inclusive offline).
 */
export const OfflineLibrarySection: React.FC<OfflineLibrarySectionProps> = ({
  entries,
  emptySuggestions,
  onOpenEntry,
  onRemoveEntry,
  onSelectSuggestion,
}) => {
  const [expanded, setExpanded] = useState(false);

  const visibleEntries = expanded ? entries.slice(0, 6) : entries.slice(0, 3);

  return (
    <section className="space-y-2.5 pt-1">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h3 className="text-[1.25rem] sm:text-[1.4rem] serif text-[var(--dv-text)] leading-none truncate">
            Últimas decifrações
          </h3>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#642D2D]/15 border border-[#C1A477]/50 text-[9.5px] font-bold uppercase tracking-wider text-[#C1A477] shrink-0">
            <HardDrive size={10} />
            Offline
          </span>
        </div>

        {entries.length > 3 && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="text-[#C1A477] text-xs font-semibold hover:underline cursor-pointer shrink-0"
          >
            {expanded ? 'Mostrar 3' : `Ver todas (${Math.min(6, entries.length)}) ›`}
          </button>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="rounded-2xl border border-[#DFD4C4]/30 bg-[#FAF7F1]/95 p-3.5 shadow-sm space-y-2.5">
          <p className="text-xs text-[#5A4736] leading-snug flex items-center gap-1.5">
            <Sparkles size={13} className="text-[#9E650F] shrink-0" />
            Suas últimas 6 obras decifradas ficam salvas automaticamente aqui para abrir até sem internet.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {emptySuggestions.slice(0, 3).map((title) => (
              <button
                key={title}
                type="button"
                onClick={() => onSelectSuggestion(title)}
                className="px-3 py-1 rounded-full bg-[#EFE8DC] border border-[#D8CBB8] text-[11px] font-semibold text-[#3A2D1F] hover:border-[#A32018] hover:text-[#A32018] transition-colors cursor-pointer"
              >
                Decifrar {title}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2.5">
          {visibleEntries.map((entry) => (
            <div
              key={entry.id}
              className="group relative rounded-2xl overflow-hidden border border-[#C1A477]/45 bg-[#1A1410] aspect-[3/4] shadow-[0_8px_18px_rgba(15,10,5,0.28)]"
            >
              <button
                type="button"
                onClick={() => onOpenEntry(entry)}
                className="w-full h-full text-left relative block cursor-pointer"
                title={`Abrir ${entry.title} (salvo offline)`}
              >
                <img
                  src={entry.poster || '/brand/logo-circular-512.png'}
                  alt={entry.title}
                  className={
                    entry.poster
                      ? 'absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300'
                      : 'absolute inset-0 m-auto w-14 h-14 object-contain opacity-80'
                  }
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/35 to-black/20" />

                <span className="absolute top-1.5 left-1.5 px-1.5 py-[2px] rounded-md bg-black/70 border border-[#C1A477]/50 text-[8.5px] font-bold uppercase tracking-wider text-[#E6C07B]">
                  Offline
                </span>

                <div className="absolute inset-x-0 bottom-0 p-2 space-y-0.5">
                  <div className="flex items-center gap-1 text-[10px] font-bold text-[#E6C07B]">
                    <Star size={10} className="fill-[#E6C07B] text-[#E6C07B]" />
                    <span>{entry.rating}</span>
                    {entry.year && <span className="text-white/70 font-normal">· {entry.year}</span>}
                  </div>
                  <p className="text-[11px] font-bold text-white leading-tight line-clamp-2">
                    {entry.title}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemoveEntry(entry.id);
                }}
                aria-label={`Remover ${entry.title} da biblioteca offline`}
                className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-black/70 text-white/80 hover:bg-[#A32018] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={11} />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
