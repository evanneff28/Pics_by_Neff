import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { SEED_PORTFOLIO } from '../data/seedPortfolio';
import {
  CarShoot,
  Inquiry,
  PhotoFrame,
  PortfolioData,
  PortraitShoot,
  SportPhoto,
  VideoItem,
} from '../types/portfolio';
import { UploadWorkDraft } from '../utils/portfolio';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

interface RemotePhotoDoc {
  id: string;
  section: 'sports' | 'cars' | 'portraits';
  groupName: string;
  title: string;
  subtitle?: string;
  imageUrl: string;
  alt?: string;
  location: string;
  date: string;
  caption: string;
  aspect: '16/9' | '4/3' | '3/4';
  ownerId: string;
}

interface RemoteVideoDoc {
  id: string;
  title: string;
  category: 'Sports' | 'Cars' | 'Portraits' | 'Other';
  duration: string;
  date: string;
  note: string;
  videoUrl?: string;
  aspectLabel: string;
  frameTone: 'amber' | 'slate' | 'emerald' | 'neutral';
  ownerId: string;
}

interface RemoteSettingsDoc {
  customLogoUrl?: string;
  sportCategories: string[];
  hiddenIds: string[];
  ownerId: string;
}

const DEFAULT_EXIF = {
  camera: '',
  lens: '',
  focalLength: '',
  aperture: '',
  shutter: '',
  iso: '',
};

const MAX_PHOTO_DATA_URL_LEN = 820000;

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `item-${Date.now()}`;
}

function makeUniqueId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return sanitizeId(`${prefix}-${Date.now()}-${rand}`);
}

export async function compressImageDataUrl(
  dataUrl: string,
  maxBytes = MAX_PHOTO_DATA_URL_LEN
): Promise<string> {
  if (!dataUrl.startsWith('data:image/')) return dataUrl;
  if (dataUrl.length <= maxBytes) return dataUrl;

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const attempts = [
        { maxDim: 1600, quality: 0.8 },
        { maxDim: 1400, quality: 0.72 },
        { maxDim: 1150, quality: 0.64 },
        { maxDim: 920, quality: 0.56 },
      ];

      for (const { maxDim, quality } of attempts) {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        if (compressed.length <= maxBytes) {
          resolve(compressed);
          return;
        }
      }
      reject(new Error('Image is still too large after compression. Please try a smaller photo.'));
    };
    img.onerror = () => reject(new Error('Could not read the image file.'));
    img.src = dataUrl;
  });
}

function mergeRemoteIntoPortfolio(
  photos: RemotePhotoDoc[],
  videos: RemoteVideoDoc[],
  settings: RemoteSettingsDoc | null
): { portfolio: PortfolioData; remotePhotoIds: Set<string>; remoteVideoIds: Set<string>; hiddenIds: string[] } {
  const hiddenIds = settings?.hiddenIds ?? [];
  const hiddenSet = new Set(hiddenIds);
  const remotePhotoIds = new Set(photos.map((p) => p.id));
  const remoteVideoIds = new Set(videos.map((v) => v.id));

  // Merge sport categories
  const categorySet = new Set<string>(SEED_PORTFOLIO.sportCategories);
  for (const cat of settings?.sportCategories ?? []) {
    if (cat.trim()) categorySet.add(cat.trim());
  }
  for (const p of photos) {
    if (p.section === 'sports' && p.groupName.trim()) {
      categorySet.add(p.groupName.trim());
    }
  }

  // Merge sports photos (newest uploaded first)
  const uploadedSports: SportPhoto[] = photos
    .filter((p) => p.section === 'sports' && !hiddenSet.has(p.id))
    .map((p) => ({
      id: p.id,
      title: p.title,
      sport: p.groupName,
      event: p.subtitle || 'Game Coverage',
      imageUrl: p.imageUrl,
      alt: p.alt || `${p.title} — ${p.groupName}`,
      location: p.location,
      date: p.date,
      caption: p.caption,
      aspect: p.aspect,
      exif: DEFAULT_EXIF,
    }));
  const seedSports = SEED_PORTFOLIO.sportsPhotos.filter((p) => !hiddenSet.has(p.id));
  const sportsPhotos = [...uploadedSports, ...seedSports];

  // Merge car shoots
  const carShoots: CarShoot[] = SEED_PORTFOLIO.carShoots
    .map((s) => ({
      ...s,
      frames: s.frames.filter((f) => !hiddenSet.has(f.id)),
    }))
    .filter((s) => s.frames.length > 0);

  for (const p of photos.filter((x) => x.section === 'cars' && !hiddenSet.has(x.id))) {
    const frame: PhotoFrame = {
      id: p.id,
      title: p.title,
      imageUrl: p.imageUrl,
      alt: p.alt || `${p.title} — ${p.groupName}`,
      location: p.location,
      date: p.date,
      caption: p.caption,
      aspect: p.aspect,
      exif: DEFAULT_EXIF,
    };
    const existing = carShoots.find(
      (s) => s.title.toLowerCase() === p.groupName.trim().toLowerCase()
    );
    if (existing) {
      existing.frames = [...existing.frames, frame];
    } else {
      carShoots.unshift({
        id: `shoot-car-${sanitizeId(p.groupName)}`,
        title: p.groupName,
        vehicle: p.subtitle || 'Automotive Shoot',
        location: p.location,
        date: p.date,
        summary: p.caption,
        coverImage: p.imageUrl,
        coverAlt: frame.alt,
        frames: [frame],
      });
    }
  }

  // Merge portrait shoots
  const portraitShoots: PortraitShoot[] = SEED_PORTFOLIO.portraitShoots
    .map((s) => ({
      ...s,
      frames: s.frames.filter((f) => !hiddenSet.has(f.id)),
    }))
    .filter((s) => s.frames.length > 0);

  for (const p of photos.filter((x) => x.section === 'portraits' && !hiddenSet.has(x.id))) {
    const frame: PhotoFrame = {
      id: p.id,
      title: p.title,
      imageUrl: p.imageUrl,
      alt: p.alt || `${p.title} — ${p.groupName}`,
      location: p.location,
      date: p.date,
      caption: p.caption,
      aspect: p.aspect,
      exif: DEFAULT_EXIF,
    };
    const existing = portraitShoots.find(
      (s) => s.title.toLowerCase() === p.groupName.trim().toLowerCase()
    );
    if (existing) {
      existing.frames = [...existing.frames, frame];
    } else {
      portraitShoots.unshift({
        id: `shoot-port-${sanitizeId(p.groupName)}`,
        title: p.groupName,
        subject: p.subtitle || 'Portrait Session',
        location: p.location,
        date: p.date,
        summary: p.caption,
        coverImage: p.imageUrl,
        coverAlt: frame.alt,
        frames: [frame],
      });
    }
  }

  // Merge videos
  const uploadedVideos: VideoItem[] = videos
    .filter((v) => !hiddenSet.has(v.id))
    .map((v) => ({
      id: v.id,
      title: v.title,
      category: v.category,
      duration: v.duration,
      date: v.date,
      note: v.note,
      videoUrl: v.videoUrl || undefined,
      aspectLabel: v.aspectLabel,
      frameTone: v.frameTone,
    }));
  const seedVideos = SEED_PORTFOLIO.videos.filter((v) => !hiddenSet.has(v.id));

  return {
    portfolio: {
      ...SEED_PORTFOLIO,
      customLogoUrl: settings?.customLogoUrl || undefined,
      sportCategories: Array.from(categorySet),
      sportsPhotos,
      carShoots,
      portraitShoots,
      videos: [...uploadedVideos, ...seedVideos],
      inquiries: [],
    },
    remotePhotoIds,
    remoteVideoIds,
    hiddenIds,
  };
}

export async function loadRemotePortfolio() {
  let photos: RemotePhotoDoc[] = [];
  let videos: RemoteVideoDoc[] = [];
  let settings: RemoteSettingsDoc | null = null;

  try {
    const pq = query(
      collection(db, 'photos'),
      where('section', 'in', ['sports', 'cars', 'portraits']),
      limit(200)
    );
    const snap = await getDocs(pq);
    photos = snap.docs.map((d) => d.data() as RemotePhotoDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'photos');
  }

  try {
    const vq = query(
      collection(db, 'videos'),
      where('category', 'in', ['Sports', 'Cars', 'Portraits', 'Other']),
      limit(100)
    );
    const snap = await getDocs(vq);
    videos = snap.docs.map((d) => d.data() as RemoteVideoDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'videos');
  }

  try {
    const sSnap = await getDoc(doc(db, 'settings', 'portfolio'));
    if (sSnap.exists()) {
      settings = sSnap.data() as RemoteSettingsDoc;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'settings/portfolio');
  }

  return mergeRemoteIntoPortfolio(photos, videos, settings);
}

async function saveSettingsDoc(
  ownerUid: string,
  next: { customLogoUrl?: string; sportCategories: string[]; hiddenIds: string[] }
) {
  const path = 'settings/portfolio';
  const payload: Record<string, unknown> = {
    sportCategories: next.sportCategories.slice(0, 30),
    hiddenIds: next.hiddenIds.slice(0, 100),
    ownerId: ownerUid,
    updatedAt: serverTimestamp(),
  };
  if (next.customLogoUrl && next.customLogoUrl.length <= 400000) {
    payload.customLogoUrl = next.customLogoUrl;
  }
  try {
    await setDoc(doc(db, 'settings', 'portfolio'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function uploadPhotosToCloud(
  ownerUid: string,
  drafts: UploadWorkDraft[],
  currentSettings: { customLogoUrl?: string; sportCategories: string[]; hiddenIds: string[] }
): Promise<void> {
  const nowLabel = new Date().toLocaleString('en-US', { month: 'short', year: 'numeric' });
  const categories = new Set(currentSettings.sportCategories);
  let categoryAdded = false;

  for (const draft of drafts) {
    if (draft.kind === 'video') continue;
    const id = makeUniqueId(draft.kind);
    const compressedUrl = await compressImageDataUrl(draft.imageUrl);
    const groupName = draft.groupName.trim().slice(0, 120) || 'Gallery';
    const title = draft.title.trim().slice(0, 140) || groupName.slice(0, 140);
    const subtitle = draft.subtitle?.trim().slice(0, 140) || '';
    const location = draft.location.trim().slice(0, 120);
    const caption = draft.caption.trim().slice(0, 500);
    const aspect: '16/9' | '4/3' | '3/4' = draft.kind === 'portraits' ? '3/4' : '4/3';

    if (draft.kind === 'sports' && !categories.has(groupName)) {
      categories.add(groupName);
      categoryAdded = true;
    }

    const docData: Record<string, unknown> = {
      id,
      section: draft.kind,
      groupName,
      title,
      imageUrl: compressedUrl,
      alt: groupName.slice(0, 240),
      location,
      date: nowLabel,
      caption,
      aspect,
      ownerId: ownerUid,
      createdAt: serverTimestamp(),
    };
    if (subtitle) {
      docData.subtitle = subtitle;
    }

    try {
      await setDoc(doc(db, 'photos', id), docData);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `photos/${id}`);
    }
  }

  if (categoryAdded) {
    await saveSettingsDoc(ownerUid, {
      ...currentSettings,
      sportCategories: Array.from(categories),
    });
  }
}

export async function uploadVideoToCloud(
  ownerUid: string,
  draft: UploadWorkDraft
): Promise<void> {
  const id = makeUniqueId('vid');
  const nowLabel = new Date().toLocaleString('en-US', { month: 'short', year: 'numeric' });
  const rawCat = draft.groupName.trim();
  const category: 'Sports' | 'Cars' | 'Portraits' | 'Other' =
    rawCat === 'Sports' || rawCat === 'Cars' || rawCat === 'Portraits' ? rawCat : 'Other';

  const docData: Record<string, unknown> = {
    id,
    title: draft.title.trim().slice(0, 140) || 'Untitled Video',
    category,
    duration: (draft.subtitle?.trim() || '01:00').slice(0, 24),
    date: nowLabel,
    note: (draft.caption.trim() || 'Video edit.').slice(0, 400),
    aspectLabel: '16:9 · Video',
    frameTone: category === 'Cars' ? 'slate' : category === 'Sports' ? 'amber' : 'neutral',
    ownerId: ownerUid,
    createdAt: serverTimestamp(),
  };
  if (draft.videoUrl?.trim()) {
    docData.videoUrl = draft.videoUrl.trim().slice(0, 1000);
  }

  try {
    await setDoc(doc(db, 'videos', id), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `videos/${id}`);
  }
}

export async function deletePhotoFromCloud(
  ownerUid: string,
  photoId: string,
  isRemote: boolean,
  currentSettings: { customLogoUrl?: string; sportCategories: string[]; hiddenIds: string[] }
): Promise<void> {
  if (isRemote) {
    try {
      await deleteDoc(doc(db, 'photos', photoId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `photos/${photoId}`);
    }
    return;
  }
  const hiddenIds = Array.from(new Set([...currentSettings.hiddenIds, photoId]));
  await saveSettingsDoc(ownerUid, { ...currentSettings, hiddenIds });
}

export async function deleteVideoFromCloud(
  ownerUid: string,
  videoId: string,
  isRemote: boolean,
  currentSettings: { customLogoUrl?: string; sportCategories: string[]; hiddenIds: string[] }
): Promise<void> {
  if (isRemote) {
    try {
      await deleteDoc(doc(db, 'videos', videoId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `videos/${videoId}`);
    }
    return;
  }
  const hiddenIds = Array.from(new Set([...currentSettings.hiddenIds, videoId]));
  await saveSettingsDoc(ownerUid, { ...currentSettings, hiddenIds });
}

export async function updateLogoInCloud(
  ownerUid: string,
  logoUrl: string,
  currentSettings: { customLogoUrl?: string; sportCategories: string[]; hiddenIds: string[] }
): Promise<void> {
  const compressed = logoUrl ? await compressImageDataUrl(logoUrl, 380000) : '';
  await saveSettingsDoc(ownerUid, {
    ...currentSettings,
    customLogoUrl: compressed || undefined,
  });
}

export async function submitInquiryToCloud(inquiry: Inquiry): Promise<void> {
  const id = sanitizeId(inquiry.id || makeUniqueId('inq'));
  const docData = {
    id,
    name: inquiry.name.trim().slice(0, 120),
    email: inquiry.email.trim().slice(0, 160),
    discipline: inquiry.discipline,
    preferredDate: inquiry.preferredDate.trim().slice(0, 40),
    message: inquiry.message.trim().slice(0, 1500),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'inquiries', id), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `inquiries/${id}`);
  }
}

export async function loadInquiriesFromCloud(): Promise<Inquiry[]> {
  try {
    const q = query(
      collection(db, 'inquiries'),
      where('discipline', 'in', ['sports', 'cars', 'portraits', 'video']),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        name: String(data.name ?? ''),
        email: String(data.email ?? ''),
        discipline: data.discipline,
        preferredDate: String(data.preferredDate ?? ''),
        message: String(data.message ?? ''),
        createdAt:
          data.createdAt && typeof data.createdAt.toDate === 'function'
            ? data.createdAt.toDate().toISOString()
            : new Date().toISOString(),
      } as Inquiry;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'inquiries');
  }
}
