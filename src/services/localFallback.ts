import {
  buildInitialClientSeed,
  type LocalPostRecord,
  type LocalUserRecord,
} from '../data/sampleSeed.ts';
import type {
  CommunityStats,
  ContributorSummary,
  FeedFilter,
  PaginatedPosts,
  Post,
  User,
} from '../types/social.ts';

const USERS_KEY = 'commons_users_v5';
const POSTS_KEY = 'commons_posts_v5';

// In-memory active session user (never stored in web storage).
let sessionUser: User | null = null;
// In-memory fallback store if browser blocks or exhausts localStorage.
let memoryStore: { users: LocalUserRecord[]; posts: LocalPostRecord[] } | null = null;

function randomId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${random}`;
}

async function hashWithSalt(password: string, salt: string): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Secure password hashing is unavailable in this browser context.');
  }
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `${salt}:${hex}`;
}

async function verifyHash(password: string, stored: string): Promise<boolean> {
  const [salt, expected] = stored.split(':');
  if (!salt || !expected) return false;
  const actual = await hashWithSalt(password, salt);
  return actual === stored;
}

function loadStore(): { users: LocalUserRecord[]; posts: LocalPostRecord[] } {
  try {
    const rawUsers = localStorage.getItem(USERS_KEY);
    const rawPosts = localStorage.getItem(POSTS_KEY);
    if (rawUsers && rawPosts) {
      const users = JSON.parse(rawUsers);
      const posts = JSON.parse(rawPosts);
      if (Array.isArray(users) && Array.isArray(posts) && (posts.length > 0 || users.length > 0)) {
        memoryStore = { users, posts };
        return memoryStore;
      }
    }
  } catch {
    // Fall back to in-memory seed if localStorage is blocked.
  }
  if (memoryStore) {
    return memoryStore;
  }
  const seed = buildInitialClientSeed();
  memoryStore = seed;
  saveStore(seed.users, seed.posts);
  return memoryStore;
}

function saveStore(users: LocalUserRecord[], posts: LocalPostRecord[]): void {
  memoryStore = { users, posts };
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
    localStorage.setItem(POSTS_KEY, JSON.stringify(posts));
  } catch {
    // Keep changes working in memory even if browser storage is blocked or full.
  }
}

async function compressImageDataUrl(dataUrl: string): Promise<string> {
  if (typeof document === 'undefined' || dataUrl.length < 300_000) {
    return dataUrl;
  }
  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1280;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function toPublicUser(record: LocalUserRecord): User {
  const { passwordHash: _ignored, ...rest } = record;
  return rest;
}

function enrich(post: LocalPostRecord): Post {
  return {
    ...post,
    likesCount: post.likes.length,
    commentsCount: post.comments.length,
    likedByMe: sessionUser ? post.likes.some((l) => l.userId === sessionUser!.id) : false,
  };
}

function isSafeImage(url: string): boolean {
  if (!url) return true;
  if ((url.startsWith('/src/assets/images/') || url.startsWith('/assets/')) && !url.includes('..')) {
    return true;
  }
  if (/^data:image\/(?:jpeg|png|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(url)) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function clearLocalSession(): void {
  sessionUser = null;
}

/**
 * Fallback two-collection adapter ("users" and "posts") invoked only when
 * static hosting does not expose the Express /api/* backend.
 */
export const localApi = {
  async signup(payload: {
    username: string;
    displayName: string;
    email: string;
    password: string;
    bio?: string;
  }): Promise<{ token: string; user: User }> {
    const username = payload.username.trim().toLowerCase();
    const email = payload.email.trim().toLowerCase();
    const displayName = payload.displayName.trim() || username;

    if (!/^[a-z0-9_.]{3,24}$/.test(username)) {
      throw new Error('Username must be 3–24 characters using letters, numbers, dots, or underscores.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('Please enter a valid email address.');
    }
    if (payload.password.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }

    const store = loadStore();
    if (store.users.some((u) => u.email.toLowerCase() === email)) {
      throw new Error('An account with that email already exists.');
    }
    if (store.users.some((u) => u.username.toLowerCase() === username)) {
      throw new Error('That username is already taken.');
    }

    const salt = randomId('s');
    const passwordHash = await hashWithSalt(payload.password, salt);
    const created: LocalUserRecord = {
      id: randomId('u'),
      username,
      displayName: displayName.slice(0, 48),
      email,
      passwordHash,
      avatarUrl: '',
      bio: (payload.bio || '').trim().slice(0, 160),
      createdAt: new Date().toISOString(),
    };
    store.users.push(created);
    saveStore(store.users, store.posts);

    const publicUser = toPublicUser(created);
    sessionUser = publicUser;
    return { token: randomId('tok'), user: publicUser };
  },

  async login(payload: {
    email: string;
    password: string;
  }): Promise<{ token: string; user: User }> {
    const email = payload.email.trim().toLowerCase();
    const store = loadStore();
    const user = store.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !user.passwordHash || !(await verifyHash(payload.password, user.passwordHash))) {
      throw new Error('Invalid email or password.');
    }
    const publicUser = toPublicUser(user);
    sessionUser = publicUser;
    return { token: randomId('tok'), user: publicUser };
  },

  async demoLogin(): Promise<{ token: string; user: User }> {
    const store = loadStore();
    let demo = store.users.find((u) => u.username === 'demo.member');
    if (!demo) {
      demo = {
        id: 'u_demo_member',
        username: 'demo.member',
        displayName: 'Demo Member',
        email: 'demo@commons.example',
        passwordHash: '',
        avatarUrl: '',
        bio: 'Exploring the Commons social feed.',
        createdAt: new Date().toISOString(),
      };
      store.users.push(demo);
      saveStore(store.users, store.posts);
    }
    const publicUser = toPublicUser(demo);
    sessionUser = publicUser;
    return { token: randomId('tok'), user: publicUser };
  },

  async getPosts(params: {
    page: number;
    limit: number;
    filter: FeedFilter;
    search?: string;
    author?: string;
  }): Promise<PaginatedPosts> {
    const store = loadStore();
    let filtered = store.posts;

    if (params.filter === 'media') {
      filtered = filtered.filter((p) => Boolean(p.imageUrl && p.imageUrl.trim()));
    } else if (params.filter === 'mine') {
      filtered = sessionUser ? filtered.filter((p) => p.authorId === sessionUser!.id) : [];
    }

    const author = (params.author || '').trim().toLowerCase();
    if (author) {
      filtered = filtered.filter((p) => p.username.toLowerCase() === author);
    }

    const search = (params.search || '').trim().toLowerCase();
    if (search) {
      filtered = filtered.filter(
        (p) =>
          p.content.toLowerCase().includes(search) ||
          p.username.toLowerCase().includes(search) ||
          p.displayName.toLowerCase().includes(search)
      );
    }

    if (params.filter === 'popular') {
      filtered = [...filtered].sort((a, b) => {
        if (b.likes.length !== a.likes.length) return b.likes.length - a.likes.length;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
    } else {
      filtered = [...filtered].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }

    const page = Math.max(1, params.page);
    const limit = Math.min(20, Math.max(1, params.limit));
    const offset = (page - 1) * limit;
    const total = filtered.length;
    const slice = filtered.slice(offset, offset + limit);

    return {
      posts: slice.map(enrich),
      page,
      limit,
      total,
      hasMore: offset + slice.length < total,
    };
  },

  async getStats(): Promise<CommunityStats> {
    const store = loadStore();
    let totalLikes = 0;
    let totalComments = 0;
    const map = new Map<string, ContributorSummary>();

    for (const p of store.posts) {
      totalLikes += p.likes.length;
      totalComments += p.comments.length;
      const existing = map.get(p.username);
      if (existing) {
        existing.postsCount += 1;
        existing.likesReceived += p.likes.length;
      } else {
        map.set(p.username, {
          username: p.username,
          displayName: p.displayName,
          avatarUrl: p.avatarUrl,
          postsCount: 1,
          likesReceived: p.likes.length,
        });
      }
    }

    const contributors = Array.from(map.values())
      .sort((a, b) => b.likesReceived - a.likesReceived || b.postsCount - a.postsCount)
      .slice(0, 5);

    return {
      totalPosts: store.posts.length,
      totalMembers: store.users.length,
      totalLikes,
      totalComments,
      contributors,
    };
  },

  async uploadImage(dataUrl: string): Promise<{ imageUrl: string }> {
    if (!/^data:image\/(?:jpeg|png|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) {
      throw new Error('Only JPEG, PNG, GIF, and WebP images are supported.');
    }
    const compressed = await compressImageDataUrl(dataUrl);
    return { imageUrl: compressed };
  },

  async createPost(payload: { content: string; imageUrl: string }): Promise<{ post: Post }> {
    if (!sessionUser) throw new Error('Please sign in to continue.');
    const content = payload.content.trim();
    const imageUrl = payload.imageUrl.trim();
    if (!isSafeImage(imageUrl)) {
      throw new Error('Image URL must be a valid http(s) address.');
    }
    if (!content && !imageUrl) {
      throw new Error('Please write some text or attach an image to post.');
    }

    const store = loadStore();
    const created: LocalPostRecord = {
      id: randomId('p'),
      authorId: sessionUser.id,
      username: sessionUser.username,
      displayName: sessionUser.displayName,
      avatarUrl: sessionUser.avatarUrl,
      content: content.slice(0, 2000),
      imageUrl,
      likes: [],
      comments: [],
      createdAt: new Date().toISOString(),
    };
    store.posts.unshift(created);
    saveStore(store.users, store.posts);
    return { post: enrich(created) };
  },

  async toggleLike(postId: string): Promise<{ post: Post }> {
    if (!sessionUser) throw new Error('Please sign in to continue.');
    const store = loadStore();
    const post = store.posts.find((p) => p.id === postId);
    if (!post) throw new Error('Post not found.');

    const idx = post.likes.findIndex((l) => l.userId === sessionUser!.id);
    if (idx >= 0) {
      post.likes.splice(idx, 1);
    } else {
      post.likes.push({ userId: sessionUser.id, username: sessionUser.username });
    }
    saveStore(store.users, store.posts);
    return { post: enrich(post) };
  },

  async addComment(postId: string, text: string): Promise<{ post: Post }> {
    if (!sessionUser) throw new Error('Please sign in to continue.');
    const clean = text.trim();
    if (!clean) throw new Error('Comment cannot be empty.');
    const store = loadStore();
    const post = store.posts.find((p) => p.id === postId);
    if (!post) throw new Error('Post not found.');

    post.comments.push({
      id: randomId('c'),
      userId: sessionUser.id,
      username: sessionUser.username,
      displayName: sessionUser.displayName,
      avatarUrl: sessionUser.avatarUrl,
      text: clean.slice(0, 500),
      createdAt: new Date().toISOString(),
    });
    saveStore(store.users, store.posts);
    return { post: enrich(post) };
  },

  async deleteComment(postId: string, commentId: string): Promise<{ post: Post }> {
    if (!sessionUser) throw new Error('Please sign in to continue.');
    const store = loadStore();
    const post = store.posts.find((p) => p.id === postId);
    if (!post) throw new Error('Post not found.');

    const target = post.comments.find((c) => c.id === commentId);
    if (!target) throw new Error('Comment not found.');
    if (target.userId !== sessionUser.id && post.authorId !== sessionUser.id) {
      throw new Error('You cannot delete this comment.');
    }
    post.comments = post.comments.filter((c) => c.id !== commentId);
    saveStore(store.users, store.posts);
    return { post: enrich(post) };
  },

  async deletePost(postId: string): Promise<{ deleted: boolean; id: string }> {
    if (!sessionUser) throw new Error('Please sign in to continue.');
    const store = loadStore();
    const idx = store.posts.findIndex((p) => p.id === postId);
    if (idx === -1) throw new Error('Post not found.');
    if (store.posts[idx].authorId !== sessionUser.id) {
      throw new Error('You can only delete your own posts.');
    }
    store.posts.splice(idx, 1);
    saveStore(store.users, store.posts);
    return { deleted: true, id: postId };
  },

  async seedSampleData(): Promise<{ seeded: boolean; totalPosts: number }> {
    const store = loadStore();
    const seed = buildInitialClientSeed();
    const existingEmails = new Set(store.users.map((u) => u.email.toLowerCase()));
    const existingUsernames = new Set(store.users.map((u) => u.username.toLowerCase()));
    for (const u of seed.users) {
      if (!existingEmails.has(u.email.toLowerCase()) && !existingUsernames.has(u.username.toLowerCase())) {
        store.users.push(u);
      }
    }
    const existingPostKeys = new Set(
      store.posts.map((p) => `${p.username.toLowerCase()}::${p.content.trim()}`)
    );
    let added = 0;
    for (const p of seed.posts) {
      const key = `${p.username.toLowerCase()}::${p.content.trim()}`;
      if (!existingPostKeys.has(key)) {
        store.posts.push(p);
        existingPostKeys.add(key);
        added += 1;
      }
    }
    if (added > 0) {
      saveStore(store.users, store.posts);
    }
    return { seeded: added > 0, totalPosts: store.posts.length };
  },
};
