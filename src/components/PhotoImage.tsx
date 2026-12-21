import { useState } from 'react';
import { Camera } from 'lucide-react';
import { PhotoWatermark } from './PhotoWatermark';

interface PhotoImageProps {
  src: string;
  alt: string;
  title?: string;
  focalPosition?: string;
  monochrome?: boolean;
  fit?: 'natural' | 'contain' | 'cover';
  className?: string;
  loading?: 'eager' | 'lazy';
  watermark?: boolean;
}

export function PhotoImage({
  src,
  alt,
  focalPosition = 'center center',
  monochrome = false,
  fit = 'natural',
  className = '',
  loading = 'lazy',
  watermark = false,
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

  const img = (
    <img
      src={src}
      alt={alt}
      loading={loading}
      draggable={false}
      referrerPolicy="no-referrer"
      onContextMenu={(e) => e.preventDefault()}
      onError={() => setFailed(true)}
      style={fit === 'cover' ? { objectPosition: focalPosition } : undefined}
      className={`${sizingClass} select-none transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${filterClass} ${className}`}
    />
  );

  if (!watermark) {
    return img;
  }

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className={`relative overflow-hidden select-none ${
        fit === 'natural' ? 'block w-full' : 'inline-block max-h-full max-w-full'
      }`}
    >
      {img}
      <PhotoWatermark subtle={fit === 'natural'} />
    </div>
  );
}
