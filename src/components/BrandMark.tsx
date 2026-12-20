export const DEFAULT_LOGO_URL = '/assets/aistudio/Logo_fa372759.png';

interface BrandMarkProps {
  logoUrl?: string;
  brandName: string;
  className?: string;
}

export function BrandMark({ logoUrl, brandName, className = 'h-8 w-8' }: BrandMarkProps) {
  const src = logoUrl || DEFAULT_LOGO_URL;

  return (
    <img
      src={src}
      alt={`${brandName} logo`}
      className={`${className} shrink-0 rounded-full object-contain`}
    />
  );
}
