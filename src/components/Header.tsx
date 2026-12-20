import { useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { BrandMark } from './BrandMark';

export type AppPage = 'home' | 'portfolio' | 'sports' | 'cars' | 'portraits' | 'video' | 'upload';

interface HeaderProps {
  photographerName: string;
  logoUrl?: string;
  activePage: AppPage;
  showUploadLink?: boolean;
  onNavigate: (page: AppPage) => void;
  onBookClick: () => void;
}

export function Header({
  photographerName,
  logoUrl,
  activePage,
  showUploadLink = false,
  onNavigate,
  onBookClick,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const progressRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    const update = () => {
      rafId = 0;
      const bar = progressRef.current;
      if (!bar) return;
      const scrollTop = window.scrollY;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const ratio = Math.min(1, Math.max(0, scrollTop / maxScroll));
      bar.style.transform = `scaleX(${ratio})`;
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [activePage]);

  const navItems: Array<{ label: string; page: AppPage }> = [
    { label: 'Home', page: 'home' },
    { label: 'Portfolio', page: 'portfolio' },
    ...(showUploadLink ? [{ label: 'Upload', page: 'upload' as const }] : []),
  ];

  const isNavActive = (page: AppPage) => {
    if (page === 'home') return activePage === 'home';
    if (page === 'upload') return activePage === 'upload';
    return activePage !== 'home' && activePage !== 'upload';
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#09090B]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-5 sm:px-8">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#F4F4F5] whitespace-nowrap shrink-0 transition-opacity hover:opacity-85 cursor-pointer"
        >
          <BrandMark logoUrl={logoUrl} brandName={photographerName} className="h-8 w-8" />
          <span>{photographerName}</span>
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#A1A1AA]"
        >
          {navItems.map((item) => {
            const active = isNavActive(item.page);
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => onNavigate(item.page)}
                aria-current={active ? 'page' : undefined}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#F4F4F5] underline underline-offset-8 decoration-[#3B82F6] decoration-2'
                    : 'hover:text-[#F4F4F5] hover:underline hover:underline-offset-8 hover:decoration-[#3B82F6]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onBookClick}
            className="hidden sm:inline-flex items-center justify-center rounded-md bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-all duration-200 hover:bg-[#3B82F6] active:scale-[0.98] cursor-pointer"
          >
            Book a Shoot
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-white/10 text-[#F4F4F5] md:hidden cursor-pointer hover:bg-white/5"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Subtle cobalt scroll progress hairline */}
      <div
        ref={progressRef}
        aria-hidden="true"
        style={{ transform: 'scaleX(0)' }}
        className="pointer-events-none h-[2px] w-full origin-left bg-[#3B82F6]"
      />

      {menuOpen && (
        <div className="animate-fade-up border-t border-white/10 bg-[#0D0D10] px-5 py-4 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const active = isNavActive(item.page);
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onNavigate(item.page);
                  }}
                  className={`flex min-h-[44px] items-center rounded-md px-3 text-left text-base font-medium hover:bg-white/5 cursor-pointer ${
                    active ? 'text-[#60A5FA]' : 'text-[#E4E4E7]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onBookClick();
              }}
              className="mt-2 flex min-h-[44px] w-full items-center justify-center rounded-md bg-[#2563EB] px-4 text-sm font-semibold text-white cursor-pointer"
            >
              Book a Shoot
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
