/**
 * Shared domain types for the backend.
 * The database strictly uses two collections: "users" and "posts".
 */

export interface StoredUser {
  id: string;
  username: string;
  displayName: string;
  email: string;
  passwordHash: string;
  avatarUrl: string;
  bio: string;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  username: string;
  displayName: string;
  email: string;
  avatarUrl: string;
  bio: string;
  createdAt: string;
}

export interface PostLike {
  userId: string;
  username: string;
}

export interface PostComment {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  text: string;
  createdAt: string;
}

export interface StoredPost {
  id: string;
  authorId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  content: string;
  imageUrl: string;
  likes: PostLike[];
  comments: PostComment[];
  createdAt: string;
}

export interface PostResponse extends StoredPost {
  likesCount: number;
  commentsCount: number;
  likedByMe: boolean;
}

export interface ContributorSummary {
  username: string;
  displayName: string;
  avatarUrl: string;
  postsCount: number;
  likesReceived: number;
}

export interface CommunityStats {
  totalPosts: number;
  totalMembers: number;
  totalLikes: number;
  totalComments: number;
  contributors: ContributorSummary[];
}

export type FeedFilter = 'latest' | 'popular' | 'media' | 'mine';

export interface PostQueryParams {
  page: number;
  limit: number;
  filter: FeedFilter;
  search: string;
  author: string;
  currentUserId?: string;
}

export interface PaginatedPosts {
  posts: PostResponse[];
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
}
