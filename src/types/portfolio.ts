export type Discipline = 'sports' | 'cars' | 'portraits' | 'video';

export interface ExifData {
  camera: string;
  lens: string;
  focalLength: string;
  aperture: string;
  shutter: string;
  iso: string;
}

export interface PhotoFrame {
  id: string;
  title: string;
  imageUrl: string;
  alt: string;
  location: string;
  date: string;
  caption: string;
  aspect: '16/9' | '4/3' | '3/4';
  focalPosition?: string;
  zoomScale?: number;
  monochrome?: boolean;
  exif: ExifData;
}

export interface SportPhoto extends PhotoFrame {
  sport: string;
  event: string;
}

export interface CarShoot {
  id: string;
  title: string;
  vehicle: string;
  location: string;
  date: string;
  summary: string;
  coverImage: string;
  coverAlt: string;
  frames: PhotoFrame[];
}

export interface PortraitShoot {
  id: string;
  title: string;
  subject: string;
  location: string;
  date: string;
  summary: string;
  coverImage: string;
  coverAlt: string;
  frames: PhotoFrame[];
}

export interface VideoItem {
  id: string;
  title: string;
  category: 'Sports' | 'Cars' | 'Portraits' | 'Other';
  duration: string;
  date: string;
  note: string;
  videoUrl?: string;
  aspectLabel: string;
  frameTone: 'amber' | 'slate' | 'emerald' | 'neutral';
}

export interface Inquiry {
  id: string;
  name: string;
  email: string;
  discipline: Discipline;
  preferredDate: string;
  message: string;
  createdAt: string;
}

export interface PortfolioData {
  photographerName: string;
  customLogoUrl?: string;
  location: string;
  contactEmail: string;
  contactPhone: string;
  sportsPhotos: SportPhoto[];
  sportCategories: string[];
  carShoots: CarShoot[];
  portraitShoots: PortraitShoot[];
  videos: VideoItem[];
  inquiries: Inquiry[];
}
