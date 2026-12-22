import { searchTMDB } from './api-multisource';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';

export type MediaType = 'movie' | 'book' | 'music';

async function fetchWikipediaImages(query: string, lang: 'pt' | 'en' = 'pt', limit = 4): Promise<string[]> {
  if (!query.trim()) return [];
  try {
    const endpoint = `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      query
    )}&gsrlimit=${limit}&prop=pageimages&piprop=thumbnail&pithumbsize=900&pilicense=any&format=json&origin=*`;
    const res = await fetch(endpoint);
    if (!res.ok) return [];
    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {}) as Array<{ thumbnail?: { source?: string } }>;
    return pages
      .map((p) => p?.thumbnail?.source)
      .filter((src): src is string => Boolean(src));
  } catch {
    return [];
  }
}

export interface GalleryImagesResult {
  poster: string;
  backdrop: string;
  stills: string[];
}

export async function fetchGalleryImages(
  title: string,
  type: MediaType,
  primaryImage?: string | null,
  creatorName?: string | null,
  extraTopic?: string | null
): Promise<GalleryImagesResult> {
  const posters: string[] = [];
  const backdrops: string[] = [];
  const extras: string[] = [];
  const seen = new Set<string>();

  const pushUnique = (target: string[], url?: string | null) => {
    if (!url || !url.startsWith('http')) return;
    if (seen.has(url)) return;
    seen.add(url);
    target.push(url);
  };

  const tasks: Promise<void>[] = [];

  if (type === 'movie' && title) {
    tasks.push(
      (async () => {
        try {
          const tmdbSearchCall = httpsCallable(functions, 'tmdbSearch');
          const res = await tmdbSearchCall({ query: title });
          const results = ((res.data as any)?.results || []) as Array<{
            poster_path?: string;
            backdrop_path?: string;
          }>;
          results.slice(0, 4).forEach((item) => {
            if (item.poster_path) pushUnique(posters, `https://image.tmdb.org/t/p/w500${item.poster_path}`);
            if (item.backdrop_path) pushUnique(backdrops, `https://image.tmdb.org/t/p/w1280${item.backdrop_path}`);
          });
        } catch {
          // Ignora erro caso TMDB não esteja disponível
        }
      })(),
      (async () => {
        try {
          const res = await fetch(
            `https://itunes.apple.com/search?term=${encodeURIComponent(title)}&entity=movie&limit=3`
          );
          const data = await res.json();
          (data.results || []).forEach((item: any) => {
            if (item?.artworkUrl100) {
              pushUnique(posters, String(item.artworkUrl100).replace('100x100bb', '600x600bb'));
            }
          });
        } catch {
          // Ignora erro do iTunes Movies
        }
      })()
    );
  }

  if (type === 'book' && title) {
    tasks.push(
      (async () => {
        try {
          const res = await fetch(
            `https://www.googleapis.com/books/v1/volumes?q=intitle:${encodeURIComponent(title)}&maxResults=5`
          );
          const data = await res.json();
          (data.items || []).forEach((item: any) => {
            const thumb = item?.volumeInfo?.imageLinks?.thumbnail;
            if (thumb) pushUnique(posters, thumb.replace('http:', 'https:').replace('&edge=curl', ''));
          });
        } catch {
          // Ignora erro do Google Books
        }
      })()
    );
  }

  if (type === 'music' && title) {
    tasks.push(
      (async () => {
        try {
          const searchTerm = creatorName ? `${title} ${creatorName}` : title;
          const res = await fetch(
            `https://itunes.apple.com/search?term=${encodeURIComponent(searchTerm)}&entity=song&limit=6`
          );
          const data = await res.json();
          (data.results || []).forEach((item: any) => {
            if (item?.artworkUrl100) {
              pushUnique(posters, String(item.artworkUrl100).replace('100x100bb', '600x600bb'));
            }
          });
        } catch {
          // Ignora erro do iTunes
        }
      })()
    );
  }

  if (title) {
    tasks.push(
      fetchWikipediaImages(title, 'pt', 3).then((imgs) => imgs.forEach((u) => pushUnique(extras, u))),
      fetchWikipediaImages(title, 'en', 3).then((imgs) => imgs.forEach((u) => pushUnique(extras, u)))
    );
  }

  if (creatorName) {
    tasks.push(
      fetchWikipediaImages(creatorName, 'en', 2).then((imgs) => imgs.forEach((u) => pushUnique(extras, u)))
    );
  }

  if (extraTopic) {
    tasks.push(
      fetchWikipediaImages(extraTopic, 'pt', 2).then((imgs) => imgs.forEach((u) => pushUnique(extras, u)))
    );
  }

  await Promise.allSettled(tasks);

  if (primaryImage && primaryImage.startsWith('http')) {
    if (posters.length === 0) {
      pushUnique(posters, primaryImage);
    } else {
      pushUnique(extras, primaryImage);
    }
  }

  const poster = posters[0] || extras[0] || primaryImage || '';
  const backdrop = backdrops[0] || extras[0] || poster;
  const stills = [...backdrops.slice(1), ...extras, ...posters.slice(1), ...backdrops.slice(0, 1)].filter(
    (u) => u && u !== poster
  );

  return { poster, backdrop, stills: stills.slice(0, 5) };
}

export async function fetchDynamicImage(title: string, type: MediaType): Promise<string | null> {
  if (!title) return null;
  const query = encodeURIComponent(title);
  
  if (type === 'book') {
    try {
      const res = await fetch(`https://www.googleapis.com/books/v1/volumes?q=intitle:${query}&maxResults=1`);
      const data = await res.json();
      const thumbnail = data.items?.[0]?.volumeInfo?.imageLinks?.thumbnail;
      if (thumbnail) {
        return thumbnail.replace('http:', 'https:').replace('&edge=curl', '');
      }
    } catch (e) {
      console.warn('Erro ao buscar imagem de livro', e);
    }
  }
  
  if (type === 'music') {
    try {
      // Usamos a API pública do iTunes para buscar a capa do álbum/música (sem necessidade de token)
      const res = await fetch(`https://itunes.apple.com/search?term=${query}&entity=song&limit=1`);
      const data = await res.json();
      const artwork = data.results?.[0]?.artworkUrl100;
      if (artwork) {
        return artwork.replace('100x100bb', '600x600bb'); // alta resolução
      }
    } catch (e) {
      console.warn('Erro ao buscar imagem de música', e);
    }
  }

  if (type === 'movie') {
    try {
      const results = await searchTMDB(title);
      const validPoster = results?.find((r) => r.poster && r.poster.startsWith('http'))?.poster;
      if (validPoster) {
        return validPoster;
      }
    } catch (e) {
      console.warn('Erro ao buscar poster do filme no TMDB', e);
    }

    const wikiImgs = await fetchWikipediaImages(title, 'en', 2);
    if (wikiImgs[0]) return wikiImgs[0];
  }
  
  return null;
}

// Em src/core/image-search.ts adicionamos um hook para o cache
const imageCache = new Map<string, string>();

export function getCachedImage(title: string, type: MediaType): string | null {
  if (!title) return null;
  return imageCache.get(`${type}-${title.toLowerCase()}`) || null;
}

export function setCachedImage(title: string, type: MediaType, url: string) {
  if (!title) return;
  imageCache.set(`${type}-${title.toLowerCase()}`, url);
}
