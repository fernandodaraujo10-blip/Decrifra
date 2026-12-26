/**
 * Carrega uma imagem (local, data URL ou externa via proxy CORS) como JPEG Data URL
 * com dimensões reais para inserção fiel e proporcional no PDF (jsPDF).
 * Nunca trava: todas as etapas possuem timeout seguro e fallback silencioso.
 */

export interface PdfLoadedImage {
  dataUrl: string;
  width: number;
  height: number;
}

const IMAGE_PROXY_BASE =
  'https://southamerica-east1-decifra-premium.cloudfunctions.net/imageProxy';

async function fetchBlobWithTimeout(url: string, timeoutMs = 4000): Promise<Blob | null> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(url, {
      mode: 'cors',
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') || '';
    if (ct && !ct.startsWith('image/')) return null;
    return await res.blob();
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function imageSrcToCanvasJpeg(src: string, maxDim = 900, timeoutMs = 4000): Promise<PdfLoadedImage | null> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val: PdfLoadedImage | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(val);
    };

    const timer = setTimeout(() => finish(null), timeoutMs);

    try {
      const img = new Image();
      if (!src.startsWith('data:')) {
        img.crossOrigin = 'anonymous';
      }
      img.onerror = () => finish(null);
      img.onload = () => {
        try {
          const natW = img.naturalWidth || img.width || 400;
          const natH = img.naturalHeight || img.height || 300;
          const scale = Math.min(1, maxDim / Math.max(natW, natH));
          const w = Math.max(1, Math.round(natW * scale));
          const h = Math.max(1, Math.round(natH * scale));

          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            finish(null);
            return;
          }
          ctx.fillStyle = '#181511';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
          if (!dataUrl || !dataUrl.startsWith('data:image/jpeg')) {
            finish(null);
            return;
          }
          finish({ dataUrl, width: w, height: h });
        } catch {
          finish(null);
        }
      };
      img.src = src;
    } catch {
      finish(null);
    }
  });
}

function blobToCanvasJpeg(blob: Blob, maxDim = 900, timeoutMs = 4000): Promise<PdfLoadedImage | null> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val: PdfLoadedImage | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(val);
    };

    const timer = setTimeout(() => finish(null), timeoutMs);

    try {
      const reader = new FileReader();
      reader.onerror = () => finish(null);
      reader.onload = () => {
        const src = String(reader.result || '');
        if (!src.startsWith('data:image/')) {
          finish(null);
          return;
        }
        imageSrcToCanvasJpeg(src, maxDim, timeoutMs).then(finish);
      };
      reader.readAsDataURL(blob);
    } catch {
      finish(null);
    }
  });
}

export async function loadImageForPdf(rawUrl?: string | null, maxDim = 900): Promise<PdfLoadedImage | null> {
  const url = (rawUrl || '').trim();
  if (!url || typeof window === 'undefined' || typeof document === 'undefined') return null;

  // 1. Já é data URL — converte via canvas para garantir JPEG válido e dimensões reais
  if (url.startsWith('data:image/')) {
    const converted = await imageSrcToCanvasJpeg(url, maxDim, 3000);
    if (converted) return converted;
    if (url.startsWith('data:image/jpeg')) {
      return { dataUrl: url, width: 400, height: 400 };
    }
    return null;
  }

  // 2. Imagem local da própria aplicação (ex.: /brand/..., /portraits/...)
  if (url.startsWith('/')) {
    const blob = await fetchBlobWithTimeout(url, 3000);
    if (!blob) return null;
    return blobToCanvasJpeg(blob, maxDim, 3000);
  }

  // 3. Imagem externa: tenta direto com CORS e, se bloqueada, usa a Cloud Function imageProxy
  if (url.startsWith('http://') || url.startsWith('https://')) {
    let blob = await fetchBlobWithTimeout(url, 2800);
    if (!blob) {
      blob = await fetchBlobWithTimeout(`${IMAGE_PROXY_BASE}?url=${encodeURIComponent(url)}`, 4500);
    }
    if (!blob) return null;
    return blobToCanvasJpeg(blob, maxDim, 3500);
  }

  return null;
}

/**
 * Gera uma versão suavizada (efeito sépia/pergaminho + gradiente para #F4EFE6)
 * do backdrop para usar exatamente como fundo do Hero do Dashboard no PDF.
 */
export async function createAtmosphericBackdropForPdf(
  img: PdfLoadedImage | null,
  targetW = 1000,
  targetH = 420
): Promise<PdfLoadedImage | null> {
  if (!img || typeof document === 'undefined') return null;
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val: PdfLoadedImage | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(val);
    };
    const timer = setTimeout(() => finish(null), 2500);
    try {
      const el = new Image();
      el.onerror = () => finish(null);
      el.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            finish(null);
            return;
          }
          ctx.fillStyle = '#F4EFE6';
          ctx.fillRect(0, 0, targetW, targetH);

          // Object-cover centralizado
          const imgRatio = (el.naturalWidth || img.width) / Math.max(1, el.naturalHeight || img.height);
          const boxRatio = targetW / targetH;
          let drawW = targetW;
          let drawH = targetH;
          let offsetX = 0;
          let offsetY = 0;
          if (imgRatio > boxRatio) {
            drawW = targetH * imgRatio;
            offsetX = (targetW - drawW) / 2;
          } else {
            drawH = targetW / imgRatio;
            offsetY = (targetH - drawH) * 0.25;
          }

          ctx.save();
          ctx.globalAlpha = 0.36;
          if ('filter' in ctx) {
            ctx.filter = 'grayscale(45%) sepia(18%) contrast(105%)';
          }
          ctx.drawImage(el, offsetX, offsetY, drawW, drawH);
          ctx.restore();

          // Gradiente pergaminho igual ao Hero do Dashboard
          const grad = ctx.createLinearGradient(0, 0, 0, targetH);
          grad.addColorStop(0, 'rgba(217, 209, 191, 0.42)');
          grad.addColorStop(0.55, 'rgba(231, 223, 206, 0.68)');
          grad.addColorStop(1, 'rgba(244, 239, 230, 1)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, targetW, targetH);

          const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
          finish({ dataUrl, width: targetW, height: targetH });
        } catch {
          finish(null);
        }
      };
      el.src = img.dataUrl;
    } catch {
      finish(null);
    }
  });
}

const THINKER_PORTRAIT_MAP: Array<{ keys: string[]; path: string }> = [
  { keys: ['paulo'], path: '/portraits/paulo.png' },
  { keys: ['salomao'], path: '/portraits/salomao.png' },
  { keys: ['dostoievski', 'dostoyevsky'], path: '/portraits/dostoievski.png' },
  { keys: ['freud'], path: '/portraits/freud.png' },
  { keys: ['maquiavel', 'machiavelli'], path: '/portraits/maquiavel.png' },
  { keys: ['socrates'], path: '/portraits/socrates.png' },
  { keys: ['jung'], path: '/portraits/jung.png' },
  { keys: ['nietzsche'], path: '/portraits/nietzsche.png' },
  { keys: ['sartre'], path: '/portraits/sartre.png' },
  { keys: ['frankl'], path: '/portraits/frankl.png' },
  { keys: ['platao', 'plato'], path: '/portraits/platao.jpg' },
  { keys: ['descartes'], path: '/portraits/descartes.jpg' },
  { keys: ['baudrillard'], path: '/portraits/baudrillard.jpg' },
  { keys: ['marx'], path: '/portraits/marx.jpg' },
  { keys: ['agostinho', 'augustine'], path: '/portraits/agostinho.jpg' },
  { keys: ['heidegger'], path: '/portraits/heidegger.jpg' },
  { keys: ['beauvoir'], path: '/portraits/beauvoir.jpg' },
  { keys: ['kant'], path: '/portraits/kant.jpg' },
];

export function resolveThinkerPortraitPath(name?: string): string | null {
  if (!name) return null;
  const norm = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const found = THINKER_PORTRAIT_MAP.find((entry) => entry.keys.some((k) => norm.includes(k)));
  return found?.path || null;
}
