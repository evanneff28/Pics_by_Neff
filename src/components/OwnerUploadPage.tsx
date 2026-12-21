import { useState } from 'react';
import { User, signInWithPopup, signOut } from 'firebase/auth';
import { ArrowLeft, Lock, LogOut, ShieldAlert } from 'lucide-react';
import { auth, googleProvider, isOwnerUser } from '../lib/firebase';
import { Discipline, PortfolioData } from '../types/portfolio';
import { UploadWorkDraft } from '../utils/portfolio';
import { BrandMark } from './BrandMark';
import { PublishResult, UploadPreset, UploadSection } from './UploadSection';
import { ManageGalleriesSection } from './ManageGalleriesSection';
import { GalleryMetadataUpdate, UploadProgress } from '../services/portfolioFirebase';

interface OwnerUploadPageProps {
  authReady: boolean;
  user: User | null;
  portfolio: PortfolioData;
  preset: UploadPreset | null;
  cloudError: string | null;
  isSaving: boolean;
  onPublishPhotos: (
    drafts: UploadWorkDraft[],
    onProgress?: (progress: UploadProgress) => void
  ) => Promise<PublishResult>;
  onPublishVideo: (draft: UploadWorkDraft) => Promise<PublishResult>;
  onUpdateGallery: (
    photoIds: string[],
    update: GalleryMetadataUpdate
  ) => Promise<PublishResult>;
  onDeletePhoto: (photoId: string) => Promise<PublishResult>;
  onAddPhotosToGallery: (gallery: {
    section: 'sports' | 'cars' | 'portraits';
    groupName: string;
    subtitle: string;
    location: string;
    date: string;
  }) => void;
  onUpdateLogo: (logoUrl: string) => Promise<void>;
  onJumpToSection: (kind: Discipline, groupName: string) => void;
  onResetDefaults: () => void;
  onBackHome: () => void;
}

export function OwnerUploadPage({
  authReady,
  user,
  portfolio,
  preset,
  cloudError,
  isSaving,
  onPublishPhotos,
  onPublishVideo,
  onUpdateGallery,
  onDeletePhoto,
  onAddPhotosToGallery,
  onUpdateLogo,
  onJumpToSection,
  onResetDefaults,
  onBackHome,
}: OwnerUploadPageProps) {
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const handleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in was cancelled or blocked.';
      setAuthError(msg);
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    await signOut(auth);
  };

  if (!authReady) {
    return (
      <section className="mx-auto flex max-w-lg flex-col items-center justify-center px-5 py-28 text-center">
        <p className="text-sm text-[#A1A1AA]">Checking account access…</p>
      </section>
    );
  }

  // Signed out — show private Owner Sign-In screen
  if (!user) {
    return (
      <section className="mx-auto flex max-w-md flex-col items-center px-5 py-20 sm:py-28">
        <div className="w-full rounded-xl border border-white/10 bg-[#111114] p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#3B82F6]/30 bg-[#3B82F6]/10 text-[#60A5FA]">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="mt-4 flex justify-center">
            <BrandMark
              logoUrl={portfolio.customLogoUrl}
              brandName={portfolio.photographerName}
              className="h-10 w-10"
            />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#F4F4F5]">Owner Access</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#A1A1AA]">
            This upload studio is private and only accessible to the portfolio owner accounts.
          </p>

          {authError && (
            <p className="mt-4 rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {authError}
            </p>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={handleSignIn}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#3B82F6] disabled:opacity-60 cursor-pointer"
          >
            {signingIn ? 'Opening Google Sign-In…' : 'Sign in with Google'}
          </button>

          <button
            type="button"
            onClick={onBackHome}
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#A1A1AA] hover:text-[#E4E4E7] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to site
          </button>
        </div>
      </section>
    );
  }

  // Signed in with a DIFFERENT account — lock out completely
  if (!isOwnerUser(user)) {
    return (
      <section className="mx-auto flex max-w-md flex-col items-center px-5 py-20 sm:py-28">
        <div className="w-full rounded-xl border border-red-500/20 bg-[#111114] p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-red-500/30 bg-red-500/10 text-red-400">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#F4F4F5]">Access Denied</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#A1A1AA]">
            Signed in as <span className="text-[#E4E4E7]">{user.email}</span>. This upload page is
            locked to the portfolio owner.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#3B82F6] cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-white/15 px-4 py-2 text-sm font-medium text-[#E4E4E7] hover:bg-white/5 cursor-pointer"
            >
              Back to site
            </button>
          </div>
        </div>
      </section>
    );
  }

  // Verified Owner — full Upload Studio
  return (
    <div className="pt-8">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 sm:px-8">
        <div className="flex items-center gap-3 text-sm">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 font-medium text-[#A1A1AA] hover:text-[#60A5FA] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to site
          </button>
          <span className="text-[#52525B]" aria-hidden="true">·</span>
          <span className="text-xs text-[#A1A1AA]">
            Signed in as <span className="text-[#E4E4E7]">{user.email}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-3.5 py-1.5 text-xs font-medium text-[#D4D4D8] hover:border-[#3B82F6]/60 hover:text-white cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          Sign out
        </button>
      </div>

      {cloudError && (
        <div className="mx-auto mt-4 max-w-7xl px-5 sm:px-8">
          <p className="rounded-md border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {cloudError}
          </p>
        </div>
      )}

      {isSaving && (
        <div className="mx-auto mt-4 max-w-7xl px-5 sm:px-8">
          <p className="rounded-md border border-[#3B82F6]/30 bg-[#3B82F6]/10 px-4 py-2.5 text-sm text-[#93C5FD]">
            Saving to your live portfolio…
          </p>
        </div>
      )}

      <UploadSection
        portfolio={portfolio}
        preset={preset}
        onPublishPhotos={onPublishPhotos}
        onPublishVideo={onPublishVideo}
        onUpdateLogo={(logoUrl) => {
          void onUpdateLogo(logoUrl);
        }}
        onJumpToSection={onJumpToSection}
        onResetDefaults={onResetDefaults}
      />

      <ManageGalleriesSection
        portfolio={portfolio}
        onUpdateGallery={onUpdateGallery}
        onDeletePhoto={onDeletePhoto}
        onAddPhotosToGallery={(gallery) => {
          onAddPhotosToGallery(gallery);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}
