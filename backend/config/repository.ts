import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import { UserModel, type UserDocument } from '../models/User.ts';
import { PostModel, type PostDocument } from '../models/Post.ts';
import type {
  CommunityStats,
  ContributorSummary,
  PaginatedPosts,
  PostComment,
  PostQueryParams,
  PostResponse,
  PublicUser,
  StoredPost,
  StoredUser,
} from '../types.ts';
import { buildSeedData } from '../utils/seedData.ts';

const DEFAULT_DATA_DIR = path.resolve(
  path.basename(process.cwd()) === 'backend'
    ? process.cwd()
    : path.join(process.cwd(), 'backend'),
  'data'
);
let activeDataDir = DEFAULT_DATA_DIR;
let USERS_FILE = path.join(activeDataDir, 'users.json');
let POSTS_FILE = path.join(activeDataDir, 'posts.json');

let mode: 'mongo' | 'file' = 'file';
let initialized = false;

export function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    email: user.email,
    avatarUrl: user.avatarUrl,
    bio: user.bio,
    createdAt: user.createdAt,
  };
}

function mapMongoUser(doc: UserDocument): StoredUser {
  return {
    id: doc._id.toString(),
    username: doc.username,
    displayName: doc.displayName,
    email: doc.email,
    passwordHash: doc.passwordHash,
    avatarUrl: doc.avatarUrl || '',
    bio: doc.bio || '',
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt),
  };
}

function mapMongoPost(doc: PostDocument): StoredPost {
  return {
    id: doc._id.toString(),
    authorId: doc.authorId,
    username: doc.username,
    displayName: doc.displayName,
    avatarUrl: doc.avatarUrl || '',
    content: doc.content || '',
    imageUrl: doc.imageUrl || '',
    likes: (doc.likes || []).map((l) => ({ userId: l.userId, username: l.username })),
    comments: (doc.comments || []).map((c) => ({
      id: c._id.toString(),
      userId: c.userId,
      username: c.username,
      displayName: c.displayName,
      avatarUrl: c.avatarUrl || '',
      text: c.text,
      createdAt: c.createdAt instanceof Date ? c.createdAt.toISOString() : String(c.createdAt),
    })),
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt),
  };
}

function enrichPost(post: StoredPost, currentUserId?: string): PostResponse {
  return {
    ...post,
    likesCount: post.likes.length,
    commentsCount: post.comments.length,
    likedByMe: currentUserId ? post.likes.some((l) => l.userId === currentUserId) : false,
  };
}

function shouldSeedFileStore(): boolean {
  if (!fs.existsSync(USERS_FILE) || !fs.existsSync(POSTS_FILE)) {
    return true;
  }
  try {
    const users = JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
    const posts = JSON.parse(fs.readFileSync(POSTS_FILE, 'utf8'));
    if (!Array.isArray(users) || !Array.isArray(posts)) return true;
    return users.length === 0 && posts.length === 0;
  } catch {
    return true;
  }
}

function writeSeedFiles(): void {
  const seed = buildSeedData();
  fs.writeFileSync(USERS_FILE, JSON.stringify(seed.users, null, 2), 'utf8');
  fs.writeFileSync(POSTS_FILE, JSON.stringify(seed.posts, null, 2), 'utf8');
}

function ensureFileStore(): void {
  try {
    if (!fs.existsSync(activeDataDir)) {
      fs.mkdirSync(activeDataDir, { recursive: true });
    }
    if (shouldSeedFileStore()) {
      writeSeedFiles();
    }
  } catch {
    activeDataDir = path.join(os.tmpdir(), 'commons-data');
    USERS_FILE = path.join(activeDataDir, 'users.json');
    POSTS_FILE = path.join(activeDataDir, 'posts.json');
    if (!fs.existsSync(activeDataDir)) {
      fs.mkdirSync(activeDataDir, { recursive: true });
    }
    if (shouldSeedFileStore()) {
      writeSeedFiles();
    }
  }
}

function readJson<T>(filePath: string): T[] {
  ensureFileStore();
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeJson<T>(filePath: string, data: T[]): void {
  ensureFileStore();
  const tempPath = `${filePath}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempPath, filePath);
}

/**
 * Connects to MongoDB Atlas when MONGODB_URI is provided.
 * Falls back cleanly to a two-collection JSON store for local preview environments.
 */
export async function initDatabase(): Promise<'mongo' | 'file'> {
  if (initialized) return mode;

  const rawUri = (process.env.MONGODB_URI || '')
    .trim()
    .replace(/^MONGODB_URI\s*=\s*/i, '')
    .replace(/^['"]|['"]$/g, '')
    .trim();
  const hasValidScheme = /^mongodb(\+srv)?:\/\/.+/.test(rawUri);
  const hasPlaceholder = /<(username|password|cluster)>/i.test(rawUri);

  if (rawUri && !hasValidScheme) {
    console.log(
      'MONGODB_URI is missing the mongodb:// or mongodb+srv:// scheme; using local two-collection file store.'
    );
  } else if (rawUri && hasPlaceholder) {
    console.log(
      'MONGODB_URI contains template placeholders; using local two-collection file store.'
    );
  } else if (rawUri && hasValidScheme) {
    try {
      await mongoose.connect(rawUri, {
        serverSelectionTimeoutMS: 5000,
      });
      mode = 'mongo';
      console.log('Connected to MongoDB (collections: users, posts)');

      // Seed sample members and posts whenever the posts collection is empty.
      try {
        const existingPosts = await PostModel.estimatedDocumentCount();
        if (existingPosts === 0) {
          const seeded = await seedMongoDatabase();
          console.log(`Seeded MongoDB with ${seeded.addedUsers} users and ${seeded.addedPosts} posts`);
        }
      } catch (seedErr) {
        const seedMsg = seedErr instanceof Error ? seedErr.message : 'seed error';
        console.log(`MongoDB seed skipped (${seedMsg}).`);
      }
      initialized = true;
      return mode;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'connection error';
      console.log(`MongoDB unavailable (${msg}); using local two-collection file store.`);
    }
  }

  ensureFileStore();
  mode = 'file';
  initialized = true;
  return mode;
}

async function seedMongoDatabase(): Promise<{ addedUsers: number; addedPosts: number }> {
  const seed = buildSeedData();
  const idMap = new Map<string, string>();
  let addedUsers = 0;

  for (const u of seed.users) {
    try {
      const existing = await UserModel.findOne({
        $or: [{ email: u.email.toLowerCase() }, { username: u.username.toLowerCase() }],
      }).exec();
      if (existing) {
        idMap.set(u.id, existing._id.toString());
        continue;
      }
      const created = await UserModel.create({
        username: u.username,
        displayName: u.displayName,
        email: u.email,
        passwordHash: u.passwordHash,
        avatarUrl: u.avatarUrl,
        bio: u.bio,
        createdAt: new Date(u.createdAt),
      });
      idMap.set(u.id, created._id.toString());
      addedUsers += 1;
    } catch {
      const fallback = await UserModel.findOne({
        $or: [{ email: u.email.toLowerCase() }, { username: u.username.toLowerCase() }],
      }).exec();
      if (fallback) {
        idMap.set(u.id, fallback._id.toString());
      }
    }
  }

  let addedPosts = 0;
  for (const p of seed.posts) {
    try {
      await PostModel.create({
        authorId: idMap.get(p.authorId) || p.authorId,
        username: p.username,
        displayName: p.displayName,
        avatarUrl: p.avatarUrl,
        content: p.content,
        imageUrl: p.imageUrl,
        likes: p.likes.map((l) => ({
          userId: idMap.get(l.userId) || l.userId,
          username: l.username,
        })),
        comments: p.comments.map((c) => ({
          userId: idMap.get(c.userId) || c.userId,
          username: c.username,
          displayName: c.displayName,
          avatarUrl: c.avatarUrl,
          text: c.text,
          createdAt: new Date(c.createdAt),
        })),
        createdAt: new Date(p.createdAt),
      });
      addedPosts += 1;
    } catch {
      // Skip individual bad/duplicate seed post so remaining sample posts still load.
    }
  }

  return { addedUsers, addedPosts };
}

export const db = {
  async findUserByEmail(email: string): Promise<StoredUser | null> {
    const normalized = email.trim().toLowerCase();
    if (mode === 'mongo') {
      const doc = await UserModel.findOne({ email: normalized }).exec();
      return doc ? mapMongoUser(doc) : null;
    }
    const users = readJson<StoredUser>(USERS_FILE);
    return users.find((u) => u.email.toLowerCase() === normalized) || null;
  },

  async findUserByUsername(username: string): Promise<StoredUser | null> {
    const normalized = username.trim().toLowerCase();
    if (mode === 'mongo') {
      const doc = await UserModel.findOne({ username: normalized }).exec();
      return doc ? mapMongoUser(doc) : null;
    }
    const users = readJson<StoredUser>(USERS_FILE);
    return users.find((u) => u.username.toLowerCase() === normalized) || null;
  },

  async findUserById(id: string): Promise<StoredUser | null> {
    if (mode === 'mongo') {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await UserModel.findById(id).exec();
      return doc ? mapMongoUser(doc) : null;
    }
    const users = readJson<StoredUser>(USERS_FILE);
    return users.find((u) => u.id === id) || null;
  },

  async createUser(input: {
    username: string;
    displayName: string;
    email: string;
    passwordHash: string;
    bio?: string;
  }): Promise<StoredUser> {
    if (mode === 'mongo') {
      const created = await UserModel.create({
        username: input.username.trim().toLowerCase(),
        displayName: input.displayName.trim(),
        email: input.email.trim().toLowerCase(),
        passwordHash: input.passwordHash,
        avatarUrl: '',
        bio: (input.bio || '').trim(),
        createdAt: new Date(),
      });
      return mapMongoUser(created);
    }
    const users = readJson<StoredUser>(USERS_FILE);
    const created: StoredUser = {
      id: `u_${crypto.randomUUID()}`,
      username: input.username.trim().toLowerCase(),
      displayName: input.displayName.trim(),
      email: input.email.trim().toLowerCase(),
      passwordHash: input.passwordHash,
      avatarUrl: '',
      bio: (input.bio || '').trim(),
      createdAt: new Date().toISOString(),
    };
    users.push(created);
    writeJson(USERS_FILE, users);
    return created;
  },

  async listPosts(params: PostQueryParams): Promise<PaginatedPosts> {
    const page = Math.max(1, Math.floor(params.page || 1));
    const limit = Math.min(20, Math.max(1, Math.floor(params.limit || 5)));
    const search = params.search.trim().toLowerCase();
    const author = params.author.trim().toLowerCase();

    let allPosts: StoredPost[];
    if (mode === 'mongo') {
      const docs = await PostModel.find({}).sort({ createdAt: -1 }).exec();
      allPosts = docs.map(mapMongoPost);
    } else {
      allPosts = readJson<StoredPost>(POSTS_FILE);
    }

    let filtered = allPosts;

    if (params.filter === 'media') {
      filtered = filtered.filter((p) => Boolean(p.imageUrl && p.imageUrl.trim().length > 0));
    } else if (params.filter === 'mine') {
      if (params.currentUserId) {
        filtered = filtered.filter((p) => p.authorId === params.currentUserId);
      } else {
        filtered = [];
      }
    }

    if (author) {
      filtered = filtered.filter((p) => p.username.toLowerCase() === author);
    }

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

    const total = filtered.length;
    const offset = (page - 1) * limit;
    const slice = filtered.slice(offset, offset + limit);

    return {
      posts: slice.map((p) => enrichPost(p, params.currentUserId)),
      page,
      limit,
      total,
      hasMore: offset + slice.length < total,
    };
  },

  async createPost(input: {
    user: StoredUser;
    content: string;
    imageUrl: string;
  }): Promise<PostResponse> {
    if (mode === 'mongo') {
      const created = await PostModel.create({
        authorId: input.user.id,
        username: input.user.username,
        displayName: input.user.displayName,
        avatarUrl: input.user.avatarUrl,
        content: input.content,
        imageUrl: input.imageUrl,
        likes: [],
        comments: [],
        createdAt: new Date(),
      });
      return enrichPost(mapMongoPost(created), input.user.id);
    }

    const posts = readJson<StoredPost>(POSTS_FILE);
    const created: StoredPost = {
      id: `p_${crypto.randomUUID()}`,
      authorId: input.user.id,
      username: input.user.username,
      displayName: input.user.displayName,
      avatarUrl: input.user.avatarUrl,
      content: input.content,
      imageUrl: input.imageUrl,
      likes: [],
      comments: [],
      createdAt: new Date().toISOString(),
    };
    posts.unshift(created);
    writeJson(POSTS_FILE, posts);
    return enrichPost(created, input.user.id);
  },

  async getPostById(postId: string): Promise<StoredPost | null> {
    if (mode === 'mongo') {
      if (!mongoose.isValidObjectId(postId)) return null;
      const doc = await PostModel.findById(postId).exec();
      return doc ? mapMongoPost(doc) : null;
    }
    const posts = readJson<StoredPost>(POSTS_FILE);
    return posts.find((p) => p.id === postId) || null;
  },

  async toggleLike(postId: string, user: StoredUser): Promise<PostResponse | null> {
    if (mode === 'mongo') {
      if (!mongoose.isValidObjectId(postId)) return null;
      const doc = await PostModel.findById(postId).exec();
      if (!doc) return null;
      const idx = doc.likes.findIndex((l) => l.userId === user.id);
      if (idx >= 0) {
        doc.likes.splice(idx, 1);
      } else {
        doc.likes.push({ userId: user.id, username: user.username });
      }
      await doc.save();
      return enrichPost(mapMongoPost(doc), user.id);
    }

    const posts = readJson<StoredPost>(POSTS_FILE);
    const post = posts.find((p) => p.id === postId);
    if (!post) return null;
    const idx = post.likes.findIndex((l) => l.userId === user.id);
    if (idx >= 0) {
      post.likes.splice(idx, 1);
    } else {
      post.likes.push({ userId: user.id, username: user.username });
    }
    writeJson(POSTS_FILE, posts);
    return enrichPost(post, user.id);
  },

  async addComment(
    postId: string,
    user: StoredUser,
    text: string
  ): Promise<PostResponse | null> {
    if (mode === 'mongo') {
      if (!mongoose.isValidObjectId(postId)) return null;
      const doc = await PostModel.findById(postId).exec();
      if (!doc) return null;
      doc.comments.push({
        _id: new mongoose.Types.ObjectId(),
        userId: user.id,
        username: user.username,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        text,
        createdAt: new Date(),
      });
      await doc.save();
      return enrichPost(mapMongoPost(doc), user.id);
    }

    const posts = readJson<StoredPost>(POSTS_FILE);
    const post = posts.find((p) => p.id === postId);
    if (!post) return null;
    const comment: PostComment = {
      id: `c_${crypto.randomUUID()}`,
      userId: user.id,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      text,
      createdAt: new Date().toISOString(),
    };
    post.comments.push(comment);
    writeJson(POSTS_FILE, posts);
    return enrichPost(post, user.id);
  },

  async deleteComment(
    postId: string,
    commentId: string,
    requestingUserId: string
  ): Promise<{ status: 'ok'; post: PostResponse } | { status: 'not_found' | 'forbidden' }> {
    if (mode === 'mongo') {
      if (!mongoose.isValidObjectId(postId)) return { status: 'not_found' };
      const doc = await PostModel.findById(postId).exec();
      if (!doc) return { status: 'not_found' };
      const target = doc.comments.find((c) => c._id.toString() === commentId);
      if (!target) return { status: 'not_found' };
      if (target.userId !== requestingUserId && doc.authorId !== requestingUserId) {
        return { status: 'forbidden' };
      }
      doc.comments = doc.comments.filter((c) => c._id.toString() !== commentId);
      await doc.save();
      return { status: 'ok', post: enrichPost(mapMongoPost(doc), requestingUserId) };
    }

    const posts = readJson<StoredPost>(POSTS_FILE);
    const post = posts.find((p) => p.id === postId);
    if (!post) return { status: 'not_found' };
    const target = post.comments.find((c) => c.id === commentId);
    if (!target) return { status: 'not_found' };
    if (target.userId !== requestingUserId && post.authorId !== requestingUserId) {
      return { status: 'forbidden' };
    }
    post.comments = post.comments.filter((c) => c.id !== commentId);
    writeJson(POSTS_FILE, posts);
    return { status: 'ok', post: enrichPost(post, requestingUserId) };
  },

  async deletePost(
    postId: string,
    requestingUserId: string
  ): Promise<'ok' | 'not_found' | 'forbidden'> {
    if (mode === 'mongo') {
      if (!mongoose.isValidObjectId(postId)) return 'not_found';
      const doc = await PostModel.findById(postId).exec();
      if (!doc) return 'not_found';
      if (doc.authorId !== requestingUserId) return 'forbidden';
      await PostModel.deleteOne({ _id: doc._id }).exec();
      return 'ok';
    }

    const posts = readJson<StoredPost>(POSTS_FILE);
    const idx = posts.findIndex((p) => p.id === postId);
    if (idx === -1) return 'not_found';
    if (posts[idx].authorId !== requestingUserId) return 'forbidden';
    posts.splice(idx, 1);
    writeJson(POSTS_FILE, posts);
    return 'ok';
  },

  async getStats(): Promise<CommunityStats> {
    let users: StoredUser[];
    let posts: StoredPost[];
    if (mode === 'mongo') {
      const [uDocs, pDocs] = await Promise.all([
        UserModel.find({}).exec(),
        PostModel.find({}).exec(),
      ]);
      users = uDocs.map(mapMongoUser);
      posts = pDocs.map(mapMongoPost);
    } else {
      users = readJson<StoredUser>(USERS_FILE);
      posts = readJson<StoredPost>(POSTS_FILE);
    }

    let totalLikes = 0;
    let totalComments = 0;
    const contributorMap = new Map<string, ContributorSummary>();

    for (const p of posts) {
      totalLikes += p.likes.length;
      totalComments += p.comments.length;
      const existing = contributorMap.get(p.username);
      if (existing) {
        existing.postsCount += 1;
        existing.likesReceived += p.likes.length;
      } else {
        contributorMap.set(p.username, {
          username: p.username,
          displayName: p.displayName,
          avatarUrl: p.avatarUrl,
          postsCount: 1,
          likesReceived: p.likes.length,
        });
      }
    }

    const contributors = Array.from(contributorMap.values())
      .sort((a, b) => {
        if (b.likesReceived !== a.likesReceived) return b.likesReceived - a.likesReceived;
        return b.postsCount - a.postsCount;
      })
      .slice(0, 5);

    return {
      totalPosts: posts.length,
      totalMembers: users.length,
      totalLikes,
      totalComments,
      contributors,
    };
  },

  async seedSampleData(): Promise<{ seeded: boolean; totalPosts: number }> {
    const seed = buildSeedData();

    if (mode === 'mongo') {
      const existingUsers = await UserModel.find({}).exec();
      const idMap = new Map<string, string>();
      const byEmail = new Map<string, string>();
      const byUsername = new Map<string, string>();
      for (const u of existingUsers) {
        byEmail.set(u.email.toLowerCase(), u._id.toString());
        byUsername.set(u.username.toLowerCase(), u._id.toString());
      }
      for (const u of seed.users) {
        const hit = byEmail.get(u.email.toLowerCase()) || byUsername.get(u.username.toLowerCase());
        if (hit) {
          idMap.set(u.id, hit);
          continue;
        }
        const created = await UserModel.create({
          username: u.username,
          displayName: u.displayName,
          email: u.email,
          passwordHash: u.passwordHash,
          avatarUrl: u.avatarUrl,
          bio: u.bio,
          createdAt: new Date(u.createdAt),
        });
        idMap.set(u.id, created._id.toString());
      }

      const existingPosts = await PostModel.find({}, { username: 1, content: 1 }).exec();
      const existingKeys = new Set(
        existingPosts.map((p) => `${p.username.toLowerCase()}::${(p.content || '').trim()}`)
      );
      let addedPosts = 0;
      for (const p of seed.posts) {
        const key = `${p.username.toLowerCase()}::${p.content.trim()}`;
        if (existingKeys.has(key)) continue;
        await PostModel.create({
          authorId: idMap.get(p.authorId) || p.authorId,
          username: p.username,
          displayName: p.displayName,
          avatarUrl: p.avatarUrl,
          content: p.content,
          imageUrl: p.imageUrl,
          likes: p.likes.map((l) => ({
            userId: idMap.get(l.userId) || l.userId,
            username: l.username,
          })),
          comments: p.comments.map((c) => ({
            userId: idMap.get(c.userId) || c.userId,
            username: c.username,
            displayName: c.displayName,
            avatarUrl: c.avatarUrl,
            text: c.text,
            createdAt: new Date(c.createdAt),
          })),
          createdAt: new Date(p.createdAt),
        });
        existingKeys.add(key);
        addedPosts += 1;
      }
      const totalPosts = await PostModel.estimatedDocumentCount();
      return { seeded: addedPosts > 0, totalPosts };
    }

    const users = readJson<StoredUser>(USERS_FILE);
    const posts = readJson<StoredPost>(POSTS_FILE);
    const existingEmails = new Set(users.map((u) => u.email.toLowerCase()));
    const existingUsernames = new Set(users.map((u) => u.username.toLowerCase()));
    for (const u of seed.users) {
      if (!existingEmails.has(u.email.toLowerCase()) && !existingUsernames.has(u.username.toLowerCase())) {
        users.push(u);
      }
    }
    const existingKeys = new Set(
      posts.map((p) => `${p.username.toLowerCase()}::${p.content.trim()}`)
    );
    let addedPosts = 0;
    for (const p of seed.posts) {
      const key = `${p.username.toLowerCase()}::${p.content.trim()}`;
      if (!existingKeys.has(key)) {
        posts.push(p);
        existingKeys.add(key);
        addedPosts += 1;
      }
    }
    if (addedPosts > 0) {
      writeJson(USERS_FILE, users);
      writeJson(POSTS_FILE, posts);
    }
    return { seeded: addedPosts > 0, totalPosts: posts.length };
  },
};
