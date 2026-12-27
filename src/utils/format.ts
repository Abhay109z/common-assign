import type { PostLike } from '../types/social.ts';

/**
 * Formats an ISO timestamp into a compact, readable relative time string.
 */
export function formatRelativeTime(isoDate: string): string {
  const timestamp = new Date(isoDate).getTime();
  if (!Number.isFinite(timestamp)) return '';

  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSeconds < 45) return 'just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  return new Date(timestamp).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Builds a concise inline summary naming people who liked a post.
 */
export function formatLikedBySummary(likes: PostLike[]): string {
  if (likes.length === 0) return '';
  if (likes.length === 1) return `Liked by ${likes[0].username}`;
  if (likes.length === 2) return `Liked by ${likes[0].username} and ${likes[1].username}`;
  const remaining = likes.length - 2;
  return `Liked by ${likes[0].username}, ${likes[1].username} +${remaining}`;
}

export function getInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return '?';
  const parts = cleaned.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

// Restrained muted charcoal-slate hues for monogram avatars (no garish neon).
const AVATAR_SWATCHES = ['#243044', '#2a2f3d', '#22333b', '#332e38', '#2a332d', '#362e29'];

export function getAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_SWATCHES[Math.abs(hash) % AVATAR_SWATCHES.length];
}
