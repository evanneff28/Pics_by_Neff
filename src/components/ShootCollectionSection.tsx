import { useMemo } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { PhotoFrame } from '../types/portfolio';
import { shuffleArray } from '../utils/portfolio';
import { PhotoImage } from './PhotoImage';
import { Reveal } from './Reveal';
import { StaggeredPhotoGrid } from './StaggeredPhotoGrid';

export interface ShootSummary {
  id: string;
  title: string;
  subtitle: string;
  location: string;
  date: string;
  summary: string;
  coverImage: string;
  coverAlt: string;
  frames: PhotoFrame[];
}

interface ShootCollectionSectionProps {
  id: string;
  heading: string;
  addLabel: string;
  addFrameLabel: string;
  shoots: ShootSummary[];
  activeShootId: string | null;
  onSelectShoot: (id: string | null) => void;
  onOpenFrame: (shoot: ShootSummary, index: number) => void;
  onAddShoot?: (existingTitle?: string) => void;
  standalone?: boolean;
  onBackToPortfolio?: () => void;
}

export function ShootCollectionSection({
  id,
  heading,
  addLabel,
  addFrameLabel,
  shoots,
  activeShootId,
  onSelectShoot,
  onOpenFrame,
  onAddShoot,
  standalone = false,
  onBackToPortfolio,
}: ShootCollectionSectionProps) {
  const shootsSignature = shoots
    .map((s) => `${s.id}:${s.frames.map((f) => f.id).join(',')}`)
    .join('|');

  const shuffledShoots = useMemo<ShootSummary[]>(
    () =>
      shoots.map((shoot) => ({
        ...shoot,
        frames: shuffleArray(shoot.frames),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shootsSignature]
  );

  const activeShoot = activeShootId
    ? shuffledShoots.find((s) => s.id === activeShootId)
    : undefined;

  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className={standalone ? 'py-12 sm:py-16' : 'border-t border-white/10 py-20 sm:py-24'}
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        {onBackToPortfolio && !activeShoot && (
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
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-xl">
              {standalone ? (
                <h1
                  id={`${id}-heading`}
                  className="text-3xl font-bold tracking-tight text-[#F4F4F5] sm:text-5xl [text-wrap:balance]"
                >
                  {activeShoot ? activeShoot.title : heading}
                </h1>
              ) : (
                <h2
                  id={`${id}-heading`}
                  className="text-3xl font-bold tracking-tight text-[#F4F4F5] sm:text-4xl [text-wrap:balance]"
                >
                  {activeShoot ? activeShoot.title : heading}
                </h2>
              )}
            </div>

            {onAddShoot && (
              <button
                type="button"
                onClick={() => onAddShoot(activeShoot ? activeShoot.title : '')}
                className="inline-flex w-fit items-center gap-2 rounded-md border border-white/15 px-4 py-2 text-sm font-medium text-[#E4E4E7] transition-all duration-200 hover:border-[#3B82F6] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-4 w-4 text-[#60A5FA]" />
                {activeShoot ? addFrameLabel : addLabel}
              </button>
            )}
          </div>
        </Reveal>

        {activeShoot ? (
          <div key={activeShoot.id} className="animate-fade-up mt-10">
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
              <button
                type="button"
                onClick={() => onSelectShoot(null)}
                className="inline-flex items-center gap-2 text-sm font-medium text-[#E4E4E7] transition-colors hover:text-[#60A5FA] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                {heading}
              </button>
              <p className="font-mono text-xs text-[#A1A1AA] tabular-nums">
                {[activeShoot.subtitle, activeShoot.location, activeShoot.date]
                  .filter((p) => p && p.trim())
                  .join(' · ')}
              </p>
            </div>

            <StaggeredPhotoGrid
              photos={activeShoot.frames}
              altLabel={activeShoot.title}
              onOpenPhoto={(idx) => onOpenFrame(activeShoot, idx)}
            />
          </div>
        ) : shuffledShoots.length === 0 ? (
          <div className="animate-fade-up mt-10 flex flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#111114]/60 px-6 py-16 text-center">
            <h3 className="text-lg font-semibold text-[#F4F4F5]">
              {id === 'cars' ? 'No car photos yet' : 'No portrait photos yet'}
            </h3>
            {onAddShoot && (
              <button
                type="button"
                onClick={() => onAddShoot('')}
                className="mt-5 inline-flex items-center gap-2 rounded-md bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#3B82F6] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                {addLabel}
              </button>
            )}
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 items-start gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {shuffledShoots.map((shoot, idx) => {
              const offsetClass =
                shuffledShoots.length > 1
                  ? idx % 3 === 1
                    ? 'sm:mt-10'
                    : idx % 3 === 2
                      ? 'lg:mt-5'
                      : ''
                  : '';
              return (
                <Reveal key={shoot.id} delayMs={idx * 90} className={offsetClass}>
                  <article className="group">
                    <button
                      type="button"
                      onClick={() => onSelectShoot(shoot.id)}
                      aria-label={`Open ${shoot.title}`}
                      className="block w-full overflow-hidden rounded-lg bg-[#111114] text-left cursor-pointer ring-1 ring-white/0 transition-all duration-300 group-hover:ring-[#3B82F6]/40"
                    >
                      <PhotoImage
                        src={shoot.coverImage}
                        alt={shoot.title}
                        fit="natural"
                        className="group-hover:scale-[1.02]"
                      />
                    </button>
                    <div className="mt-4 flex items-baseline justify-between gap-4">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onSelectShoot(shoot.id)}
                          className="text-left text-xl font-semibold text-[#F4F4F5] transition-colors hover:text-[#60A5FA] cursor-pointer"
                        >
                          {shoot.title}
                        </button>
                        <p className="mt-1 text-xs text-[#A1A1AA]">
                          {[shoot.subtitle, shoot.location, shoot.date]
                            .filter((p) => p && p.trim())
                            .join(' · ')}
                        </p>
                      </div>
                      <span className="font-mono text-xs text-[#A1A1AA] tabular-nums whitespace-nowrap shrink-0">
                        {shoot.frames.length} {shoot.frames.length === 1 ? 'photo' : 'photos'}
                      </span>
                    </div>
                  </article>
                </Reveal>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
