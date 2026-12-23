import {
  collection,
  deleteDoc,
  doc,
  DocumentData,
  getDoc,
  getDocs,
  limit,
  Query,
  query,
  QueryDocumentSnapshot,
  serverTimestamp,
  setDoc,
  startAfter,
  where,
  writeBatch,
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
import { shuffleArray, UploadWorkDraft } from '../utils/portfolio';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import firebaseConfig from '../../firebase-applet-config.json';
import { isCloudinaryConfigured, uploadImageToCloudinary } from './cloudinary';

export interface RemotePhotoDoc {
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

export interface RemoteVideoDoc {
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

// Keep fallback Firestore-embedded images much tighter to preserve daily free read units
const FALLBACK_MAX_PHOTO_DATA_URL_LEN = 260000;

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `item-${Date.now()}`;
}

function makeUniqueId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return sanitizeId(`${prefix}-${Date.now()}-${rand}`);
}

export function isQuotaExceededError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /quota\s*(limit\s*)?exceeded|resource[-_ ]exhausted/i.test(msg);
}

function quotaMessage(): string {
  return 'Daily free database limit reached for today — it resets automatically at midnight Pacific (2:00 AM CT). Try uploading again after it resets.';
}

export function formatCloudError(err: unknown, fallback = 'Operation failed.'): string {
  if (isQuotaExceededError(err)) {
    return quotaMessage();
  }
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed?.error) {
      if (isQuotaExceededError(parsed.error)) {
        return quotaMessage();
      }
      return parsed.error;
    }
  } catch {
    // not JSON
  }
  return raw || fallback;
}

export async function compressImageDataUrl(
  dataUrl: string,
  maxBytes = FALLBACK_MAX_PHOTO_DATA_URL_LEN
): Promise<string> {
  if (!dataUrl.startsWith('data:image/')) return dataUrl;
  if (dataUrl.length <= maxBytes) return dataUrl;

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const attempts = [
        { maxDim: 1400, quality: 0.74 },
        { maxDim: 1200, quality: 0.66 },
        { maxDim: 1000, quality: 0.58 },
        { maxDim: 820, quality: 0.5 },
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
      reject(new Error('Image is still too large. Please try a smaller photo.'));
    };
    img.onerror = () => reject(new Error('Could not read the image file.'));
    img.src = dataUrl;
  });
}

export function mergeUploadedPhotosIntoPortfolio(
  current: PortfolioData,
  newPhotos: RemotePhotoDoc[]
): PortfolioData {
  const categorySet = new Set(current.sportCategories);
  const sportsPhotos = [...current.sportsPhotos];
  const carShoots: CarShoot[] = current.carShoots.map((s) => ({ ...s, frames: [...s.frames] }));
  const portraitShoots: PortraitShoot[] = current.portraitShoots.map((s) => ({
    ...s,
    frames: [...s.frames],
  }));

  for (const p of newPhotos) {
    if (p.section === 'sports') {
      if (p.groupName.trim()) categorySet.add(p.groupName.trim());
      sportsPhotos.unshift({
        id: p.id,
        title: p.title,
        sport: p.groupName,
        event: p.subtitle || 'Event',
        imageUrl: p.imageUrl,
        alt: p.alt || p.groupName,
        location: p.location,
        date: p.date,
        caption: p.caption,
        aspect: p.aspect,
        exif: DEFAULT_EXIF,
      });
    } else if (p.section === 'cars') {
      const frame: PhotoFrame = {
        id: p.id,
        title: p.title,
        imageUrl: p.imageUrl,
        alt: p.alt || p.groupName,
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
        existing.frames.unshift(frame);
      } else {
        carShoots.unshift({
          id: `shoot-car-${sanitizeId(p.groupName)}`,
          title: p.groupName,
          vehicle: p.subtitle || '',
          location: p.location,
          date: p.date,
          summary: p.caption,
          coverImage: p.imageUrl,
          coverAlt: frame.alt,
          frames: [frame],
        });
      }
    } else if (p.section === 'portraits') {
      const frame: PhotoFrame = {
        id: p.id,
        title: p.title,
        imageUrl: p.imageUrl,
        alt: p.alt || p.groupName,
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
        existing.frames.unshift(frame);
      } else {
        portraitShoots.unshift({
          id: `shoot-port-${sanitizeId(p.groupName)}`,
          title: p.groupName,
          subject: p.subtitle || '',
          location: p.location,
          date: p.date,
          summary: p.caption,
          coverImage: p.imageUrl,
          coverAlt: frame.alt,
          frames: [frame],
        });
      }
    }
  }

  return {
    ...current,
    sportCategories: Array.from(categorySet),
    sportsPhotos,
    carShoots,
    portraitShoots,
  };
}

export interface GalleryMetadataUpdate {
  section: 'sports' | 'cars' | 'portraits';
  groupName: string;
  subtitle: string;
  location: string;
  date: string;
}

export function updateGalleryInPortfolio(
  current: PortfolioData,
  photoIds: string[],
  update: GalleryMetadataUpdate
): PortfolioData {
  const idSet = new Set(photoIds);
  const groupName = update.groupName.trim();
  const subtitle = update.subtitle.trim();
  const location = update.location.trim();
  const date = update.date.trim();

  if (update.section === 'sports') {
    const categorySet = new Set(current.sportCategories);
    if (groupName) categorySet.add(groupName);
    const eventLabel = subtitle || 'Event';
    return {
      ...current,
      sportCategories: Array.from(categorySet),
      sportsPhotos: current.sportsPhotos.map((p) =>
        idSet.has(p.id)
          ? {
              ...p,
              sport: groupName,
              event: eventLabel,
              title: eventLabel,
              alt: eventLabel,
              location,
              date,
            }
          : p
      ),
    };
  }

  if (update.section === 'cars') {
    const matchingFrames: PhotoFrame[] = [];
    const remainingShoots: CarShoot[] = [];

    for (const shoot of current.carShoots) {
      const kept: PhotoFrame[] = [];
      for (const frame of shoot.frames) {
        if (idSet.has(frame.id)) {
          matchingFrames.push({
            ...frame,
            title: groupName,
            alt: groupName,
            location,
            date,
          });
        } else {
          kept.push(frame);
        }
      }
      if (kept.length > 0) {
        remainingShoots.push({
          ...shoot,
          coverImage: kept[0].imageUrl,
          coverAlt: kept[0].alt,
          frames: kept,
        });
      }
    }

    if (matchingFrames.length > 0) {
      const existingTarget = remainingShoots.find(
        (s) => s.title.toLowerCase() === groupName.toLowerCase()
      );
      if (existingTarget) {
        existingTarget.frames = [...matchingFrames, ...existingTarget.frames];
        existingTarget.vehicle = subtitle || existingTarget.vehicle;
        existingTarget.location = location;
        existingTarget.date = date;
      } else {
        remainingShoots.unshift({
          id: `shoot-car-${sanitizeId(groupName)}`,
          title: groupName,
          vehicle: subtitle,
          location,
          date,
          summary: matchingFrames[0].caption || '',
          coverImage: matchingFrames[0].imageUrl,
          coverAlt: groupName,
          frames: matchingFrames,
        });
      }
    }

    return {
      ...current,
      carShoots: remainingShoots,
    };
  }

  // portraits
  const matchingFrames: PhotoFrame[] = [];
  const remainingShoots: PortraitShoot[] = [];

  for (const shoot of current.portraitShoots) {
    const kept: PhotoFrame[] = [];
    for (const frame of shoot.frames) {
      if (idSet.has(frame.id)) {
        matchingFrames.push({
          ...frame,
          title: groupName,
          alt: groupName,
          location,
          date,
        });
      } else {
        kept.push(frame);
      }
    }
    if (kept.length > 0) {
      remainingShoots.push({
        ...shoot,
        coverImage: kept[0].imageUrl,
        coverAlt: kept[0].alt,
        frames: kept,
      });
    }
  }

  if (matchingFrames.length > 0) {
    const existingTarget = remainingShoots.find(
      (s) => s.title.toLowerCase() === groupName.toLowerCase()
    );
    if (existingTarget) {
      existingTarget.frames = [...matchingFrames, ...existingTarget.frames];
      existingTarget.subject = subtitle || existingTarget.subject;
      existingTarget.location = location;
      existingTarget.date = date;
    } else {
      remainingShoots.unshift({
        id: `shoot-port-${sanitizeId(groupName)}`,
        title: groupName,
        subject: subtitle,
        location,
        date,
        summary: matchingFrames[0].caption || '',
        coverImage: matchingFrames[0].imageUrl,
        coverAlt: groupName,
        frames: matchingFrames,
      });
    }
  }

  return {
    ...current,
    portraitShoots: remainingShoots,
  };
}

export async function updateGalleryInCloud(
  ownerUid: string,
  photoIds: string[],
  update: GalleryMetadataUpdate,
  currentSettings: { customLogoUrl?: string; sportCategories: string[]; hiddenIds: string[] }
): Promise<void> {
  const groupName = update.groupName.trim().slice(0, 120);
  const subtitle = update.subtitle.trim().slice(0, 140);
  const location = update.location.trim().slice(0, 120);
  const date = update.date.trim().slice(0, 40);
  const displayTitle =
    update.section === 'sports'
      ? (subtitle || groupName).slice(0, 140)
      : groupName.slice(0, 140);

  if (!groupName) {
    throw new Error(update.section === 'sports' ? 'Sport is required.' : 'Title is required.');
  }

  const fields = {
    groupName,
    subtitle,
    title: displayTitle,
    location,
    date,
    alt: displayTitle.slice(0, 240),
  };

  // Update in Firestore batches (max 500 ops per batch)
  const chunkSize = 400;
  for (let i = 0; i < photoIds.length; i += chunkSize) {
    const chunk = photoIds.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const id of chunk) {
      batch.update(doc(db, 'photos', id), fields);
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `photos/batch`);
    }
  }

  if (update.section === 'sports' && !currentSettings.sportCategories.includes(groupName)) {
    await saveSettingsDoc(ownerUid, {
      ...currentSettings,
      sportCategories: [...currentSettings.sportCategories, groupName],
    });
  }
}

export function removePhotoFromPortfolio(current: PortfolioData, photoId: string): PortfolioData {
  return {
    ...current,
    sportsPhotos: current.sportsPhotos.filter((p) => p.id !== photoId),
    carShoots: current.carShoots
      .map((s) => ({ ...s, frames: s.frames.filter((f) => f.id !== photoId) }))
      .filter((s) => s.frames.length > 0),
    portraitShoots: current.portraitShoots
      .map((s) => ({ ...s, frames: s.frames.filter((f) => f.id !== photoId) }))
      .filter((s) => s.frames.length > 0),
  };
}

function mergeRemoteIntoPortfolio(
  photos: RemotePhotoDoc[],
  videos: RemoteVideoDoc[],
  settings: RemoteSettingsDoc | null
): {
  portfolio: PortfolioData;
  remotePhotoIds: string[];
  remoteVideoIds: string[];
  hiddenIds: string[];
} {
  const hiddenIds = settings?.hiddenIds ?? [];
  const hiddenSet = new Set(hiddenIds);
  const remotePhotoIds = photos.map((p) => p.id);
  const remoteVideoIds = videos.map((v) => v.id);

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

  const sportsPhotos: SportPhoto[] = photos
    .filter((p) => p.section === 'sports' && !hiddenSet.has(p.id))
    .map((p) => ({
      id: p.id,
      title: p.title,
      sport: p.groupName,
      event: p.subtitle || 'Event',
      imageUrl: p.imageUrl,
      alt: p.alt || p.groupName,
      location: p.location,
      date: p.date,
      caption: p.caption,
      aspect: p.aspect,
      exif: DEFAULT_EXIF,
    }));

  const carShoots: CarShoot[] = [];
  for (const p of photos.filter((x) => x.section === 'cars' && !hiddenSet.has(x.id))) {
    const frame: PhotoFrame = {
      id: p.id,
      title: p.title,
      imageUrl: p.imageUrl,
      alt: p.alt || p.groupName,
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
        vehicle: p.subtitle || '',
        location: p.location,
        date: p.date,
        summary: p.caption,
        coverImage: p.imageUrl,
        coverAlt: frame.alt,
        frames: [frame],
      });
    }
  }

  const portraitShoots: PortraitShoot[] = [];
  for (const p of photos.filter((x) => x.section === 'portraits' && !hiddenSet.has(x.id))) {
    const frame: PhotoFrame = {
      id: p.id,
      title: p.title,
      imageUrl: p.imageUrl,
      alt: p.alt || p.groupName,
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
        subject: p.subtitle || '',
        location: p.location,
        date: p.date,
        summary: p.caption,
        coverImage: p.imageUrl,
        coverAlt: frame.alt,
        frames: [frame],
      });
    }
  }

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

  return {
    portfolio: {
      ...SEED_PORTFOLIO,
      customLogoUrl: settings?.customLogoUrl || undefined,
      sportCategories: Array.from(categorySet),
      sportsPhotos,
      carShoots,
      portraitShoots,
      videos: uploadedVideos,
      inquiries: [],
    },
    remotePhotoIds,
    remoteVideoIds,
    hiddenIds,
  };
}

export async function loadRemotePortfolio() {
  const photos: RemotePhotoDoc[] = [];
  const videos: RemoteVideoDoc[] = [];
  let settings: RemoteSettingsDoc | null = null;

  // Load ALL photos per section in parallel with clean equality pagination so galleries never get cut off at 200
  // (alphabetical doc IDs start with "cars-", which previously hid later shoots, portraits, and sports!)
  try {
    const PHOTO_PAGE_SIZE = 500;
    const sections: Array<'sports' | 'cars' | 'portraits'> = ['sports', 'cars', 'portraits'];
    const perSection = await Promise.all(
      sections.map(async (section) => {
        const rows: RemotePhotoDoc[] = [];
        let lastDoc: QueryDocumentSnapshot<DocumentData> | null = null;
        while (true) {
          const pq: Query<DocumentData> = lastDoc
            ? query(
                collection(db, 'photos'),
                where('section', '==', section),
                startAfter(lastDoc),
                limit(PHOTO_PAGE_SIZE)
              )
            : query(
                collection(db, 'photos'),
                where('section', '==', section),
                limit(PHOTO_PAGE_SIZE)
              );
          const snap = await getDocs(pq);
          for (const d of snap.docs) {
            rows.push(d.data() as RemotePhotoDoc);
          }
          if (snap.docs.length < PHOTO_PAGE_SIZE) break;
          lastDoc = snap.docs[snap.docs.length - 1];
        }
        return rows;
      })
    );
    for (const rows of perSection) {
      photos.push(...rows);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'photos');
  }

  try {
    const VIDEO_PAGE_SIZE = 200;
    let lastVideoDoc: QueryDocumentSnapshot<DocumentData> | null = null;
    while (true) {
      const vq: Query<DocumentData> = lastVideoDoc
        ? query(
            collection(db, 'videos'),
            where('category', 'in', ['Sports', 'Cars', 'Portraits', 'Other']),
            startAfter(lastVideoDoc),
            limit(VIDEO_PAGE_SIZE)
          )
        : query(
            collection(db, 'videos'),
            where('category', 'in', ['Sports', 'Cars', 'Portraits', 'Other']),
            limit(VIDEO_PAGE_SIZE)
          );
      const snap = await getDocs(vq);
      for (const d of snap.docs) {
        videos.push(d.data() as RemoteVideoDoc);
      }
      if (snap.docs.length < VIDEO_PAGE_SIZE) break;
      lastVideoDoc = snap.docs[snap.docs.length - 1];
    }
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

export interface UploadProgress {
  done: number;
  total: number;
  percent: number;
  label: string;
}

const uploadedCloudinaryUrlCache = new Map<string, string>();

function fingerprintImage(dataUrl: string): string {
  const len = dataUrl.length;
  const head = dataUrl.slice(0, 128);
  const midStart = Math.max(0, Math.floor(len / 2) - 64);
  const mid = dataUrl.slice(midStart, midStart + 128);
  const tail = dataUrl.slice(Math.max(0, len - 128));
  return `${len}:${head}:${mid}:${tail}`;
}

export async function uploadPhotosToCloud(
  ownerUid: string,
  drafts: UploadWorkDraft[],
  currentSettings: { customLogoUrl?: string; sportCategories: string[]; hiddenIds: string[] },
  onProgress?: (progress: UploadProgress) => void
): Promise<RemotePhotoDoc[]> {
  const nowLabel = new Date().toLocaleString('en-US', { month: 'short', year: 'numeric' });
  const categories = new Set(currentSettings.sportCategories);
  let categoryAdded = false;

  const photoDrafts = shuffleArray(drafts).filter((d) => d.kind !== 'video');
  const total = photoDrafts.length;
  if (total === 0) return [];

  const fileFractions = new Array<number>(total).fill(0);
  let completed = 0;

  // Always host photos on Cloudinary CDN by default so large image blobs never hit Firestore limits
  const prepWeight = 90;

  const emitUploadProgress = () => {
    const sum = fileFractions.reduce((acc, v) => acc + v, 0);
    const percent = Math.min(prepWeight, Math.round((sum / total) * prepWeight));
    onProgress?.({
      done: completed,
      total,
      percent,
      label: `Uploading photos (${completed} / ${total})…`,
    });
  };

  emitUploadProgress();

  // Upload images in parallel (up to 6 concurrent uploads for much faster bulk shoots)
  // Reuse any Cloudinary URL already uploaded earlier in this session so retries never create duplicates.
  const uploadedUrls = new Array<string>(total);
  const fingerprints = photoDrafts.map((d) => fingerprintImage(d.imageUrl));
  const concurrency = Math.min(6, total);
  let nextIndex = 0;

  const worker = async () => {
    while (true) {
      const idx = nextIndex;
      nextIndex += 1;
      if (idx >= total) break;
      const draft = photoDrafts[idx];
      if (draft.kind === 'video') continue;
      const fp = fingerprints[idx];
      const cachedUrl = uploadedCloudinaryUrlCache.get(fp);
      if (cachedUrl) {
        uploadedUrls[idx] = cachedUrl;
      } else {
        const freshUrl = await uploadImageToCloudinary(
          draft.imageUrl,
          draft.kind,
          (fraction) => {
            fileFractions[idx] = fraction;
            emitUploadProgress();
          }
        );
        uploadedCloudinaryUrlCache.set(fp, freshUrl);
        uploadedUrls[idx] = freshUrl;
      }
      fileFractions[idx] = 1;
      completed += 1;
      emitUploadProgress();
    }
  };

  await Promise.all(Array.from({ length: concurrency }, () => worker()));

  const created: RemotePhotoDoc[] = [];
  const docsToWrite: Array<{ id: string; data: Record<string, unknown>; byteSize: number }> = [];

  for (let idx = 0; idx < total; idx += 1) {
    const draft = photoDrafts[idx];
    if (draft.kind === 'video') continue;
    const id = makeUniqueId(draft.kind);
    const imageUrl = uploadedUrls[idx];

    const groupName = draft.groupName.trim().slice(0, 120) || 'Gallery';
    const title = draft.title.trim().slice(0, 140) || groupName.slice(0, 140);
    const subtitle = draft.subtitle?.trim().slice(0, 140) || '';
    const location = draft.location.trim().slice(0, 120);
    const dateVal = draft.date.trim().slice(0, 40) || nowLabel;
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
      imageUrl,
      alt: groupName.slice(0, 240),
      location,
      date: dateVal,
      caption,
      aspect,
      ownerId: ownerUid,
      createdAt: serverTimestamp(),
    };
    if (subtitle) {
      docData.subtitle = subtitle;
    }

    const byteSize = imageUrl.length + groupName.length + title.length + subtitle.length + caption.length + 512;
    docsToWrite.push({ id, data: docData, byteSize });
    created.push({
      id,
      section: draft.kind,
      groupName,
      title,
      subtitle: subtitle || undefined,
      imageUrl,
      alt: groupName.slice(0, 240),
      location,
      date: dateVal,
      caption,
      aspect,
      ownerId: ownerUid,
    });
  }

  // Group docs into small, reliable Firestore batches (max 10 docs OR 800KB per commit)
  // Large 60+ doc atomic transactions can stall/timeout on free-tier Firestore; 10-doc chunks finish quickly & report progress.
  const MAX_BATCH_BYTES = 800_000;
  const MAX_BATCH_DOCS = 10;
  const batches: Array<Array<{ id: string; data: Record<string, unknown>; byteSize: number }>> = [];
  let currentBatch: Array<{ id: string; data: Record<string, unknown>; byteSize: number }> = [];
  let currentBytes = 0;

  for (const item of docsToWrite) {
    if (
      currentBatch.length > 0 &&
      (currentBatch.length >= MAX_BATCH_DOCS || currentBytes + item.byteSize > MAX_BATCH_BYTES)
    ) {
      batches.push(currentBatch);
      currentBatch = [];
      currentBytes = 0;
    }
    currentBatch.push(item);
    currentBytes += item.byteSize;
  }
  if (currentBatch.length > 0) {
    batches.push(currentBatch);
  }

  // Commit photo metadata via direct Firestore REST :commit API using the signed-in owner's ID token.
  // This bypasses WebChannel streaming hangs/silent SDK retry loops so saves complete in ~1s or return the exact error immediately.
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('You must be signed in as the portfolio owner to save photos.');
  }
  const idToken = await currentUser.getIdToken();
  const commitUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId
  )}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}/documents:commit`;
  const docPrefix = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/photos`;

  const commitRestChunk = async (
    chunk: Array<{ id: string; data: Record<string, unknown>; byteSize: number }>
  ) => {
    const writes = chunk.map((item) => {
      const fields: Record<string, { stringValue: string }> = {};
      for (const [k, v] of Object.entries(item.data)) {
        if (k === 'createdAt') continue;
        if (typeof v === 'string') {
          fields[k] = { stringValue: v };
        }
      }
      return {
        update: {
          name: `${docPrefix}/${item.id}`,
          fields,
        },
        updateTransforms: [
          {
            fieldPath: 'createdAt',
            setToServerValue: 'REQUEST_TIME',
          },
        ],
        currentDocument: { exists: false },
      };
    });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(commitUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ writes }),
        signal: controller.signal,
      });

      if (!response.ok) {
        let message = `Database save failed (${response.status}).`;
        try {
          const payload = (await response.json()) as {
            error?: { message?: string; status?: string };
          };
          if (payload?.error?.message) {
            message = payload.error.message;
          }
        } catch {
          // ignore JSON parse error
        }
        throw new Error(message);
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error('Saving to the database timed out after 20 seconds. Please try again.');
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  };

  let savedDocs = 0;
  for (let i = 0; i < batches.length; i += 1) {
    const chunk = batches[i];
    const startPercent = prepWeight + Math.round((savedDocs / total) * (98 - prepWeight));
    onProgress?.({
      done: savedDocs,
      total,
      percent: Math.min(98, startPercent),
      label: `Saving ${savedDocs} / ${total} photos to your portfolio…`,
    });

    try {
      await commitRestChunk(chunk);
    } catch (firstErr) {
      const msg = firstErr instanceof Error ? firstErr.message.toLowerCase() : '';
      if (
        msg.includes('quota') ||
        msg.includes('permission') ||
        msg.includes('unauthenticated') ||
        msg.includes('already exists')
      ) {
        handleFirestoreError(firstErr, OperationType.CREATE, 'photos/batch');
      }
      // Retry once after a brief pause on transient network hiccups
      await new Promise((res) => setTimeout(res, 1000));
      try {
        await commitRestChunk(chunk);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'photos/batch');
      }
    }

    savedDocs += chunk.length;
    const endPercent = prepWeight + Math.round((savedDocs / total) * (98 - prepWeight));
    onProgress?.({
      done: savedDocs,
      total,
      percent: Math.min(98, endPercent),
      label: `Saved ${savedDocs} / ${total} photos…`,
    });
  }

  if (categoryAdded) {
    await saveSettingsDoc(ownerUid, {
      ...currentSettings,
      sportCategories: Array.from(categories),
    });
  }

  // Clear cached URLs now that all docs are saved cleanly
  for (const fp of fingerprints) {
    uploadedCloudinaryUrlCache.delete(fp);
  }

  onProgress?.({
    done: total,
    total,
    percent: 100,
    label: 'Done!',
  });

  return created;
}

export async function uploadVideoToCloud(
  ownerUid: string,
  draft: UploadWorkDraft
): Promise<VideoItem> {
  const id = makeUniqueId('vid');
  const nowLabel = new Date().toLocaleString('en-US', { month: 'short', year: 'numeric' });
  const rawCat = draft.groupName.trim();
  const category: 'Sports' | 'Cars' | 'Portraits' | 'Other' =
    rawCat === 'Sports' || rawCat === 'Cars' || rawCat === 'Portraits' ? rawCat : 'Other';
  const title = draft.title.trim().slice(0, 140) || 'Untitled Video';
  const duration = (draft.subtitle?.trim() || '01:00').slice(0, 24);
  const note = (draft.caption.trim() || '').slice(0, 400);
  const date = draft.date.trim().slice(0, 40) || nowLabel;
  const videoUrl = draft.videoUrl?.trim().slice(0, 1000) || undefined;
  const frameTone: VideoItem['frameTone'] =
    category === 'Cars' ? 'slate' : category === 'Sports' ? 'amber' : 'neutral';

  const docData: Record<string, unknown> = {
    id,
    title,
    category,
    duration,
    date,
    note,
    aspectLabel: '16:9 · Video',
    frameTone,
    ownerId: ownerUid,
    createdAt: serverTimestamp(),
  };
  if (videoUrl) {
    docData.videoUrl = videoUrl;
  }

  try {
    await setDoc(doc(db, 'videos', id), docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `videos/${id}`);
  }

  return {
    id,
    title,
    category,
    duration,
    date,
    note,
    videoUrl,
    aspectLabel: '16:9 · Video',
    frameTone,
  };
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
): Promise<string> {
  let finalUrl = '';
  if (logoUrl) {
    finalUrl = isCloudinaryConfigured()
      ? await uploadImageToCloudinary(logoUrl, 'logo')
      : await compressImageDataUrl(logoUrl, 220000);
  }
  await saveSettingsDoc(ownerUid, {
    ...currentSettings,
    customLogoUrl: finalUrl || undefined,
  });
  return finalUrl;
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
