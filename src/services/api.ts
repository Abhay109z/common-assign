import type {
  CommunityStats,
  FeedFilter,
  PaginatedPosts,
  Post,
  User,
} from '../types/social.ts';
import { clearLocalSession, localApi } from './localFallback.ts';

// Supports separate frontend/backend deployment via VITE_API_URL (e.g. Vercel -> Render).
// Strips trailing slashes and any accidental trailing "/api" so requests never become "/api/api/...".
const API_BASE = ((import.meta as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL || '')
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api$/i, '');

function isKnownStaticHost(): boolean {
  if (typeof window === 'undefined') return false;
  if (API_BASE) return false;
  return (
    /^ais-(dev|pre)-.*\.run\.app$/i.test(window.location.hostname) ||
    /\.(vercel\.app|netlify\.app|pages\.dev|github\.io|web\.app|firebaseapp\.com|surge\.sh)$/i.test(
      window.location.hostname
    )
  );
}

// Session token is held strictly in JS memory rather than web storage.
let activeToken: string | null = null;
// Uses the real Express + MongoDB API locally and whenever VITE_API_URL or a full-stack host is active.
// Uses the matching two-collection local adapter on static hosts without VITE_API_URL to avoid 404 console errors.
let backendMode: 'auto' | 'remote' | 'local' = isKnownStaticHost() ? 'local' : 'auto';
let autoDetectionPromise: Promise<'remote' | 'local'> | null = null;

function isLocalMode(): boolean {
  return backendMode === 'local';
}

export function setAuthToken(token: string | null): void {
  activeToken = token;
  if (!token) {
    clearLocalSession();
  }
}

export function getAuthToken(): string | null {
  return activeToken;
}

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function fetchAndParse<T>(
  path: string,
  options: RequestInit,
  fallback: () => Promise<T>
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (activeToken) {
    headers.Authorization = `Bearer ${activeToken}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch {
    if (backendMode === 'auto' && !API_BASE) {
      backendMode = 'local';
      return fallback();
    }
    throw new ApiError('Unable to reach the server.', 0);
  }

  const isJson = response.headers.get('content-type')?.includes('application/json');

  // If a static preview host or proxy serves 404, HTML, or a non-JSON 5xx for /api/* routes, fall back seamlessly.
  if (
    !API_BASE &&
    backendMode === 'auto' &&
    (response.status === 404 || (!isJson && (response.ok || response.status >= 500)))
  ) {
    backendMode = 'local';
    return fallback();
  }
  if (response.status === 404 && !isJson) {
    backendMode = 'local';
    return fallback();
  }

  const data = isJson ? await response.json() : null;

  if (!response.ok) {
    const message =
      data && typeof data.error === 'string'
        ? data.error
        : `Request failed (${response.status})`;
    throw new ApiError(message, response.status);
  }

  backendMode = 'remote';
  return data as T;
}

async function callRemote<T>(
  path: string,
  options: RequestInit,
  fallback: () => Promise<T>
): Promise<T> {
  if (backendMode === 'local') {
    return fallback();
  }

  // Wait for the first auto-mode request to decide remote vs local so parallel calls
  // (like /api/posts and /api/posts/stats on initial load) do not emit duplicate 404s.
  if (backendMode === 'auto') {
    if (autoDetectionPromise) {
      const resolved = await autoDetectionPromise;
      if (resolved === 'local') {
        return fallback();
      }
      return fetchAndParse(path, options, fallback);
    }

    let resolveDetection!: (value: 'remote' | 'local') => void;
    autoDetectionPromise = new Promise<'remote' | 'local'>((resolve) => {
      resolveDetection = resolve;
    });

    try {
      const result = await fetchAndParse(path, options, fallback);
      resolveDetection(isLocalMode() ? 'local' : 'remote');
      return result;
    } catch (err) {
      resolveDetection(isLocalMode() ? 'local' : 'remote');
      throw err;
    } finally {
      autoDetectionPromise = null;
    }
  }

  return fetchAndParse(path, options, fallback);
}

export const api = {
  async signup(payload: {
    username: string;
    displayName: string;
    email: string;
    password: string;
    bio?: string;
  }): Promise<{ token: string; user: User }> {
    return callRemote(
      '/api/auth/signup',
      { method: 'POST', body: JSON.stringify(payload) },
      () => localApi.signup(payload)
    );
  },

  async login(payload: {
    email: string;
    password: string;
  }): Promise<{ token: string; user: User }> {
    return callRemote(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify(payload) },
      () => localApi.login(payload)
    );
  },

  async demoLogin(): Promise<{ token: string; user: User }> {
    return callRemote(
      '/api/auth/demo',
      { method: 'POST' },
      () => localApi.demoLogin()
    );
  },

  async getPosts(params: {
    page: number;
    limit: number;
    filter: FeedFilter;
    search?: string;
    author?: string;
  }): Promise<PaginatedPosts> {
    const query = new URLSearchParams({
      page: String(params.page),
      limit: String(params.limit),
      filter: params.filter,
    });
    if (params.search && params.search.trim()) {
      query.set('search', params.search.trim());
    }
    if (params.author && params.author.trim()) {
      query.set('author', params.author.trim());
    }
    return callRemote(`/api/posts?${query.toString()}`, {}, () => localApi.getPosts(params));
  },

  async getStats(): Promise<CommunityStats> {
    return callRemote('/api/posts/stats', {}, () => localApi.getStats());
  },

  async seedSampleData(): Promise<{ seeded: boolean; totalPosts: number }> {
    return callRemote('/api/posts/seed', { method: 'POST' }, () => localApi.seedSampleData());
  },

  async uploadImage(dataUrl: string): Promise<{ imageUrl: string }> {
    return callRemote(
      '/api/uploads',
      { method: 'POST', body: JSON.stringify({ dataUrl }) },
      () => localApi.uploadImage(dataUrl)
    );
  },

  async createPost(payload: { content: string; imageUrl: string }): Promise<{ post: Post }> {
    return callRemote(
      '/api/posts',
      { method: 'POST', body: JSON.stringify(payload) },
      () => localApi.createPost(payload)
    );
  },

  async toggleLike(postId: string): Promise<{ post: Post }> {
    return callRemote(
      `/api/posts/${encodeURIComponent(postId)}/like`,
      { method: 'POST' },
      () => localApi.toggleLike(postId)
    );
  },

  async addComment(postId: string, text: string): Promise<{ post: Post }> {
    return callRemote(
      `/api/posts/${encodeURIComponent(postId)}/comments`,
      { method: 'POST', body: JSON.stringify({ text }) },
      () => localApi.addComment(postId, text)
    );
  },

  async deleteComment(postId: string, commentId: string): Promise<{ post: Post }> {
    return callRemote(
      `/api/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}`,
      { method: 'DELETE' },
      () => localApi.deleteComment(postId, commentId)
    );
  },

  async deletePost(postId: string): Promise<{ deleted: boolean; id: string }> {
    return callRemote(
      `/api/posts/${encodeURIComponent(postId)}`,
      { method: 'DELETE' },
      () => localApi.deletePost(postId)
    );
  },
};
