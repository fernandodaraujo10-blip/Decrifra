import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, FileDown, Loader2 } from 'lucide-react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';
import { MovieAnalysis } from '../../types';
import { fetchGalleryImages, GalleryImagesResult } from '../core/image-search';
import {
  createAtmosphericBackdropForPdf,
  loadImageForPdf,
  resolveThinkerPortraitPath,
  type PdfLoadedImage,
} from '../core/pdf-image-loader';

interface DecifraFullDashboardProps {
  result: MovieAnalysis;
  title: string;
  imageUrl: string;
  mediaType?: 'movie' | 'book' | 'music';
  onBack: () => void;
}

const clean = (value?: string | null, fallback = ''): string => {
  const normalized = (value || '').trim();
  return normalized || fallback;
};

const formatScore = (score: number): string => {
  if (!Number.isFinite(score)) return '—';
  return score.toFixed(1).replace('.', ',');
};

const splitHeadline = (rawTitle: string): { main: string; accent: string } => {
  const words = rawTitle.trim().split(/\s+/);
  if (words.length <= 1) return { main: rawTitle, accent: '' };
  const accent = words.pop() || '';
  return { main: words.join(' '), accent };
};

export const DecifraFullDashboard: React.FC<DecifraFullDashboardProps> = ({
  result,
  title,
  imageUrl,
  mediaType = 'movie',
  onBack,
}) => {
  const storageKey = useMemo(
    () => `decifra_dashboard_notes_${mediaType}_${title.toLowerCase().replace(/[^a-z0-9]+/gi, '_')}`,
    [mediaType, title]
  );

  const [personalNote, setPersonalNote] = useState<string>('');
  const [personalScore, setPersonalScore] = useState<string>('');
  const [activeNavId, setActiveNavId] = useState<string>('dash-visao-geral');
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [omdbData, setOmdbData] = useState<{
    imdbScore?: string;
    imdbVotes?: string;
    rottenTomatoes?: string;
    metacritic?: string;
    rated?: string;
    released?: string;
    boxOffice?: string;
    awards?: string;
  } | null>(null);
  const [tmdbMeta, setTmdbMeta] = useState<{
    voteAverage?: string;
    voteCount?: string;
    releaseDate?: string;
  } | null>(null);
  const [gallery, setGallery] = useState<GalleryImagesResult>(() => ({
    poster: imageUrl || '',
    backdrop: imageUrl || '',
    stills: [],
  }));

  useEffect(() => {
    let active = true;
    const creator = clean(result.info?.director || result.info?.author);
    fetchGalleryImages(title, mediaType, imageUrl, creator, result.realLifeStory?.title)
      .then((res) => {
        if (active && (res.poster || res.backdrop || res.stills.length > 0)) {
          setGallery(res);
        }
      })
      .catch(() => {
        // Mantém imagem principal como fallback
      });

    if (mediaType === 'movie' && title) {
      const tmdbCall = httpsCallable(functions, 'tmdbSearch');
      tmdbCall({ query: clean(result.info?.originalTitle, title) })
        .then((res) => {
          if (!active) return;
          const first = ((res.data as any)?.results || []).find(
            (item: any) => item && (item.poster_path || item.vote_average)
          );
          if (first) {
            const avg = Number(first.vote_average);
            const count = Number(first.vote_count);
            const rawDate = String(first.release_date || first.first_air_date || '');
            const formattedDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
              ? rawDate.split('-').reverse().join('/')
              : undefined;
            setTmdbMeta({
              voteAverage: Number.isFinite(avg) && avg > 0 ? `${avg.toFixed(1).replace('.', ',')}/10` : undefined,
              voteCount: Number.isFinite(count) && count > 0 ? `${count.toLocaleString('pt-BR')} votos` : undefined,
              releaseDate: formattedDate,
            });
          }
        })
        .catch(() => {
          // TMDB opcional
        });

      const omdbCall = httpsCallable(functions, 'omdbSearch');
      omdbCall({ exactTitle: clean(result.info?.originalTitle, title) })
        .then((res) => {
          if (!active) return;
          const d = res.data as any;
          if (d && d.Response === 'True') {
            const rt = (d.Ratings || []).find((r: any) => r.Source === 'Rotten Tomatoes')?.Value;
            const mc = (d.Ratings || []).find((r: any) => r.Source === 'Metacritic')?.Value;
            setOmdbData({
              imdbScore: d.imdbRating && d.imdbRating !== 'N/A' ? `${String(d.imdbRating).replace('.', ',')}/10` : undefined,
              imdbVotes: d.imdbVotes && d.imdbVotes !== 'N/A' ? d.imdbVotes : undefined,
              rottenTomatoes: rt || undefined,
              metacritic: mc || undefined,
              rated: d.Rated && d.Rated !== 'N/A' ? d.Rated : undefined,
              released: d.Released && d.Released !== 'N/A' ? d.Released : undefined,
              boxOffice: d.BoxOffice && d.BoxOffice !== 'N/A' ? d.BoxOffice : undefined,
              awards: d.Awards && d.Awards !== 'N/A' ? d.Awards : undefined,
            });
          }
        })
        .catch(() => {
          // OMDb opcional; fallback para dados da IA
        });
    }

    return () => {
      active = false;
    };
  }, [title, mediaType, imageUrl, result.info?.director, result.info?.author, result.info?.originalTitle, result.realLifeStory?.title]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as { note?: string; score?: string };
        setPersonalNote(parsed.note || '');
        setPersonalScore(parsed.score || '');
      } else {
        setPersonalNote('');
        setPersonalScore('');
      }
    } catch {
      // Ignora erro de localStorage
    }
  }, [storageKey]);

  const persistNotes = (nextNote: string, nextScore: string) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ note: nextNote, score: nextScore }));
    } catch {
      // Ignora erro de quota
    }
  };

  const labels = useMemo(() => {
    if (mediaType === 'music') {
      return {
        creatorLabel: 'Artista / Banda',
        durationLabel: 'Duração / Formato',
        whereLabel: 'Onde ouvir',
        numbersTitle: 'Os números da música',
        storyEyebrow: 'CAMADAS & NARRATIVA',
        storyTitle: 'A música, verso a verso',
        storyNav: 'Camadas',
        alertTitle: 'Aviso de análise profunda:',
        alertBody: 'esta página destrincha simbolismos, referências ocultas e a tese central da faixa.',
        posterCaption: 'a capa já é o resumo: atmosfera e conceito visual',
        castEyebrow: 'VOZES & ARQUÉTIPOS',
        castTitle: 'Eu lírico e símbolos',
        castLeftTitle: 'Figuras & Personagens',
        castRightTitle: 'Conflitos & Tensões',
        footerLabel: 'Dashboard Musical Decifra',
      };
    }
    if (mediaType === 'book') {
      return {
        creatorLabel: 'Autor(a)',
        durationLabel: 'Extensão / Edição',
        whereLabel: 'Onde encontrar',
        numbersTitle: 'Os números do livro',
        storyEyebrow: 'SPOILER TOTAL',
        storyTitle: 'A história, ato a ato',
        storyNav: 'História c/ spoiler',
        alertTitle: 'Aviso de spoiler total:',
        alertBody: 'esta página revela o desfecho e as viradas centrais da obra. Feita para depois da leitura.',
        posterCaption: 'a capa já é o resumo: a tese estampada antes da primeira página',
        castEyebrow: 'ELENCO & ARQUÉTIPOS',
        castTitle: 'Personagens e conflitos',
        castLeftTitle: 'Personagens centrais',
        castRightTitle: 'Dilemas & Espelhos',
        footerLabel: 'Dashboard Literário Decifra',
      };
    }
    return {
      creatorLabel: 'Direção',
      durationLabel: 'Duração',
      whereLabel: 'Onde assistir',
      numbersTitle: 'Os números do filme',
      storyEyebrow: 'SPOILER TOTAL',
      storyTitle: 'A história, ato a ato',
      storyNav: 'História c/ spoiler',
      alertTitle: 'Aviso de spoiler total:',
      alertBody: 'esta página revela o final e os segredos centrais da trama. Feita para depois de assistir.',
      posterCaption: 'o pôster já é o resumo: a obsessão visual da obra',
      castEyebrow: 'ELENCO EM DOBRO',
      castTitle: 'Personagens: camadas e conflitos',
      castLeftTitle: 'Personagens principais',
      castRightTitle: 'Dilemas internos',
      footerLabel: 'Dashboard do Filme',
    };
  }, [mediaType]);

  const creatorName = clean(result.info?.director || result.info?.author, 'Não informado');
  const genreDisplay = clean(result.info?.genre, 'Obra Analisada');
  const yearDisplay = result.info?.year ? String(result.info.year) : '—';
  const headline = splitHeadline(title);

  const ratings = useMemo(() => {
    const list = result.ratings || [];
    if (list.length > 0) return list;
    return [
      { criterion: 'Profundidade', score: 9.0, explanation: 'Densidade temática e simbólica.' },
      { criterion: 'Impacto', score: 8.5, explanation: 'Força emocional e memorabilidade.' },
      { criterion: 'Construção', score: 8.5, explanation: 'Coesão narrativa e estética.' },
    ];
  }, [result.ratings]);

  const topThreeRatings = ratings.slice(0, 3);
  const overallAvg = useMemo(() => {
    const avg = ratings.reduce((acc, r) => acc + (Number(r.score) || 0), 0) / Math.max(1, ratings.length);
    return formatScore(avg);
  }, [ratings]);

  const heroMetricCards = useMemo(() => {
    const imdb = clean(result.dashboardMeta?.imdbScore, omdbData?.imdbScore || tmdbMeta?.voteAverage || '');
    const rt = clean(result.dashboardMeta?.rottenTomatoes, omdbData?.rottenTomatoes || '');
    const audience = clean(result.dashboardMeta?.audienceScore, omdbData?.metacritic || '');

    if (imdb || rt || audience) {
      const publicLabel = omdbData?.imdbScore
        ? omdbData?.imdbVotes
          ? `IMDb · ${omdbData.imdbVotes}`
          : 'IMDb · público'
        : tmdbMeta?.voteCount
        ? `TMDB · ${tmdbMeta.voteCount}`
        : 'Público';

      return [
        {
          value: imdb || `${formatScore(topThreeRatings[0]?.score ?? 8.5)}/10`,
          label: publicLabel,
        },
        {
          value: rt || `${formatScore(topThreeRatings[0]?.score ?? 8.5)}/10`,
          label: rt ? 'Rotten Tomatoes · crítica' : topThreeRatings[0]?.criterion || 'Crítica',
        },
        {
          value: audience || `${overallAvg}/10`,
          label: omdbData?.metacritic ? 'Metacritic · crítica' : audience ? 'CinemaScore · plateia' : 'Média Decifra',
        },
      ];
    }

    return topThreeRatings.map((item) => ({
      value: `${formatScore(item.score)}/10`,
      label: item.criterion,
    }));
  }, [result.dashboardMeta, omdbData, tmdbMeta, topThreeRatings, overallAvg]);

  const maxRatingScore = useMemo(
    () => Math.max(10, ...ratings.map((r) => Number(r.score) || 0)),
    [ratings]
  );

  const titleNumerology = useMemo(() => {
    const letters = title
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Z]/g, '');
    const sum = letters.split('').reduce((acc, ch) => acc + (ch.charCodeAt(0) - 64), 0);
    let reduced = sum;
    while (reduced > 9 && reduced !== 11 && reduced !== 22 && reduced !== 23) {
      reduced = String(reduced)
        .split('')
        .reduce((a, d) => a + Number(d), 0);
    }
    return { sum, count: letters.length, reduced };
  }, [title]);

  const storyActs = useMemo(() => {
    const acts: Array<{ badge: string; title: string; body: string; isReveal?: boolean }> = [];
    const scenes = (result.spoilers?.keyScenes || []).filter(Boolean);
    const customActTitles = result.dashboardMeta?.actTitles || [];

    scenes.forEach((scene, idx) => {
      const actNum = idx + 1;
      const stage =
        idx === 0
          ? 'ATO 1 — O INÍCIO'
          : idx === scenes.length - 1
          ? 'ATO 2 — A ESCALADA'
          : `ATO ${Math.min(2, idx + 1)} — DESENVOLVIMENTO`;
      const derivedTitle =
        clean(customActTitles[idx]) ||
        scene.split(/[.:;—]/)[0].trim().split(/\s+/).slice(0, 5).join(' ');
      acts.push({
        badge: `${actNum} · ${stage}`,
        title: derivedTitle || `Momento ${actNum}`,
        body: scene,
      });
    });

    if (clean(result.spoilers?.twists)) {
      acts.push({
        badge: `${acts.length + 1} · ATO 3 — A REVELAÇÃO`,
        title: 'A grande virada',
        body: result.spoilers.twists,
        isReveal: true,
      });
    }

    if (clean(result.spoilers?.finalExplained)) {
      acts.push({
        badge: `${acts.length + 1} · FINAL`,
        title: 'O desfecho explicado',
        body: result.spoilers.finalExplained,
      });
    }

    if (acts.length === 0) {
      acts.push({
        badge: '1 · SÍNTESE NARRATIVA',
        title: 'Estrutura central',
        body: clean(result.deepEssay || result.info?.synopsis, 'Análise narrativa detalhada.'),
      });
    }

    return acts;
  }, [result]);

  const curiositiesList = useMemo(() => {
    const items: string[] = [];
    if (Array.isArray(result.curiosities) && result.curiosities.length > 0) {
      result.curiosities.forEach((c) => {
        const t = clean(c.title);
        const d = clean(c.detail);
        if (t && d) items.push(`${t}: ${d}`);
        else if (d || t) items.push(d || t);
      });
    }
    if (items.length < 5) {
      (result.hiddenElements || []).forEach((el) => {
        if (clean(el)) items.push(el);
      });
    }
    if (items.length < 5) {
      (result.symbols || []).forEach((sym) => {
        if (clean(sym.name) && clean(sym.representation)) {
          items.push(`${sym.name}: ${sym.representation}`);
        }
      });
    }
    return items.slice(0, 6);
  }, [result]);

  const reflectionCards = useMemo(() => {
    const cards: Array<{ title: string; body: string }> = [];
    (result.synthesis?.arguments || []).forEach((arg) => {
      if (clean(arg.title) && clean(arg.paragraph)) {
        cards.push({ title: arg.title, body: arg.paragraph });
      }
    });
    (result.lessons?.human || []).forEach((item, idx) => {
      if (clean(item) && cards.length < 4) {
        cards.push({ title: `Dimensão humana ${idx + 1}`, body: item });
      }
    });
    (result.lessons?.existential || []).forEach((item, idx) => {
      if (clean(item) && cards.length < 4) {
        cards.push({ title: `Questão existencial ${idx + 1}`, body: item });
      }
    });
    return cards.slice(0, 4);
  }, [result]);

  const scrollToSection = (id: string) => {
    setActiveNavId(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const navItems = [
    { id: 'dash-visao-geral', label: 'Visão geral' },
    { id: 'dash-numeros', label: 'Os números' },
    { id: 'dash-historia', label: labels.storyNav },
    { id: 'dash-personagens', label: 'Personagens' },
    { id: 'dash-enigma', label: 'O enigma real' },
    { id: 'dash-reflexao', label: 'Reflexão' },
    { id: 'dash-notas', label: 'Minhas notas' },
  ];

  const featuredQuote = clean(
    result.perspectives?.[0]?.impactPhrase || result.perspectives?.[0]?.quote,
    result.exegesis?.centralThesis || ''
  );
  const featuredQuoteSource = clean(
    result.perspectives?.[0]?.source || result.perspectives?.[0]?.name,
    'Análise Exegética Decifra'
  );

  const [pdfFeedback, setPdfFeedback] = useState<string | null>(null);
  const [pdfDownloadUrl, setPdfDownloadUrl] = useState<string | null>(null);
  const [pdfFilename, setPdfFilename] = useState<string>('decifra-da-vinci.pdf');
  const pdfUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (pdfUrlRef.current) {
        URL.revokeObjectURL(pdfUrlRef.current);
        pdfUrlRef.current = null;
      }
    };
  }, []);

  const handleDownloadPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    setPdfFeedback('Montando PDF...');
    try {
      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 14;
      const contentW = pageW - margin * 2;
      let y = 14;

      // Higieniza texto preservando todos os acentos do Português (Latin-1)
      const safeText = (val?: string | null) =>
        String(val || '')
          .replace(/[\u2018\u2019]/g, "'")
          .replace(/[\u201C\u201D]/g, '"')
          .replace(/[\u2013\u2014]/g, '-')
          .replace(/\u2026/g, '...')
          .replace(/\u2022/g, '·')
          .replace(/\u2192/g, '->')
          .replace(/\u00A0/g, ' ')
          .replace(/[^\x20-\xFF]/g, '')
          .replace(/\s+/g, ' ')
          .trim();

      const paintPageBackground = () => {
        pdf.setFillColor(244, 239, 230);
        pdf.rect(0, 0, pageW, pageH, 'F');
      };

      const ensureSpace = (needed: number) => {
        if (y + needed > pageH - 16) {
          pdf.addPage();
          paintPageBackground();
          y = 15;
        }
      };

      const addSectionHeading = (eyebrow: string, heading: string) => {
        ensureSpace(22);
        y += 3.5;
        pdf.setDrawColor(220, 208, 189);
        pdf.setLineWidth(0.3);
        pdf.line(margin, y, pageW - margin, y);
        y += 5.2;
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(7.5);
        pdf.setTextColor(163, 32, 24);
        pdf.text(safeText(eyebrow).toUpperCase(), margin, y);
        y += 5.2;
        pdf.setFont('times', 'bold');
        pdf.setFontSize(15.5);
        pdf.setTextColor(29, 24, 20);
        const hLines = pdf.splitTextToSize(safeText(heading), contentW);
        pdf.text(hLines, margin, y);
        y += hLines.length * 6;
        pdf.setFillColor(163, 32, 24);
        pdf.rect(margin, y - 1, 13, 0.75, 'F');
        y += 4.5;
      };

      const addParagraph = (
        text: string,
        opts?: {
          bold?: boolean;
          italic?: boolean;
          size?: number;
          color?: [number, number, number];
          indent?: number;
          after?: number;
          x?: number;
          maxW?: number;
        }
      ) => {
        const cleaned = safeText(text);
        if (!cleaned) return;
        const size = opts?.size ?? 9.5;
        const style = opts?.bold ? 'bold' : opts?.italic ? 'italic' : 'normal';
        const indent = opts?.indent ?? 0;
        const startX = (opts?.x ?? margin) + indent;
        const width = (opts?.maxW ?? contentW) - indent;
        pdf.setFont('helvetica', style);
        pdf.setFontSize(size);
        const [r, g, b] = opts?.color ?? [44, 36, 29];
        pdf.setTextColor(r, g, b);
        const lines = pdf.splitTextToSize(cleaned, width);
        const lineH = size * 0.43;
        for (const line of lines) {
          ensureSpace(lineH + 2);
          pdf.text(line, startX, y);
          y += lineH;
        }
        y += opts?.after ?? 2;
      };

      const measureCardBox = (
        titleText: string,
        bodyText: string,
        boxW: number,
        opts?: { badge?: string }
      ) => {
        const cleanedTitle = safeText(titleText);
        const cleanedBody = safeText(bodyText);
        const padX = 4;
        const padY = 3.5;
        const innerW = boxW - padX * 2;

        // Define fonte ANTES de medir para nunca vazar fora do card!
        let titleLines: string[] = [];
        if (cleanedTitle) {
          pdf.setFont('times', 'bold');
          pdf.setFontSize(10.8);
          titleLines = pdf.splitTextToSize(cleanedTitle, innerW);
        }

        let bodyLines: string[] = [];
        if (cleanedBody) {
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(9.1);
          bodyLines = pdf.splitTextToSize(cleanedBody, innerW);
        }

        const badgeH = opts?.badge ? 4.2 : 0;
        const titleH = titleLines.length > 0 ? titleLines.length * 4.6 + 1 : 0;
        const bodyH = bodyLines.length > 0 ? bodyLines.length * 4.1 : 0;
        const totalH = padY * 2 + badgeH + titleH + bodyH + 1.5;
        return { titleLines, bodyLines, totalH, padX, padY };
      };

      const drawCardAt = (
        x: number,
        startY: number,
        boxW: number,
        boxH: number,
        titleText: string,
        bodyText: string,
        opts?: { badge?: string; highlight?: boolean; accentBorder?: boolean }
      ) => {
        const { titleLines, bodyLines, padX, padY } = measureCardBox(titleText, bodyText, boxW, opts);
        if (opts?.highlight) {
          pdf.setFillColor(246, 234, 230);
          pdf.setDrawColor(163, 32, 24);
        } else if (opts?.accentBorder) {
          pdf.setFillColor(250, 247, 241);
          pdf.setDrawColor(212, 180, 117);
        } else {
          pdf.setFillColor(250, 247, 241);
          pdf.setDrawColor(223, 212, 196);
        }
        pdf.setLineWidth(opts?.highlight || opts?.accentBorder ? 0.48 : 0.32);
        pdf.roundedRect(x, startY, boxW, boxH, 2.4, 2.4, 'FD');

        let cy = startY + padY + 2.4;
        if (opts?.badge) {
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(7.2);
          pdf.setTextColor(163, 32, 24);
          pdf.text(safeText(opts.badge).toUpperCase(), x + padX, cy);
          cy += 4.2;
        }
        if (titleLines.length > 0) {
          pdf.setFont('times', 'bold');
          pdf.setFontSize(10.8);
          pdf.setTextColor(29, 24, 20);
          pdf.text(titleLines, x + padX, cy);
          cy += titleLines.length * 4.6 + 1;
        }
        if (bodyLines.length > 0) {
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(9.1);
          pdf.setTextColor(44, 36, 29);
          pdf.text(bodyLines, x + padX, cy);
        }
      };

      const drawCardBox = (
        titleText: string,
        bodyText: string,
        opts?: { badge?: string; highlight?: boolean; accentBorder?: boolean }
      ) => {
        if (!safeText(titleText) && !safeText(bodyText)) return;
        const { totalH } = measureCardBox(titleText, bodyText, contentW, opts);
        if (totalH > pageH - 40) {
          if (opts?.badge) addParagraph(opts.badge.toUpperCase(), { bold: true, size: 7.5, color: [163, 32, 24], after: 1 });
          if (titleText) addParagraph(titleText, { bold: true, size: 10.5, color: [29, 24, 20], after: 1.5 });
          if (bodyText) addParagraph(bodyText, { size: 9.2, after: 3 });
          return;
        }
        ensureSpace(totalH + 3);
        drawCardAt(margin, y, contentW, totalH, titleText, bodyText, opts);
        y += totalH + 3;
      };

      const drawTwoColCards = (
        cards: Array<{ title: string; body: string; badge?: string; accentBorder?: boolean }>
      ) => {
        const gap = 3.5;
        const colW = (contentW - gap) / 2;
        for (let i = 0; i < cards.length; i += 2) {
          const left = cards[i];
          const right = cards[i + 1];
          const mLeft = measureCardBox(left.title, left.body, colW, left);
          const mRight = right ? measureCardBox(right.title, right.body, colW, right) : null;
          const rowH = Math.max(mLeft.totalH, mRight ? mRight.totalH : 0);

          if (rowH > pageH - 42) {
            drawCardBox(left.title, left.body, left);
            if (right) drawCardBox(right.title, right.body, right);
            continue;
          }
          ensureSpace(rowH + 3);
          drawCardAt(margin, y, colW, rowH, left.title, left.body, left);
          if (right) {
            drawCardAt(margin + colW + gap, y, colW, rowH, right.title, right.body, right);
          }
          y += rowH + 3;
        }
      };

      const drawMetricRow = (items: Array<{ value: string; label: string }>) => {
        if (!items.length) return;
        const cols = items.length;
        const gap = 2.8;
        const boxW = (contentW - gap * (cols - 1)) / cols;
        // Calcula altura dinâmica caso algum valor (ex.: Conceito central) precise de 2 linhas
        let boxH = 16;
        items.forEach((item) => {
          pdf.setFont('times', 'bold');
          pdf.setFontSize(10.5);
          const vLines = pdf.splitTextToSize(safeText(item.value), boxW - 4);
          if (vLines.length > 1) boxH = Math.max(boxH, 19);
        });

        ensureSpace(boxH + 4);
        items.forEach((item, idx) => {
          const x = margin + idx * (boxW + gap);
          pdf.setFillColor(250, 247, 241);
          pdf.setDrawColor(223, 212, 196);
          pdf.setLineWidth(0.32);
          pdf.roundedRect(x, y, boxW, boxH, 2.2, 2.2, 'FD');

          const valClean = safeText(item.value) || '-';
          const isLongVal = valClean.length > 14;
          pdf.setFont('times', 'bold');
          pdf.setFontSize(isLongVal ? 9.2 : 12);
          pdf.setTextColor(158, 101, 15);
          const valLines = pdf.splitTextToSize(valClean, boxW - 4).slice(0, 2);
          pdf.text(valLines, x + boxW / 2, y + (valLines.length > 1 ? 5.6 : 6.8), { align: 'center' });

          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(7);
          pdf.setTextColor(109, 94, 78);
          const lblLines = pdf.splitTextToSize(safeText(item.label), boxW - 4).slice(0, 2);
          pdf.text(lblLines, x + boxW / 2, y + (boxH > 16 ? 14 : 11.4), { align: 'center' });
        });
        y += boxH + 4;
      };

      const drawFramedImageAt = (
        img: PdfLoadedImage | null,
        x: number,
        startY: number,
        maxW: number,
        maxH: number,
        caption?: string
      ): number => {
        if (!img) return startY;
        const ratio = img.width / Math.max(1, img.height);
        let drawW = maxW;
        let drawH = drawW / ratio;
        if (drawH > maxH) {
          drawH = maxH;
          drawW = drawH * ratio;
        }
        const imgX = x + (maxW - drawW) / 2;
        try {
          pdf.addImage(img.dataUrl, 'JPEG', imgX, startY, drawW, drawH, undefined, 'FAST');
          pdf.setDrawColor(210, 194, 170);
          pdf.setLineWidth(0.4);
          pdf.rect(imgX, startY, drawW, drawH, 'S');
          let endY = startY + drawH + 3;
          if (caption) {
            pdf.setFont('times', 'italic');
            pdf.setFontSize(8.2);
            pdf.setTextColor(140, 98, 38);
            const capLines = pdf.splitTextToSize(safeText(caption), maxW - 2).slice(0, 3);
            pdf.text(capLines, x + maxW / 2, endY, { align: 'center' });
            endY += capLines.length * 3.6 + 1.5;
          }
          return endY;
        } catch {
          return startY;
        }
      };

      // Carrega imagens reais em paralelo com limite global de 6.5s
      const posterSource = gallery.poster || imageUrl;
      const backdropSource =
        gallery.backdrop && gallery.backdrop.startsWith('http') ? gallery.backdrop : posterSource;
      const castSource = gallery.stills?.[0] || '';
      const realLifeSource = gallery.stills?.[1] || '';
      const curiositiesSource = gallery.stills?.[2] || gallery.stills?.[0] || '';
      const thinkersList = (result.perspectives || []).slice(0, 10);

      const loadAllImages = Promise.all([
        loadImageForPdf(posterSource, 700),
        backdropSource && backdropSource !== posterSource
          ? loadImageForPdf(backdropSource, 1000)
          : Promise.resolve(null),
        castSource && castSource !== posterSource
          ? loadImageForPdf(castSource, 900)
          : Promise.resolve(null),
        realLifeSource && realLifeSource !== castSource && realLifeSource !== posterSource
          ? loadImageForPdf(realLifeSource, 800)
          : Promise.resolve(null),
        curiositiesSource && curiositiesSource !== realLifeSource && curiositiesSource !== posterSource
          ? loadImageForPdf(curiositiesSource, 900)
          : Promise.resolve(null),
        Promise.all(
          thinkersList.map((p) =>
            loadImageForPdf(resolveThinkerPortraitPath(p.name || p.source), 200)
          )
        ),
      ]);

      const timeoutFallback = new Promise<
        [
          PdfLoadedImage | null,
          PdfLoadedImage | null,
          PdfLoadedImage | null,
          PdfLoadedImage | null,
          PdfLoadedImage | null,
          Array<PdfLoadedImage | null>
        ]
      >((resolve) =>
        setTimeout(() => resolve([null, null, null, null, null, thinkersList.map(() => null)]), 6500)
      );

      const [posterImg, rawBackdropImg, castImg, realLifeImg, curiositiesImg, thinkerPortraits] =
        await Promise.race([loadAllImages, timeoutFallback]);

      const heroBackdropSoft = await createAtmosphericBackdropForPdf(rawBackdropImg || posterImg, 1000, 460);

      // ================= PÁGINA 1: HERO ATMOSFÉRICO IDÊNTICO AO DASHBOARD =================
      paintPageBackground();

      const heroTopY = 0;
      const heroBannerH = 82;
      if (heroBackdropSoft) {
        try {
          pdf.addImage(heroBackdropSoft.dataUrl, 'JPEG', 0, heroTopY, pageW, heroBannerH, undefined, 'FAST');
        } catch {
          // segue com fundo pergaminho
        }
      }

      // Coluna esquerda do Hero (metadados + título com última palavra em vermelho + subtítulo + sinopse)
      const posterColW = posterImg ? 36 : 0;
      const heroLeftW = posterImg ? contentW - posterColW - 8 : contentW;

      let hy = 13;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.4);
      pdf.setTextColor(142, 106, 55);
      const eyebrowLines = pdf.splitTextToSize(
        safeText(`${genreDisplay} · ${yearDisplay} · ${creatorName}`).toUpperCase(),
        heroLeftW
      );
      pdf.text(eyebrowLines.slice(0, 2), margin, hy);
      hy += eyebrowLines.slice(0, 2).length * 3.8 + 4;

      // Título estilo Dashboard: parte principal escura + última palavra em vermelho vinho #A32018
      pdf.setFont('times', 'bold');
      pdf.setFontSize(22);
      const mainPart = safeText(headline.main).toUpperCase();
      const accentPart = safeText(headline.accent).toUpperCase();
      const fullTitleWidth = pdf.getTextWidth(`${mainPart} ${accentPart}`.trim());

      if (accentPart && fullTitleWidth <= heroLeftW) {
        pdf.setTextColor(29, 24, 20);
        pdf.text(mainPart, margin, hy);
        const mainW = pdf.getTextWidth(`${mainPart} `);
        pdf.setTextColor(163, 32, 24);
        pdf.text(accentPart, margin + mainW, hy);
        hy += 7.5;
      } else {
        pdf.setTextColor(29, 24, 20);
        const tLines = pdf.splitTextToSize(safeText(title).toUpperCase(), heroLeftW).slice(0, 2);
        pdf.text(tLines, margin, hy);
        hy += tLines.length * 7.5;
      }

      if (clean(result.info?.originalTitle)) {
        const thesisFirst = clean(result.exegesis?.centralThesis, title).split(/(?<=[.!?])\s+/)[0];
        pdf.setFont('times', 'italic');
        pdf.setFontSize(9.8);
        pdf.setTextColor(75, 63, 51);
        const subLines = pdf.splitTextToSize(
          safeText(`${result.info.originalTitle} - "${thesisFirst}"`),
          heroLeftW
        ).slice(0, 3);
        pdf.text(subLines, margin, hy);
        hy += subLines.length * 4.4 + 2.5;
      }

      if (heroSynopsis) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(9);
        pdf.setTextColor(44, 36, 29);
        const synLines = pdf.splitTextToSize(safeText(heroSynopsis), heroLeftW).slice(0, 6);
        pdf.text(synLines, margin, hy);
        hy += synLines.length * 4.1 + 2;
      }

      // Pôster vertical à direita no Hero + legenda itálica dourada (igual ao Dashboard!)
      let posterEndY = hy;
      if (posterImg) {
        const pRatio = posterImg.width / Math.max(1, posterImg.height);
        let pW = posterColW;
        let pH = pW / pRatio;
        if (pH > 54) {
          pH = 54;
          pW = pH * pRatio;
        }
        const pX = pageW - margin - pW;
        const pY = 12;
        try {
          pdf.addImage(posterImg.dataUrl, 'JPEG', pX, pY, pW, pH, undefined, 'FAST');
          pdf.setDrawColor(160, 145, 125);
          pdf.setLineWidth(0.45);
          pdf.rect(pX, pY, pW, pH, 'S');
          const cap = safeText(clean(result.dashboardMeta?.posterCaption, labels.posterCaption));
          pdf.setFont('times', 'italic');
          pdf.setFontSize(7.6);
          pdf.setTextColor(140, 98, 38);
          const capLines = pdf.splitTextToSize(cap, posterColW + 2).slice(0, 3);
          pdf.text(capLines, pX + pW / 2, pY + pH + 3.8, { align: 'center' });
          posterEndY = pY + pH + 3.8 + capLines.length * 3.3 + 2;
        } catch {
          // ignora erro de pôster
        }
      }

      y = Math.max(hy, posterEndY, 72) + 2;

      // Aviso de spoiler (igual ao Dashboard)
      drawCardBox(labels.alertTitle, labels.alertBody, { highlight: true });

      // 3 Cards de métricas do Hero
      drawMetricRow(heroMetricCards);

      // ================= SEÇÃO 1: VISÃO GERAL (2 COLUNAS: TEXTO + FICHA TÉCNICA) =================
      addSectionHeading('FICHA DO CASO', 'Visão geral');

      const gapCols = 5;
      const leftColW = contentW * 0.56;
      const rightColW = contentW - leftColW - gapCols;
      const rightColX = margin + leftColW + gapCols;

      // Estima altura da Ficha Técnica para mantê-la inteira sem quebrar entre páginas
      const techRowHeights = techSheetRows.map((row) => {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8.2);
        const vLines = pdf.splitTextToSize(safeText(row.value), rightColW - 28);
        return Math.max(5.5, vLines.length * 3.8 + 1.8);
      });
      const techBoxH = techSheetRows.length > 0 ? 11 + techRowHeights.reduce((a, b) => a + b, 0) : 0;

      // Estima altura dos parágrafos + citação na coluna esquerda
      let leftEstH = 0;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9.2);
      overviewParagraphs.forEach((p) => {
        leftEstH += pdf.splitTextToSize(safeText(p), leftColW).length * 4.1 + 2.5;
      });
      if (featuredQuote) {
        pdf.setFont('times', 'italic');
        pdf.setFontSize(10.5);
        leftEstH += pdf.splitTextToSize(`"${safeText(featuredQuote)}"`, leftColW).length * 4.6 + 6;
      }

      const sec1RowH = Math.max(techBoxH, leftEstH);
      ensureSpace(Math.min(sec1RowH + 4, pageH - 36));
      const sec1StartY = y;

      // Coluna esquerda: parágrafos + citação dourada itálica
      let ly = sec1StartY;
      overviewParagraphs.forEach((para) => {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(9.2);
        pdf.setTextColor(44, 36, 29);
        const lines = pdf.splitTextToSize(safeText(para), leftColW);
        for (const line of lines) {
          if (ly > pageH - 18) {
            pdf.addPage();
            paintPageBackground();
            ly = 16;
          }
          pdf.text(line, margin, ly);
          ly += 4.1;
        }
        ly += 2.2;
      });

      if (featuredQuote) {
        ly += 1;
        pdf.setFont('times', 'italic');
        pdf.setFontSize(10.8);
        pdf.setTextColor(140, 98, 38);
        const qLines = pdf.splitTextToSize(`"${safeText(featuredQuote)}"`, leftColW);
        if (ly + qLines.length * 4.8 + 6 > pageH - 16) {
          pdf.addPage();
          paintPageBackground();
          ly = 16;
        }
        pdf.text(qLines, margin, ly);
        ly += qLines.length * 4.8 + 1;
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8);
        pdf.setTextColor(125, 107, 88);
        pdf.text(safeText(`- ${featuredQuoteSource}`), margin, ly);
        ly += 4;
      }

      // Coluna direita: Card Ficha Técnica completo (se não mudou de página à esquerda, desenha lado a lado)
      let ry = sec1StartY;
      if (techSheetRows.length > 0 && sec1StartY + techBoxH <= pageH - 16) {
        pdf.setFillColor(250, 247, 241);
        pdf.setDrawColor(223, 212, 196);
        pdf.setLineWidth(0.35);
        pdf.roundedRect(rightColX, ry, rightColW, techBoxH, 2.5, 2.5, 'FD');

        pdf.setFont('times', 'bold');
        pdf.setFontSize(11);
        pdf.setTextColor(29, 24, 20);
        pdf.text('Ficha técnica', rightColX + 4, ry + 6.2);

        let ty = ry + 10.5;
        techSheetRows.forEach((row, idx) => {
          const rh = techRowHeights[idx];
          if (idx > 0) {
            pdf.setDrawColor(228, 217, 200);
            pdf.setLineWidth(0.2);
            pdf.line(rightColX + 3.5, ty - 3.3, rightColX + rightColW - 3.5, ty - 3.3);
          }
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(8);
          pdf.setTextColor(158, 101, 15);
          pdf.text(safeText(row.label), rightColX + 4, ty);

          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(8.2);
          pdf.setTextColor(44, 36, 29);
          const vLines = pdf.splitTextToSize(safeText(row.value), rightColW - 28);
          pdf.text(vLines, rightColX + 27, ty);
          ty += rh;
        });
        ry = sec1StartY + techBoxH + 2;
      }

      y = Math.max(ly, ry) + 2;

      // 4 cards de resumo da Visão Geral
      drawMetricRow([
        {
          value: clean(result.dashboardMeta?.releaseDate || omdbData?.released || tmdbMeta?.releaseDate, yearDisplay),
          label: 'Lançamento',
        },
        { value: clean(result.info?.duration, '-'), label: labels.durationLabel },
        {
          value: clean(result.dashboardMeta?.ageRating || omdbData?.rated, `${overallAvg}/10`),
          label: result.dashboardMeta?.ageRating || omdbData?.rated ? 'Classificação indicativa' : 'Média Decifra',
        },
        {
          value: clean(result.dashboardMeta?.centralConcept, `${(result.perspectives || []).length || 10} visões`),
          label: result.dashboardMeta?.centralConcept ? 'Conceito central' : 'Pensadores analisando',
        },
      ]);

      // ================= SEÇÃO 2: OS NÚMEROS (BARRAS COLORIDAS + DADOS) =================
      addSectionHeading('PAINEL DE DADOS', labels.numbersTitle);
      if (ratings.length > 0) {
        ratings.forEach((item, idx) => {
          ensureSpace(14);
          const pct = Math.max(0.12, Math.min(1, (Number(item.score) || 0) / maxRatingScore));
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(9.1);
          pdf.setTextColor(44, 36, 29);
          pdf.text(safeText(`${item.criterion} - ${formatScore(item.score)}/10`), margin, y);
          y += 2.2;

          pdf.setFillColor(229, 218, 199);
          pdf.roundedRect(margin, y, contentW, 3.2, 1.5, 1.5, 'F');
          if (idx === 0) pdf.setFillColor(163, 32, 24);
          else if (idx === 1) pdf.setFillColor(196, 143, 54);
          else pdf.setFillColor(140, 106, 62);
          pdf.roundedRect(margin, y, contentW * pct, 3.2, 1.5, 1.5, 'F');
          y += 6;

          if (clean(item.explanation)) {
            addParagraph(item.explanation, { size: 8.5, color: [109, 94, 78], after: 2.2 });
          }
        });
      }

      const financialParts: string[] = [];
      if (clean(result.dashboardMeta?.budget)) financialParts.push(`Orçamento: ${result.dashboardMeta?.budget}`);
      if (clean(result.dashboardMeta?.boxOffice || omdbData?.boxOffice)) {
        financialParts.push(`Bilheteria: ${clean(result.dashboardMeta?.boxOffice, omdbData?.boxOffice || '')}`);
      }
      if (clean(omdbData?.awards)) financialParts.push(`Reconhecimento: ${omdbData?.awards}`);
      if (financialParts.length > 0) {
        drawCardBox('Dados de produção e reconhecimento', financialParts.join('  |  '));
      }

      if ((result.exegesis?.nuances || []).length > 0) {
        result.exegesis.nuances.forEach((nuance) => {
          addParagraph(`· ${nuance}`, { size: 9.2, indent: 2 });
        });
      }

      if (clean(result.exegesis?.centralThesis)) {
        drawCardBox(`Tese Central (${overallAvg}/10)`, result.exegesis.centralThesis, { accentBorder: true });
      }

      // ================= SEÇÃO 3: HISTÓRIA ATO A ATO =================
      if (storyActs.length > 0) {
        addSectionHeading(labels.storyEyebrow, labels.storyTitle);
        storyActs.forEach((act) => {
          drawCardBox(act.title, act.body, { badge: act.badge, highlight: act.isReveal });
        });
        if (finalSummaryText) {
          drawCardBox('O final explicado em uma frase', finalSummaryText, { accentBorder: true });
        }
      }

      // ================= SEÇÃO 4: PERSONAGENS & CONFLITOS (2 COLUNAS IGUAL AO DASHBOARD) =================
      if ((result.characters?.length || 0) > 0 || (result.characterConflicts?.length || 0) > 0) {
        addSectionHeading(labels.castEyebrow, labels.castTitle);

        const cGap = 6;
        const cColW = (contentW - cGap) / 2;
        const cRightX = margin + cColW + cGap;

        // Cabeçalhos das duas colunas
        ensureSpace(24);
        const castTopY = y;
        let leftY = castTopY;
        let rightY = castTopY;

        if ((result.characters?.length || 0) > 0) {
          pdf.setFont('times', 'bold');
          pdf.setFontSize(11);
          pdf.setTextColor(29, 24, 20);
          pdf.text(safeText(labels.castLeftTitle), margin, leftY);
          leftY += 5.5;

          (result.characters || []).forEach((ch) => {
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(8.8);
            const nameLines = pdf.splitTextToSize(safeText(ch.name), cColW);
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(8.6);
            const descLines = pdf.splitTextToSize(
              safeText(`${ch.dramaticFunction} - ${ch.description || ''}`),
              cColW
            );
            const itemH = nameLines.length * 3.9 + descLines.length * 3.9 + 3;
            if (leftY + itemH > pageH - 16) {
              pdf.addPage();
              paintPageBackground();
              leftY = 16;
            }
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(8.8);
            pdf.setTextColor(158, 101, 15);
            pdf.text(nameLines, margin, leftY);
            leftY += nameLines.length * 3.9;
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(8.6);
            pdf.setTextColor(44, 36, 29);
            pdf.text(descLines, margin, leftY);
            leftY += descLines.length * 3.9 + 2.8;
          });
        }

        // Se a coluna esquerda não estourou de página, coloca Dilemas + Foto à direita lado a lado
        const leftPage = pdf.getNumberOfPages();
        if (leftY <= pageH - 20 && leftY >= castTopY) {
          if ((result.characterConflicts?.length || 0) > 0) {
            pdf.setFont('times', 'bold');
            pdf.setFontSize(11);
            pdf.setTextColor(29, 24, 20);
            pdf.text(safeText(labels.castRightTitle), cRightX, rightY);
            rightY += 5.5;

            (result.characterConflicts || []).forEach((cf) => {
              const parts = [
                cf.centralDesire ? `Desejo: ${cf.centralDesire}` : '',
                cf.hiddenFear ? `Medo: ${cf.hiddenFear}` : '',
                cf.symbolicRole ? `${cf.symbolicRole}` : '',
              ].filter(Boolean);
              pdf.setFont('helvetica', 'bold');
              pdf.setFontSize(8.8);
              const nameLines = pdf.splitTextToSize(safeText(cf.name), cColW);
              pdf.setFont('helvetica', 'normal');
              pdf.setFontSize(8.5);
              const bodyLines = pdf.splitTextToSize(safeText(parts.join(' · ')), cColW);
              const itemH = nameLines.length * 3.9 + bodyLines.length * 3.8 + 3;
              if (rightY + itemH <= pageH - 16) {
                pdf.setFont('helvetica', 'bold');
                pdf.setFontSize(8.8);
                pdf.setTextColor(158, 101, 15);
                pdf.text(nameLines, cRightX, rightY);
                rightY += nameLines.length * 3.9;
                pdf.setFont('helvetica', 'normal');
                pdf.setFontSize(8.5);
                pdf.setTextColor(44, 36, 29);
                pdf.text(bodyLines, cRightX, rightY);
                rightY += bodyLines.length * 3.8 + 2.8;
              }
            });
          }

          if (castImg && rightY + 46 <= pageH - 16) {
            rightY = drawFramedImageAt(
              castImg,
              cRightX,
              rightY + 1,
              cColW,
              42,
              clean(result.spoilers?.postEndingSymbols, labels.posterCaption)
            );
          } else if (castImg) {
            y = Math.max(leftY, rightY) + 3;
            ensureSpace(50);
            y = drawFramedImageAt(
              castImg,
              margin,
              y,
              contentW,
              44,
              clean(result.spoilers?.postEndingSymbols, labels.posterCaption)
            );
            rightY = y;
          }
          y = Math.max(leftY, rightY) + 2;
        } else {
          // Fluxo contínuo seguro quando a lista de personagens ocupou mais de 1 página
          pdf.setPage(leftPage);
          y = leftY + 2;
          if ((result.characterConflicts?.length || 0) > 0) {
            addParagraph(labels.castRightTitle, { bold: true, size: 10.5, color: [158, 101, 15], after: 1.5 });
            (result.characterConflicts || []).forEach((cf) => {
              const parts = [
                cf.centralDesire ? `Desejo: ${cf.centralDesire}` : '',
                cf.hiddenFear ? `Medo: ${cf.hiddenFear}` : '',
                cf.symbolicRole ? `Papel simbólico: ${cf.symbolicRole}` : '',
              ].filter(Boolean);
              addParagraph(`· ${cf.name} - ${parts.join(' | ')}`, { size: 9.2, indent: 2 });
            });
          }
          if (castImg) {
            ensureSpace(50);
            y = drawFramedImageAt(
              castImg,
              margin,
              y,
              contentW,
              44,
              clean(result.spoilers?.postEndingSymbols, labels.posterCaption)
            );
          }
        }
      }

      // ================= SEÇÃO 5: O ENIGMA NA VIDA REAL (2 COLUNAS + NUMEROLOGIA) =================
      addSectionHeading('FORA DA TELA', clean(result.realLifeStory?.title, 'O enigma na vida real'));
      const originText = clean(result.realLifeStory?.description, result.alternativeReadings?.philosophical);
      const mindText = clean(result.alternativeReadings?.psychological, result.exegesis?.centralThesis);
      const enigmaTopCards: Array<{ title: string; body: string }> = [];
      if (originText) enigmaTopCards.push({ title: 'Origem e contexto real', body: originText });
      if (mindText) enigmaTopCards.push({ title: 'A explicação da mente', body: mindText });
      if (enigmaTopCards.length > 0) drawTwoColCards(enigmaTopCards);

      if (clean(result.realLifeStory?.connection)) {
        if (realLifeImg) {
          const textW = contentW * 0.62;
          const imgW = contentW - textW - 4;
          const mConn = measureCardBox('Por que conecta tanto?', result.realLifeStory!.connection!, textW);
          const boxH = Math.max(mConn.totalH, 36);
          ensureSpace(boxH + 4);
          pdf.setFillColor(250, 247, 241);
          pdf.setDrawColor(223, 212, 196);
          pdf.setLineWidth(0.32);
          pdf.roundedRect(margin, y, contentW, boxH, 2.4, 2.4, 'FD');

          pdf.setFont('times', 'bold');
          pdf.setFontSize(10.8);
          pdf.setTextColor(29, 24, 20);
          pdf.text('Por que conecta tanto?', margin + 4, y + 6);
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(9.1);
          pdf.setTextColor(44, 36, 29);
          pdf.text(mConn.bodyLines, margin + 4, y + 11.2);

          drawFramedImageAt(realLifeImg, margin + textW + 2, y + 3, imgW - 4, boxH - 6);
          y += boxH + 3.5;
        } else {
          drawCardBox('Por que conecta tanto?', result.realLifeStory!.connection!);
        }
      }

      addParagraph(`Decifrando o padrão do título: "${title}" (A=1 ... Z=26)`, {
        bold: true,
        size: 9.5,
        color: [29, 24, 20],
        after: 2,
      });
      drawMetricRow([
        { value: String(titleNumerology.sum), label: 'Soma das letras' },
        { value: String(titleNumerology.count), label: 'Nº de letras' },
        { value: String(titleNumerology.reduced), label: 'Redução simbólica' },
      ]);

      if (clean(result.alternativeReadings?.spiritual)) {
        drawCardBox('Leitura espiritual e simbólica', result.alternativeReadings!.spiritual!, { accentBorder: true });
      }

      // ================= SEÇÃO 6: CURIOSIDADES (2 COLUNAS) & REFLEXÃO (GRADE 2x2) =================
      if (curiositiesList.length > 0) {
        addSectionHeading('BASTIDORES & SÍMBOLOS', 'Curiosidades');
        if (curiositiesImg) {
          const cTextW = contentW * 0.58;
          const cImgW = contentW - cTextW - 5;
          ensureSpace(56);
          const curStartY = y;
          let curY = curStartY;
          curiositiesList.forEach((item, idx) => {
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(9.1);
            pdf.setTextColor(44, 36, 29);
            const lines = pdf.splitTextToSize(safeText(`${idx + 1}. ${item}`), cTextW);
            for (const line of lines) {
              if (curY > pageH - 16) {
                pdf.addPage();
                paintPageBackground();
                curY = 16;
              }
              pdf.text(line, margin, curY);
              curY += 4.1;
            }
            curY += 2;
          });
          const imgEndY =
            curY >= curStartY
              ? drawFramedImageAt(
                  curiositiesImg,
                  margin + cTextW + 5,
                  curStartY - 2,
                  cImgW,
                  52,
                  clean(result.symbols?.[0]?.reflection, labels.posterCaption)
                )
              : curY;
          y = Math.max(curY, imgEndY) + 2;
        } else {
          curiositiesList.forEach((item, idx) => {
            addParagraph(`${idx + 1}. ${item}`, { size: 9.4, indent: 1 });
          });
        }
      }

      if (reflectionCards.length > 0) {
        addSectionHeading('PARA PENSAR', 'Reflexão: o que a obra pergunta');
        drawTwoColCards(reflectionCards);
      }

      // ================= SEÇÃO 7: GRANDES PENSADORES (PAGINAÇÃO SEM PÁGINAS EM BRANCO!) =================
      if (thinkersList.length > 0) {
        addSectionHeading('VISÕES EXEGÉTICAS', 'A Obra pelos Grandes Pensadores');
        thinkersList.forEach((p, idx) => {
          const thinkerName = safeText(p.name || p.source || 'Pensador');
          const thinkerBody = safeText(
            p.interpretation || p.commentary || p.impactPhrase || p.quote || p.intro || ''
          );
          const portrait = thinkerPortraits[idx];

          if (portrait) {
            const imgSize = 13;
            const textX = margin + imgSize + 3.5;
            const textW = contentW - imgSize - 3.5;
            ensureSpace(imgSize + 6);

            const blockTopY = y;
            let wrappedPage = false;

            try {
              pdf.addImage(portrait.dataUrl, 'JPEG', margin, blockTopY - 3, imgSize, imgSize, undefined, 'FAST');
              pdf.setDrawColor(193, 164, 119);
              pdf.setLineWidth(0.35);
              pdf.rect(margin, blockTopY - 3, imgSize, imgSize, 'S');
            } catch {
              // segue sem retrato
            }

            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(9.8);
            pdf.setTextColor(100, 45, 45);
            pdf.text(thinkerName, textX, blockTopY + 0.8);

            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(9.1);
            pdf.setTextColor(44, 36, 29);
            const bodyLines = pdf.splitTextToSize(thinkerBody, textW);
            let lineY = blockTopY + 5;
            for (const line of bodyLines) {
              if (lineY > pageH - 16) {
                pdf.addPage();
                paintPageBackground();
                lineY = 16;
                wrappedPage = true;
                pdf.setFont('helvetica', 'normal');
                pdf.setFontSize(9.1);
                pdf.setTextColor(44, 36, 29);
              }
              pdf.text(line, wrappedPage ? margin : textX, lineY);
              lineY += 4.1;
            }
            // Só compara com blockTopY se permaneceu na mesma página!
            y = wrappedPage ? lineY + 3 : Math.max(blockTopY + imgSize + 2, lineY + 2.5);
          } else {
            addParagraph(thinkerName, { bold: true, size: 9.8, color: [100, 45, 45], after: 1 });
            addParagraph(thinkerBody, { size: 9.1, after: 2.5 });
          }
        });
      }

      // ================= SEÇÃO 8: PERGUNTAS, MINHAS NOTAS & CRÉDITOS =================
      addSectionHeading('SEU CADERNO', 'Perguntas para sua nota');
      if ((result.lessons?.reflectionQuestions || []).length > 0) {
        result.lessons.reflectionQuestions.forEach((q, idx) => {
          addParagraph(`${idx + 1}. ${q}`, { size: 9.3, indent: 1 });
        });
      }

      const themeTags = result.dashboardMeta?.themeTags?.length
        ? result.dashboardMeta.themeTags
        : ['Reflexão', 'Simbolismo', 'Conflito', 'Final explicado', 'Cena marcante'];
      addParagraph(`Temas sugeridos: ${themeTags.join(' · ')}`, {
        italic: true,
        size: 8.5,
        color: [125, 107, 88],
      });

      if (personalScore.trim() || personalNote.trim()) {
        drawCardBox(
          `Minhas anotações${personalScore.trim() ? ` (Nota pessoal: ${personalScore.trim()}/10)` : ''}`,
          personalNote.trim() || 'Sem anotações registradas.',
          { accentBorder: true }
        );
      }

      const creditsText = `Análise exegética gerada pela plataforma Decifra Da Vinci (${title} · ${yearDisplay} · ${creatorName}). Perspectivas baseadas em ${thinkersList
        .slice(0, 5)
        .map((p) => p.name)
        .filter(Boolean)
        .join(', ')} e outros pensadores.`;
      drawCardBox('Fontes e créditos', creditsText);

      if (clean(result.synthesis?.conclusion)) {
        addParagraph(`"${result.synthesis.conclusion}"`, {
          italic: true,
          size: 9.8,
          color: [140, 98, 38],
        });
      }

      // Rodapé em todas as páginas
      const totalPages = pdf.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        pdf.setPage(i);
        pdf.setDrawColor(210, 194, 170);
        pdf.setLineWidth(0.25);
        pdf.line(margin, pageH - 12, pageW - margin, pageH - 12);
        pdf.setFont('helvetica', 'italic');
        pdf.setFontSize(8);
        pdf.setTextColor(120, 105, 90);
        pdf.text(
          safeText(`${labels.footerLabel}  ·  Decifra Da Vinci  |  Página ${i} de ${totalPages}`),
          pageW / 2,
          pageH - 7.5,
          { align: 'center' }
        );
      }

      const slug = title
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const filename = `decifra-da-vinci-${slug || 'obra'}.pdf`;

      if (pdfUrlRef.current) {
        URL.revokeObjectURL(pdfUrlRef.current);
      }
      const blob = pdf.output('blob');
      const url = URL.createObjectURL(blob);
      pdfUrlRef.current = url;
      setPdfFilename(filename);
      setPdfDownloadUrl(url);

      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setPdfFeedback('PDF baixado com sucesso!');
    } catch (err) {
      console.error('Erro ao gerar PDF:', err);
      setPdfFeedback('Não foi possível gerar o PDF agora. Tente novamente.');
      window.setTimeout(() => setPdfFeedback(null), 5000);
    } finally {
      setExportingPdf(false);
    }
  };

  const heroPoster = gallery.poster || imageUrl;
  const heroBackdrop =
    gallery.backdrop && gallery.backdrop.startsWith('http')
      ? gallery.backdrop
      : heroPoster && heroPoster.startsWith('http')
      ? heroPoster
      : '';
  const castSceneImage = gallery.stills[0] || heroBackdrop;
  const realLifeImage = gallery.stills[1] || '';
  const curiositiesImage = gallery.stills[2] || gallery.stills[0] || heroBackdrop;

  const heroSynopsis = clean(result.info?.synopsis, result.whyWatch);
  const overviewParagraphs = useMemo(() => {
    const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
    const seen = new Set<string>([normalize(heroSynopsis)]);
    const list: string[] = [];
    const addIfUnique = (text?: string) => {
      const val = clean(text);
      if (!val) return;
      const key = normalize(val);
      if (seen.has(key)) return;
      seen.add(key);
      list.push(val);
    };

    addIfUnique(result.whyWatch);
    addIfUnique(result.exegesis?.authorIntention);
    if (list.length < 2 && clean(result.deepEssay)) {
      const firstTwoSentences = result.deepEssay
        .split(/(?<=[.!?])\s+/)
        .slice(0, 2)
        .join(' ');
      addIfUnique(firstTwoSentences);
    }
    return list;
  }, [heroSynopsis, result.whyWatch, result.exegesis?.authorIntention, result.deepEssay]);

  const finalSummaryText = useMemo(() => {
    const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
    const finalExp = clean(result.spoilers?.finalExplained);
    const thesis = clean(result.synthesis?.conclusion || result.exegesis?.centralThesis);
    if (thesis && normalize(thesis) !== normalize(finalExp)) {
      return thesis;
    }
    return finalExp;
  }, [result.spoilers?.finalExplained, result.synthesis?.conclusion, result.exegesis?.centralThesis]);

  const techSheetRows = useMemo(
    () =>
      [
        { label: labels.creatorLabel, value: creatorName },
        { label: 'Título original', value: clean(result.info?.originalTitle, title) },
        { label: 'Gênero', value: genreDisplay },
        { label: 'Ano', value: yearDisplay },
        { label: labels.durationLabel, value: clean(result.info?.duration) },
        { label: 'Classificação', value: clean(result.dashboardMeta?.ageRating || omdbData?.rated) },
        { label: 'País / Origem', value: clean(result.info?.country) },
        { label: labels.whereLabel, value: clean(result.info?.whereToWatch) },
      ].filter((r) => Boolean(r.value && r.value !== '—')),
    [labels, creatorName, result.info, title, genreDisplay, yearDisplay, result.dashboardMeta?.ageRating, omdbData?.rated]
  );

  const fallbackImg = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (heroPoster && img.src !== heroPoster) {
      img.src = heroPoster;
    }
  };

  return (
    <div className="full-dashboard-overlay fixed inset-0 z-[1500] overflow-y-auto bg-[#F4EFE6] text-[#1F1A17] pb-12">
      {/* Barra superior de retorno e exportação */}
      <div className="no-print bg-[#EAE2D3] border-b border-[#D8CBB8] px-3 sm:px-4 md:px-8 py-2.5">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D4C5B0] bg-[#FAF7F1] px-3 py-1.5 text-xs font-semibold text-[#3A2D1F] hover:border-[#A32018] hover:text-[#A32018] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft size={14} />
            Voltar
          </button>
          <div className="flex items-center gap-2">
            <span className="hidden md:inline text-[11px] uppercase tracking-[0.16em] text-[#7D6B58] font-semibold">
              Modo Dashboard Completo
            </span>
            {pdfDownloadUrl && !exportingPdf && (
              <a
                href={pdfDownloadUrl}
                download={pdfFilename}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-[#A32018]/40 bg-[#FAF7F1] px-3 py-1.5 text-xs font-semibold text-[#A32018] hover:bg-[#F3E6E2] transition-colors whitespace-nowrap"
              >
                Abrir PDF
              </a>
            )}
            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C8871A]/50 bg-[#FAF3E6] px-3 py-1.5 text-xs font-semibold text-[#8D621F] hover:bg-[#F3E6CE] transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {exportingPdf ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />}
              {exportingPdf ? 'Gerando...' : 'Baixar PDF'}
            </button>
          </div>
          {pdfFeedback && (
            <div className="w-full md:w-auto text-center md:text-right">
              <span className="inline-block text-[11px] font-semibold text-[#642D2D] bg-[#FAF7F1] border border-[#C1A477]/60 rounded-full px-3 py-0.5">
                {pdfFeedback}
              </span>
            </div>
          )}
        </div>
      </div>

      <div ref={contentRef} className="bg-[#F4EFE6]">
      {/* HERO ATMOSFÉRICO */}
      <section className="relative overflow-hidden border-b border-[#DFD4C4]">
        {heroBackdrop && (
          <img
            src={heroBackdrop}
            alt=""
            aria-hidden="true"
            crossOrigin="anonymous"
            onError={fallbackImg}
            className="pointer-events-none absolute inset-x-0 top-0 h-[280px] md:h-full w-full object-cover object-top md:object-center grayscale-[0.4] sepia-[0.15] contrast-110 opacity-40 md:opacity-55"
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#DDD4C2]/45 via-[#EAE2D2]/70 to-[#F4EFE6] md:from-[#D9D1BF]/35 md:via-[#E7DFCE]/55 md:to-[#F4EFE6]" />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 md:px-10 pt-5 md:pt-8 pb-6 md:pb-8">
          {/* Cabeçalho compacto no Mobile (Título à esquerda + Pôster à direita, sem cortes) */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-8 items-start md:items-center">
            <div className="md:col-span-8 space-y-3.5 md:space-y-4">
              <div className="flex items-start justify-between gap-3 md:block">
                <div className="min-w-0 flex-1 space-y-2 md:space-y-3">
                  <p className="text-[10px] md:text-[11px] font-bold uppercase tracking-[0.18em] md:tracking-[0.22em] text-[#8E6A37] leading-snug">
                    {genreDisplay} · {yearDisplay} · {creatorName}
                  </p>

                  <h1 className="font-typewriter text-[2.1rem] sm:text-4xl md:text-5xl lg:text-[3.35rem] leading-[1.06] text-[#1D1814] tracking-tight break-words">
                    {headline.main}{' '}
                    {headline.accent && <span className="text-[#A32018]">{headline.accent}</span>}
                  </h1>

                  {clean(result.info?.originalTitle) && (
                    <p className="italic text-[0.92rem] md:text-lg text-[#4B3F33] leading-snug">
                      {result.info.originalTitle} — “
                      {clean(result.exegesis?.centralThesis, title).split(/(?<=[.!?])\s+/)[0]}”
                    </p>
                  )}
                </div>

                {/* Mini-pôster alinhado no Mobile para nunca cortar na dobra da tela */}
                <div className="md:hidden shrink-0 flex flex-col items-center pt-1">
                  <div className="w-24 aspect-[2/3] rotate-[1.5deg] rounded-xl overflow-hidden shadow-[0_10px_24px_rgba(0,0,0,0.32)] border border-black/15 bg-[#1A1410] flex items-center justify-center">
                    <img
                      src={heroPoster || '/brand/logo-circular-512.png'}
                      alt={`Pôster de ${title}`}
                      onError={fallbackImg}
                      className={heroPoster ? 'w-full h-full object-cover object-center' : 'w-14 h-14 object-contain opacity-80'}
                    />
                  </div>
                </div>
              </div>

              <p className="text-[0.88rem] md:text-[0.95rem] leading-relaxed text-[#2C241D] max-w-2xl">
                {heroSynopsis}
              </p>

              <div className="rounded-xl border border-[#A32018]/35 bg-[#8E4B43]/10 px-3.5 md:px-4 py-2.5 flex items-start gap-2.5 text-[11.5px] md:text-[13px] text-[#3B2622]">
                <AlertTriangle size={15} className="text-[#A32018] shrink-0 mt-0.5" />
                <p>
                  <strong className="text-[#A32018]">{labels.alertTitle}</strong> {labels.alertBody}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 md:gap-3 pt-1">
                {heroMetricCards.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-[#E0D4C3] bg-[#FAF7F1]/94 px-2 md:px-3 py-2.5 md:py-3 text-center shadow-sm"
                  >
                    <p className="text-lg sm:text-xl md:text-[1.7rem] font-semibold text-[#9E650F] leading-tight">
                      {item.value}
                    </p>
                    <p className="text-[10px] md:text-[11px] text-[#6D5E4E] mt-1 leading-tight break-words">
                      {item.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Pôster grande na coluna direita (Desktop / Tablet) */}
            <div className="hidden md:flex md:col-span-4 flex-col items-center">
              <div className="w-52 md:w-56 aspect-[2/3] rotate-[1.5deg] rounded-2xl overflow-hidden shadow-[0_18px_40px_rgba(0,0,0,0.38)] border border-black/15 bg-[#1A1410] flex items-center justify-center">
                <img
                  src={heroPoster || '/brand/logo-circular-512.png'}
                  alt={`Pôster de ${title}`}
                  onError={fallbackImg}
                  className={heroPoster ? 'w-full h-full object-cover object-center' : 'w-24 h-24 object-contain opacity-80'}
                />
              </div>
              <p className="font-handwriting text-lg text-[#8C6226] italic text-center mt-3 max-w-[230px] leading-tight">
                {clean(result.dashboardMeta?.posterCaption, labels.posterCaption)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* BARRA DE NAVEGAÇÃO STICKY */}
      <nav className="no-print sticky top-0 z-30 border-b border-[#DFD4C4] bg-[#EFE9DD]/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 md:px-10 py-2.5 md:py-3 flex flex-wrap md:flex-nowrap items-center justify-center md:justify-start gap-1.5 md:gap-6">
          {navItems.map((item) => {
            const isActive = activeNavId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className={`px-2.5 py-1 md:p-0 rounded-full md:rounded-none border md:border-0 text-[11px] md:text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[#A32018]/45 bg-[#A32018]/10 md:bg-transparent text-[#A32018] font-semibold'
                    : 'border-[#DDD0BE] bg-[#FAF7F1]/90 md:bg-transparent text-[#5E4E3E] hover:text-[#A32018]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* CONTEÚDO PRINCIPAL EM 7 SEÇÕES */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 md:px-10 space-y-10 pt-8">
        {/* SEÇÃO 1: VISÃO GERAL */}
        <section id="dash-visao-geral" className="scroll-mt-16 space-y-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#A32018]">
              FICHA DO CASO
            </p>
            <h2 className="font-typewriter text-3xl text-[#1D1814] mt-1">Visão geral</h2>
            <div className="h-[2px] w-11 bg-[#A32018] mt-2" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-7 space-y-3.5 text-[0.94rem] leading-[1.68] text-[#2C241D]">
              {overviewParagraphs.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
              {featuredQuote && (
                <blockquote className="pt-1.5 space-y-1">
                  <p className="serif italic text-xl text-[#8C6226] leading-snug">
                    “{featuredQuote}”
                  </p>
                  <footer className="text-xs text-[#7D6B58]">— {featuredQuoteSource}</footer>
                </blockquote>
              )}
            </div>

            <div className="md:col-span-5 rounded-2xl border border-[#DFD4C4] bg-[#FAF7F1] p-4 sm:p-5 shadow-sm">
              <h3 className="serif text-lg font-bold text-[#1D1814] mb-2">Ficha técnica</h3>
              <dl className="divide-y divide-dashed divide-[#DFD4C4] text-[13px]">
                {techSheetRows.map((row) => (
                  <div key={row.label} className="py-2 grid grid-cols-12 gap-2">
                    <dt className="col-span-5 font-medium text-[#9E650F]">{row.label}</dt>
                    <dd className="col-span-7 text-[#2C241D]">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2">
            {[
              { value: clean(result.dashboardMeta?.releaseDate || omdbData?.released || tmdbMeta?.releaseDate, yearDisplay), label: 'Lançamento' },
              { value: clean(result.info?.duration, '—'), label: labels.durationLabel },
              { value: clean(result.dashboardMeta?.ageRating || omdbData?.rated, `${overallAvg}/10`), label: result.dashboardMeta?.ageRating || omdbData?.rated ? 'Classificação indicativa' : 'Média Decifra' },
              { value: clean(result.dashboardMeta?.centralConcept, `${(result.perspectives || []).length || 10} visões`), label: result.dashboardMeta?.centralConcept ? 'Conceito central' : 'Pensadores analisando' },
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-xl border border-[#DFD4C4] bg-[#FAF7F1] px-4 py-3.5 text-center shadow-sm"
              >
                <p className="text-xl font-semibold text-[#9E650F]">{card.value}</p>
                <p className="text-[11px] text-[#6D5E4E] mt-1">{card.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* SEÇÃO 2: OS NÚMEROS */}
        <section id="dash-numeros" className="scroll-mt-16 space-y-6 pt-4 border-t border-[#E4D9C8]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#A32018]">
              PAINEL DE DADOS
            </p>
            <h2 className="font-typewriter text-3xl text-[#1D1814] mt-1">{labels.numbersTitle}</h2>
            <div className="h-[2px] w-11 bg-[#A32018] mt-2.5" />
          </div>

          <div className="space-y-4">
            <h3 className="text-sm font-bold text-[#1D1814]">Critérios avaliados pelo Decifra</h3>
            <div className="space-y-3.5">
              {ratings.map((item, idx) => {
                const pct = Math.max(12, Math.min(100, ((Number(item.score) || 0) / maxRatingScore) * 100));
                const barColor =
                  idx === 0 ? 'bg-[#A32018]' : idx === 1 ? 'bg-[#C48F36]' : 'bg-[#8C6A3E]';
                return (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs md:text-[13px] text-[#2C241D]">
                      <span>
                        {item.criterion} — <strong>{formatScore(item.score)}/10</strong>
                      </span>
                    </div>
                    <div className="h-3.5 w-full rounded-full bg-[#E5DAC7] overflow-hidden">
                      <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            {heroMetricCards.map((item, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#DFD4C4] bg-[#FAF7F1] p-4 shadow-sm space-y-1"
              >
                <p className="text-2xl font-semibold text-[#9E650F]">{item.value}</p>
                <p className="text-xs font-semibold text-[#1D1814]">{item.label}</p>
                {topThreeRatings[idx]?.explanation && (
                  <p className="text-xs text-[#6D5E4E] leading-relaxed">{topThreeRatings[idx].explanation}</p>
                )}
              </div>
            ))}
          </div>

          {(clean(result.dashboardMeta?.boxOffice || omdbData?.boxOffice) || clean(omdbData?.awards)) && (
            <div className="rounded-xl border border-[#DFD4C4] bg-[#FAF7F1] p-4 text-xs text-[#3A2D1F] flex flex-wrap gap-x-6 gap-y-2">
              {clean(result.dashboardMeta?.budget) && (
                <span><strong>Orçamento:</strong> {result.dashboardMeta?.budget}</span>
              )}
              {clean(result.dashboardMeta?.boxOffice || omdbData?.boxOffice) && (
                <span><strong>Bilheteria:</strong> {clean(result.dashboardMeta?.boxOffice, omdbData?.boxOffice || '')}</span>
              )}
              {clean(omdbData?.awards) && (
                <span><strong>Reconhecimento:</strong> {omdbData?.awards}</span>
              )}
            </div>
          )}

          {(result.exegesis?.nuances || []).length > 0 && (
            <ul className="space-y-2 text-[0.9rem] text-[#2C241D] list-disc pl-5">
              {result.exegesis.nuances.map((nuance, idx) => (
                <li key={idx} className="leading-relaxed">
                  {nuance}
                </li>
              ))}
            </ul>
          )}

          {clean(result.exegesis?.centralThesis) && (
            <div className="rounded-xl border border-[#D4B475] bg-[#FAF7F1] px-5 py-4 text-sm text-[#3A2D1F]">
              <span className="text-xl font-semibold text-[#9E650F] mr-2">{overallAvg}/10</span>
              <span>{result.exegesis.centralThesis}</span>
            </div>
          )}
        </section>

        {/* SEÇÃO 3: HISTÓRIA ATO A ATO */}
        <section id="dash-historia" className="scroll-mt-16 space-y-6 pt-4 border-t border-[#E4D9C8]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#A32018]">
              {labels.storyEyebrow}
            </p>
            <h2 className="font-typewriter text-3xl text-[#1D1814] mt-1">{labels.storyTitle}</h2>
            <div className="h-[2px] w-11 bg-[#A32018] mt-2.5" />
          </div>

          <div className="space-y-4">
            {storyActs.map((act, idx) => (
              <div
                key={idx}
                className={`rounded-2xl border p-5 shadow-sm space-y-2 ${
                  act.isReveal
                    ? 'border-[#A32018] bg-[#A32018]/[0.04]'
                    : 'border-[#DFD4C4] bg-[#FAF7F1]'
                }`}
              >
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#A32018]">
                  {act.badge}
                </p>
                <h3 className="serif text-xl font-bold text-[#1D1814]">{act.title}</h3>
                <p className="text-[0.92rem] leading-[1.68] text-[#2C241D]">{act.body}</p>
              </div>
            ))}
          </div>

          {finalSummaryText && (
            <div className="rounded-2xl border border-[#D4B475] bg-[#FAF7F1] p-5 shadow-sm space-y-1.5">
              <h3 className="serif text-base font-bold text-[#1D1814]">
                O final explicado em uma frase
              </h3>
              <p className="text-[0.92rem] leading-[1.68] text-[#2C241D]">
                {finalSummaryText}
              </p>
            </div>
          )}
        </section>

        {/* SEÇÃO 4: PERSONAGENS & CONFLITOS */}
        <section id="dash-personagens" className="scroll-mt-16 space-y-6 pt-4 border-t border-[#E4D9C8]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#A32018]">
              {labels.castEyebrow}
            </p>
            <h2 className="font-typewriter text-3xl text-[#1D1814] mt-1">{labels.castTitle}</h2>
            <div className="h-[2px] w-11 bg-[#A32018] mt-2.5" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
            <div className="space-y-3">
              <h3 className="serif text-lg font-bold text-[#1D1814]">{labels.castLeftTitle}</h3>
              <dl className="divide-y divide-dashed divide-[#DFD4C4] text-[13px]">
                {(result.characters || []).map((char, idx) => (
                  <div key={idx} className="py-3 grid grid-cols-12 gap-3">
                    <dt className="col-span-4 font-semibold text-[#9E650F]">{char.name}</dt>
                    <dd className="col-span-8 text-[#2C241D] leading-relaxed">
                      <span className="font-semibold">{char.dramaticFunction}</span> — {char.description}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="space-y-5">
              <h3 className="serif text-lg font-bold text-[#1D1814]">{labels.castRightTitle}</h3>
              <dl className="divide-y divide-dashed divide-[#DFD4C4] text-[13px]">
                {(result.characterConflicts || []).map((conf, idx) => (
                  <div key={idx} className="py-3 grid grid-cols-12 gap-3">
                    <dt className="col-span-4 font-semibold text-[#9E650F]">{conf.name}</dt>
                    <dd className="col-span-8 text-[#2C241D] leading-relaxed space-y-1">
                      <p><strong>Desejo:</strong> {conf.centralDesire}</p>
                      <p><strong>Medo:</strong> {conf.hiddenFear}</p>
                      <p className="text-[#5E4E3E] italic">{conf.symbolicRole}</p>
                    </dd>
                  </div>
                ))}
              </dl>

              {castSceneImage && (
                <figure className="pt-2 space-y-2">
                  <div className="rounded-2xl overflow-hidden border border-[#DFD4C4] shadow-md bg-[#1A1410]">
                    <img
                      src={castSceneImage}
                      alt={`${title} — cena`}
                      onError={fallbackImg}
                      className="w-full h-56 object-cover object-center"
                    />
                  </div>
                  <figcaption className="font-handwriting text-base text-[#8C6226] italic">
                    {clean(result.spoilers?.postEndingSymbols, labels.posterCaption)}
                  </figcaption>
                </figure>
              )}
            </div>
          </div>
        </section>

        {/* SEÇÃO 5: O ENIGMA NA VIDA REAL */}
        <section id="dash-enigma" className="scroll-mt-16 space-y-6 pt-4 border-t border-[#E4D9C8]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#A32018]">
              FORA DA TELA
            </p>
            <h2 className="font-typewriter text-3xl text-[#1D1814] mt-1">
              {clean(result.realLifeStory?.title, 'O enigma na vida real')}
            </h2>
            <div className="h-[2px] w-11 bg-[#A32018] mt-2.5" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-[#DFD4C4] bg-[#FAF7F1] p-5 shadow-sm space-y-2">
              <h3 className="serif text-base font-bold text-[#1D1814]">Origem e contexto real</h3>
              <p className="text-[0.9rem] leading-relaxed text-[#2C241D]">
                {clean(result.realLifeStory?.description, result.alternativeReadings?.philosophical)}
              </p>
            </div>

            <div className="rounded-2xl border border-[#DFD4C4] bg-[#FAF7F1] p-5 shadow-sm space-y-2">
              <h3 className="serif text-base font-bold text-[#1D1814]">A explicação da mente</h3>
              <p className="text-[0.9rem] leading-relaxed text-[#2C241D]">
                {clean(result.alternativeReadings?.psychological, result.exegesis?.centralThesis)}
              </p>
            </div>
          </div>

          {clean(result.realLifeStory?.connection) && (
            <div className="rounded-2xl border border-[#DFD4C4] bg-[#FAF7F1] p-5 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
              <div className={`${realLifeImage ? 'md:col-span-8' : 'md:col-span-12'} space-y-2`}>
                <h3 className="serif text-base font-bold text-[#1D1814]">Por que conecta tanto?</h3>
                <p className="text-[0.9rem] leading-relaxed text-[#2C241D]">
                  {result.realLifeStory.connection}
                </p>
              </div>
              {realLifeImage && (
                <div className="md:col-span-4 rounded-xl overflow-hidden border border-[#DFD4C4] shadow-sm bg-[#1A1410]">
                  <img
                    src={realLifeImage}
                    alt={clean(result.realLifeStory?.title, title)}
                    onError={fallbackImg}
                    className="w-full h-40 object-cover object-center"
                  />
                </div>
              )}
            </div>
          )}

          <div className="space-y-3">
            <h3 className="serif text-base font-bold text-[#1D1814]">
              Decifrando o padrão do título: “{title}”
            </h3>
            <p className="text-xs text-[#5E4E3E]">
              Cada letra vale sua posição no alfabeto (A=1 … Z=26):
            </p>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-[#DFD4C4] bg-[#FAF7F1] p-4 shadow-sm">
                <p className="text-2xl font-semibold text-[#9E650F]">{titleNumerology.sum}</p>
                <p className="text-[11px] text-[#6D5E4E] mt-1">Soma das letras</p>
              </div>
              <div className="rounded-xl border border-[#DFD4C4] bg-[#FAF7F1] p-4 shadow-sm">
                <p className="text-2xl font-semibold text-[#9E650F]">{titleNumerology.count}</p>
                <p className="text-[11px] text-[#6D5E4E] mt-1">Nº de letras</p>
              </div>
              <div className="rounded-xl border border-[#DFD4C4] bg-[#FAF7F1] p-4 shadow-sm">
                <p className="text-2xl font-semibold text-[#9E650F]">{titleNumerology.reduced}</p>
                <p className="text-[11px] text-[#6D5E4E] mt-1">Redução simbólica</p>
              </div>
            </div>
          </div>

          {clean(result.alternativeReadings?.spiritual) && (
            <div className="rounded-2xl border border-[#D4B475] bg-[#FAF7F1] p-5 shadow-sm space-y-2">
              <h3 className="serif text-base font-bold text-[#1D1814]">Leitura espiritual e simbólica</h3>
              <p className="text-[0.9rem] leading-relaxed text-[#2C241D]">
                {result.alternativeReadings.spiritual}
              </p>
            </div>
          )}
        </section>

        {/* SEÇÃO 6: CURIOSIDADES & REFLEXÃO */}
        <section id="dash-reflexao" className="scroll-mt-16 space-y-10 pt-4 border-t border-[#E4D9C8]">
          <div className="space-y-5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#A32018]">
                BASTIDORES & SÍMBOLOS
              </p>
              <h2 className="font-typewriter text-3xl text-[#1D1814] mt-1">Curiosidades</h2>
              <div className="h-[2px] w-11 bg-[#A32018] mt-2.5" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
              <ul className="md:col-span-7 space-y-3 text-[0.92rem] text-[#2C241D] list-disc pl-5">
                {curiositiesList.map((item, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {item}
                  </li>
                ))}
              </ul>

              {curiositiesImage && (
                <figure className="md:col-span-5 space-y-2">
                  <div className="rounded-2xl overflow-hidden border border-[#DFD4C4] shadow-md bg-[#1A1410]">
                    <img
                      src={curiositiesImage}
                      alt={`${title} — bastidores`}
                      onError={fallbackImg}
                      className="w-full h-72 object-cover object-top"
                    />
                  </div>
                  <figcaption className="font-handwriting text-base text-[#8C6226] italic">
                    {clean(result.symbols?.[0]?.reflection, labels.posterCaption)}
                  </figcaption>
                </figure>
              )}
            </div>
          </div>

          <div className="space-y-5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#A32018]">
                PARA PENSAR
              </p>
              <h2 className="font-typewriter text-3xl text-[#1D1814] mt-1">
                Reflexão: o que a obra pergunta
              </h2>
              <div className="h-[2px] w-11 bg-[#A32018] mt-2.5" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {reflectionCards.map((card, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-[#DFD4C4] bg-[#FAF7F1] p-5 shadow-sm space-y-2"
                >
                  <h3 className="serif text-base font-bold text-[#1D1814]">{card.title}</h3>
                  <p className="text-[0.9rem] leading-relaxed text-[#2C241D]">{card.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SEÇÃO 7: PERGUNTAS & MINHAS NOTAS */}
        <section id="dash-notas" className="scroll-mt-16 space-y-6 pt-4 border-t border-[#E4D9C8]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#A32018]">
              SEU CADERNO
            </p>
            <h2 className="font-typewriter text-3xl text-[#1D1814] mt-1">
              Perguntas para sua nota
            </h2>
            <div className="h-[2px] w-11 bg-[#A32018] mt-2.5" />
          </div>

          {(result.lessons?.reflectionQuestions || []).length > 0 && (
            <ul className="space-y-2 text-[0.92rem] text-[#2C241D] list-disc pl-5">
              {result.lessons.reflectionQuestions.map((q, idx) => (
                <li key={idx} className="leading-relaxed">
                  {q}
                </li>
              ))}
            </ul>
          )}

          <div className="space-y-3 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="serif text-lg font-bold text-[#1D1814]">Minhas notas</h3>
                <p className="text-[11px] text-[#7D6B58] mt-0.5">
                  Tema:{' '}
                  {(result.dashboardMeta?.themeTags?.length
                    ? result.dashboardMeta.themeTags
                    : ['Reflexão', 'Simbolismo', 'Conflito', 'Final explicado', 'Cena marcante']
                  ).join(' · ')}
                </p>
              </div>
              <label className="text-xs text-[#6D5E4E] flex items-center gap-1.5">
                <span>Minha nota pessoal:</span>
                <input
                  type="text"
                  inputMode="decimal"
                  maxLength={4}
                  placeholder="___"
                  value={personalScore}
                  onChange={(e) => {
                    setPersonalScore(e.target.value);
                    persistNotes(personalNote, e.target.value);
                  }}
                  className="w-12 text-center border-b border-[#8C6226] bg-transparent font-semibold text-[#1D1814] focus:outline-none"
                />
                <span>/ 10</span>
              </label>
            </div>

            <textarea
              rows={7}
              value={personalNote}
              onChange={(e) => {
                setPersonalNote(e.target.value);
                persistNotes(e.target.value, personalScore);
              }}
              placeholder="Escreva aqui suas reflexões, cenas marcantes ou conexões pessoais..."
              className="w-full ruled-notebook bg-transparent text-[0.95rem] text-[#2C241D] placeholder:text-[#9A8B7A] focus:outline-none resize-y py-1"
            />
          </div>

          <div className="rounded-2xl border border-[#DFD4C4] bg-[#EFE9DC]/80 p-5 space-y-3">
            <h3 className="serif text-sm font-bold text-[#1D1814]">Fontes e créditos</h3>
            <p className="text-xs leading-relaxed text-[#5E4E3E]">
              Análise exegética gerada pela plataforma <strong>Decifra</strong> ({title} · {yearDisplay} · {creatorName}).
              Perspectivas baseadas em {((result.perspectives || []).slice(0, 5).map((p) => p.name)).join(', ')} e outros pensadores.
            </p>
            <p className="font-handwriting text-lg italic text-[#8C6226] text-center pt-1">
              “{clean(result.synthesis?.conclusion, 'Toda obra revela quem a contempla.')}”
            </p>
          </div>
        </section>

        <footer className="border-t border-[#DFD4C4] pt-4 pb-2 flex items-center justify-between text-[11px] text-[#7D6B58]">
          <span>{labels.footerLabel}</span>
          <span>{title}</span>
          <span>Decifra Da Vinci</span>
        </footer>
      </div>
      </div>
    </div>
  );
};
