import { FormEvent, useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { Discipline, Inquiry } from '../types/portfolio';
import { createInquiryRecord, validateInquiry } from '../utils/portfolio';

interface InquiryModalProps {
  defaultDiscipline?: Discipline;
  contactPhone: string;
  onClose: () => void;
  onSubmitInquiry: (inquiry: Inquiry) => void;
}

export function InquiryModal({
  defaultDiscipline = 'sports',
  contactPhone,
  onClose,
  onSubmitInquiry,
}: InquiryModalProps) {
  const telHref = `tel:${contactPhone.replace(/[^\d+]/g, '')}`;
  const smsHref = `sms:${contactPhone.replace(/[^\d+]/g, '')}`;
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [discipline, setDiscipline] = useState<Discipline>(defaultDiscipline);
  const [preferredDate, setPreferredDate] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const result = validateInquiry({ name, email, discipline, preferredDate, message });
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    const record = createInquiryRecord({ name, email, discipline, preferredDate, message });
    onSubmitInquiry(record);
    setSubmitted(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Book a shoot inquiry form"
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-[#050506]/85 p-4 backdrop-blur-md"
    >
      <div className="animate-modal-in w-full max-w-lg rounded-xl border border-white/10 bg-[#111114] shadow-2xl">
        <div className="flex items-start justify-between border-b border-white/10 px-6 py-5">
          <div>
            <h2 className="text-xl font-semibold text-[#F4F4F5]">Book a Shoot</h2>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              Call or text directly at{' '}
              <a
                href={telHref}
                className="font-mono text-[#E4E4E7] tabular-nums underline underline-offset-4 hover:text-[#60A5FA]"
              >
                {contactPhone}
              </a>{' '}
              <span className="text-[#52525B]" aria-hidden="true">·</span>{' '}
              <a
                href={smsHref}
                className="text-[#A1A1AA] underline underline-offset-4 hover:text-[#60A5FA]"
              >
                Text
              </a>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking form"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-white/10 text-[#A1A1AA] hover:bg-white/5 hover:text-[#F4F4F5] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submitted ? (
          <div className="space-y-4 px-6 py-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#3B82F6]/15 text-[#60A5FA]">
              <Check className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-semibold text-[#F4F4F5]">Inquiry saved</h3>
            <p className="mx-auto max-w-sm text-sm leading-relaxed text-[#A1A1AA]">
              Thanks, {name}. Your {discipline} shoot request has been logged in this portfolio&apos;s inquiry inbox.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-md bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#3B82F6] cursor-pointer"
              >
                Back to Portfolio
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4 px-6 py-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="inq-name" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                  Name
                </label>
                <input
                  id="inq-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  aria-invalid={Boolean(errors.name)}
                  placeholder="Jordan Lee"
                  className="w-full rounded-md border border-white/15 bg-[#09090B] px-3 py-2.5 text-sm text-[#F4F4F5] placeholder:text-[#52525B] focus:border-[#3B82F6]"
                />
                {errors.name && <p className="mt-1 text-xs text-red-400">{errors.name}</p>}
              </div>

              <div>
                <label htmlFor="inq-email" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                  Email
                </label>
                <input
                  id="inq-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={Boolean(errors.email)}
                  placeholder="jordan@example.com"
                  className="w-full rounded-md border border-white/15 bg-[#09090B] px-3 py-2.5 text-sm text-[#F4F4F5] placeholder:text-[#52525B] focus:border-[#3B82F6]"
                />
                {errors.email && <p className="mt-1 text-xs text-red-400">{errors.email}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="inq-discipline" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                  Session Type
                </label>
                <select
                  id="inq-discipline"
                  value={discipline}
                  onChange={(e) => setDiscipline(e.target.value as Discipline)}
                  className="w-full rounded-md border border-white/15 bg-[#09090B] px-3 py-2.5 text-sm text-[#F4F4F5] focus:border-[#3B82F6]"
                >
                  <option value="sports">Sports Coverage</option>
                  <option value="cars">Car Shoot</option>
                  <option value="portraits">Portrait Photoshoot</option>
                  <option value="video">Video</option>
                </select>
              </div>

              <div>
                <label htmlFor="inq-date" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                  Preferred Date
                </label>
                <input
                  id="inq-date"
                  type="date"
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  className="w-full rounded-md border border-white/15 bg-[#09090B] px-3 py-2.5 text-sm text-[#F4F4F5] focus:border-[#3B82F6]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="inq-message" className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                Details
              </label>
              <textarea
                id="inq-message"
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                aria-invalid={Boolean(errors.message)}
                placeholder="Tell me about the game, car, location, or portrait vibe you have in mind."
                className="w-full resize-none rounded-md border border-white/15 bg-[#09090B] px-3 py-2.5 text-sm text-[#F4F4F5] placeholder:text-[#52525B] focus:border-[#3B82F6]"
              />
              {errors.message && <p className="mt-1 text-xs text-red-400">{errors.message}</p>}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-white/15 px-4 py-2 text-sm font-medium text-[#D4D4D8] hover:bg-white/5 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white hover:bg-[#3B82F6] cursor-pointer"
              >
                Send Inquiry
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
