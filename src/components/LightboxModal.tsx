import { useEffect } from 'react';
import { X } from 'lucide-react';

interface LightboxModalProps {
  src: string;
  alt: string;
  onClose: () => void;
}

export function LightboxModal({ src, alt, onClose }: LightboxModalProps) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className="lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Image preview"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <button
        type="button"
        className="lightbox-close"
        aria-label="Close image preview"
        onClick={onClose}
      >
        <X size={20} />
      </button>
      <img src={src} alt={alt} className="lightbox-image" referrerPolicy="no-referrer" />
    </div>
  );
}
