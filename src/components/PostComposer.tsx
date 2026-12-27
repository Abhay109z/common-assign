import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ImagePlus, Link2, X } from 'lucide-react';
import { api } from '../services/api.ts';
import type { Post, User } from '../types/social.ts';
import { Avatar } from './Avatar.tsx';

interface PostComposerProps {
  user: User | null;
  onPostCreated: (post: Post) => void;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onDemoLogin?: () => void;
  textareaRef?: React.RefObject<HTMLTextAreaElement | null>;
}

const MAX_CONTENT_LEN = 2000;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

export function PostComposer({
  user,
  onPostCreated,
  onOpenAuth,
  onDemoLogin,
  textareaRef,
}: PostComposerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [localPreview, setLocalPreview] = useState('');
  const [showUrlField, setShowUrlField] = useState(false);
  const [urlDraft, setUrlDraft] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [error, setError] = useState('');

  if (!user) {
    return (
      <section className="composer-card" aria-label="Sign in to post">
        <div className="composer-guest">
          <div className="composer-guest-text">
            <p className="composer-guest-title">Share an update with the feed</p>
            <p className="composer-guest-desc">
              Create an account or sign in to publish posts, like, and comment.
            </p>
          </div>
          <div className="composer-guest-actions">
            {onDemoLogin && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onDemoLogin}
              >
                Try Demo
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onOpenAuth('login')}
            >
              Sign In
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onOpenAuth('signup')}
            >
              Create Account
            </button>
          </div>
        </div>
      </section>
    );
  }

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setPreviewFailed(false);
    if (!['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(file.type)) {
      setError('Please select a JPEG, PNG, GIF, or WebP image.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('Image must be smaller than 5 MB.');
      return;
    }

    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });

      const uploaded = await api.uploadImage(dataUrl);
      setImageUrl(uploaded.imageUrl);
      setLocalPreview(uploaded.imageUrl);
      setShowUrlField(false);
      setUrlDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const resolveValidUrl = (raw: string): string | null => {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return null;
      }
      return parsed.toString();
    } catch {
      return null;
    }
  };

  const applyUrlImage = () => {
    setError('');
    const trimmed = urlDraft.trim();
    if (!trimmed) {
      setShowUrlField(false);
      return;
    }
    const valid = resolveValidUrl(trimmed);
    if (!valid) {
      setError('Please enter a valid http:// or https:// image URL.');
      return;
    }
    setPreviewFailed(false);
    setImageUrl(valid);
    setLocalPreview(valid);
    setShowUrlField(false);
  };

  const clearImage = () => {
    setImageUrl('');
    setLocalPreview('');
    setUrlDraft('');
    setPreviewFailed(false);
    setError('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedContent = content.trim();
    let finalImageUrl = imageUrl;

    // Auto-attach a pasted image URL even if the user clicked Publish directly.
    if (!finalImageUrl && showUrlField && urlDraft.trim()) {
      const valid = resolveValidUrl(urlDraft.trim());
      if (!valid) {
        setError('Please enter a valid http:// or https:// image URL.');
        return;
      }
      finalImageUrl = valid;
    }

    if (!trimmedContent && !finalImageUrl) {
      setError('Write some text or attach an image before posting.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await api.createPost({ content: trimmedContent, imageUrl: finalImageUrl });
      onPostCreated(res.post);
      setContent('');
      setImageUrl('');
      setLocalPreview('');
      setUrlDraft('');
      setPreviewFailed(false);
      setShowUrlField(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish post.');
    } finally {
      setSubmitting(false);
    }
  };

  const remaining = MAX_CONTENT_LEN - content.length;
  const hasPendingUrl = showUrlField && urlDraft.trim().length > 0;
  const canPost =
    (content.trim().length > 0 || imageUrl.length > 0 || hasPendingUrl) &&
    !uploading &&
    !submitting;

  return (
    <form className="composer-card" onSubmit={handleSubmit} aria-label="Create a post">
      <div className="composer-row">
        <Avatar name={user.displayName} src={user.avatarUrl} size="md" />
        <div className="composer-body">
          <textarea
            ref={textareaRef}
            className="composer-textarea"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write a post, or just attach a photo..."
            maxLength={MAX_CONTENT_LEN}
            aria-label="Post content"
          />

          {showUrlField && (
            <div className="composer-url-row">
              <input
                type="url"
                className="composer-url-input"
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
                placeholder="Paste image URL (https://...)"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    applyUrlImage();
                  }
                }}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={applyUrlImage}
              >
                Attach
              </button>
            </div>
          )}

          {localPreview && (
            <div className="composer-preview">
              {previewFailed ? (
                <div className="post-media-fallback">
                  <span>Preview could not load. Check the image URL or upload a file.</span>
                </div>
              ) : (
                <img
                  src={localPreview}
                  alt="Post attachment preview"
                  referrerPolicy="no-referrer"
                  onError={() => setPreviewFailed(true)}
                />
              )}
              <button
                type="button"
                className="composer-preview-remove"
                aria-label="Remove attached image"
                onClick={clearImage}
              >
                <X size={16} />
              </button>
            </div>
          )}

          {error && (
            <div className="inline-error" role="alert">
              {error}
            </div>
          )}
        </div>
      </div>

      <div className="composer-actions">
        <div className="composer-tools">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp"
            className="sr-only"
            onChange={handleFileChange}
          />
          <button
            type="button"
            className="tool-btn"
            disabled={uploading || submitting}
            onClick={() => fileInputRef.current?.click()}
          >
            <ImagePlus size={17} />
            <span>{uploading ? 'Uploading...' : 'Upload Photo'}</span>
          </button>
          <button
            type="button"
            className="tool-btn"
            disabled={uploading || submitting}
            onClick={() => {
              setError('');
              setShowUrlField((prev) => !prev);
            }}
          >
            <Link2 size={17} />
            <span>Image URL</span>
          </button>
        </div>

        <div className="composer-submit-group">
          {content.length > 0 && (
            <span className={`char-counter ${remaining < 120 ? 'is-warn' : ''}`}>
              {remaining}
            </span>
          )}
          <button type="submit" className="btn btn-primary btn-sm" disabled={!canPost}>
            {submitting ? 'Posting...' : 'Publish Post'}
          </button>
        </div>
      </div>
    </form>
  );
}
