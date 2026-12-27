import { useState } from 'react';
import { getAvatarColor, getInitials } from '../utils/format.ts';

interface AvatarProps {
  name: string;
  src?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function Avatar({ name, src, size = 'md' }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const sizeClass = `avatar avatar-${size}`;

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        className={sizeClass}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <span
      className={`${sizeClass} avatar-fallback`}
      style={{ backgroundColor: getAvatarColor(name) }}
      aria-label={name}
    >
      {getInitials(name)}
    </span>
  );
}
