import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, FileDown, Loader2 } from 'lucide-react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';
import { MovieAnalysis } from '../../types';
import { fetchGalleryImages, GalleryImagesResult } from '../core/image-search';
import {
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

  const handleDownloadPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    setPdfFeedback(null);
    try {
      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 16;
      const contentW = pageW - margin * 2;
      let y = 18;

      const safeText = (val?: string | null) =>
        String(val || '')
          .replace(/[\u2018\u2019]/g, "'")
          .replace(/[\u201C\u201D]/g, '"')
          .replace(/[\u2013\u2014]/g, '-')
          .replace(/\u2026/g, '...')
          .replace(/\s+/g, ' ')
          .trim();

      const ensureSpace = (needed: number) => {
        if (y + needed > pageH - 18) {
          pdf.addPage();
          // Fundo pergaminho suave em cada nova página
          pdf.setFillColor(244, 239, 230);
          pdf.rect(0, 0, pageW, pageH, 'F');
          y = 18;
        }
      };

      const addSectionHeading = (eyebrow: string, heading: string) => {
        ensureSpace(20);
        y += 4;
        pdf.setDrawColor(193, 164, 119);
        pdf.setLineWidth(0.4);
        pdf.line(margin, y, pageW - margin, y);
        y += 6;
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(8);
        pdf.setTextColor(158, 101, 15);
        pdf.text(safeText(eyebrow).toUpperCase(), margin, y);
        y += 5.5;
        pdf.setFont('times', 'bold');
        pdf.setFontSize(15);
        pdf.setTextColor(35, 27, 20);
        const hLines = pdf.splitTextToSize(safeText(heading), contentW);
        pdf.text(hLines, margin, y);
        y += hLines.length * 6.2 + 2;
      };

      const addParagraph = (text: string, opts?: { bold?: boolean; italic?: boolean; size?: number; color?: [number, number, number] }) => {
        const cleaned = safeText(text);
        if (!cleaned) return;
        const size = opts?.size ?? 10.5;
        const style = opts?.bold ? 'bold' : opts?.italic ? 'italic' : 'normal';
        pdf.setFont('helvetica', style);
        pdf.setFontSize(size);
        const [r, g, b] = opts?.color ?? [42, 33, 25];
        pdf.setTextColor(r, g, b);
        const lines = pdf.splitTextToSize(cleaned, contentW);
        const lineH = size * 0.45;
        for (const line of lines) {
          ensureSpace(lineH + 2);
          pdf.text(line, margin, y);
          y += lineH;
        }
        y += 2.5;
      };

      // Carrega todas as imagens reais do Dashboard em paralelo (via CORS ou imageProxy)
      const posterSource = gallery.poster || imageUrl;
      const backdropSource =
        gallery.backdrop && gallery.backdrop.startsWith('http') ? gallery.backdrop : '';
      const storySource = gallery.stills?.[0] || '';
      const curiositiesSource = gallery.stills?.[2] || gallery.stills?.[1] || '';
      const thinkersList = (result.perspectives || []).slice(0, 10);

      const [logoImg, posterImg, backdropImg, storyImg, curiositiesImg, thinkerPortraits] =
        await Promise.all([
          loadImageForPdf('/brand/logo-circular-512.png', 256),
          loadImageForPdf(posterSource, 700),
          backdropSource && backdropSource !== posterSource
            ? loadImageForPdf(backdropSource, 1000)
            : Promise.resolve(null),
          storySource && storySource !== posterSource && storySource !== backdropSource
            ? loadImageForPdf(storySource, 900)
            : Promise.resolve(null),
          curiositiesSource && curiositiesSource !== storySource && curiositiesSource !== posterSource
            ? loadImageForPdf(curiositiesSource, 900)
            : Promise.resolve(null),
          Promise.all(
            thinkersList.map((p) =>
              loadImageForPdf(resolveThinkerPortraitPath(p.name || p.source), 200)
            )
          ),
        ]);

      const drawFramedBannerImage = (img: PdfLoadedImage | null, caption?: string, maxH = 56) => {
        if (!img) return;
        const ratio = img.width / Math.max(1, img.height);
        let drawW = contentW;
        let drawH = drawW / ratio;
        if (drawH > maxH) {
          drawH = maxH;
          drawW = drawH * ratio;
        }
        const x = margin + (contentW - drawW) / 2;
        ensureSpace(drawH + (caption ? 10 : 6));
        try {
          pdf.addImage(img.dataUrl, 'JPEG', x, y, drawW, drawH, undefined, 'FAST');
          pdf.setDrawColor(193, 164, 119);
          pdf.setLineWidth(0.45);
          pdf.rect(x, y, drawW, drawH, 'S');
          y += drawH + 3.5;
          if (caption) {
            pdf.setFont('helvetica', 'italic');
            pdf.setFontSize(8.2);
            pdf.setTextColor(115, 98, 82);
            pdf.text(safeText(caption), pageW / 2, y, { align: 'center' });
            y += 4.5;
          }
        } catch {
          // Ignora falha pontual de decodificação sem interromper o PDF
        }
      };

      // Página 1: Fundo pergaminho + Cabeçalho Da Vinci com Logo e Pôster real
      pdf.setFillColor(244, 239, 230);
      pdf.rect(0, 0, pageW, pageH, 'F');

      const hasPoster = Boolean(posterImg);
      const headerH = hasPoster ? 52 : 38;
      const posterBoxW = 30;
      const posterBoxH = 44;
      const textAreaW = hasPoster ? contentW - posterBoxW - 18 : contentW - 12;

      // Faixa superior escura renascentista
      pdf.setFillColor(24, 21, 17);
      pdf.roundedRect(margin, y - 4, contentW, headerH, 3, 3, 'F');
      pdf.setDrawColor(193, 164, 119);
      pdf.setLineWidth(0.5);
      pdf.roundedRect(margin, y - 4, contentW, headerH, 3, 3, 'S');

      // Logo circular no topo esquerdo do cabeçalho
      let headerTextX = margin + 6;
      if (logoImg) {
        try {
          pdf.addImage(logoImg.dataUrl, 'JPEG', margin + 5, y, 10, 10, undefined, 'FAST');
          headerTextX = margin + 18;
        } catch {
          // segue sem logo
        }
      }

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.5);
      pdf.setTextColor(193, 164, 119);
      pdf.text('DECIFRA DA VINCI  |  DOSSIE EDITORIAL', headerTextX, y + 6);

      pdf.setFont('times', 'bold');
      pdf.setFontSize(19);
      pdf.setTextColor(229, 214, 186);
      const titleLines = pdf.splitTextToSize(safeText(title), textAreaW);
      pdf.text(titleLines.slice(0, 2), margin + 6, y + 18);

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9.2);
      pdf.setTextColor(170, 153, 128);
      const metaLines = pdf.splitTextToSize(
        safeText(`${genreDisplay}  •  ${yearDisplay}  •  ${labels.creatorLabel}: ${creatorName}`),
        textAreaW
      );
      pdf.text(metaLines.slice(0, 2), margin + 6, y + (hasPoster ? 34 : 28));

      // Pôster oficial da obra à direita no cabeçalho
      if (posterImg) {
        try {
          const pRatio = posterImg.width / Math.max(1, posterImg.height);
          let pW = posterBoxW;
          let pH = pW / pRatio;
          if (pH > posterBoxH) {
            pH = posterBoxH;
            pW = pH * pRatio;
          }
          const pX = margin + contentW - pW - 5;
          const pY = y - 4 + (headerH - pH) / 2;
          pdf.addImage(posterImg.dataUrl, 'JPEG', pX, pY, pW, pH, undefined, 'FAST');
          pdf.setDrawColor(193, 164, 119);
          pdf.setLineWidth(0.5);
          pdf.rect(pX, pY, pW, pH, 'S');
        } catch {
          // ignora erro de poster
        }
      }

      y += headerH + 4;

      // Imagem panorâmica / backdrop da obra (igual ao Hero do app)
      if (backdropImg) {
        drawFramedBannerImage(backdropImg, `${title} — Cena de abertura`, 52);
      }

      // Métricas principais
      const metricsLine = heroMetricCards.map((m) => `${m.label}: ${m.value}`).join('   |   ');
      if (metricsLine) {
        addParagraph(metricsLine, { bold: true, size: 9.5, color: [100, 45, 45] });
      }

      // 1. Visão Geral & Sinopse
      addSectionHeading('VISAO GERAL', 'Sinopse e Essencia da Obra');
      if (result.info?.synopsis) addParagraph(result.info.synopsis);
      if (result.whyWatch) addParagraph(`Por que importa: ${result.whyWatch}`, { italic: true });
      if (result.exegesis?.centralThesis) {
        addParagraph(`Tese Central: ${result.exegesis.centralThesis}`, { bold: true, color: [100, 45, 45] });
      }

      // 2. Avaliações / Notas
      if (ratings.length > 0) {
        addSectionHeading('AVALIACAO', labels.numbersTitle);
        ratings.forEach((r) => {
          addParagraph(`• ${r.criterion} (${formatScore(r.score)}/10): ${r.explanation || ''}`, { size: 10 });
        });
      }

      // 3. História / Atos
      if (storyActs.length > 0) {
        addSectionHeading(labels.storyEyebrow, labels.storyTitle);
        if (storyImg) {
          drawFramedBannerImage(storyImg, `${title} — Registro visual da narrativa`, 50);
        }
        storyActs.forEach((act) => {
          addParagraph(`${act.badge} — ${act.title}`, { bold: true, size: 10.5, color: [100, 45, 45] });
          addParagraph(act.body, { size: 10 });
        });
      }

      // 4. Personagens & Conflitos
      if ((result.characters?.length || 0) > 0 || (result.characterConflicts?.length || 0) > 0) {
        addSectionHeading(labels.castEyebrow, labels.castTitle);
        (result.characters || []).slice(0, 6).forEach((ch) => {
          addParagraph(`• ${ch.name} (${ch.dramaticFunction}): ${ch.description || ''}`, { size: 10 });
        });
        (result.characterConflicts || []).slice(0, 4).forEach((cf) => {
          addParagraph(
            `• ${cf.name}: ${cf.centralDesire || ''} | Conflito: ${cf.internalContradiction || cf.hiddenFear || ''}`,
            { size: 10 }
          );
        });
      }

      // 5. Simbolismos & Curiosidades
      if (curiositiesList.length > 0) {
        addSectionHeading('CAMADAS OCULTAS', 'Simbolismos e Curiosidades');
        if (curiositiesImg) {
          drawFramedBannerImage(curiositiesImg, `${title} — Bastidores e detalhes visuais`, 48);
        }
        curiositiesList.forEach((item, idx) => {
          addParagraph(`${idx + 1}. ${item}`, { size: 10 });
        });
      }

      // 6. Grandes Pensadores (com retratos reais)
      if (thinkersList.length > 0) {
        addSectionHeading('VISOES EXEGETICAS', 'A Obra pelos Grandes Pensadores');
        thinkersList.forEach((p, idx) => {
          const thinkerName = p.name || p.source || 'Pensador';
          const thinkerBody = p.interpretation || p.commentary || p.impactPhrase || p.quote || p.intro || '';
          const portrait = thinkerPortraits[idx];

          if (portrait) {
            const imgSize = 12;
            const textX = margin + imgSize + 3.5;
            const textW = contentW - imgSize - 3.5;
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(10);
            pdf.setTextColor(100, 45, 45);
            const bodyLines = pdf.splitTextToSize(safeText(thinkerBody), textW);
            const blockH = Math.max(imgSize + 2, 5 + bodyLines.length * 4.4);
            ensureSpace(blockH + 3);

            try {
              pdf.addImage(portrait.dataUrl, 'JPEG', margin, y - 3, imgSize, imgSize, undefined, 'FAST');
              pdf.setDrawColor(193, 164, 119);
              pdf.setLineWidth(0.35);
              pdf.rect(margin, y - 3, imgSize, imgSize, 'S');
            } catch {
              // segue sem retrato
            }

            pdf.text(safeText(thinkerName), textX, y + 1);
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(9.5);
            pdf.setTextColor(42, 33, 25);
            pdf.text(bodyLines, textX, y + 5.5);
            y += blockH + 2;
          } else {
            addParagraph(`${thinkerName}: ${thinkerBody}`, { size: 10 });
          }
        });
      }

      // 7. Reflexão & Síntese
      if (reflectionCards.length > 0) {
        addSectionHeading('REFLEXAO', 'Sintese e Licoes');
        reflectionCards.forEach((card) => {
          addParagraph(`${card.title}`, { bold: true, size: 10.5 });
          addParagraph(card.body, { size: 10 });
        });
      }

      // 8. Minhas Notas Pessoais (se houver)
      if (personalNote.trim() || personalScore.trim()) {
        addSectionHeading('CADERNO PESSOAL', 'Minhas Anotacoes');
        if (personalScore.trim()) addParagraph(`Minha Nota: ${personalScore}/10`, { bold: true });
        if (personalNote.trim()) addParagraph(personalNote);
      }

      // Rodapé em todas as páginas
      const totalPages = pdf.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        pdf.setPage(i);
        pdf.setFont('helvetica', 'italic');
        pdf.setFontSize(8);
        pdf.setTextColor(120, 105, 90);
        pdf.text(
          `Decifra Da Vinci — Toda obra esconde um segredo.   |   Pagina ${i} de ${totalPages}`,
          pageW / 2,
          pageH - 8,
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

      // Download compatível com Desktop, Chrome Android e WebView
      const blob = pdf.output('blob');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);

      setPdfFeedback('PDF baixado com sucesso!');
      window.setTimeout(() => setPdfFeedback(null), 3500);
    } catch (err) {
      console.error('Erro ao gerar PDF:', err);
      setPdfFeedback('Não foi possível gerar o PDF agora. Tente novamente.');
      window.setTimeout(() => setPdfFeedback(null), 4000);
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
      <div className="no-print bg-[#EAE2D3] border-b border-[#D8CBB8] px-4 md:px-8 py-2.5">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D4C5B0] bg-[#FAF7F1] px-3.5 py-1.5 text-xs font-semibold text-[#3A2D1F] hover:border-[#A32018] hover:text-[#A32018] transition-colors cursor-pointer"
          >
            <ArrowLeft size={14} />
            Voltar para cards
          </button>
          <div className="flex items-center gap-2">
            <span className="hidden md:inline text-[11px] uppercase tracking-[0.16em] text-[#7D6B58] font-semibold">
              Modo Dashboard Completo
            </span>
            {pdfFeedback && (
              <span className="text-[11px] font-semibold text-[#642D2D] bg-[#FAF7F1] border border-[#C1A477]/60 rounded-full px-2.5 py-1">
                {pdfFeedback}
              </span>
            )}
            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C8871A]/50 bg-[#FAF3E6] px-3.5 py-1.5 text-xs font-semibold text-[#8D621F] hover:bg-[#F3E6CE] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {exportingPdf ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />}
              {exportingPdf ? 'Gerando PDF...' : 'Baixar PDF'}
            </button>
          </div>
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
                  <div className="w-24 aspect-[2/3] rotate-[1.5deg] rounded-xl overflow-hidden shadow-[0_10px_24px_rgba(0,0,0,0.32)] border border-black/15 bg-[#1A1410]">
                    <img
                      src={heroPoster}
                      alt={`Pôster de ${title}`}
                      onError={fallbackImg}
                      className="w-full h-full object-cover object-center"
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
              <div className="w-52 md:w-56 aspect-[2/3] rotate-[1.5deg] rounded-2xl overflow-hidden shadow-[0_18px_40px_rgba(0,0,0,0.38)] border border-black/15 bg-[#1A1410]">
                <img
                  src={heroPoster}
                  alt={`Pôster de ${title}`}
                  onError={fallbackImg}
                  className="w-full h-full object-cover object-center"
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
