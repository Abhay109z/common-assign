import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { Post } from '../types/social.ts';
import { Avatar } from './Avatar.tsx';

interface LikesModalProps {
  post: Post;
  onClose: () => void;
  onSelectUsername: (username: string) => void;
}

export function LikesModal({ post, onClose, onSelectUsername }: LikesModalProps) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="likes-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-dialog">
        <div className="modal-header">
          <h2 id="likes-modal-title" className="modal-title tabular">
            Liked by ({post.likes.length})
          </h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close likes list"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        {post.likes.length === 0 ? (
          <p className="comments-empty">No likes on this post yet.</p>
        ) : (
          <div className="likes-modal-list">
            {post.likes.map((like) => (
              <button
                key={like.userId}
                type="button"
                className="likes-modal-row"
                onClick={() => {
                  onSelectUsername(like.username);
                  onClose();
                }}
              >
                <Avatar name={like.username} size="sm" />
                <span>@{like.username}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
