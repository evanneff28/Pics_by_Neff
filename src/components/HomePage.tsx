import { ArrowRight, Instagram } from 'lucide-react';
import { PortfolioData } from '../types/portfolio';
import { BrandMark } from './BrandMark';
import { PhotoImage } from './PhotoImage';
import { Reveal } from './Reveal';

interface HomePageProps {
  portfolio: PortfolioData;
  onNavigatePortfolio: (sectionId?: 'sports' | 'cars' | 'portraits' | 'video') => void;
  onBookClick: () => void;
}

export function HomePage({ portfolio, onNavigatePortfolio, onBookClick }: HomePageProps) {
  const featuredSport = portfolio.sportsPhotos[0];
  const featuredCar = portfolio.carShoots[0];
  const featuredPortrait = portfolio.portraitShoots[0];
  const hasAnyPreviews = Boolean(featuredSport || featuredCar || featuredPortrait);

  return (
    <div>
      {/* First Thing You See: About Me */}
      <section
        id="about"
        aria-labelledby="about-heading"
        className="mx-auto max-w-7xl px-5 pt-10 pb-14 sm:px-8 sm:pt-14 sm:pb-16"
      >
        <div className="grid grid-cols-1 items-center gap-10 md:grid-cols-12 md:gap-12">
          <div className="animate-fade-up md:col-span-5">
            <div className="mx-auto max-w-[340px] md:mx-0 md:max-w-sm overflow-hidden rounded-xl bg-[#111114] ring-1 ring-white/10 shadow-2xl">
              <PhotoImage
                src="/assets/aistudio/image_10e9be55.png"
                alt="Evan Neff holding a camera"
                fit="natural"
              />
            </div>
          </div>

          <div className="md:col-span-7">
            <div className="animate-fade-up flex items-center gap-4">
              <BrandMark
                logoUrl={portfolio.customLogoUrl}
                brandName={portfolio.photographerName}
                className="h-14 w-14 sm:h-16 sm:w-16"
              />
              <div>
                <p className="text-sm font-medium text-[#60A5FA]">About Me</p>
                <h1
                  id="about-heading"
                  className="text-4xl font-bold tracking-tight text-[#F4F4F5] sm:text-5xl"
                >
                  {portfolio.photographerName}
                </h1>
              </div>
            </div>

            <div className="animate-fade-up animate-delay-1 mt-6 max-w-xl space-y-4 text-base leading-relaxed text-[#A1A1AA] sm:text-[17px]">
              <p>
                Hey, I&apos;m Evan Neff — a photographer based in {portfolio.location} and the eye behind Pics by Neff. Whether I&apos;m on the sideline under Friday night lights, chasing clean angles at a car meet, or shooting portraits and highlight reels, I love turning real moments into sharp photos you&apos;ll actually want to share.
              </p>
              <p>
                Take a look through my latest work below, and reach out anytime if you want to book a game, shoot, or session.
              </p>
            </div>

            <div className="animate-fade-up animate-delay-2 mt-8 flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => onNavigatePortfolio()}
                className="inline-flex items-center gap-2 rounded-md bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 hover:bg-[#3B82F6] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
              >
                View Portfolio
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onBookClick}
                className="text-sm font-medium text-[#D4D4D8] transition-colors hover:text-[#60A5FA] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Book a Shoot
              </button>
              <a
                href={`tel:${portfolio.contactPhone.replace(/[^\d+]/g, '')}`}
                className="font-mono text-sm font-medium text-[#A1A1AA] tabular-nums transition-colors hover:text-[#60A5FA] whitespace-nowrap shrink-0"
              >
                {portfolio.contactPhone}
              </a>
              <a
                href="https://www.instagram.com/pics.by.neff/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#A1A1AA] transition-colors hover:text-[#60A5FA] whitespace-nowrap shrink-0"
              >
                <Instagram className="h-4 w-4" aria-hidden="true" />
                @pics.by.neff
              </a>
            </div>
          </div>
        </div>

        <div className="animate-fade-up animate-delay-2 mt-12 grid grid-cols-2 border-t border-white/10 sm:grid-cols-4">
          {(
            [
              { section: 'sports' as const, title: 'Sports' },
              { section: 'cars' as const, title: 'Cars' },
              { section: 'portraits' as const, title: 'Portraits' },
              { section: 'video' as const, title: 'Videos' },
            ] as const
          ).map((item, idx) => (
            <button
              key={item.section}
              type="button"
              onClick={() => onNavigatePortfolio(item.section)}
              className={`group flex items-center justify-between gap-3 border-b border-white/10 px-4 py-5 text-left transition-colors hover:bg-white/[0.02] hover:text-[#60A5FA] cursor-pointer ${
                idx % 2 === 1 ? 'border-l sm:border-l' : ''
              } ${idx === 2 ? 'sm:border-l' : ''}`}
            >
              <h2 className="text-base font-semibold text-[#F4F4F5] transition-colors group-hover:text-[#60A5FA]">
                {item.title}
              </h2>
              <ArrowRight
                className="h-4 w-4 shrink-0 text-[#71717A] transition-all duration-200 group-hover:translate-x-1 group-hover:text-[#60A5FA]"
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      </section>

      {/* Preview Cards — Shown Only When Real Photos Exist */}
      {hasAnyPreviews && (
        <section aria-labelledby="preview-heading" className="border-t border-white/10 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <Reveal>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <h2
                  id="preview-heading"
                  className="text-3xl font-bold tracking-tight text-[#F4F4F5] sm:text-4xl"
                >
                  Portfolio
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigatePortfolio()}
                  className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-[#60A5FA] hover:underline hover:underline-offset-4 cursor-pointer"
                >
                  View all
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </Reveal>

            <div className="mt-10 grid grid-cols-1 items-start gap-8 md:grid-cols-3">
              {featuredSport && (
                <Reveal delayMs={0}>
                  <button
                    type="button"
                    onClick={() => onNavigatePortfolio('sports')}
                    className="group block w-full text-left cursor-pointer"
                  >
                    <div className="w-full overflow-hidden rounded-lg bg-[#111114] ring-1 ring-white/0 transition-all duration-300 group-hover:ring-[#3B82F6]/40">
                      <PhotoImage
                        src={featuredSport.imageUrl}
                        alt="Sports"
                        fit="natural"
                        className="group-hover:scale-[1.03]"
                      />
                    </div>
                    <h3 className="mt-3 text-lg font-semibold text-[#F4F4F5] transition-colors group-hover:text-[#60A5FA]">
                      Sports
                    </h3>
                  </button>
                </Reveal>
              )}

              {featuredCar && (
                <Reveal delayMs={90}>
                  <button
                    type="button"
                    onClick={() => onNavigatePortfolio('cars')}
                    className="group block w-full text-left cursor-pointer"
                  >
                    <div className="w-full overflow-hidden rounded-lg bg-[#111114] ring-1 ring-white/0 transition-all duration-300 group-hover:ring-[#3B82F6]/40">
                      <PhotoImage
                        src={featuredCar.coverImage}
                        alt="Cars"
                        fit="natural"
                        className="group-hover:scale-[1.03]"
                      />
                    </div>
                    <h3 className="mt-3 text-lg font-semibold text-[#F4F4F5] transition-colors group-hover:text-[#60A5FA]">
                      Cars
                    </h3>
                  </button>
                </Reveal>
              )}

              {featuredPortrait && (
                <Reveal delayMs={180}>
                  <button
                    type="button"
                    onClick={() => onNavigatePortfolio('portraits')}
                    className="group block w-full text-left cursor-pointer"
                  >
                    <div className="w-full overflow-hidden rounded-lg bg-[#111114] ring-1 ring-white/0 transition-all duration-300 group-hover:ring-[#3B82F6]/40">
                      <PhotoImage
                        src={featuredPortrait.coverImage}
                        alt="Portraits"
                        fit="natural"
                        className="group-hover:scale-[1.03]"
                      />
                    </div>
                    <h3 className="mt-3 text-lg font-semibold text-[#F4F4F5] transition-colors group-hover:text-[#60A5FA]">
                      Portraits
                    </h3>
                  </button>
                </Reveal>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
