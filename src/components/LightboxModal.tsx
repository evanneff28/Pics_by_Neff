import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, Trash2, X } from 'lucide-react';
import { PhotoFrame } from '../types/portfolio';
import { PhotoImage } from './PhotoImage';

export interface LightboxEntry extends PhotoFrame {
  contextLabel: string;
}

interface LightboxModalProps {
  items: LightboxEntry[];
  activeIndex: number;
  onClose: () => void;
  onNavigate: (delta: number) => void;
  onDelete?: (id: string) => void;
}

export function LightboxModal({
  items,
  activeIndex,
  onClose,
  onNavigate,
  onDelete,
}: LightboxModalProps) {
  const item = items[activeIndex];

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && items.length > 1) onNavigate(1);
      if (e.key === 'ArrowLeft' && items.length > 1) onNavigate(-1);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [items.length, onClose, onNavigate]);

  if (!item) return null;

  const hasCaption = Boolean(item.caption && item.caption.trim());
  const metaParts = [item.location, item.date].filter((p) => p && p.trim());

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Photo viewer"
      className="animate-backdrop-in fixed inset-0 z-50 flex flex-col bg-[#050506]/95 backdrop-blur-md"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 sm:px-8">
        <div className="min-w-0 pr-4">
          <p className="truncate text-sm font-medium text-[#E4E4E7]">{item.contextLabel}</p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {items.length > 1 && (
            <span className="font-mono text-xs text-[#A1A1AA] tabular-nums">
              {String(activeIndex + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
            </span>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(item.id)}
              aria-label="Delete photo"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-white/10 text-[#A1A1AA] transition-colors hover:border-red-500/40 hover:text-red-400 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo viewer"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-white/15 bg-white/5 text-[#F4F4F5] transition-colors hover:bg-white/15 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Main Stage — Original uncropped photo */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden p-4 sm:p-8">
        {items.length > 1 && (
          <button
            type="button"
            onClick={() => onNavigate(-1)}
            aria-label="Previous photo"
            className="absolute left-3 sm:left-6 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-[#09090B]/80 text-[#F4F4F5] transition-colors hover:bg-[#18181B] cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}

        <div className="flex h-full max-h-[78vh] w-full max-w-6xl items-center justify-center">
          <PhotoImage
            src={item.imageUrl}
            alt={item.contextLabel}
            monochrome={item.monochrome}
            loading="eager"
            fit="contain"
            className="rounded-md"
          />
        </div>

        {items.length > 1 && (
          <button
            type="button"
            onClick={() => onNavigate(1)}
            aria-label="Next photo"
            className="absolute right-3 sm:right-6 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-[#09090B]/80 text-[#F4F4F5] transition-colors hover:bg-[#18181B] cursor-pointer"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Optional Footer (only if user added a caption or location/date) */}
      {(hasCaption || metaParts.length > 0) && (
        <div className="border-t border-white/10 bg-[#09090B] px-5 py-3.5 sm:px-8">
          <div className="mx-auto flex max-w-5xl flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
            {hasCaption && (
              <p className="min-w-0 flex-1 text-sm text-[#D4D4D8] [text-wrap:balance]">
                {item.caption}
              </p>
            )}
            {metaParts.length > 0 && (
              <p className="text-xs text-[#A1A1AA] shrink-0 sm:ml-auto">
                {metaParts.join(' · ')}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
