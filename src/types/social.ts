export interface User {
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

export interface Post {
  id: string;
  authorId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  content: string;
  imageUrl: string;
  likes: PostLike[];
  comments: PostComment[];
  likesCount: number;
  commentsCount: number;
  likedByMe: boolean;
  createdAt: string;
}

export interface PaginatedPosts {
  posts: Post[];
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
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

export type AuthMode = 'login' | 'signup';
