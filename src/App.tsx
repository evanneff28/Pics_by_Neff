import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Instagram, Lock } from 'lucide-react';
import { auth, isOwnerUser } from './lib/firebase';
import {
  deletePhotoFromCloud,
  formatCloudError,
  GalleryMetadataUpdate,
  loadInquiriesFromCloud,
  loadRemotePortfolio,
  mergeUploadedPhotosIntoPortfolio,
  migrateLegacyPhotosToCloudinary,
  removePhotoFromPortfolio,
  saveCatalogSnapshotToCloud,
  submitInquiryToCloud,
  updateGalleryInCloud,
  updateGalleryInPortfolio,
  updateLogoInCloud,
  uploadPhotosToCloud,
  UploadProgress,
  uploadVideoToCloud,
} from './services/portfolioFirebase';
import {
  isCacheFresh,
  loadCachedPortfolio,
  saveCachedPortfolio,
} from './utils/portfolioCache';
import { SEED_PORTFOLIO } from './data/seedPortfolio';
import { Discipline, Inquiry, PortfolioData, SportPhoto, VideoItem } from './types/portfolio';
import { UploadWorkDraft, wrapLightboxIndex } from './utils/portfolio';
import { AppPage, Header } from './components/Header';
import { BrandMark } from './components/BrandMark';
import { HomePage } from './components/HomePage';
import { PortfolioHubPage } from './components/PortfolioHubPage';
import { SportsSection } from './components/SportsSection';
import { ShootCollectionSection, ShootSummary } from './components/ShootCollectionSection';
import { VideoSideSection } from './components/VideoSideSection';
import { OwnerUploadPage } from './components/OwnerUploadPage';
import { PublishResult, UploadPreset } from './components/UploadSection';
import { LightboxEntry, LightboxModal } from './components/LightboxModal';
import { VideoModal } from './components/VideoModal';
import { InquiryModal } from './components/InquiryModal';

function parseHashRoute(): AppPage {
  const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  if (hash === 'portfolio') return 'portfolio';
  if (hash === 'sports' || hash === 'portfolio/sports') return 'sports';
  if (hash === 'cars' || hash === 'portfolio/cars') return 'cars';
  if (hash === 'portraits' || hash === 'portfolio/portraits') return 'portraits';
  if (hash === 'video' || hash === 'portfolio/video') return 'video';
  if (hash === 'upload') return 'upload';
  return 'home';
}

const PAGE_HASH: Record<AppPage, string> = {
  home: '/',
  portfolio: '/portfolio',
  sports: '/sports',
  cars: '/cars',
  portraits: '/portraits',
  video: '/video',
  upload: '/upload',
};

function countPortfolioPhotos(data: PortfolioData): number {
  let total = data.sportsPhotos.length;
  for (const s of data.carShoots) total += s.frames.length;
  for (const s of data.portraitShoots) total += s.frames.length;
  return total;
}

export default function App() {
  const [portfolio, setPortfolio] = useState<PortfolioData>(SEED_PORTFOLIO);
  const [remotePhotoIds, setRemotePhotoIds] = useState<Set<string>>(new Set());
  const [remoteVideoIds, setRemoteVideoIds] = useState<Set<string>>(new Set());
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const isOwner = isOwnerUser(user);

  const [activePage, setActivePage] = useState<AppPage>(() => parseHashRoute());
  const [selectedSport, setSelectedSport] = useState<string>('All');
  const [activeCarShootId, setActiveCarShootId] = useState<string | null>(null);
  const [activePortraitShootId, setActivePortraitShootId] = useState<string | null>(null);

  const [lightboxState, setLightboxState] = useState<{
    items: LightboxEntry[];
    index: number;
    section: 'sports' | 'cars' | 'portraits';
  } | null>(null);
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [uploadPreset, setUploadPreset] = useState<UploadPreset | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [publicNotice, setPublicNotice] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const partialLoadRef = useRef(false);
  const ownerAutoRefreshedRef = useRef(false);
  const pendingCatalogBuildRef = useRef<{ portfolio: PortfolioData; hiddenIds: string[] } | null>(
    null
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const persistSnapshot = useCallback(
    (
      nextPortfolio: PortfolioData,
      nextPhotoIds: Set<string>,
      nextVideoIds: Set<string>,
      nextHiddenIds: string[]
    ) => {
      void saveCachedPortfolio({
        portfolio: nextPortfolio,
        remotePhotoIds: Array.from(nextPhotoIds),
        remoteVideoIds: Array.from(nextVideoIds),
        hiddenIds: nextHiddenIds,
        cachedAt: Date.now(),
      });
    },
    []
  );

  const refreshCloudPortfolio = useCallback(async (force = false) => {
    const cached = await loadCachedPortfolio();
    if (cached && mountedRef.current) {
      setPortfolio((prev) => ({
        ...cached.portfolio,
        inquiries: prev.inquiries,
      }));
      setRemotePhotoIds(new Set(cached.remotePhotoIds));
      setRemoteVideoIds(new Set(cached.remoteVideoIds));
      setHiddenIds(cached.hiddenIds);
      setPublicNotice(null);
    }

    if (!force && isCacheFresh(cached)) {
      return;
    }

    try {
      const result = await loadRemotePortfolio();
      if (!mountedRef.current) return;

      const cachedCount = cached ? countPortfolioPhotos(cached.portfolio) : 0;
      const resultCount = countPortfolioPhotos(result.portfolio);
      // If one section hit quota, keep a richer cached portfolio instead of downgrading it
      if (result.partialError && cached && cachedCount > resultCount) {
        setCloudError(result.partialError);
        setPublicNotice(null);
        return;
      }

      setPortfolio((prev) => ({
        ...result.portfolio,
        inquiries: prev.inquiries,
      }));
      setRemotePhotoIds(new Set(result.remotePhotoIds));
      setRemoteVideoIds(new Set(result.remoteVideoIds));
      setHiddenIds(result.hiddenIds);
      setPublicNotice(null);
      setCloudError(result.partialError);
      partialLoadRef.current = Boolean(result.partialError);
      await saveCachedPortfolio({
        portfolio: result.portfolio,
        remotePhotoIds: result.remotePhotoIds,
        remoteVideoIds: result.remoteVideoIds,
        hiddenIds: result.hiddenIds,
        // Mark partial results stale (0) so they keep displaying offline while retrying later
        cachedAt: result.partialError ? 0 : Date.now(),
      });

      if (result.usedFallbackScan && !result.partialError) {
        if (auth.currentUser && isOwnerUser(auth.currentUser)) {
          void saveCatalogSnapshotToCloud(
            auth.currentUser.uid,
            result.portfolio,
            result.hiddenIds
          );
        } else {
          pendingCatalogBuildRef.current = {
            portfolio: result.portfolio,
            hiddenIds: result.hiddenIds,
          };
        }
      }
    } catch (err) {
      if (!mountedRef.current) return;
      const friendly = formatCloudError(err, 'Could not load photos right now.');
      setCloudError(friendly);
      // Only show public notice if we have zero cached photos to display
      if (!cached) {
        setPublicNotice('Photos are temporarily unavailable right now. Please check back shortly.');
      }
    }
  }, []);

  // Listen to Firebase Google Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load cached/live public portfolio on startup (cache avoids wasting Firestore read quota)
  useEffect(() => {
    void refreshCloudPortfolio(false);
  }, [refreshCloudPortfolio]);

  // Load private booking inquiries ONLY when verified owner signs in, and flush any pending fast-catalog build
  useEffect(() => {
    if (!authReady || !isOwner) {
      setPortfolio((prev) => (prev.inquiries.length > 0 ? { ...prev, inquiries: [] } : prev));
      return;
    }
    if (user && pendingCatalogBuildRef.current) {
      const pending = pendingCatalogBuildRef.current;
      pendingCatalogBuildRef.current = null;
      void saveCatalogSnapshotToCloud(user.uid, pending.portfolio, pending.hiddenIds);
    }
    loadInquiriesFromCloud()
      .then((inquiries) => {
        if (!mountedRef.current) return;
        setPortfolio((prev) => ({ ...prev, inquiries }));
      })
      .catch(() => {
        // Error already logged by handleFirestoreError
      });
  }, [authReady, isOwner, user]);

  // One-time owner refresh if cache is missing sports or portraits (e.g. right after quota resets)
  useEffect(() => {
    if (!authReady || !isOwner || ownerAutoRefreshedRef.current) return;
    if (portfolio.sportsPhotos.length === 0 || portfolio.portraitShoots.length === 0) {
      ownerAutoRefreshedRef.current = true;
      void refreshCloudPortfolio(true);
    }
  }, [authReady, isOwner, portfolio.sportsPhotos.length, portfolio.portraitShoots.length, refreshCloudPortfolio]);

  // Sync page state with browser back/forward navigation
  useEffect(() => {
    const handleHashChange = () => {
      setActivePage(parseHashRoute());
      setActiveCarShootId(null);
      setActivePortraitShootId(null);
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateTo = (page: AppPage) => {
    setActivePage(page);
    if (page !== 'cars') setActiveCarShootId(null);
    if (page !== 'portraits') setActivePortraitShootId(null);
    const nextHash = PAGE_HASH[page];
    if (window.location.hash !== `#${nextHash}`) {
      window.location.hash = nextHash;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const navigatePortfolioCompat = (section?: 'sports' | 'cars' | 'portraits' | 'video') => {
    navigateTo(section ?? 'portfolio');
  };

  const carSummaries: ShootSummary[] = portfolio.carShoots.map((s) => ({
    id: s.id,
    title: s.title,
    subtitle: s.vehicle,
    location: s.location,
    date: s.date,
    summary: s.summary,
    coverImage: s.coverImage,
    coverAlt: s.coverAlt,
    frames: s.frames,
  }));

  const portraitSummaries: ShootSummary[] = portfolio.portraitShoots.map((s) => ({
    id: s.id,
    title: s.title,
    subtitle: s.subject,
    location: s.location,
    date: s.date,
    summary: s.summary,
    coverImage: s.coverImage,
    coverAlt: s.coverAlt,
    frames: s.frames,
  }));

  const handleOpenSportPhoto = (index: number, list: SportPhoto[]) => {
    const items: LightboxEntry[] = list.map((p) => ({
      ...p,
      contextLabel: `Sports · ${p.sport} · ${p.event}`,
    }));
    setLightboxState({ items, index, section: 'sports' });
  };

  const handleOpenShootFrame = (
    section: 'cars' | 'portraits',
    shoot: ShootSummary,
    index: number
  ) => {
    const prefix = section === 'cars' ? 'Car Shoot' : 'Portrait Photoshoot';
    const items: LightboxEntry[] = shoot.frames.map((frame) => ({
      ...frame,
      contextLabel: `${prefix} · ${shoot.title}`,
    }));
    setLightboxState({ items, index, section });
  };

  const currentSettings = {
    customLogoUrl: portfolio.customLogoUrl,
    sportCategories: portfolio.sportCategories,
    hiddenIds,
  };

  const handlePublishPhotos = async (
    drafts: UploadWorkDraft[],
    onProgress?: (progress: UploadProgress) => void
  ): Promise<PublishResult> => {
    if (!user || !isOwner || drafts.length === 0) {
      return { ok: false, error: 'Please sign in as the portfolio owner to upload photos.' };
    }
    setCloudError(null);
    setIsSaving(true);
    try {
      const created = await uploadPhotosToCloud(user.uid, drafts, currentSettings, onProgress);
      if (!mountedRef.current) return { ok: true };
      const nextPortfolio = mergeUploadedPhotosIntoPortfolio(portfolio, created);
      const nextPhotoIds = new Set(remotePhotoIds);
      created.forEach((doc) => nextPhotoIds.add(doc.id));
      setPortfolio(nextPortfolio);
      setRemotePhotoIds(nextPhotoIds);
      setPublicNotice(null);
      persistSnapshot(nextPortfolio, nextPhotoIds, remoteVideoIds, hiddenIds);
      if (!partialLoadRef.current) {
        void saveCatalogSnapshotToCloud(user.uid, nextPortfolio, hiddenIds);
      }
      return { ok: true };
    } catch (err) {
      const friendly = formatCloudError(err, 'Failed to upload photos.');
      if (mountedRef.current) setCloudError(friendly);
      return { ok: false, error: friendly };
    } finally {
      if (mountedRef.current) setIsSaving(false);
    }
  };

  const handlePublishVideo = async (draft: UploadWorkDraft): Promise<PublishResult> => {
    if (!user || !isOwner) {
      return { ok: false, error: 'Please sign in as the portfolio owner to add videos.' };
    }
    setCloudError(null);
    setIsSaving(true);
    try {
      const created = await uploadVideoToCloud(user.uid, draft);
      if (!mountedRef.current) return { ok: true };
      const nextPortfolio: PortfolioData = {
        ...portfolio,
        videos: [created, ...portfolio.videos],
      };
      const nextVideoIds = new Set(remoteVideoIds);
      nextVideoIds.add(created.id);
      setPortfolio(nextPortfolio);
      setRemoteVideoIds(nextVideoIds);
      persistSnapshot(nextPortfolio, remotePhotoIds, nextVideoIds, hiddenIds);
      if (!partialLoadRef.current) {
        void saveCatalogSnapshotToCloud(user.uid, nextPortfolio, hiddenIds);
      }
      return { ok: true };
    } catch (err) {
      const friendly = formatCloudError(err, 'Failed to save video.');
      if (mountedRef.current) setCloudError(friendly);
      return { ok: false, error: friendly };
    } finally {
      if (mountedRef.current) setIsSaving(false);
    }
  };

  const handleUpdateLogo = async (logoUrl: string) => {
    if (!user || !isOwner) return;
    setCloudError(null);
    setIsSaving(true);
    try {
      const finalUrl = await updateLogoInCloud(user.uid, logoUrl, currentSettings);
      if (!mountedRef.current) return;
      const nextPortfolio: PortfolioData = {
        ...portfolio,
        customLogoUrl: finalUrl || undefined,
      };
      setPortfolio(nextPortfolio);
      persistSnapshot(nextPortfolio, remotePhotoIds, remoteVideoIds, hiddenIds);
      if (!partialLoadRef.current) {
        void saveCatalogSnapshotToCloud(user.uid, nextPortfolio, hiddenIds);
      }
    } catch (err) {
      if (mountedRef.current) setCloudError(formatCloudError(err, 'Failed to update logo.'));
    } finally {
      if (mountedRef.current) setIsSaving(false);
    }
  };

  const handleUpdateGallery = async (
    photoIds: string[],
    update: GalleryMetadataUpdate
  ): Promise<PublishResult> => {
    if (!user || !isOwner) {
      return { ok: false, error: 'Please sign in as the portfolio owner to edit galleries.' };
    }
    setCloudError(null);
    setIsSaving(true);
    try {
      const remoteOnlyIds = photoIds.filter((id) => remotePhotoIds.has(id));
      if (remoteOnlyIds.length > 0) {
        await updateGalleryInCloud(user.uid, remoteOnlyIds, update, currentSettings);
      }
      if (!mountedRef.current) return { ok: true };
      const nextPortfolio = updateGalleryInPortfolio(portfolio, photoIds, update);
      setPortfolio(nextPortfolio);
      persistSnapshot(nextPortfolio, remotePhotoIds, remoteVideoIds, hiddenIds);
      if (!partialLoadRef.current) {
        void saveCatalogSnapshotToCloud(user.uid, nextPortfolio, hiddenIds);
      }
      return { ok: true };
    } catch (err) {
      const friendly = formatCloudError(err, 'Failed to update gallery.');
      if (mountedRef.current) setCloudError(friendly);
      return { ok: false, error: friendly };
    } finally {
      if (mountedRef.current) setIsSaving(false);
    }
  };

  const handleDeletePhotoFromManager = async (photoId: string): Promise<PublishResult> => {
    if (!user || !isOwner) {
      return { ok: false, error: 'Please sign in as the portfolio owner to remove photos.' };
    }
    setCloudError(null);
    setIsSaving(true);
    try {
      const isRemote = remotePhotoIds.has(photoId);
      await deletePhotoFromCloud(user.uid, photoId, isRemote, currentSettings);
      if (!mountedRef.current) return { ok: true };
      const nextPortfolio = removePhotoFromPortfolio(portfolio, photoId);
      const nextPhotoIds = new Set(remotePhotoIds);
      nextPhotoIds.delete(photoId);
      const nextHiddenIds = isRemote
        ? hiddenIds
        : Array.from(new Set([...hiddenIds, photoId]));
      setPortfolio(nextPortfolio);
      setRemotePhotoIds(nextPhotoIds);
      setHiddenIds(nextHiddenIds);
      persistSnapshot(nextPortfolio, nextPhotoIds, remoteVideoIds, nextHiddenIds);
      if (!partialLoadRef.current) {
        void saveCatalogSnapshotToCloud(user.uid, nextPortfolio, nextHiddenIds);
      }
      return { ok: true };
    } catch (err) {
      const friendly = formatCloudError(err, 'Failed to remove photo.');
      if (mountedRef.current) setCloudError(friendly);
      return { ok: false, error: friendly };
    } finally {
      if (mountedRef.current) setIsSaving(false);
    }
  };

  const handleAddPhotosToGallery = (gallery: {
    section: 'sports' | 'cars' | 'portraits';
    groupName: string;
    subtitle: string;
    location: string;
    date: string;
  }) => {
    setUploadPreset({
      kind: gallery.section,
      groupName: gallery.groupName,
      subtitle: gallery.subtitle,
      location: gallery.location,
      date: gallery.date,
      nonce: Date.now(),
    });
  };

  const handleResetDefaults = () => {
    void refreshCloudPortfolio(true);
  };

  const handleMigrateLegacyPhotos = async (
    onProgress?: (progress: UploadProgress) => void
  ): Promise<PublishResult> => {
    if (!user || !isOwner) {
      return { ok: false, error: 'Please sign in as the portfolio owner to move photos.' };
    }
    setCloudError(null);
    setIsSaving(true);
    try {
      const { nextPortfolio, nextRemotePhotoIds } = await migrateLegacyPhotosToCloudinary(
        user.uid,
        portfolio,
        remotePhotoIds,
        onProgress
      );
      if (!mountedRef.current) return { ok: true };
      setPortfolio(nextPortfolio);
      setRemotePhotoIds(nextRemotePhotoIds);
      persistSnapshot(nextPortfolio, nextRemotePhotoIds, remoteVideoIds, hiddenIds);
      if (!partialLoadRef.current) {
        void saveCatalogSnapshotToCloud(user.uid, nextPortfolio, hiddenIds);
      }
      return { ok: true };
    } catch (err) {
      const friendly = formatCloudError(err, 'Failed to move photos to Cloudinary.');
      if (mountedRef.current) setCloudError(friendly);
      return { ok: false, error: friendly };
    } finally {
      if (mountedRef.current) setIsSaving(false);
    }
  };

  const handleSubmitInquiry = (inquiry: Inquiry) => {
    void submitInquiryToCloud(inquiry).catch(() => {
      // Error logged by handleFirestoreError
    });
    if (isOwner) {
      setPortfolio((prev) => ({
        ...prev,
        inquiries: [inquiry, ...prev.inquiries],
      }));
    }
  };

  const handleJumpToUpload = (kind: Discipline, groupName = '') => {
    setUploadPreset({ kind, groupName, nonce: Date.now() });
    navigateTo('upload');
  };

  const handleJumpFromUpload = (kind: Discipline, groupName: string) => {
    if (kind === 'sports') {
      setSelectedSport(groupName || 'All');
      navigateTo('sports');
    } else if (kind === 'cars') {
      const match = portfolio.carShoots.find(
        (s) => s.title.toLowerCase() === groupName.toLowerCase()
      );
      if (match) setActiveCarShootId(match.id);
      navigateTo('cars');
    } else if (kind === 'portraits') {
      const match = portfolio.portraitShoots.find(
        (s) => s.title.toLowerCase() === groupName.toLowerCase()
      );
      if (match) setActivePortraitShootId(match.id);
      navigateTo('portraits');
    } else {
      navigateTo('video');
    }
  };

  return (
    <div id="top" className="flex min-h-screen flex-col bg-[#09090B] text-[#F4F4F5]">
      <Header
        photographerName={portfolio.photographerName}
        logoUrl={portfolio.customLogoUrl}
        activePage={activePage}
        showUploadLink={false}
        onNavigate={navigateTo}
        onBookClick={() => setInquiryOpen(true)}
      />

      {publicNotice && activePage !== 'upload' && (
        <div className="mx-auto mt-4 w-full max-w-7xl px-5 sm:px-8">
          <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-200">
            {publicNotice}
          </p>
        </div>
      )}

      <main key={activePage} className="animate-fade-up flex-1">
        {activePage === 'home' && (
          <HomePage
            portfolio={portfolio}
            onNavigatePortfolio={navigatePortfolioCompat}
            onBookClick={() => setInquiryOpen(true)}
          />
        )}

        {activePage === 'portfolio' && (
          <PortfolioHubPage
            portfolio={portfolio}
            onNavigatePage={(page) => navigateTo(page)}
          />
        )}

        {activePage === 'sports' && (
          <SportsSection
            standalone
            onBackToPortfolio={() => navigateTo('portfolio')}
            categories={portfolio.sportCategories}
            photos={portfolio.sportsPhotos}
            selectedSport={selectedSport}
            onSelectSport={setSelectedSport}
            onOpenPhoto={handleOpenSportPhoto}
          />
        )}

        {activePage === 'cars' && (
          <ShootCollectionSection
            standalone
            onBackToPortfolio={() => navigateTo('portfolio')}
            id="cars"
            heading="Cars"
            addLabel="New Car Shoot"
            addFrameLabel="Add Photos"
            shoots={carSummaries}
            activeShootId={activeCarShootId}
            onSelectShoot={setActiveCarShootId}
            onOpenFrame={(shoot, idx) => handleOpenShootFrame('cars', shoot, idx)}
          />
        )}

        {activePage === 'portraits' && (
          <ShootCollectionSection
            standalone
            onBackToPortfolio={() => navigateTo('portfolio')}
            id="portraits"
            heading="Portraits"
            addLabel="New Photoshoot"
            addFrameLabel="Add Photos"
            shoots={portraitSummaries}
            activeShootId={activePortraitShootId}
            onSelectShoot={setActivePortraitShootId}
            onOpenFrame={(shoot, idx) => handleOpenShootFrame('portraits', shoot, idx)}
          />
        )}

        {activePage === 'video' && (
          <VideoSideSection
            standalone
            onBackToPortfolio={() => navigateTo('portfolio')}
            videos={portfolio.videos}
            onPlayVideo={(video) => setActiveVideo(video)}
          />
        )}

        {activePage === 'upload' && (
          <OwnerUploadPage
            authReady={authReady}
            user={user}
            portfolio={portfolio}
            preset={uploadPreset}
            cloudError={cloudError}
            isSaving={isSaving}
            onPublishPhotos={handlePublishPhotos}
            onPublishVideo={handlePublishVideo}
            onUpdateGallery={handleUpdateGallery}
            onDeletePhoto={handleDeletePhotoFromManager}
            onAddPhotosToGallery={handleAddPhotosToGallery}
            onUpdateLogo={handleUpdateLogo}
            onMigrateLegacyPhotos={handleMigrateLegacyPhotos}
            onJumpToSection={handleJumpFromUpload}
            onResetDefaults={handleResetDefaults}
            onBackHome={() => navigateTo('home')}
          />
        )}
      </main>

      <footer className="border-t border-white/10 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-5 text-xs text-[#71717A] sm:flex-row sm:items-center sm:px-8">
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="inline-flex items-center gap-2.5 text-left transition-colors hover:text-[#E4E4E7] cursor-pointer"
          >
            <BrandMark
              logoUrl={portfolio.customLogoUrl}
              brandName={portfolio.photographerName}
              className="h-6 w-6"
            />
            <span>
              © {new Date().getFullYear()} {portfolio.photographerName}{' '}
              <span aria-hidden="true">·</span> {portfolio.location}
            </span>
          </button>
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => navigateTo('home')}
              className="hover:text-[#E4E4E7] cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => navigateTo('portfolio')}
              className="hover:text-[#E4E4E7] cursor-pointer"
            >
              Portfolio
            </button>
            <button
              type="button"
              onClick={() => navigateTo('sports')}
              className="hover:text-[#E4E4E7] cursor-pointer"
            >
              Sports
            </button>
            <button
              type="button"
              onClick={() => navigateTo('cars')}
              className="hover:text-[#E4E4E7] cursor-pointer"
            >
              Cars
            </button>
            <button
              type="button"
              onClick={() => navigateTo('portraits')}
              className="hover:text-[#E4E4E7] cursor-pointer"
            >
              Portraits
            </button>
            <button
              type="button"
              onClick={() => navigateTo('video')}
              className="hover:text-[#E4E4E7] cursor-pointer"
            >
              Videos
            </button>
            <a
              href="https://www.instagram.com/pics.by.neff/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-[#60A5FA]"
            >
              <Instagram className="h-3.5 w-3.5" aria-hidden="true" />
              @pics.by.neff
            </a>
            <a
              href={`tel:${portfolio.contactPhone.replace(/[^\d+]/g, '')}`}
              className="font-mono tabular-nums hover:text-[#E4E4E7]"
            >
              {portfolio.contactPhone}
            </a>
            <button
              type="button"
              onClick={() => navigateTo('upload')}
              aria-label={isOwner ? 'Open owner upload page' : 'Owner sign in'}
              title={isOwner ? 'Upload studio' : 'Owner sign in'}
              className="inline-flex h-6 w-6 items-center justify-center rounded text-[#52525B] transition-colors hover:text-[#60A5FA] cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </footer>

      {lightboxState && (
        <LightboxModal
          items={lightboxState.items}
          activeIndex={lightboxState.index}
          onClose={() => setLightboxState(null)}
          onNavigate={(delta) =>
            setLightboxState((prev) =>
              prev
                ? { ...prev, index: wrapLightboxIndex(prev.index, delta, prev.items.length) }
                : null
            )
          }
        />
      )}

      {activeVideo && (
        <VideoModal
          video={activeVideo}
          onClose={() => setActiveVideo(null)}
        />
      )}

      {inquiryOpen && (
        <InquiryModal
          contactPhone={portfolio.contactPhone}
          onClose={() => setInquiryOpen(false)}
          onSubmitInquiry={handleSubmitInquiry}
        />
      )}
    </div>
  );
}
