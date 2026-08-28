'use client';

// Client-side data hooks for the Movie/TV discovery feature. Thin wrappers over
// the /api/discover proxy so components stay declarative.

import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  DiscoverItem,
  DiscoverDetail,
  MediaType,
  EpisodeSummary,
} from '@/lib/discover';

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Gagal memuat data');
  return data as T;
}

interface TrendingState {
  movies: DiscoverItem[];
  tv: DiscoverItem[];
  loading: boolean;
  error: string | null;
}

export function useTrending(): TrendingState & { reload: () => void } {
  const [state, setState] = useState<TrendingState>({
    movies: [],
    tv: [],
    loading: true,
    error: null,
  });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await getJson<{ movies: DiscoverItem[]; tv: DiscoverItem[] }>(
        '/api/discover?action=trending'
      );
      setState({ movies: data.movies, tv: data.tv, loading: false, error: null });
    } catch (e) {
      setState({
        movies: [],
        tv: [],
        loading: false,
        error: e instanceof Error ? e.message : 'Gagal memuat data',
      });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, reload: load };
}

interface SearchState {
  results: DiscoverItem[];
  loading: boolean;
  error: string | null;
}

export function useSearch(query: string, debounceMs = 400): SearchState {
  const [state, setState] = useState<SearchState>({
    results: [],
    loading: false,
    error: null,
  });
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const q = query.trim();
    if (!q) {
      setState({ results: [], loading: false, error: null });
      return;
    }
    setState((s) => ({ ...s, loading: true, error: null }));
    timerRef.current = setTimeout(async () => {
      try {
        const data = await getJson<{ results: DiscoverItem[] }>(
          `/api/discover?action=search&query=${encodeURIComponent(q)}`
        );
        setState({ results: data.results, loading: false, error: null });
      } catch (e) {
        setState({
          results: [],
          loading: false,
          error: e instanceof Error ? e.message : 'Gagal mencari',
        });
      }
    }, debounceMs);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [query, debounceMs]);

  return state;
}

interface DetailState {
  detail: DiscoverDetail | null;
  loading: boolean;
  error: string | null;
}

export function useDetail(type: MediaType, id: number | string): DetailState {
  const [state, setState] = useState<DetailState>({
    detail: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    let cancelled = false;
    setState({ detail: null, loading: true, error: null });
    getJson<DiscoverDetail>(`/api/discover?action=detail&type=${type}&id=${id}`)
      .then((detail) => {
        if (!cancelled) setState({ detail, loading: false, error: null });
      })
      .catch((e) => {
        if (!cancelled)
          setState({
            detail: null,
            loading: false,
            error: e instanceof Error ? e.message : 'Gagal memuat detail',
          });
      });
    return () => {
      cancelled = true;
    };
  }, [type, id]);

  return state;
}

export function useSeason(id: number | string, seasonNumber: number | null) {
  const [episodes, setEpisodes] = useState<EpisodeSummary[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (seasonNumber == null) {
      setEpisodes([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    getJson<{ episodes: EpisodeSummary[] }>(
      `/api/discover?action=season&id=${id}&season=${seasonNumber}`
    )
      .then((data) => {
        if (!cancelled) setEpisodes(data.episodes);
      })
      .catch(() => {
        if (!cancelled) setEpisodes([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, seasonNumber]);

  return { episodes, loading };
}
