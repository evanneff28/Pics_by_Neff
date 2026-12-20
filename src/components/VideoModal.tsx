import { useEffect } from 'react';
import { ExternalLink, Film, Trash2, X } from 'lucide-react';
import { VideoItem } from '../types/portfolio';
import { extractYouTubeEmbedUrl } from '../utils/portfolio';

interface VideoModalProps {
  video: VideoItem;
  onClose: () => void;
  onDelete?: (id: string) => void;
}

export function VideoModal({ video, onClose, onDelete }: VideoModalProps) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  const embedUrl = video.videoUrl ? extractYouTubeEmbedUrl(video.videoUrl) : null;
  const isDirectVideo =
    video.videoUrl && /\.(mp4|webm|ogg)(\?.*)?$/i.test(video.videoUrl.trim());

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Video preview: ${video.title}`}
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-[#050506]/90 p-4 backdrop-blur-md"
    >
      <div className="animate-modal-in w-full max-w-3xl overflow-hidden rounded-xl border border-white/10 bg-[#111114] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="min-w-0 pr-4">
            <p className="text-xs text-[#A1A1AA]">
              Video <span aria-hidden="true">·</span> {video.category}{' '}
              <span aria-hidden="true">·</span> {video.date}
            </p>
            <h2 className="truncate text-lg font-semibold text-[#F4F4F5]">{video.title}</h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(video.id)}
                aria-label={`Delete video ${video.title}`}
                className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-white/10 text-[#A1A1AA] transition-colors hover:border-red-500/40 hover:text-red-400 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close video preview"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-white/15 bg-white/5 text-[#F4F4F5] transition-colors hover:bg-white/15 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="aspect-video w-full bg-[#09090B]">
          {embedUrl ? (
            <iframe
              src={embedUrl}
              title={video.title}
              className="h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : isDirectVideo && video.videoUrl ? (
            <video src={video.videoUrl} controls playsInline className="h-full w-full object-contain" />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-gradient-to-br from-[#18181B] via-[#111114] to-[#09090B] p-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#3B82F6]/30 bg-[#3B82F6]/10 text-[#60A5FA]">
                <Film className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="max-w-md space-y-2">
                <p className="font-mono text-xs text-[#A1A1AA] tabular-nums">
                  {video.aspectLabel} <span aria-hidden="true">·</span> {video.duration}
                </p>
                <p className="text-sm leading-relaxed text-[#D4D4D8]">{video.note}</p>
                <p className="pt-1 text-xs text-[#71717A]">
                  Full video playback will appear here once a link is added to this video.
                </p>
              </div>
              {video.videoUrl && (
                <a
                  href={video.videoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-md border border-white/15 px-4 py-2 text-xs font-medium text-[#F4F4F5] hover:bg-white/10"
                >
                  Open Link <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-white/10 px-6 py-4 text-xs text-[#A1A1AA]">
          <p className="truncate">
            {embedUrl || isDirectVideo ? video.note : `${video.category} · ${video.date}`}
          </p>
          <span className="font-mono tabular-nums shrink-0">{video.duration}</span>
        </div>
      </div>
    </div>
  );
}
