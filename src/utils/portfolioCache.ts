import { PortfolioData } from '../types/portfolio';

const DB_NAME = 'pics_by_neff_cache_v2';
const LEGACY_DB_NAME = 'pics_by_neff_cache_v1';
const DB_VERSION = 1;
const STORE_NAME = 'snapshot';
const CACHE_KEY = 'portfolio';

// Avoid re-reading Firestore on every tab switch/refresh (owner edits update cache immediately)
export const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

export interface CachedPortfolioSnapshot {
  portfolio: PortfolioData;
  remotePhotoIds: string[];
  remoteVideoIds: string[];
  hiddenIds: string[];
  cachedAt: number;
}

function openCacheDb(name = DB_NAME): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(name, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Cache open failed'));
  });
}

async function readSnapshotFromDb(name: string): Promise<CachedPortfolioSnapshot | null> {
  try {
    const db = await openCacheDb(name);
    const record = await new Promise<CachedPortfolioSnapshot | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(CACHE_KEY);
      req.onsuccess = () => resolve(req.result as CachedPortfolioSnapshot | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!record || !record.portfolio || typeof record.cachedAt !== 'number') {
      return null;
    }
    return record;
  } catch {
    return null;
  }
}

export async function loadCachedPortfolio(): Promise<CachedPortfolioSnapshot | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return null;
  const current = await readSnapshotFromDb(DB_NAME);
  if (current) return current;
  // Fall back to older v1 snapshot (treated as stale so it still refreshes when DB allows)
  const legacy = await readSnapshotFromDb(LEGACY_DB_NAME);
  if (legacy) {
    return { ...legacy, cachedAt: 0 };
  }
  return null;
}

export async function saveCachedPortfolio(snapshot: CachedPortfolioSnapshot): Promise<void> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return;
  try {
    const db = await openCacheDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(
        {
          ...snapshot,
          // Never cache private booking inquiries in shared browser storage
          portfolio: { ...snapshot.portfolio, inquiries: [] },
        },
        CACHE_KEY
      );
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    // Cache is best-effort
  }
}

export function isCacheFresh(snapshot: CachedPortfolioSnapshot | null): boolean {
  if (!snapshot) return false;
  return Date.now() - snapshot.cachedAt < CACHE_TTL_MS;
}
