import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Heart, ImageOff, MessageSquare, Trash2 } from 'lucide-react';
import type { Post, User } from '../types/social.ts';
import { formatLikedBySummary, formatRelativeTime } from '../utils/format.ts';
import { Avatar } from './Avatar.tsx';

interface PostCardProps {
  post: Post;
  currentUser: User | null;
  onToggleLike: (post: Post) => void;
  onAddComment: (postId: string, text: string) => Promise<void>;
  onDeleteComment: (postId: string, commentId: string) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onSelectAuthor: (username: string) => void;
  onOpenLikes: (post: Post) => void;
  onOpenImage: (url: string, alt: string) => void;
  onRequireAuth: () => void;
}

export function PostCard({
  post,
  currentUser,
  onToggleLike,
  onAddComment,
  onDeleteComment,
  onDeletePost,
  onSelectAuthor,
  onOpenLikes,
  onOpenImage,
  onRequireAuth,
}: PostCardProps) {
  const commentInputRef = useRef<HTMLInputElement | null>(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentError, setCommentError] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deletingPost, setDeletingPost] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [post.imageUrl]);

  useEffect(() => {
    if (commentsOpen && currentUser) {
      commentInputRef.current?.focus();
    }
  }, [commentsOpen, currentUser]);

  const isOwner = Boolean(currentUser && currentUser.id === post.authorId);
  const likedSummary = formatLikedBySummary(post.likes);

  const handleCommentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    const clean = commentText.trim();
    if (!clean) return;
    setCommentError('');
    setSubmittingComment(true);
    try {
      await onAddComment(post.id, clean);
      setCommentText('');
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Failed to post comment.');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleConfirmDelete = async () => {
    setDeletingPost(true);
    try {
      await onDeletePost(post.id);
    } finally {
      setDeletingPost(false);
      setConfirmingDelete(false);
    }
  };

  return (
    <article className="post-card">
      <header className="post-header">
        <button
          type="button"
          className="post-author"
          onClick={() => onSelectAuthor(post.username)}
          title={`View posts by @${post.username}`}
        >
          <Avatar name={post.displayName} src={post.avatarUrl} size="md" />
          <div className="post-author-info">
            <span className="post-author-name">{post.displayName}</span>
            <span className="post-meta">
              <span>@{post.username}</span>
              <span className="post-meta-sep" aria-hidden="true">
                ·
              </span>
              <time dateTime={post.createdAt}>{formatRelativeTime(post.createdAt)}</time>
            </span>
          </div>
        </button>

        {isOwner && (
          <div className="post-delete-wrap">
            {confirmingDelete ? (
              <>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  disabled={deletingPost}
                  onClick={handleConfirmDelete}
                >
                  {deletingPost ? 'Deleting...' : 'Delete'}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={deletingPost}
                  onClick={() => setConfirmingDelete(false)}
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                className="icon-btn is-danger"
                aria-label="Delete post"
                title="Delete post"
                onClick={() => setConfirmingDelete(true)}
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        )}
      </header>

      {post.content && <p className="post-content">{post.content}</p>}

      {post.imageUrl && !imageFailed && (
        <button
          type="button"
          className="post-media-btn"
          onClick={() => onOpenImage(post.imageUrl, `Photo posted by ${post.displayName}`)}
          aria-label="View full size image"
        >
          <img
            src={post.imageUrl}
            alt={`Shared by ${post.displayName}`}
            className="post-media-img"
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
          />
        </button>
      )}

      {post.imageUrl && imageFailed && (
        <div className="post-media-fallback">
          <ImageOff size={22} />
          <span>Image could not be loaded</span>
        </div>
      )}

      <footer className="post-footer">
        <div className="post-actions">
          <button
            type="button"
            className={`action-btn ${post.likedByMe ? 'is-liked' : ''}`}
            aria-pressed={post.likedByMe}
            onClick={() => {
              if (!currentUser) {
                onRequireAuth();
                return;
              }
              onToggleLike(post);
            }}
          >
            <Heart size={18} fill={post.likedByMe ? 'currentColor' : 'none'} />
            <span className="tabular">{post.likesCount}</span>
            <span>{post.likesCount === 1 ? 'Like' : 'Likes'}</span>
          </button>

          <button
            type="button"
            className={`action-btn ${commentsOpen ? 'is-open' : ''}`}
            aria-expanded={commentsOpen}
            onClick={() => setCommentsOpen((prev) => !prev)}
          >
            <MessageSquare size={18} />
            <span className="tabular">{post.commentsCount}</span>
            <span>{post.commentsCount === 1 ? 'Comment' : 'Comments'}</span>
          </button>
        </div>

        {likedSummary && (
          <button
            type="button"
            className="liked-summary-btn"
            onClick={() => onOpenLikes(post)}
          >
            {likedSummary}
          </button>
        )}
      </footer>

      {commentsOpen && (
        <section className="comments-section" aria-label="Comments">
          {post.comments.length === 0 ? (
            <p className="comments-empty">No comments yet. Start the conversation.</p>
          ) : (
            <div className="comment-list">
              {post.comments.map((comment) => {
                const canDeleteComment = Boolean(
                  currentUser &&
                    (currentUser.id === comment.userId || currentUser.id === post.authorId)
                );
                return (
                  <div key={comment.id} className="comment-item">
                    <Avatar name={comment.displayName} src={comment.avatarUrl} size="sm" />
                    <div className="comment-body">
                      <div className="comment-header">
                        <div className="comment-author-line">
                          <span className="comment-username">@{comment.username}</span>
                          <span className="post-meta-sep" aria-hidden="true">
                            ·
                          </span>
                          <time className="comment-time" dateTime={comment.createdAt}>
                            {formatRelativeTime(comment.createdAt)}
                          </time>
                        </div>
                        {canDeleteComment && (
                          <button
                            type="button"
                            className="comment-delete-btn"
                            onClick={() => onDeleteComment(post.id, comment.id)}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <p className="comment-text">{comment.text}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {commentError && (
            <div className="inline-error" role="alert">
              {commentError}
            </div>
          )}

          {currentUser ? (
            <form className="comment-form" onSubmit={handleCommentSubmit}>
              <input
                ref={commentInputRef}
                type="text"
                className="comment-input"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write a comment..."
                maxLength={500}
                aria-label="Write a comment"
              />
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={submittingComment || commentText.trim().length === 0}
              >
                {submittingComment ? 'Sending...' : 'Reply'}
              </button>
            </form>
          ) : (
            <p className="comment-signin-prompt">
              <button type="button" className="inline-link" onClick={onRequireAuth}>
                Sign in
              </button>
              <span>to leave a comment on this post.</span>
            </p>
          )}
        </section>
      )}
    </article>
  );
}
