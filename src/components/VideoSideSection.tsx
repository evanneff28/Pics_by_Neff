import { ArrowLeft, Play, Plus } from 'lucide-react';
import { VideoItem } from '../types/portfolio';
import { Reveal } from './Reveal';

interface VideoSideSectionProps {
  videos: VideoItem[];
  onPlayVideo: (video: VideoItem) => void;
  onAddVideo?: () => void;
  standalone?: boolean;
  onBackToPortfolio?: () => void;
}

const TONE_GRADIENTS: Record<VideoItem['frameTone'], string> = {
  amber: 'from-[#162238] via-[#12151C] to-[#0D0D10]',
  slate: 'from-[#182230] via-[#121419] to-[#0D0D10]',
  emerald: 'from-[#132226] via-[#121417] to-[#0D0D10]',
  neutral: 'from-[#1D2028] via-[#141418] to-[#0D0D10]',
};

export function VideoSideSection({
  videos,
  onPlayVideo,
  onAddVideo,
  standalone = false,
  onBackToPortfolio,
}: VideoSideSectionProps) {
  return (
    <section
      id="video"
      aria-labelledby="video-heading"
      className={
        standalone ? 'py-12 sm:py-16' : 'border-t border-white/10 bg-[#0C0C0F] py-14 sm:py-16'
      }
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        {onBackToPortfolio && (
          <button
            type="button"
            onClick={onBackToPortfolio}
            className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#A1A1AA] transition-colors hover:text-[#60A5FA] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Portfolio
          </button>
        )}
        <Reveal>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            {standalone ? (
              <h1
                id="video-heading"
                className="text-3xl font-bold tracking-tight text-[#F4F4F5] sm:text-5xl"
              >
                Videos
              </h1>
            ) : (
              <h2
                id="video-heading"
                className="text-xl font-semibold tracking-tight text-[#E4E4E7] sm:text-2xl"
              >
                Videos
              </h2>
            )}

            {onAddVideo && (
              <button
                type="button"
                onClick={onAddVideo}
                className="inline-flex w-fit items-center gap-1.5 rounded-md border border-white/10 px-3 py-1.5 text-xs font-medium text-[#D4D4D8] transition-colors hover:border-[#3B82F6]/60 hover:text-[#F4F4F5] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Video
              </button>
            )}
          </div>
        </Reveal>

        {videos.length === 0 ? (
          <div className="animate-fade-up mt-10 flex flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#111114]/60 px-6 py-16 text-center">
            <h3 className="text-lg font-semibold text-[#F4F4F5]">No videos yet</h3>
            {onAddVideo && (
              <button
                type="button"
                onClick={onAddVideo}
                className="mt-5 inline-flex items-center gap-2 rounded-md bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#3B82F6] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Add Video
              </button>
            )}
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {videos.map((video, idx) => (
              <Reveal key={video.id} delayMs={idx * 70}>
                <button
                  type="button"
                  onClick={() => onPlayVideo(video)}
                  aria-label={`Preview video ${video.title} (${video.duration})`}
                  className="group flex h-full w-full items-stretch gap-3.5 rounded-lg border border-white/10 bg-[#111114] p-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[#3B82F6]/50 cursor-pointer"
                >
                  <div
                    className={`relative flex h-20 w-32 shrink-0 items-center justify-center overflow-hidden rounded-md bg-gradient-to-br ${TONE_GRADIENTS[video.frameTone]}`}
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/40 text-[#F4F4F5] transition-all duration-200 group-hover:scale-110 group-hover:border-[#3B82F6] group-hover:text-[#60A5FA]">
                      <Play className="ml-0.5 h-3.5 w-3.5" fill="currentColor" aria-hidden="true" />
                    </div>
                    <span className="absolute right-1.5 bottom-1 font-mono text-[10px] text-[#E4E4E7] tabular-nums">
                      {video.duration}
                    </span>
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col justify-center">
                    <h3 className="truncate text-sm font-semibold text-[#F4F4F5] transition-colors group-hover:text-[#60A5FA]">
                      {video.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#A1A1AA]">
                      {video.category} <span aria-hidden="true">·</span> {video.date}
                    </p>
                    {video.note && (
                      <p className="mt-1 line-clamp-2 text-xs leading-snug text-[#71717A]">
                        {video.note}
                      </p>
                    )}
                  </div>
                </button>
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
