import { ArrowRight, Camera, Film } from 'lucide-react';
import { PortfolioData } from '../types/portfolio';
import { PhotoImage } from './PhotoImage';
import { Reveal } from './Reveal';

interface PortfolioHubPageProps {
  portfolio: PortfolioData;
  onNavigatePage: (page: 'sports' | 'cars' | 'portraits' | 'video') => void;
}

export function PortfolioHubPage({ portfolio, onNavigatePage }: PortfolioHubPageProps) {
  const sportsCover = portfolio.sportsPhotos[0];
  const carsCover = portfolio.carShoots[0];
  const portraitsCover = portfolio.portraitShoots[0];

  const photoPages: Array<{
    page: 'sports' | 'cars' | 'portraits';
    title: string;
    imageUrl?: string;
  }> = [
    {
      page: 'sports',
      title: 'Sports',
      imageUrl: sportsCover?.imageUrl,
    },
    {
      page: 'cars',
      title: 'Cars',
      imageUrl: carsCover?.coverImage,
    },
    {
      page: 'portraits',
      title: 'Portraits',
      imageUrl: portraitsCover?.coverImage,
    },
  ];

  return (
    <section className="mx-auto max-w-7xl px-5 pt-12 pb-20 sm:px-8 sm:pt-16 sm:pb-24">
      <h1 className="animate-fade-up text-4xl font-bold tracking-tight text-[#F4F4F5] sm:text-5xl">
        Portfolio
      </h1>

      {/* 3 Main Photo Gallery Categories — Title only, original crop */}
      <div className="mt-12 grid grid-cols-1 items-start gap-8 md:grid-cols-3">
        {photoPages.map((item, idx) => (
          <Reveal key={item.page} delayMs={idx * 70}>
            <button
              type="button"
              onClick={() => onNavigatePage(item.page)}
              className="group flex w-full flex-col text-left cursor-pointer"
            >
              {item.imageUrl ? (
                <div className="w-full overflow-hidden rounded-xl bg-[#111114] ring-1 ring-white/10 transition-all duration-300 group-hover:ring-[#3B82F6]/50">
                  <PhotoImage
                    src={item.imageUrl}
                    alt={item.title}
                    fit="natural"
                    loading="eager"
                    className="group-hover:scale-[1.03]"
                  />
                </div>
              ) : (
                <div className="flex h-52 w-full items-center justify-center rounded-xl border border-white/10 bg-[#0E0E12] text-[#3F3F46] transition-all duration-300 group-hover:border-[#3B82F6]/50 group-hover:text-[#60A5FA]">
                  <Camera className="h-8 w-8" aria-hidden="true" />
                </div>
              )}

              <h2 className="mt-4 text-2xl font-bold tracking-tight text-[#F4F4F5] transition-colors group-hover:text-[#60A5FA]">
                {item.title}
              </h2>
            </button>
          </Reveal>
        ))}
      </div>

      {/* Videos Link */}
      <Reveal delayMs={180}>
        <button
          type="button"
          onClick={() => onNavigatePage('video')}
          className="group mt-12 flex w-full items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#0C0C0F] p-6 text-left transition-all duration-200 hover:border-[#3B82F6]/40 cursor-pointer"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#141418] text-[#A1A1AA] transition-colors group-hover:border-[#3B82F6]/40 group-hover:text-[#60A5FA]">
              <Film className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-semibold text-[#F4F4F5] transition-colors group-hover:text-[#60A5FA]">
              Videos
            </h2>
          </div>

          <ArrowRight
            className="h-4 w-4 text-[#71717A] transition-all duration-200 group-hover:translate-x-1 group-hover:text-[#60A5FA]"
            aria-hidden="true"
          />
        </button>
      </Reveal>
    </section>
  );
}
