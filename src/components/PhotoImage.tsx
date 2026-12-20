import { useState } from 'react';
import { Camera } from 'lucide-react';

interface PhotoImageProps {
  src: string;
  alt: string;
  title?: string;
  focalPosition?: string;
  monochrome?: boolean;
  fit?: 'natural' | 'contain' | 'cover';
  className?: string;
  loading?: 'eager' | 'lazy';
}

export function PhotoImage({
  src,
  alt,
  focalPosition = 'center center',
  monochrome = false,
  fit = 'natural',
  className = '',
  loading = 'lazy',
}: PhotoImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex min-h-[180px] w-full items-center justify-center bg-[#111114] p-6 text-[#A1A1AA] ${className}`}
      >
        <Camera className="h-7 w-7 opacity-50" aria-hidden="true" />
      </div>
    );
  }

  const filterClass = monochrome ? 'grayscale contrast-105' : '';
  const sizingClass =
    fit === 'natural'
      ? 'block h-auto w-full'
      : fit === 'contain'
        ? 'block max-h-full max-w-full h-auto w-auto object-contain'
        : 'block h-full w-full object-cover';

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      style={fit === 'cover' ? { objectPosition: focalPosition } : undefined}
      className={`${sizingClass} transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${filterClass} ${className}`}
    />
  );
}
