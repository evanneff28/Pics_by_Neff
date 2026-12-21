import {
  CarShoot,
  Discipline,
  Inquiry,
  PhotoFrame,
  PortfolioData,
  PortraitShoot,
  SportPhoto,
  VideoItem,
} from '../types/portfolio';
import { SEED_PORTFOLIO } from '../data/seedPortfolio';

export const STORAGE_KEY = 'evan_neff_portfolio_v1';

export function getSportCounts(photos: SportPhoto[], categories: string[]): Record<string, number> {
  const counts: Record<string, number> = { All: photos.length };
  for (const cat of categories) {
    counts[cat] = 0;
  }
  for (const photo of photos) {
    counts[photo.sport] = (counts[photo.sport] || 0) + 1;
  }
  return counts;
}

export function filterSportsPhotos(photos: SportPhoto[], selectedSport: string): SportPhoto[] {
  if (!selectedSport || selectedSport === 'All') {
    return photos;
  }
  const normalized = selectedSport.trim().toLowerCase();
  return photos.filter((photo) => photo.sport.trim().toLowerCase() === normalized);
}

export function getCarShootById(shoots: CarShoot[], id: string | null): CarShoot | undefined {
  if (!id) return undefined;
  return shoots.find((shoot) => shoot.id === id);
}

export function getPortraitShootById(
  shoots: PortraitShoot[],
  id: string | null
): PortraitShoot | undefined {
  if (!id) return undefined;
  return shoots.find((shoot) => shoot.id === id);
}

export function wrapLightboxIndex(currentIndex: number, delta: number, length: number): number {
  if (length <= 0) return 0;
  return ((currentIndex + delta) % length + length) % length;
}

export function countAllFrames(data: PortfolioData): number {
  const carCount = data.carShoots.reduce((sum, s) => sum + s.frames.length, 0);
  const portraitCount = data.portraitShoots.reduce((sum, s) => sum + s.frames.length, 0);
  return data.sportsPhotos.length + carCount + portraitCount;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export interface InquiryDraft {
  name: string;
  email: string;
  discipline: Discipline;
  preferredDate: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validateInquiry(draft: InquiryDraft): ValidationResult {
  const errors: Record<string, string> = {};
  if (!draft.name.trim()) {
    errors.name = 'Please enter your name.';
  }
  if (!draft.email.trim()) {
    errors.email = 'Please enter your email address.';
  } else if (!isValidEmail(draft.email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!draft.message.trim() || draft.message.trim().length < 10) {
    errors.message = 'Share a few details about the shoot (at least 10 characters).';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export interface UploadWorkDraft {
  kind: Discipline;
  title: string;
  groupName: string; // sport name for sports, shoot title for cars/portraits, category for video
  subtitle?: string; // event, vehicle, subject, or duration
  location: string;
  date: string;
  caption: string;
  imageUrl: string;
  videoUrl?: string;
}

export function validateUploadDraft(draft: UploadWorkDraft): ValidationResult {
  const errors: Record<string, string> = {};
  if (!draft.title.trim()) {
    errors.title = 'Enter a title for this entry.';
  }
  if (!draft.groupName.trim()) {
    errors.groupName =
      draft.kind === 'sports'
        ? 'Select or type a sport.'
        : draft.kind === 'cars'
          ? 'Enter the car shoot name.'
          : draft.kind === 'portraits'
            ? 'Enter the photoshoot name.'
            : 'Choose a category.';
  }
  if (draft.kind !== 'video') {
    if (!draft.imageUrl.trim()) {
      errors.imageUrl = 'Upload an image file or provide an image URL.';
    }
  } else if (draft.videoUrl && draft.videoUrl.trim() && !isValidVideoOrWebUrl(draft.videoUrl.trim())) {
    errors.videoUrl = 'Enter a valid http(s) video link.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function isValidVideoOrWebUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function extractYouTubeEmbedUrl(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.hostname.includes('youtube.com')) {
      const id = url.searchParams.get('v');
      if (id) return `https://www.youtube.com/embed/${id}`;
    }
    if (url.hostname === 'youtu.be') {
      const id = url.pathname.replace('/', '');
      if (id) return `https://www.youtube.com/embed/${id}`;
    }
    if (url.hostname.includes('vimeo.com')) {
      const id = url.pathname.split('/').filter(Boolean).pop();
      if (id && /^\d+$/.test(id)) return `https://player.vimeo.com/video/${id}`;
    }
    return null;
  } catch {
    return null;
  }
}

export function addEntryToPortfolio(
  current: PortfolioData,
  draft: UploadWorkDraft,
  idPrefix: string = Date.now().toString(36)
): PortfolioData {
  const dateLabel = draft.date.trim() || 'Dec 2026';
  const locationLabel = draft.location.trim() || 'On Location';
  const baseFrame: PhotoFrame = {
    id: `${draft.kind}-${idPrefix}`,
    title: draft.title.trim(),
    imageUrl: draft.imageUrl.trim(),
    alt: `${draft.title.trim()} — ${draft.groupName.trim()}`,
    location: locationLabel,
    date: dateLabel,
    caption: draft.caption.trim() || `${draft.groupName.trim()} photographed in ${locationLabel}.`,
    aspect: draft.kind === 'portraits' ? '3/4' : draft.kind === 'cars' ? '16/9' : '4/3',
    focalPosition: 'center center',
    exif: {
      camera: 'Sony A7 IV',
      lens: draft.kind === 'sports' ? '70-200mm f/2.8' : draft.kind === 'portraits' ? '85mm f/1.4' : '35mm f/1.8',
      focalLength: draft.kind === 'sports' ? '135mm' : draft.kind === 'portraits' ? '85mm' : '35mm',
      aperture: 'f/2.8',
      shutter: draft.kind === 'sports' ? '1/1600s' : '1/250s',
      iso: '400',
    },
  };

  if (draft.kind === 'sports') {
    const sport = draft.groupName.trim();
    const existingCat = current.sportCategories.some(
      (c) => c.toLowerCase() === sport.toLowerCase()
    );
    const nextPhoto: SportPhoto = {
      ...baseFrame,
      sport,
      event: draft.subtitle?.trim() || `${sport} Session`,
    };
    return {
      ...current,
      sportCategories: existingCat ? current.sportCategories : [...current.sportCategories, sport],
      sportsPhotos: [nextPhoto, ...current.sportsPhotos],
    };
  }

  if (draft.kind === 'cars') {
    const shootTitle = draft.groupName.trim();
    const existingIndex = current.carShoots.findIndex(
      (s) => s.title.toLowerCase() === shootTitle.toLowerCase()
    );
    if (existingIndex >= 0) {
      const updated = current.carShoots.map((shoot, idx) =>
        idx === existingIndex ? { ...shoot, frames: [baseFrame, ...shoot.frames] } : shoot
      );
      return { ...current, carShoots: updated };
    }
    const newShoot: CarShoot = {
      id: `shoot-${idPrefix}`,
      title: shootTitle,
      vehicle: draft.subtitle?.trim() || shootTitle,
      location: locationLabel,
      date: dateLabel,
      summary: baseFrame.caption,
      coverImage: baseFrame.imageUrl,
      coverAlt: baseFrame.alt,
      frames: [baseFrame],
    };
    return { ...current, carShoots: [newShoot, ...current.carShoots] };
  }

  if (draft.kind === 'portraits') {
    const shootTitle = draft.groupName.trim();
    const existingIndex = current.portraitShoots.findIndex(
      (s) => s.title.toLowerCase() === shootTitle.toLowerCase()
    );
    if (existingIndex >= 0) {
      const updated = current.portraitShoots.map((shoot, idx) =>
        idx === existingIndex ? { ...shoot, frames: [baseFrame, ...shoot.frames] } : shoot
      );
      return { ...current, portraitShoots: updated };
    }
    const newShoot: PortraitShoot = {
      id: `portrait-${idPrefix}`,
      title: shootTitle,
      subject: draft.subtitle?.trim() || shootTitle,
      location: locationLabel,
      date: dateLabel,
      summary: baseFrame.caption,
      coverImage: baseFrame.imageUrl,
      coverAlt: baseFrame.alt,
      frames: [baseFrame],
    };
    return { ...current, portraitShoots: [newShoot, ...current.portraitShoots] };
  }

  const allowedCats: VideoItem['category'][] = ['Sports', 'Cars', 'Portraits', 'Other'];
  const normalizedCat = allowedCats.find(
    (c) => c.toLowerCase() === draft.groupName.trim().toLowerCase()
  ) || 'Other';

  const newVideo: VideoItem = {
    id: `vid-${idPrefix}`,
    title: draft.title.trim(),
    category: normalizedCat,
    duration: draft.subtitle?.trim() || '01:00',
    date: dateLabel,
    note: draft.caption.trim() || 'Video edit.',
    videoUrl: draft.videoUrl?.trim() || undefined,
    aspectLabel: '16:9 · Video',
    frameTone: normalizedCat === 'Cars' ? 'slate' : normalizedCat === 'Sports' ? 'amber' : 'neutral',
  };

  return { ...current, videos: [newVideo, ...current.videos] };
}

export function titleFromFilename(filename: string): string {
  const withoutExt = filename.replace(/\.[^/.]+$/, '');
  const cleaned = withoutExt
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'Untitled Photo';
  return cleaned
    .split(' ')
    .map((word) => (word.length > 0 ? word[0].toUpperCase() + word.slice(1) : word))
    .join(' ');
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function addMultipleEntriesToPortfolio(
  current: PortfolioData,
  drafts: UploadWorkDraft[],
  idBase: string = Date.now().toString(36)
): PortfolioData {
  let next = current;
  // Insert in reverse so the first uploaded photo ends up at the front of the list/shoot
  for (let i = drafts.length - 1; i >= 0; i -= 1) {
    next = addEntryToPortfolio(next, drafts[i], `${idBase}-${i}`);
  }
  return next;
}

export function createInquiryRecord(draft: InquiryDraft, id = Date.now().toString(36)): Inquiry {
  return {
    id: `inq-${id}`,
    name: draft.name.trim(),
    email: draft.email.trim(),
    discipline: draft.discipline,
    preferredDate: draft.preferredDate.trim() || 'Flexible',
    message: draft.message.trim(),
    createdAt: new Date().toISOString().slice(0, 10),
  };
}

export function loadPortfolioFromStorage(): PortfolioData {
  if (typeof window === 'undefined') return SEED_PORTFOLIO;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_PORTFOLIO;
    const parsed = JSON.parse(raw) as Partial<PortfolioData>;
    if (!parsed || !Array.isArray(parsed.sportsPhotos) || !Array.isArray(parsed.carShoots)) {
      return SEED_PORTFOLIO;
    }
    return {
      ...SEED_PORTFOLIO,
      ...parsed,
      photographerName:
        !parsed.photographerName || parsed.photographerName === 'Evan Neff'
          ? 'Pics by Neff'
          : parsed.photographerName,
      contactPhone: parsed.contactPhone || SEED_PORTFOLIO.contactPhone,
      sportCategories: Array.isArray(parsed.sportCategories) && parsed.sportCategories.length > 0
        ? parsed.sportCategories
        : SEED_PORTFOLIO.sportCategories,
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
    };
  } catch {
    return SEED_PORTFOLIO;
  }
}

export function savePortfolioToStorage(data: PortfolioData): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function shuffleArray<T>(items: T[]): T[] {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

