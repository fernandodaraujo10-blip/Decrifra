import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mergeResults } from './merger';
import { canSearch, registerSearch } from './usage-free';
import { runUnifiedSearch } from './search-engine';
import { UnifiedSearchResult } from './types';

describe('search-engine & core', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('deduplicates and enriches results from multiple sources', () => {
    const input: UnifiedSearchResult[] = [
      { id: 'tmdb-1', source: 'tmdb', title: 'Matrix', year: '1999', type: 'movie', poster: null, tmdbID: 603 },
      { id: 'omdb-1', source: 'omdb', title: 'Matrix', year: '1999', type: 'movie', poster: 'https://img/m.jpg', imdbID: 'tt0133093', rating: '8.7' },
    ];

    const merged = mergeResults(input);
    expect(merged).toHaveLength(1);
    expect(merged[0].poster).toBe('https://img/m.jpg');
    expect(merged[0].imdbID).toBe('tt0133093');
    expect(merged[0].rating).toBe('8.7');
  });

  it('enforces daily free search limit', () => {
    expect(canSearch()).toBe(true);
    registerSearch();
    registerSearch();
    registerSearch();
    expect(canSearch()).toBe(false);
  });

  it('searches books across Google Books and Open Library', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('googleapis.com/books')) {
          return {
            ok: true,
            json: async () => ({
              items: [
                {
                  id: 'gb1',
                  volumeInfo: {
                    title: 'Dom Casmurro',
                    publishedDate: '1899',
                    authors: ['Machado de Assis'],
                  },
                },
              ],
            }),
          };
        }
        return {
          ok: true,
          json: async () => ({
            docs: [
              {
                key: '/works/OL1W',
                title: 'Dom Casmurro',
                first_publish_year: 1899,
                author_name: ['Machado de Assis'],
                cover_i: 12345,
              },
            ],
          }),
        };
      })
    );

    const results = await runUnifiedSearch('dom casmurro', 'books');
    expect(results).toHaveLength(1);
    expect(results[0].title).toBe('Dom Casmurro');
    expect(results[0].authorOrArtist).toBe('Machado de Assis');
    expect(results[0].poster).toContain('covers.openlibrary.org');
  });

  it('searches music via iTunes API', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          results: [
            {
              trackId: 99,
              trackName: 'Bohemian Rhapsody',
              artistName: 'Queen',
              releaseDate: '1975-10-31T00:00:00Z',
              artworkUrl100: 'https://example.com/100x100bb.jpg',
            },
          ],
        }),
      }))
    );

    const results = await runUnifiedSearch('bohemian', 'music');
    expect(results).toHaveLength(1);
    expect(results[0].title).toBe('Bohemian Rhapsody');
    expect(results[0].authorOrArtist).toBe('Queen');
    expect(results[0].type).toBe('music');
  });
});
