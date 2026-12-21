import { ChangeEvent, DragEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Film,
  ImagePlus,
  Link2,
  Trash2,
  Upload,
} from 'lucide-react';
import { Discipline, PortfolioData } from '../types/portfolio';
import {
  UploadWorkDraft,
  formatFileSize,
  isValidVideoOrWebUrl,
} from '../utils/portfolio';
import { BrandMark } from './BrandMark';
import { isCloudinaryConfigured } from '../services/cloudinary';
import { UploadProgress } from '../services/portfolioFirebase';

interface QueuedPhoto {
  id: string;
  title: string;
  imageUrl: string;
  sizeLabel: string;
}

export interface UploadPreset {
  kind: Discipline;
  groupName: string;
  subtitle?: string;
  location?: string;
  date?: string;
  nonce: number;
}

export interface PublishResult {
  ok: boolean;
  error?: string;
}

interface UploadSectionProps {
  portfolio: PortfolioData;
  preset: UploadPreset | null;
  onPublishPhotos: (
    drafts: UploadWorkDraft[],
    onProgress?: (progress: UploadProgress) => void
  ) => Promise<PublishResult>;
  onPublishVideo: (draft: UploadWorkDraft) => Promise<PublishResult>;
  onUpdateLogo: (logoUrl: string) => void;
  onJumpToSection: (kind: Discipline, groupName: string) => void;
  onResetDefaults: () => void;
}

function resizeImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1600;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not process image.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

export function UploadSection({
  portfolio,
  preset,
  onPublishPhotos,
  onPublishVideo,
  onUpdateLogo,
  onJumpToSection,
  onResetDefaults,
}: UploadSectionProps) {
  const [tab, setTab] = useState<'photos' | 'video' | 'logo' | 'inquiries'>('photos');
  const [logoStatus, setLogoStatus] = useState('');
  const [kind, setKind] = useState<'sports' | 'cars' | 'portraits'>('sports');
  const [groupName, setGroupName] = useState('Football');
  const [subtitle, setSubtitle] = useState('');
  const [location, setLocation] = useState('');
  const [date, setDate] = useState('Dec 2026');
  const [caption, setCaption] = useState('');
  const [queue, setQueue] = useState<QueuedPhoto[]>([]);
  const [urlInput, setUrlInput] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [prepProgress, setPrepProgress] = useState<{ done: number; total: number } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const cloudinaryActive = isCloudinaryConfigured();
  const [lastUpload, setLastUpload] = useState<{
    count: number;
    kind: Discipline;
    groupName: string;
  } | null>(null);

  // Video tab state
  const [videoTitle, setVideoTitle] = useState('');
  const [videoCategory, setVideoCategory] = useState<'Sports' | 'Cars' | 'Portraits' | 'Other'>('Cars');
  const [videoDuration, setVideoDuration] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoNote, setVideoNote] = useState('');
  const [videoError, setVideoError] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!preset) return;
    setLastUpload(null);
    setErrors({});
    if (preset.kind === 'video') {
      setTab('video');
      if (
        preset.groupName === 'Sports' ||
        preset.groupName === 'Cars' ||
        preset.groupName === 'Portraits' ||
        preset.groupName === 'Other'
      ) {
        setVideoCategory(preset.groupName);
      }
      return;
    }
    setTab('photos');
    setKind(preset.kind);
    if (preset.groupName) {
      setGroupName(preset.groupName);
    } else if (preset.kind === 'sports') {
      setGroupName(portfolio.sportCategories[0] || 'Football');
    } else {
      setGroupName('');
    }
    if (preset.subtitle !== undefined) setSubtitle(preset.subtitle);
    if (preset.location !== undefined) setLocation(preset.location);
    if (preset.date !== undefined) setDate(preset.date);
  }, [preset, portfolio.sportCategories]);

  const handleSelectKind = (next: 'sports' | 'cars' | 'portraits') => {
    setKind(next);
    setErrors({});
    setLastUpload(null);
    if (next === 'sports') {
      setGroupName(portfolio.sportCategories[0] || 'Football');
    } else {
      setGroupName('');
    }
  };

  const ingestFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((file) => file.type.startsWith('image/'));
    if (files.length === 0) {
      setErrors((prev) => ({
        ...prev,
        files: 'Please choose image files (JPG, PNG, or WebP).',
      }));
      return;
    }
    setProcessing(true);
    setPrepProgress({ done: 0, total: files.length });
    setErrors((prev) => ({ ...prev, files: '' }));
    setLastUpload(null);

    const results = new Array<QueuedPhoto | null>(files.length).fill(null);
    let doneCount = 0;
    let nextIdx = 0;
    const workerCount = Math.min(4, files.length);

    const prepWorker = async () => {
      while (true) {
        const i = nextIdx;
        nextIdx += 1;
        if (i >= files.length) break;
        const file = files[i];
        try {
          const dataUrl = await resizeImageFile(file);
          results[i] = {
            id: `q-${Date.now().toString(36)}-${i}-${Math.random().toString(36).slice(2, 6)}`,
            title: '',
            imageUrl: dataUrl,
            sizeLabel: formatFileSize(file.size),
          };
        } catch {
          // skip unreadable image
        }
        doneCount += 1;
        setPrepProgress({ done: doneCount, total: files.length });
      }
    };

    await Promise.all(Array.from({ length: workerCount }, () => prepWorker()));
    const loaded = results.filter((item): item is QueuedPhoto => item !== null);
    setProcessing(false);
    setPrepProgress(null);
    if (loaded.length === 0) {
      setErrors((prev) => ({
        ...prev,
        files: 'Could not read those image files. Try JPG, PNG, or WebP.',
      }));
      return;
    }
    setQueue((prev) => [...prev, ...loaded]);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void ingestFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void ingestFiles(e.dataTransfer.files);
    }
  };

  const handleAddUrlPhoto = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!isValidVideoOrWebUrl(trimmed) && !trimmed.startsWith('/') && !trimmed.startsWith('data:image/')) {
      setErrors((prev) => ({ ...prev, files: 'Enter a valid image URL starting with https:// or /.' }));
      return;
    }
    setQueue((prev) => [
      ...prev,
      {
        id: `u-${Date.now().toString(36)}`,
        title: `Photo ${prev.length + 1}`,
        imageUrl: trimmed,
        sizeLabel: 'Linked',
      },
    ]);
    setUrlInput('');
    setShowUrlInput(false);
    setErrors((prev) => ({ ...prev, files: '' }));
  };

  const handleRemoveQueued = (id: string) => {
    setQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const handlePublishPhotos = async (e: FormEvent) => {
    e.preventDefault();
    if (uploading) return;
    const nextErrors: Record<string, string> = {};
    if (queue.length === 0) {
      nextErrors.files = 'Add at least one photo before uploading.';
    }
    if (!groupName.trim()) {
      nextErrors.groupName =
        kind === 'sports'
          ? 'Choose or type a sport.'
          : kind === 'cars'
            ? 'Enter a shoot name for these car photos.'
            : 'Enter a photoshoot name for these portraits.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const drafts: UploadWorkDraft[] = queue.map((item) => ({
      kind,
      title: item.title.trim() || groupName.trim(),
      groupName: groupName.trim(),
      subtitle: subtitle.trim(),
      location: location.trim(),
      date: date.trim(),
      caption: caption.trim(),
      imageUrl: item.imageUrl,
    }));

    setUploading(true);
    setUploadProgress({
      done: 0,
      total: drafts.length,
      percent: 0,
      label: `Starting upload (${drafts.length} ${drafts.length === 1 ? 'photo' : 'photos'})…`,
    });
    setErrors({});
    setLastUpload(null);
    const result = await onPublishPhotos(drafts, (progress) => {
      setUploadProgress(progress);
    });
    setUploading(false);
    setUploadProgress(null);

    if (!result.ok) {
      setErrors({ submit: result.error || 'Upload failed. Your photos are still in the queue.' });
      return;
    }

    setLastUpload({ count: drafts.length, kind, groupName: groupName.trim() });
    setQueue([]);
    setCaption('');
  };

  const handlePublishVideo = async (e: FormEvent) => {
    e.preventDefault();
    if (uploading) return;
    if (!videoTitle.trim()) {
      setVideoError('Enter a title for this video.');
      return;
    }
    if (videoUrl.trim() && !isValidVideoOrWebUrl(videoUrl.trim())) {
      setVideoError('Enter a valid http(s) link for the video.');
      return;
    }
    setVideoError('');
    setUploading(true);
    const result = await onPublishVideo({
      kind: 'video',
      title: videoTitle.trim(),
      groupName: videoCategory,
      subtitle: videoDuration.trim() || '01:00',
      location: '',
      date: date.trim() || 'Dec 2026',
      caption: videoNote.trim(),
      imageUrl: '',
      videoUrl: videoUrl.trim(),
    });
    setUploading(false);

    if (!result.ok) {
      setVideoError(result.error || 'Could not save video.');
      return;
    }

    setLastUpload({ count: 1, kind: 'video', groupName: videoCategory });
    setVideoTitle('');
    setVideoDuration('');
    setVideoUrl('');
    setVideoNote('');
  };

  const existingGroups =
    kind === 'sports'
      ? portfolio.sportCategories
      : kind === 'cars'
        ? portfolio.carShoots.map((s) => s.title)
        : portfolio.portraitShoots.map((s) => s.title);

  return (
    <section
      id="upload"
      aria-labelledby="upload-heading"
      className="border-t border-white/10 bg-[#0A0A0D] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        {/* Heading + Tab Switcher */}
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-medium text-[#60A5FA]">Studio Upload</p>
            <h2
              id="upload-heading"
              className="mt-2 text-3xl font-bold tracking-tight text-[#F4F4F5] sm:text-4xl [text-wrap:balance]"
            >
              Upload your photos
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#A1A1AA] sm:text-base">
              Drop one or multiple photos below, choose whether they belong in Sports, Cars, or Portraits, and publish them straight into your portfolio.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Upload studio tabs"
            className="flex w-fit items-center gap-1 rounded-md border border-white/10 bg-[#111114] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'photos'}
              onClick={() => {
                setTab('photos');
                setLastUpload(null);
              }}
              className={`rounded px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === 'photos' ? 'bg-[#222228] text-[#F4F4F5]' : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              Photos
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'video'}
              onClick={() => {
                setTab('video');
                setLastUpload(null);
              }}
              className={`rounded px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === 'video' ? 'bg-[#222228] text-[#F4F4F5]' : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              Video
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'logo'}
              onClick={() => {
                setTab('logo');
                setLastUpload(null);
              }}
              className={`rounded px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === 'logo' ? 'bg-[#222228] text-[#F4F4F5]' : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              Logo
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'inquiries'}
              onClick={() => {
                setTab('inquiries');
                setLastUpload(null);
              }}
              className={`rounded px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === 'inquiries'
                  ? 'bg-[#222228] text-[#F4F4F5]'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              Inquiries ({portfolio.inquiries.length})
            </button>
          </div>
        </div>

        {/* Confirmation Banner */}
        {lastUpload && (
          <div
            role="status"
            className="animate-fade-up mt-8 flex flex-col gap-3 rounded-lg border border-[#3B82F6]/40 bg-[#3B82F6]/10 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-center gap-3 text-sm text-[#F4F4F5]">
              <Check className="h-4 w-4 text-[#60A5FA] shrink-0" aria-hidden="true" />
              <span>
                Added {lastUpload.count}{' '}
                {lastUpload.kind === 'video'
                  ? 'video'
                  : lastUpload.count === 1
                    ? 'photo'
                    : 'photos'}{' '}
                to <strong className="font-semibold">{lastUpload.groupName}</strong>.
              </span>
            </div>
            <button
              type="button"
              onClick={() => onJumpToSection(lastUpload.kind, lastUpload.groupName)}
              className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-[#60A5FA] hover:underline hover:underline-offset-4 cursor-pointer"
            >
              View in{' '}
              {lastUpload.kind === 'sports'
                ? 'Sports'
                : lastUpload.kind === 'cars'
                  ? 'Cars'
                  : lastUpload.kind === 'portraits'
                    ? 'Portraits'
                    : 'Video'}
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Workspace Card */}
        <div className="mt-8 rounded-xl border border-white/10 bg-[#111114] p-5 sm:p-8">
          {tab === 'photos' && (
            <form onSubmit={handlePublishPhotos} noValidate className="space-y-8">
              {/* Step 1: Dropzone */}
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-[#F4F4F5]">1. Select photos</span>
                  <button
                    type="button"
                    onClick={() => setShowUrlInput((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
                  >
                    <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {showUrlInput ? 'Hide URL input' : 'Add by image link instead'}
                  </button>
                </div>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={handleDrop}
                  className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-12 text-center transition-colors ${
                    dragging
                      ? 'border-[#3B82F6] bg-[#3B82F6]/10'
                      : 'border-white/20 bg-[#09090B] hover:border-white/35'
                  }`}
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#3B82F6]/10 text-[#60A5FA]">
                    <ImagePlus className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <p className="mt-4 text-base font-medium text-[#F4F4F5]">
                    {processing && prepProgress
                      ? `Preparing photos (${prepProgress.done}/${prepProgress.total})…`
                      : processing
                        ? 'Preparing photos…'
                        : 'Drag and drop photos here'}
                  </p>
                  <p className="mt-1 text-xs text-[#A1A1AA]">
                    JPG, PNG, or WebP · Upload one photo or an entire shoot at once
                  </p>
                  <input
                    ref={fileInputRef}
                    id="photo-upload-input"
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-5 inline-flex items-center gap-2 rounded-md bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 hover:bg-[#3B82F6] active:scale-[0.98] cursor-pointer"
                  >
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    Choose Photos
                  </button>
                </div>

                {showUrlInput && (
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      aria-label="Image URL"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="https://example.com/photo.jpg"
                      className="flex-1 rounded-md border border-white/15 bg-[#09090B] px-3 py-2.5 text-sm text-[#F4F4F5] placeholder:text-[#52525B]"
                    />
                    <button
                      type="button"
                      onClick={handleAddUrlPhoto}
                      className="rounded-md border border-white/15 px-4 py-2.5 text-sm font-medium text-[#F4F4F5] hover:bg-white/5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Add to Queue
                    </button>
                  </div>
                )}

                {errors.files && <p className="mt-2 text-xs text-red-400">{errors.files}</p>}

                {/* Queue Preview Grid */}
                {queue.length > 0 && (
                  <div className="mt-6">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-xs font-medium text-[#A1A1AA]">
                        Ready to publish ({queue.length})
                      </p>
                      <button
                        type="button"
                        onClick={() => setQueue([])}
                        className="text-xs text-[#A1A1AA] hover:text-red-400 cursor-pointer"
                      >
                        Clear queue
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                      {queue.map((item) => (
                        <div
                          key={item.id}
                          className="relative overflow-hidden rounded-lg border border-white/10 bg-[#09090B] p-2"
                        >
                          <img
                            src={item.imageUrl}
                            alt="Queued photo"
                            className="block max-h-40 w-full rounded object-contain bg-[#09090B]"
                          />
                          <div className="mt-2 flex items-center justify-between gap-2 px-1">
                            <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                              {item.sizeLabel}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveQueued(item.id)}
                              aria-label="Remove photo from upload queue"
                              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#71717A] hover:bg-white/5 hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Step 2: Destination & Details */}
              <div className="border-t border-white/10 pt-8 space-y-5">
                <span className="block text-sm font-semibold text-[#F4F4F5]">
                  2. Choose where they go
                </span>

                <div className="grid grid-cols-3 gap-2 max-w-md">
                  {(
                    [
                      ['sports', 'Sports'],
                      ['cars', 'Cars'],
                      ['portraits', 'Portraits'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => handleSelectKind(val)}
                      className={`rounded-md border px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                        kind === val
                          ? 'border-[#3B82F6] bg-[#3B82F6]/15 text-[#60A5FA]'
                          : 'border-white/10 bg-[#09090B] text-[#A1A1AA] hover:text-[#F4F4F5]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Quick select existing sports/shoots */}
                <div>
                  <label htmlFor="upload-group" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                    {kind === 'sports'
                      ? 'Sport folder'
                      : kind === 'cars'
                        ? 'Car shoot name (pick existing or type a new shoot)'
                        : 'Photoshoot name (pick existing or type a new session)'}
                  </label>
                  <input
                    id="upload-group"
                    type="text"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    aria-invalid={Boolean(errors.groupName)}
                    placeholder={
                      kind === 'sports'
                        ? 'Football, Soccer, Basketball, Baseball, Other'
                        : kind === 'cars'
                          ? 'e.g. Dusk M3 Canyon Run'
                          : 'e.g. Senior Courtyard Session'
                    }
                    className="w-full rounded-md border border-white/15 bg-[#09090B] px-3 py-2.5 text-sm text-[#F4F4F5] placeholder:text-[#52525B] focus:border-[#3B82F6]"
                  />
                  {errors.groupName && (
                    <p className="mt-1 text-xs text-red-400">{errors.groupName}</p>
                  )}
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {existingGroups.map((existing) => (
                      <button
                        key={existing}
                        type="button"
                        onClick={() => {
                          setGroupName(existing);
                          setErrors((prev) => ({ ...prev, groupName: '' }));
                        }}
                        className={`rounded-md border px-2.5 py-1 text-xs transition-colors cursor-pointer ${
                          groupName.toLowerCase() === existing.toLowerCase()
                            ? 'border-[#3B82F6] text-[#60A5FA]'
                            : 'border-white/10 text-[#A1A1AA] hover:border-white/25 hover:text-[#F4F4F5]'
                        }`}
                      >
                        {existing}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                  <div className="sm:col-span-6">
                    <label htmlFor="upload-sub" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                      {kind === 'sports'
                        ? 'Event name (groups photos under this event)'
                        : kind === 'cars'
                          ? 'Car Model (optional)'
                          : 'Subject (optional)'}
                    </label>
                    <input
                      id="upload-sub"
                      type="text"
                      value={subtitle}
                      onChange={(e) => setSubtitle(e.target.value)}
                      placeholder={
                        kind === 'sports'
                          ? 'Varsity Playoff Game'
                          : kind === 'cars'
                            ? 'Porsche 911 GT3'
                            : 'Jordan M.'
                      }
                      className="w-full rounded-md border border-white/15 bg-[#09090B] px-3 py-2.5 text-sm text-[#F4F4F5] placeholder:text-[#52525B]"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label htmlFor="upload-location" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                      Location (optional)
                    </label>
                    <input
                      id="upload-location"
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="Downtown Garage"
                      className="w-full rounded-md border border-white/15 bg-[#09090B] px-3 py-2.5 text-sm text-[#F4F4F5] placeholder:text-[#52525B]"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label htmlFor="upload-date" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                      Date
                    </label>
                    <input
                      id="upload-date"
                      type="text"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      placeholder="Dec 2026"
                      className="w-full rounded-md border border-white/15 bg-[#09090B] px-3 py-2.5 text-sm text-[#F4F4F5] placeholder:text-[#52525B]"
                    />
                  </div>
                </div>

                {/* Always show existing galleries so you can pick one with one click */}
                {(() => {
                  const sportEventsMap = new Map<
                    string,
                    { sport: string; event: string; location: string; date: string; count: number }
                  >();
                  if (kind === 'sports') {
                    for (const p of portfolio.sportsPhotos) {
                      if (
                        groupName.trim() &&
                        p.sport.toLowerCase() !== groupName.trim().toLowerCase()
                      ) {
                        continue;
                      }
                      const eventName = (p.event || 'Event').trim();
                      const key = `${p.sport.toLowerCase()}::${eventName.toLowerCase()}`;
                      const prev = sportEventsMap.get(key);
                      if (prev) {
                        prev.count += 1;
                      } else {
                        sportEventsMap.set(key, {
                          sport: p.sport,
                          event: eventName,
                          location: p.location,
                          date: p.date,
                          count: 1,
                        });
                      }
                    }
                  }
                  const sportEvents = Array.from(sportEventsMap.values());
                  const shootList =
                    kind === 'cars'
                      ? portfolio.carShoots.map((s) => ({
                          title: s.title,
                          sub: s.vehicle,
                          location: s.location,
                          date: s.date,
                          count: s.frames.length,
                        }))
                      : kind === 'portraits'
                        ? portfolio.portraitShoots.map((s) => ({
                            title: s.title,
                            sub: s.subject,
                            location: s.location,
                            date: s.date,
                            count: s.frames.length,
                          }))
                        : [];

                  if (kind === 'sports' && sportEvents.length === 0) return null;
                  if (kind !== 'sports' && shootList.length === 0) return null;

                  return (
                    <div className="rounded-lg border border-white/10 bg-[#09090B]/70 p-3.5">
                      <p className="mb-2 text-xs font-medium text-[#A1A1AA]">
                        {kind === 'sports'
                          ? 'Existing galleries in this sport (click to add into):'
                          : 'Existing galleries (click to add into):'}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {kind === 'sports'
                          ? sportEvents.map((ev) => {
                              const selected =
                                groupName.toLowerCase() === ev.sport.toLowerCase() &&
                                subtitle.toLowerCase() === ev.event.toLowerCase();
                              return (
                                <button
                                  key={`${ev.sport}-${ev.event}`}
                                  type="button"
                                  onClick={() => {
                                    setGroupName(ev.sport);
                                    setSubtitle(ev.event);
                                    if (ev.location) setLocation(ev.location);
                                    if (ev.date) setDate(ev.date);
                                    setErrors((prev) => ({ ...prev, groupName: '' }));
                                  }}
                                  className={`rounded-md border px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                                    selected
                                      ? 'border-[#3B82F6] bg-[#3B82F6]/15 text-[#93C5FD]'
                                      : 'border-white/10 bg-[#111114] text-[#D4D4D8] hover:border-white/30'
                                  }`}
                                >
                                  {ev.event} <span className="text-[#71717A]">({ev.count})</span>
                                </button>
                              );
                            })
                          : shootList.map((s) => {
                              const selected = groupName.toLowerCase() === s.title.toLowerCase();
                              return (
                                <button
                                  key={s.title}
                                  type="button"
                                  onClick={() => {
                                    setGroupName(s.title);
                                    if (s.sub) setSubtitle(s.sub);
                                    if (s.location) setLocation(s.location);
                                    if (s.date) setDate(s.date);
                                    setErrors((prev) => ({ ...prev, groupName: '' }));
                                  }}
                                  className={`rounded-md border px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                                    selected
                                      ? 'border-[#3B82F6] bg-[#3B82F6]/15 text-[#93C5FD]'
                                      : 'border-white/10 bg-[#111114] text-[#D4D4D8] hover:border-white/30'
                                  }`}
                                >
                                  {s.title} <span className="text-[#71717A]">({s.count})</span>
                                </button>
                              );
                            })}
                      </div>
                    </div>
                  );
                })()}

                <div>
                  <label htmlFor="upload-caption" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                    Caption or note (optional)
                  </label>
                  <input
                    id="upload-caption"
                    type="text"
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Short note shown in the photo viewer."
                    className="w-full rounded-md border border-white/15 bg-[#09090B] px-3 py-2.5 text-sm text-[#F4F4F5] placeholder:text-[#52525B]"
                  />
                </div>
              </div>

              {errors.submit && (
                <p className="rounded-md border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                  {errors.submit}
                </p>
              )}

              {uploading && uploadProgress && uploadProgress.total > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-[#93C5FD]">
                    <span>{uploadProgress.label}</span>
                    <span className="font-mono tabular-nums">{uploadProgress.percent}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-[#3B82F6] transition-all duration-150"
                      style={{
                        width: `${uploadProgress.percent}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6">
                <div className="text-xs text-[#71717A] max-w-md">
                  {cloudinaryActive ? (
                    <span>Hosted via Cloudinary CDN with fast parallel uploads.</span>
                  ) : (
                    <span>
                      Tip: Set <code className="text-[#A1A1AA]">VITE_CLOUDINARY_CLOUD_NAME</code> and{' '}
                      <code className="text-[#A1A1AA]">VITE_CLOUDINARY_UPLOAD_PRESET</code> in Vercel for free CDN hosting with zero database quota issues.
                    </span>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={uploading || processing}
                  className="inline-flex items-center gap-2 rounded-md bg-[#2563EB] px-6 py-2.5 text-sm font-semibold text-white transition-all duration-200 hover:bg-[#3B82F6] active:scale-[0.98] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  {uploading && uploadProgress
                    ? uploadProgress.percent >= 92
                      ? 'Saving…'
                      : `Uploading ${uploadProgress.percent}%…`
                    : uploading
                      ? `Uploading ${queue.length} ${queue.length === 1 ? 'photo' : 'photos'}…`
                      : queue.length > 1
                        ? `Upload ${queue.length} Photos`
                        : 'Upload to Portfolio'}
                </button>
              </div>
            </form>
          )}

          {tab === 'video' && (
            <form onSubmit={handlePublishVideo} noValidate className="space-y-5">
              <div className="flex items-center gap-3 text-sm text-[#A1A1AA]">
                <Film className="h-5 w-5 text-[#60A5FA]" aria-hidden="true" />
                <span>Add a video via YouTube, Vimeo, or MP4 link.</span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label htmlFor="vid-title" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                    Video Title
                  </label>
                  <input
                    id="vid-title"
                    type="text"
                    value={videoTitle}
                    onChange={(e) => setVideoTitle(e.target.value)}
                    placeholder="Track Day Recap"
                    className="w-full rounded-md border border-white/15 bg-[#09090B] px-3 py-2.5 text-sm text-[#F4F4F5] placeholder:text-[#52525B]"
                  />
                </div>
                <div>
                  <label htmlFor="vid-cat" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                    Category
                  </label>
                  <select
                    id="vid-cat"
                    value={videoCategory}
                    onChange={(e) =>
                      setVideoCategory(e.target.value as 'Sports' | 'Cars' | 'Portraits' | 'Other')
                    }
                    className="w-full rounded-md border border-white/15 bg-[#09090B] px-3 py-2.5 text-sm text-[#F4F4F5]"
                  >
                    <option value="Sports">Sports</option>
                    <option value="Cars">Cars</option>
                    <option value="Portraits">Portraits</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label htmlFor="vid-url" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                    Video Link (optional)
                  </label>
                  <input
                    id="vid-url"
                    type="url"
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    placeholder="https://youtube.com/watch?v=..."
                    className="w-full rounded-md border border-white/15 bg-[#09090B] px-3 py-2.5 text-sm text-[#F4F4F5] placeholder:text-[#52525B]"
                  />
                </div>
                <div>
                  <label htmlFor="vid-dur" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                    Duration
                  </label>
                  <input
                    id="vid-dur"
                    type="text"
                    value={videoDuration}
                    onChange={(e) => setVideoDuration(e.target.value)}
                    placeholder="01:15"
                    className="w-full rounded-md border border-white/15 bg-[#09090B] px-3 py-2.5 text-sm text-[#F4F4F5] placeholder:text-[#52525B]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="vid-note" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                  Short Note
                </label>
                <input
                  id="vid-note"
                  type="text"
                  value={videoNote}
                  onChange={(e) => setVideoNote(e.target.value)}
                  placeholder="Quick description of this video."
                  className="w-full rounded-md border border-white/15 bg-[#09090B] px-3 py-2.5 text-sm text-[#F4F4F5] placeholder:text-[#52525B]"
                />
              </div>

              {videoError && <p className="text-xs text-red-400">{videoError}</p>}

              <div className="flex justify-end border-t border-white/10 pt-5">
                <button
                  type="submit"
                  className="rounded-md bg-[#2563EB] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#3B82F6] cursor-pointer"
                >
                  Save Video
                </button>
              </div>
            </form>
          )}

          {tab === 'logo' && (
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-5">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#09090B] p-3">
                  <BrandMark
                    logoUrl={portfolio.customLogoUrl}
                    brandName={portfolio.photographerName}
                    className="h-12 w-12"
                  />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-[#F4F4F5]">
                    {portfolio.photographerName} Logo
                  </h3>
                  <p className="max-w-md text-sm text-[#A1A1AA]">
                    Upload your own PNG, SVG, or JPG logo to replace the default viewfinder mark across the header and footer.
                  </p>
                  {logoStatus && <p className="text-xs text-[#60A5FA]">{logoStatus}</p>}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#3B82F6]">
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  Upload Logo
                  <input
                    type="file"
                    accept="image/*,.svg"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        onUpdateLogo(String(reader.result));
                        setLogoStatus(`Logo updated (${file.name}).`);
                      };
                      reader.readAsDataURL(file);
                      e.target.value = '';
                    }}
                  />
                </label>
                {portfolio.customLogoUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateLogo('');
                      setLogoStatus('Restored default Pics by Neff mark.');
                    }}
                    className="rounded-md border border-white/15 px-4 py-2.5 text-sm font-medium text-[#D4D4D8] hover:bg-white/5 cursor-pointer"
                  >
                    Use Default Mark
                  </button>
                )}
              </div>
            </div>
          )}

          {tab === 'inquiries' && (
            <div>
              {portfolio.inquiries.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#A1A1AA]">
                  No booking inquiries yet. Requests submitted via Book a Shoot will appear here.
                </div>
              ) : (
                <div className="divide-y divide-white/10">
                  {portfolio.inquiries.map((inq) => (
                    <div key={inq.id} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[#F4F4F5]">{inq.name}</h3>
                        <span className="font-mono text-xs text-[#A1A1AA] tabular-nums">
                          {inq.createdAt}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#A1A1AA]">
                        {inq.email} <span aria-hidden="true">·</span> {inq.discipline}{' '}
                        <span aria-hidden="true">·</span> Date: {inq.preferredDate}
                      </p>
                      <p className="mt-2 text-sm leading-relaxed text-[#D4D4D8]">{inq.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
