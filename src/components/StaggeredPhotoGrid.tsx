import { PhotoFrame } from '../types/portfolio';
import { PhotoImage } from './PhotoImage';

interface StaggeredPhotoGridProps {
  photos: PhotoFrame[];
  altLabel: string;
  onOpenPhoto: (index: number) => void;
}

const DESKTOP_COL_OFFSETS = ['lg:mt-0', 'lg:mt-14', 'lg:mt-6'];

export function StaggeredPhotoGrid({
  photos,
  altLabel,
  onOpenPhoto,
}: StaggeredPhotoGridProps) {
  // Build true balanced columns on desktop (3 cols) with organic vertical offset
  const desktopCols: Array<Array<{ photo: PhotoFrame; index: number }>> = [[], [], []];
  photos.forEach((photo, index) => {
    desktopCols[index % 3].push({ photo, index });
  });

  // 2 balanced columns for tablet viewports
  const tabletCols: Array<Array<{ photo: PhotoFrame; index: number }>> = [[], []];
  photos.forEach((photo, index) => {
    tabletCols[index % 2].push({ photo, index });
  });

  const renderCard = (photo: PhotoFrame, index: number) => (
    <article key={photo.id} className="group">
      <button
        type="button"
        onClick={() => onOpenPhoto(index)}
        aria-label={`View photo ${index + 1}`}
        className="block w-full overflow-hidden rounded-lg bg-[#111114] text-left cursor-pointer ring-1 ring-white/0 transition-all duration-300 group-hover:ring-[#3B82F6]/40"
      >
        <PhotoImage
          src={photo.imageUrl}
          alt={altLabel}
          monochrome={photo.monochrome}
          fit="natural"
          watermark
          className="group-hover:scale-[1.02]"
        />
      </button>
    </article>
  );

  return (
    <>
      {/* Mobile: 1 column */}
      <div className="space-y-6 sm:hidden">
        {photos.map((photo, index) => renderCard(photo, index))}
      </div>

      {/* Tablet: 2 staggered columns */}
      <div className="hidden items-start gap-6 sm:grid sm:grid-cols-2 lg:hidden">
        {tabletCols.map((col, colIdx) => (
          <div key={colIdx} className={`flex flex-col gap-6 ${colIdx === 1 ? 'mt-10' : ''}`}>
            {col.map(({ photo, index }) => renderCard(photo, index))}
          </div>
        ))}
      </div>

      {/* Desktop: 3 staggered columns */}
      <div className="hidden items-start gap-6 lg:grid lg:grid-cols-3">
        {desktopCols.map((col, colIdx) => (
          <div
            key={colIdx}
            className={`flex flex-col gap-6 ${DESKTOP_COL_OFFSETS[colIdx]}`}
          >
            {col.map(({ photo, index }) => renderCard(photo, index))}
          </div>
        ))}
      </div>
    </>
  );
}
