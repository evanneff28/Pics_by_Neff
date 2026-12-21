import { FormEvent, useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, ImagePlus, Pencil, Trash2, X } from 'lucide-react';
import { PhotoFrame, PortfolioData } from '../types/portfolio';
import { GalleryMetadataUpdate } from '../services/portfolioFirebase';
import { PublishResult } from './UploadSection';

interface ManagedGallery {
  key: string;
  section: 'sports' | 'cars' | 'portraits';
  groupName: string; // sport for sports, shoot title for cars/portraits
  subtitle: string; // event name for sports, vehicle/subject for cars/portraits
  displayTitle: string;
  location: string;
  date: string;
  coverImage: string;
  photos: PhotoFrame[];
}

interface ManageGalleriesSectionProps {
  portfolio: PortfolioData;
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
}

export function ManageGalleriesSection({
  portfolio,
  onUpdateGallery,
  onDeletePhoto,
  onAddPhotosToGallery,
}: ManageGalleriesSectionProps) {
  const [filter, setFilter] = useState<'all' | 'sports' | 'cars' | 'portraits'>('all');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  // Edit form state for the currently expanded gallery
  const [groupName, setGroupName] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [location, setLocation] = useState('');
  const [date, setDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Two-step photo remove confirmation
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const galleries = useMemo<ManagedGallery[]>(() => {
    const list: ManagedGallery[] = [];

    // Group sports photos by sport + event
    const sportMap = new Map<string, ManagedGallery>();
    for (const p of portfolio.sportsPhotos) {
      const eventName = (p.event || 'Event').trim();
      const key = `sports::${p.sport.toLowerCase()}::${eventName.toLowerCase()}`;
      const existing = sportMap.get(key);
      if (existing) {
        existing.photos.push(p);
      } else {
        sportMap.set(key, {
          key,
          section: 'sports',
          groupName: p.sport,
          subtitle: eventName,
          displayTitle: eventName,
          location: p.location,
          date: p.date,
          coverImage: p.imageUrl,
          photos: [p],
        });
      }
    }
    list.push(...sportMap.values());

    // Cars
    for (const shoot of portfolio.carShoots) {
      list.push({
        key: `cars::${shoot.id}`,
        section: 'cars',
        groupName: shoot.title,
        subtitle: shoot.vehicle || '',
        displayTitle: shoot.title,
        location: shoot.location,
        date: shoot.date,
        coverImage: shoot.coverImage,
        photos: shoot.frames,
      });
    }

    // Portraits
    for (const shoot of portfolio.portraitShoots) {
      list.push({
        key: `portraits::${shoot.id}`,
        section: 'portraits',
        groupName: shoot.title,
        subtitle: shoot.subject || '',
        displayTitle: shoot.title,
        location: shoot.location,
        date: shoot.date,
        coverImage: shoot.coverImage,
        photos: shoot.frames,
      });
    }

    return list;
  }, [portfolio]);

  const visibleGalleries = useMemo(
    () => (filter === 'all' ? galleries : galleries.filter((g) => g.section === filter)),
    [filter, galleries]
  );

  const openEditor = (gallery: ManagedGallery) => {
    if (expandedKey === gallery.key) {
      setExpandedKey(null);
      setConfirmDeleteId(null);
      setSaveMessage(null);
      setSaveError(null);
      return;
    }
    setExpandedKey(gallery.key);
    setGroupName(gallery.groupName);
    setSubtitle(gallery.subtitle);
    setLocation(gallery.location);
    setDate(gallery.date);
    setConfirmDeleteId(null);
    setSaveMessage(null);
    setSaveError(null);
  };

  const handleSave = async (e: FormEvent, gallery: ManagedGallery) => {
    e.preventDefault();
    setSaveMessage(null);
    setSaveError(null);

    const nextGroup = groupName.trim();
    const nextSubtitle = subtitle.trim();
    if (!nextGroup) {
      setSaveError(gallery.section === 'sports' ? 'Please enter a sport.' : 'Please enter a title.');
      return;
    }
    if (gallery.section === 'sports' && !nextSubtitle) {
      setSaveError('Please enter an event name.');
      return;
    }

    setSaving(true);
    const photoIds = gallery.photos.map((p) => p.id);
    const result = await onUpdateGallery(photoIds, {
      section: gallery.section,
      groupName: nextGroup,
      subtitle: nextSubtitle,
      location: location.trim(),
      date: date.trim(),
    });
    setSaving(false);

    if (!result.ok) {
      setSaveError(result.error || 'Could not save gallery changes.');
      return;
    }

    const updatedKey =
      gallery.section === 'sports'
        ? `sports::${nextGroup.toLowerCase()}::${nextSubtitle.toLowerCase()}`
        : gallery.key;
    setExpandedKey(updatedKey);
    setSaveMessage('Gallery updated.');
  };

  const handleConfirmDeletePhoto = async (photoId: string) => {
    setDeletingId(photoId);
    setSaveError(null);
    const result = await onDeletePhoto(photoId);
    setDeletingId(null);
    setConfirmDeleteId(null);
    if (!result.ok) {
      setSaveError(result.error || 'Could not remove photo.');
    }
  };

  const sectionLabel = (section: ManagedGallery['section']) =>
    section === 'sports' ? 'Sports' : section === 'cars' ? 'Cars' : 'Portraits';

  return (
    <section
      id="manage-galleries"
      aria-labelledby="manage-galleries-heading"
      className="border-t border-white/10 py-14 sm:py-16"
    >
      <div className="mx-auto max-w-5xl px-5 sm:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="manage-galleries-heading"
              className="text-2xl font-bold tracking-tight text-[#F4F4F5] sm:text-3xl"
            >
              Your Galleries
            </h2>
            <p className="mt-1.5 text-sm text-[#A1A1AA]">
              Edit titles, dates, locations, or add and remove photos from any existing gallery.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter galleries"
            className="flex flex-wrap items-center gap-1 rounded-lg border border-white/10 bg-[#111114] p-1"
          >
            {(['all', 'sports', 'cars', 'portraits'] as const).map((item) => {
              const active = filter === item;
              return (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(item)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        {visibleGalleries.length === 0 ? (
          <div className="mt-8 rounded-xl border border-dashed border-white/15 bg-[#111114]/60 px-6 py-12 text-center text-sm text-[#A1A1AA]">
            No galleries in this section yet. Upload photos above to create one.
          </div>
        ) : (
          <div className="mt-8 space-y-4">
            {visibleGalleries.map((gallery) => {
              const isOpen = expandedKey === gallery.key;
              const metaText = [
                sectionLabel(gallery.section),
                gallery.section === 'sports' ? gallery.groupName : gallery.subtitle,
                gallery.location,
                gallery.date,
              ]
                .filter((v) => v && v.trim())
                .join(' · ');

              const legacyCount = gallery.photos.filter((p) =>
                p.imageUrl.startsWith('data:image/')
              ).length;

              return (
                <article
                  key={gallery.key}
                  className="overflow-hidden rounded-xl border border-white/10 bg-[#111114]"
                >
                  <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                    <div className="flex min-w-0 items-center gap-4">
                      <img
                        src={gallery.coverImage}
                        alt={gallery.displayTitle}
                        className="h-16 w-20 shrink-0 rounded-md bg-[#09090B] object-cover ring-1 ring-white/10"
                      />
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-semibold text-[#F4F4F5]">
                          {gallery.displayTitle}
                        </h3>
                        <p className="mt-0.5 truncate text-xs text-[#A1A1AA]">{metaText}</p>
                        <p className="mt-1 font-mono text-[11px] text-[#71717A] tabular-nums">
                          {gallery.photos.length}{' '}
                          {gallery.photos.length === 1 ? 'photo' : 'photos'}
                          {legacyCount > 0 && (
                            <span className="ml-2 font-sans text-amber-300/90">
                              · Stored in database (re-upload to move to Cloudinary)
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onAddPhotosToGallery({
                            section: gallery.section,
                            groupName: gallery.groupName,
                            subtitle: gallery.subtitle,
                            location: gallery.location,
                            date: gallery.date,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-3 py-2 text-xs font-medium text-[#E4E4E7] transition-colors hover:border-[#3B82F6]/60 hover:text-white cursor-pointer"
                      >
                        <ImagePlus className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
                        Add Photos
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditor(gallery)}
                        aria-expanded={isOpen}
                        className="inline-flex items-center gap-1.5 rounded-md bg-white/5 px-3 py-2 text-xs font-medium text-[#F4F4F5] transition-colors hover:bg-white/10 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        {isOpen ? 'Close' : 'Edit'}
                        {isOpen ? (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="border-t border-white/10 bg-[#09090B]/60 p-4 sm:p-6">
                      <form onSubmit={(e) => void handleSave(e, gallery)} className="space-y-4">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          {gallery.section === 'sports' ? (
                            <>
                              <div>
                                <label
                                  htmlFor={`edit-group-${gallery.key}`}
                                  className="mb-1.5 block text-xs font-medium text-[#D4D4D8]"
                                >
                                  Sport
                                </label>
                                <input
                                  id={`edit-group-${gallery.key}`}
                                  type="text"
                                  value={groupName}
                                  onChange={(e) => setGroupName(e.target.value)}
                                  className="w-full rounded-md border border-white/15 bg-[#111114] px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#3B82F6] focus:outline-none"
                                />
                              </div>
                              <div>
                                <label
                                  htmlFor={`edit-sub-${gallery.key}`}
                                  className="mb-1.5 block text-xs font-medium text-[#D4D4D8]"
                                >
                                  Event Name / Title
                                </label>
                                <input
                                  id={`edit-sub-${gallery.key}`}
                                  type="text"
                                  value={subtitle}
                                  onChange={(e) => setSubtitle(e.target.value)}
                                  className="w-full rounded-md border border-white/15 bg-[#111114] px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#3B82F6] focus:outline-none"
                                />
                              </div>
                            </>
                          ) : (
                            <>
                              <div>
                                <label
                                  htmlFor={`edit-group-${gallery.key}`}
                                  className="mb-1.5 block text-xs font-medium text-[#D4D4D8]"
                                >
                                  Gallery Title
                                </label>
                                <input
                                  id={`edit-group-${gallery.key}`}
                                  type="text"
                                  value={groupName}
                                  onChange={(e) => setGroupName(e.target.value)}
                                  className="w-full rounded-md border border-white/15 bg-[#111114] px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#3B82F6] focus:outline-none"
                                />
                              </div>
                              <div>
                                <label
                                  htmlFor={`edit-sub-${gallery.key}`}
                                  className="mb-1.5 block text-xs font-medium text-[#D4D4D8]"
                                >
                                  {gallery.section === 'cars' ? 'Car / Model' : 'Subject'}
                                </label>
                                <input
                                  id={`edit-sub-${gallery.key}`}
                                  type="text"
                                  value={subtitle}
                                  onChange={(e) => setSubtitle(e.target.value)}
                                  className="w-full rounded-md border border-white/15 bg-[#111114] px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#3B82F6] focus:outline-none"
                                />
                              </div>
                            </>
                          )}

                          <div>
                            <label
                              htmlFor={`edit-date-${gallery.key}`}
                              className="mb-1.5 block text-xs font-medium text-[#D4D4D8]"
                            >
                              Date
                            </label>
                            <input
                              id={`edit-date-${gallery.key}`}
                              type="text"
                              value={date}
                              onChange={(e) => setDate(e.target.value)}
                              placeholder="Dec 2026"
                              className="w-full rounded-md border border-white/15 bg-[#111114] px-3 py-2 text-sm text-[#F4F4F5] placeholder:text-[#52525B] focus:border-[#3B82F6] focus:outline-none"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`edit-loc-${gallery.key}`}
                              className="mb-1.5 block text-xs font-medium text-[#D4D4D8]"
                            >
                              Location
                            </label>
                            <input
                              id={`edit-loc-${gallery.key}`}
                              type="text"
                              value={location}
                              onChange={(e) => setLocation(e.target.value)}
                              placeholder="Optional"
                              className="w-full rounded-md border border-white/15 bg-[#111114] px-3 py-2 text-sm text-[#F4F4F5] placeholder:text-[#52525B] focus:border-[#3B82F6] focus:outline-none"
                            />
                          </div>
                        </div>

                        {saveError && <p className="text-xs text-red-400">{saveError}</p>}
                        {saveMessage && (
                          <p className="inline-flex items-center gap-1.5 text-xs text-[#60A5FA]">
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            {saveMessage}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-end gap-3">
                          <button
                            type="button"
                            onClick={() => openEditor(gallery)}
                            className="rounded-md border border-white/15 px-4 py-2 text-xs font-medium text-[#D4D4D8] hover:bg-white/5 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={saving}
                            className="rounded-md bg-[#2563EB] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#3B82F6] disabled:opacity-60 cursor-pointer"
                          >
                            {saving ? 'Saving…' : 'Save Changes'}
                          </button>
                        </div>
                      </form>

                      {/* Photos inside this gallery */}
                      <div className="mt-6 border-t border-white/10 pt-5">
                        <div className="mb-3 flex items-center justify-between gap-3">
                          <h4 className="text-xs font-semibold uppercase tracking-wide text-[#A1A1AA]">
                            Photos ({gallery.photos.length})
                          </h4>
                          <span className="text-[11px] text-[#71717A]">
                            Click Remove twice to confirm
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
                          {gallery.photos.map((photo) => {
                            const confirming = confirmDeleteId === photo.id;
                            const isDeleting = deletingId === photo.id;
                            return (
                              <div
                                key={photo.id}
                                className="group relative overflow-hidden rounded-lg bg-[#111114] ring-1 ring-white/10"
                              >
                                <img
                                  src={photo.imageUrl}
                                  alt={gallery.displayTitle}
                                  className="aspect-square w-full object-cover"
                                />
                                <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-2">
                                  {confirming ? (
                                    <>
                                      <button
                                        type="button"
                                        disabled={isDeleting}
                                        onClick={() => void handleConfirmDeletePhoto(photo.id)}
                                        className="rounded bg-red-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer"
                                      >
                                        {isDeleting ? 'Removing…' : 'Confirm'}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isDeleting}
                                        onClick={() => setConfirmDeleteId(null)}
                                        aria-label="Cancel remove photo"
                                        className="inline-flex h-6 w-6 items-center justify-center rounded bg-white/15 text-white hover:bg-white/25 cursor-pointer"
                                      >
                                        <X className="h-3 w-3" aria-hidden="true" />
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(photo.id)}
                                      className="inline-flex items-center gap-1 rounded bg-black/70 px-2 py-1 text-[11px] font-medium text-[#E4E4E7] ring-1 ring-white/15 hover:bg-red-600/80 hover:text-white cursor-pointer"
                                    >
                                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                                      Remove
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
