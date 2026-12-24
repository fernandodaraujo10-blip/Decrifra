/**
 * Carrega uma imagem (local ou externa via proxy CORS) como JPEG Data URL
 * com dimensões reais para inserção fiel e proporcional no PDF (jsPDF).
 */

export interface PdfLoadedImage {
  dataUrl: string;
  width: number;
  height: number;
}

const IMAGE_PROXY_BASE =
  'https://southamerica-east1-decifra-premium.cloudfunctions.net/imageProxy';

async function fetchBlobWithTimeout(url: string, timeoutMs = 4500): Promise<Blob | null> {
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

function blobToCanvasJpeg(blob: Blob, maxDim = 900): Promise<PdfLoadedImage | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve(null);
    reader.onload = () => {
      const src = String(reader.result || '');
      if (!src.startsWith('data:image/')) {
        resolve(null);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(null);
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
            resolve(null);
            return;
          }
          ctx.fillStyle = '#181511';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
          resolve({ dataUrl, width: w, height: h });
        } catch {
          resolve(null);
        }
      };
      img.src = src;
    };
    reader.readAsDataURL(blob);
  });
}

export async function loadImageForPdf(rawUrl?: string | null, maxDim = 900): Promise<PdfLoadedImage | null> {
  const url = (rawUrl || '').trim();
  if (!url || typeof window === 'undefined' || typeof document === 'undefined') return null;

  // 1. Já é data URL
  if (url.startsWith('data:image/')) {
    return { dataUrl: url, width: 400, height: 400 };
  }

  // 2. Imagem local da própria aplicação (ex.: /brand/..., /portraits/...)
  if (url.startsWith('/')) {
    const blob = await fetchBlobWithTimeout(url, 3000);
    if (!blob) return null;
    return blobToCanvasJpeg(blob, maxDim);
  }

  // 3. Imagem externa: tenta direto com CORS e, se bloqueada, usa nossa Cloud Function imageProxy
  if (url.startsWith('http://') || url.startsWith('https://')) {
    let blob = await fetchBlobWithTimeout(url, 3200);
    if (!blob) {
      blob = await fetchBlobWithTimeout(`${IMAGE_PROXY_BASE}?url=${encodeURIComponent(url)}`, 5000);
    }
    if (!blob) return null;
    return blobToCanvasJpeg(blob, maxDim);
  }

  return null;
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
