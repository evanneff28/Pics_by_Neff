import { PortfolioData } from '../types/portfolio';
import { SEED_PORTFOLIO } from '../data/seedPortfolio';
import { STORAGE_KEY, loadPortfolioFromStorage, savePortfolioToStorage } from './portfolio';

const DB_NAME = 'evan_neff_portfolio_db';
const DB_VERSION = 1;
const STORE_NAME = 'portfolio';
const RECORD_KEY = 'state';

function normalizePortfolio(parsed: Partial<PortfolioData> | null | undefined): PortfolioData {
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
    sportCategories:
      Array.isArray(parsed.sportCategories) && parsed.sportCategories.length > 0
        ? parsed.sportCategories
        : SEED_PORTFOLIO.sportCategories,
    portraitShoots: Array.isArray(parsed.portraitShoots)
      ? parsed.portraitShoots
      : SEED_PORTFOLIO.portraitShoots,
    videos: Array.isArray(parsed.videos) ? parsed.videos : SEED_PORTFOLIO.videos,
    inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
  };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
  });
}

export async function loadPortfolioAsync(): Promise<PortfolioData> {
  if (typeof window === 'undefined') return SEED_PORTFOLIO;
  if (!('indexedDB' in window)) {
    return loadPortfolioFromStorage();
  }
  try {
    const db = await openDb();
    const record = await new Promise<Partial<PortfolioData> | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(RECORD_KEY);
      req.onsuccess = () => resolve(req.result as Partial<PortfolioData> | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (record) {
      return normalizePortfolio(record);
    }
    // Migrate any existing localStorage data seamlessly
    const migrated = loadPortfolioFromStorage();
    return migrated;
  } catch {
    return loadPortfolioFromStorage();
  }
}

export async function savePortfolioAsync(data: PortfolioData): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  // Keep lightweight localStorage copy when it fits, while always using IndexedDB for large uploads
  savePortfolioToStorage(data);
  if (!('indexedDB' in window)) {
    return true;
  }
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(data, RECORD_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export async function clearPortfolioAsync(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  if (!('indexedDB' in window)) return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(RECORD_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    // ignore IndexedDB errors
  }
}
