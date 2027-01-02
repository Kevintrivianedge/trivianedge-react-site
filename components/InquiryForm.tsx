import React, { useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, ChevronDown, Loader2 } from 'lucide-react';
import { API_ENDPOINTS } from '../constants/api';
import { BOOKING_URL } from '../constants';
import { extractRotatedCsrfToken, addCsrfTokenToFormData } from '../utils/csrf';
import { metaLeadFields, trackMetaLead } from '../utils/metaPixel';
import { useTurnstile } from '../hooks/useTurnstile';
import HoneypotField, { HONEYPOT_NAME } from './HoneypotField';

type InquiryFormState = {
  name: string;
  company: string;
  email: string;
  need: string;
  timeline: string;
  companySize: string;
  headcount: string;
  market: string;
  budget: string;
  message: string;
};

const initialState: InquiryFormState = {
  name: '',
  company: '',
  email: '',
  need: '',
  timeline: '',
  companySize: '',
  headcount: '',
  market: '',
  budget: '',
  message: '',
};

export const INQUIRY_SERVICES = {
  'staff-augmentation': 'Add an offshore specialist',
  'dedicated-teams': 'Build a dedicated offshore team',
  'bespoke-software': 'Develop bespoke software',
} as const;

/** Other choices in the "What do you need?" list, after the three above. Cloud stays near the end. */
export const INQUIRY_EXTRA_NEEDS = [
  'Outsource a job or team',
  'Talent sourcing',
  'AI development',
  'Mobile app',
  'Website',
  'Microsoft or Google cloud services',
  'Something else',
] as const;

const BRIEF_PROMPTS: Record<string, { label: string; placeholder: string }> = {
  [INQUIRY_SERVICES['staff-augmentation']]: { label: 'Which role do you need?', placeholder: 'Role, skills, and when you’d like someone to start' },
  [INQUIRY_SERVICES['dedicated-teams']]: { label: 'What should the team take on?', placeholder: 'Function, approximate team size, and coverage hours' },
  [INQUIRY_SERVICES['bespoke-software']]: { label: 'What would you like to build?', placeholder: 'Who will use it and what should it help them do?' },
};

const InquiryForm: React.FC<{ service?: string; source?: string }> = ({ service, source }) => {
  const initialNeed = Object.entries(INQUIRY_SERVICES).find(([id]) => id === service)?.[1] ?? '';
  const [form, setForm] = useState<InquiryFormState>({ ...initialState, need: initialNeed });
  const briefPrompt = BRIEF_PROMPTS[form.need] ?? {
    label: 'What are you trying to build or staff?',
    placeholder: 'Tell us a little about the role, team, or software you need',
  };
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trap, setTrap] = useState('');
  // Cloudflare's script loads once the visitor starts on the form.
  const [engaged, setEngaged] = useState(false);
  const turnstile = useTurnstile('inquiry', engaged);

  const submission = useRef<{ payload: string; id: string; meta: ReturnType<typeof metaLeadFields> } | null>(null);

  const submitInquiry = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const payload = JSON.stringify({ ...form, source });
      if (submission.current?.payload !== payload) {
        submission.current = { payload, id: crypto.randomUUID(), meta: metaLeadFields() };
      }
      const { id, meta } = submission.current;
      const turnstileToken = await turnstile.getToken();
      const send = () => fetch(API_ENDPOINTS.INQUIRY, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(addCsrfTokenToFormData({
          ...form, source, inquiry_id: id, ...meta,
          turnstile_token: turnstileToken,
          [HONEYPOT_NAME]: trap,
        })),
      });

      let response = await send();
      if (response.status === 403 && response.headers.has('X-CSRF-Token')) {
        extractRotatedCsrfToken(response);
        response = await send();
      }
      extractRotatedCsrfToken(response);
      const data = await response.json() as { success: boolean; error?: string };

      if (response.ok && data.success) {
        trackMetaLead(meta);
        setSubmitted(true);
        setForm(initialState);
      } else {
        setError(data.error ?? 'Something went wrong. Please try again.');
      }
    } catch (err) {
      console.error('[InquiryForm] submission error:', err);
      setError('We could not confirm receipt. Please try again or email kevin.v@trivianedge.com.');
    } finally {
      // Bot-check tokens work once; get a fresh one ready for any retry.
      turnstile.reset();
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitInquiry();
  };

  if (submitted) {
    return (
      <div className="glass p-10 rounded-[2rem] border-border text-center" role="status">
        <div className="inline-flex items-center justify-center p-4 rounded-full bg-cyan-500/10 border border-cyan-500/20 mb-5">
          <CheckCircle2 className="w-8 h-8 text-cyan-400" />
        </div>
        <h3 className="text-2xl font-bold text-text mb-3">Got it. Thanks.</h3>
        <p className="text-muted leading-relaxed max-w-md mx-auto">
          Your brief was accepted, and we usually reply the same business day. If you'd rather not wait, pick a time that suits you.
        </p>
        <a
          href={BOOKING_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl font-bold premium-button"
        >
          Book a 15-minute call
          <ArrowRight className="w-4 h-4" />
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} onFocus={() => setEngaged(true)} className="glass p-5 sm:p-7 md:p-8 rounded-[2rem] border-border space-y-5">
      <div>
        <label htmlFor="inquiry-brief" className="mb-2 block text-sm font-semibold text-text">
          {briefPrompt.label} <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea
          id="inquiry-brief"
          value={form.message}
          onChange={e => setForm({ ...form, message: e.target.value })}
          placeholder={briefPrompt.placeholder}
          rows={3}
          className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600"
        />
      </div>

      <div>
        <label htmlFor="inquiry-name" className="block text-xs font-bold uppercase tracking-widest text-muted mb-2">Name</label>
        <input
          id="inquiry-name"
          type="text"
          autoComplete="name"
          required
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="w-full bg-background border border-border rounded-2xl px-4 py-3 text-sm text-text placeholder:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600 transition-colors"
          placeholder="Your name"
        />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="inquiry-company" className="block text-xs font-bold uppercase tracking-widest text-muted mb-2">Company</label>
          <input
            id="inquiry-company"
            type="text"
            autoComplete="organization"
            required
            value={form.company}
            onChange={(e) => setForm({ ...form, company: e.target.value })}
            className="w-full bg-background border border-border rounded-2xl px-4 py-3 text-sm text-text placeholder:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600 transition-colors"
            placeholder="Company name"
          />
        </div>
        <div>
          <label htmlFor="inquiry-email" className="block text-xs font-bold uppercase tracking-widest text-muted mb-2">Email</label>
          <input
            id="inquiry-email"
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full bg-background border border-border rounded-2xl px-4 py-3 text-sm text-text placeholder:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600 transition-colors"
            placeholder="you@company.com"
          />
        </div>
      </div>

      <div>
        <label htmlFor="inquiry-need" className="block text-xs font-bold uppercase tracking-widest text-muted mb-2">What do you need?</label>
        <div className="relative">
          <select
            id="inquiry-need"
            value={form.need}
            onChange={(e) => setForm({ ...form, need: e.target.value })}
            className="w-full bg-background border border-border rounded-2xl px-4 py-3 pr-10 text-sm text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600 transition-colors appearance-none cursor-pointer"
          >
            <option value="">Not sure yet</option>
            {Object.values(INQUIRY_SERVICES).map(label => <option key={label}>{label}</option>)}
            {INQUIRY_EXTRA_NEEDS.map(label => <option key={label}>{label}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
        </div>
      </div>

      <details className="rounded-2xl border border-border px-4 py-3">
        <summary className="cursor-pointer font-semibold text-text">Add timing, budget, or other details <span className="font-normal text-muted">(optional)</span></summary>
        <div className="mt-4 space-y-4">
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="inquiry-timeline" className="block text-xs font-bold uppercase tracking-widest text-muted mb-2">Timing</label>
            <div className="relative">
              <select
                id="inquiry-timeline"
                value={form.timeline}
                onChange={(e) => setForm({ ...form, timeline: e.target.value })}
                className="w-full bg-background border border-border rounded-2xl px-4 py-3 pr-10 text-sm text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600 transition-colors appearance-none cursor-pointer"
              >
                <option value="">Not sure yet</option>
                <option>Immediately</option>
                <option>1-2 weeks</option>
                <option>2-4 weeks</option>
                <option>30+ days</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
            </div>
          </div>
          <div>
            <label htmlFor="inquiry-company-size" className="block text-xs font-bold uppercase tracking-widest text-muted mb-2">Company size <span className="normal-case font-normal">(optional)</span></label>
            <div className="relative">
              <select
                id="inquiry-company-size"
                value={form.companySize}
                onChange={(e) => setForm({ ...form, companySize: e.target.value })}
                className="w-full bg-background border border-border rounded-2xl px-4 py-3 pr-10 text-sm text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600 transition-colors appearance-none cursor-pointer"
              >
                <option value="">Prefer not to say</option>
                <option>1-10 employees</option>
                <option>11-50 employees</option>
                <option>51-200 employees</option>
                <option>201-1000 employees</option>
                <option>1000+ employees</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="inquiry-headcount" className="block text-xs font-bold uppercase tracking-widest text-muted mb-2">People needed <span className="normal-case font-normal">(optional)</span></label>
            <div className="relative">
              <select
                id="inquiry-headcount"
                value={form.headcount}
                onChange={(e) => setForm({ ...form, headcount: e.target.value })}
                className="w-full bg-background border border-border rounded-2xl px-4 py-3 pr-10 text-sm text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600 transition-colors appearance-none cursor-pointer"
              >
                <option value="">Not sure yet</option>
                <option>1 person</option>
                <option>2-5 people</option>
                <option>6-15 people</option>
                <option>16-50 people</option>
                <option>50+ people</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
            </div>
          </div>
          <div>
            <label htmlFor="inquiry-market" className="block text-xs font-bold uppercase tracking-widest text-muted mb-2">Country / market <span className="normal-case font-normal">(optional)</span></label>
            <input
              id="inquiry-market"
              type="text"
              value={form.market}
              onChange={(e) => setForm({ ...form, market: e.target.value })}
              className="w-full bg-background border border-border rounded-2xl px-4 py-3 text-sm text-text placeholder:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600 transition-colors"
              placeholder="e.g. Philippines, GCC"
            />
          </div>
          <div>
            <label htmlFor="inquiry-budget" className="block text-xs font-bold uppercase tracking-widest text-muted mb-2">Est. monthly budget <span className="normal-case font-normal">(optional)</span></label>
            <div className="relative">
              <select
                id="inquiry-budget"
                value={form.budget}
                onChange={(e) => setForm({ ...form, budget: e.target.value })}
                className="w-full bg-background border border-border rounded-2xl px-4 py-3 pr-10 text-sm text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600 transition-colors appearance-none cursor-pointer"
              >
                <option value="">Prefer not to say</option>
                <option>Under $5,000</option>
                <option>$5,000-$15,000</option>
                <option>$15,000-$50,000</option>
                <option>$50,000+</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
            </div>
          </div>
        </div>
        </div>
      </details>

      <HoneypotField id="inquiry-company-website" value={trap} onChange={setTrap} />
      {turnstile.enabled && <div ref={turnstile.containerRef} className="empty:hidden" />}

      {error && (
        <p
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300 px-4 py-3 text-sm font-medium"
          role="alert"
        >
          {error}
        </p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 px-6 py-4 rounded-2xl font-bold transition-all disabled:opacity-70 premium-button flex-1"
          aria-busy={submitting}
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Sending...
            </>
          ) : (
            <>
              Send inquiry
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>

      </div>
    </form>
  );
};

export default InquiryForm;
