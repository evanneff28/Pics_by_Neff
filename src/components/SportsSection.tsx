import { useMemo, useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { SportPhoto } from '../types/portfolio';
import { filterSportsPhotos } from '../utils/portfolio';
import { PhotoImage } from './PhotoImage';
import { Reveal } from './Reveal';

interface SportEventGroup {
  key: string;
  sport: string;
  event: string;
  location: string;
  date: string;
  cover: SportPhoto;
  photos: SportPhoto[];
}

interface SportsSectionProps {
  categories: string[];
  photos: SportPhoto[];
  selectedSport: string;
  onSelectSport: (sport: string) => void;
  onOpenPhoto: (index: number, list: SportPhoto[]) => void;
  onAddSportPhoto?: (sport: string, event?: string) => void;
  standalone?: boolean;
  onBackToPortfolio?: () => void;
}

export function SportsSection({
  categories,
  photos,
  selectedSport,
  onSelectSport,
  onOpenPhoto,
  onAddSportPhoto,
  standalone = false,
  onBackToPortfolio,
}: SportsSectionProps) {
  const [activeEventKey, setActiveEventKey] = useState<string | null>(null);

  const filtered = filterSportsPhotos(photos, selectedSport);
  const filterTabs = ['All', ...categories];

  const eventGroups = useMemo<SportEventGroup[]>(() => {
    const map = new Map<string, SportEventGroup>();
    for (const photo of filtered) {
      const eventName = (photo.event || 'Event').trim();
      const key = `${photo.sport.toLowerCase()}::${eventName.toLowerCase()}`;
      const existing = map.get(key);
      if (existing) {
        existing.photos.push(photo);
      } else {
        map.set(key, {
          key,
          sport: photo.sport,
          event: eventName,
          location: photo.location,
          date: photo.date,
          cover: photo,
          photos: [photo],
        });
      }
    }
    return Array.from(map.values());
  }, [filtered]);

  const activeEvent = activeEventKey
    ? eventGroups.find((g) => g.key === activeEventKey) ?? null
    : null;

  const handleSelectTab = (sport: string) => {
    onSelectSport(sport);
    setActiveEventKey(null);
  };

  return (
    <section
      id="sports"
      aria-labelledby="sports-heading"
      className={standalone ? 'py-12 sm:py-16' : 'border-t border-white/10 py-20 sm:py-24'}
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        {onBackToPortfolio && !activeEvent && (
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
                  id="sports-heading"
                  className="text-3xl font-bold tracking-tight text-[#F4F4F5] sm:text-5xl [text-wrap:balance]"
                >
                  {activeEvent ? activeEvent.event : 'Sports'}
                </h1>
              ) : (
                <h2
                  id="sports-heading"
                  className="text-3xl font-bold tracking-tight text-[#F4F4F5] sm:text-4xl [text-wrap:balance]"
                >
                  {activeEvent ? activeEvent.event : 'Sports'}
                </h2>
              )}
            </div>

            {onAddSportPhoto && (
              <button
                type="button"
                onClick={() =>
                  onAddSportPhoto(
                    activeEvent ? activeEvent.sport : selectedSport === 'All' ? '' : selectedSport,
                    activeEvent?.event
                  )
                }
                className="inline-flex w-fit items-center gap-2 rounded-md border border-white/15 px-4 py-2 text-sm font-medium text-[#E4E4E7] transition-all duration-200 hover:border-[#3B82F6] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-4 w-4 text-[#60A5FA]" />
                {activeEvent ? 'Add Photo' : 'Upload Photos'}
              </button>
            )}
          </div>
        </Reveal>

        {/* Sport Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter sports photos by sport"
          className="mt-8 flex items-center gap-1 overflow-x-auto border-b border-white/10 pb-0"
        >
          {filterTabs.map((sport) => {
            const active = selectedSport === sport;
            return (
              <button
                key={sport}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectTab(sport)}
                className={`relative flex items-center px-4 py-3 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active ? 'text-[#F4F4F5]' : 'text-[#A1A1AA] hover:text-[#E4E4E7]'
                }`}
              >
                <span>{sport}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-[#3B82F6] transition-transform duration-200"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Event Detail View — Original uncropped photos, no filenames */}
        {activeEvent ? (
          <div key={activeEvent.key} className="animate-fade-up mt-10">
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
              <button
                type="button"
                onClick={() => setActiveEventKey(null)}
                className="inline-flex items-center gap-2 text-sm font-medium text-[#E4E4E7] transition-colors hover:text-[#60A5FA] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {selectedSport === 'All' ? 'All Sports' : selectedSport}
              </button>
              <p className="font-mono text-xs text-[#A1A1AA] tabular-nums">
                {[activeEvent.sport, activeEvent.location, activeEvent.date]
                  .filter((p) => p && p.trim())
                  .join(' · ')}
              </p>
            </div>

            <div className="columns-1 gap-6 sm:columns-2 lg:columns-3">
              {activeEvent.photos.map((photo, idx) => (
                <article key={photo.id} className="group mb-6 break-inside-avoid">
                  <button
                    type="button"
                    onClick={() => onOpenPhoto(idx, activeEvent.photos)}
                    aria-label={`View photo ${idx + 1}`}
                    className="block w-full overflow-hidden rounded-lg bg-[#111114] text-left cursor-pointer ring-1 ring-white/0 transition-all duration-300 group-hover:ring-[#3B82F6]/40"
                  >
                    <PhotoImage
                      src={photo.imageUrl}
                      alt={activeEvent.event}
                      monochrome={photo.monochrome}
                      fit="natural"
                      className="group-hover:scale-[1.02]"
                    />
                  </button>
                </article>
              ))}
            </div>
          </div>
        ) : eventGroups.length === 0 ? (
          <div className="animate-fade-up mt-10 flex flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#111114]/60 px-6 py-16 text-center">
            <h3 className="text-lg font-semibold text-[#F4F4F5]">
              {selectedSport === 'All' ? 'No sports photos yet' : `No ${selectedSport} photos yet`}
            </h3>
            {onAddSportPhoto && (
              <button
                type="button"
                onClick={() => onAddSportPhoto(selectedSport === 'All' ? '' : selectedSport)}
                className="mt-5 inline-flex items-center gap-2 rounded-md bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#3B82F6] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Upload Photos
              </button>
            )}
          </div>
        ) : (
          /* Events Grid — Original uncropped cover photos */
          <div
            key={selectedSport}
            className="animate-fade-up mt-10 grid grid-cols-1 items-start gap-8 sm:grid-cols-2 lg:grid-cols-3"
          >
            {eventGroups.map((group) => (
              <article key={group.key} className="group">
                <button
                  type="button"
                  onClick={() => setActiveEventKey(group.key)}
                  aria-label={`Open event ${group.event}`}
                  className="block w-full overflow-hidden rounded-lg bg-[#111114] text-left cursor-pointer ring-1 ring-white/0 transition-all duration-300 group-hover:ring-[#3B82F6]/40"
                >
                  <PhotoImage
                    src={group.cover.imageUrl}
                    alt={group.event}
                    monochrome={group.cover.monochrome}
                    fit="natural"
                    className="group-hover:scale-[1.02]"
                  />
                </button>
                <div className="mt-4 flex items-baseline justify-between gap-4">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => setActiveEventKey(group.key)}
                      className="text-left text-xl font-semibold text-[#F4F4F5] transition-colors hover:text-[#60A5FA] cursor-pointer"
                    >
                      {group.event}
                    </button>
                    <p className="mt-1 text-xs text-[#A1A1AA]">
                      {[group.sport, group.location, group.date]
                        .filter((p) => p && p.trim())
                        .join(' · ')}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-[#A1A1AA] tabular-nums whitespace-nowrap shrink-0">
                    {group.photos.length} {group.photos.length === 1 ? 'photo' : 'photos'}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
