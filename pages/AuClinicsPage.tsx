import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Calculator,
  CalendarClock,
  Check,
  ClipboardList,
  FileX,
  HeartPulse,
  KeyRound,
  Laptop,
  Lock,
  MessageSquare,
  Phone,
  Printer,
  Receipt,
  Smile,
  Sparkles,
  Usb,
  UserX,
  X,
} from 'lucide-react';
import SEOHead from '../components/SEOHead';
import Accordion from '../components/Accordion';
import InquiryForm from '../components/InquiryForm';
import { BOOKING_URL } from '../constants';
import {
  CLINIC_PATH,
  CLINIC_TITLE,
  CLINIC_DESCRIPTION,
  CLINIC_FACTS,
  CLINIC_ROLES,
  CLINIC_TYPES,
  CLINIC_HOURS,
  CLINIC_ACCESS,
  CLINIC_CONTROLS,
  CLINIC_DATA_POINTS,
  CLINIC_EXPERIENCE,
  CLINIC_STEPS,
  CLINIC_FAQS,
} from '../constants/auClinics';
import { buildServiceSchema, faqSchema, breadcrumbSchema, SEO_CONFIG } from '../utils/seo';

const PAGE_URL = `${SEO_CONFIG.siteUrl}${CLINIC_PATH}`;

const ROLE_ICONS = [Phone, MessageSquare, CalendarClock, ClipboardList, Receipt, Calculator];
const TYPE_ICONS = [Smile, Sparkles];
const CONTROL_ICONS = { login: KeyRound, usb: Usb, print: Printer, save: FileX, laptop: Laptop, off: UserX } as const;

const SectionHead: React.FC<{ label: string; title: string; intro?: string; id?: string }> = ({ label, title, intro, id }) => (
  <div className="grid lg:grid-cols-12 gap-6 lg:gap-10 mb-10 md:mb-14">
    <p className="lg:col-span-3 text-[11px] font-bold uppercase tracking-[0.25em] pt-3 text-cyan-700 dark:text-cyan-400">{label}</p>
    <div className="lg:col-span-9">
      <h2 id={id} className="display-section font-semibold text-text">{title}</h2>
      {intro && <p className="mt-5 text-lg max-w-2xl leading-relaxed text-muted">{intro}</p>}
    </div>
  </div>
);

// Hours chart: each row shows the clinic day and the matching Manila shift on
// one 4 AM to 8 PM scale. Built with plain divs so it scales on phones.
const SCALE_START = 4;
const SCALE_END = 20;
const pct = (h: number) => `${((h - SCALE_START) / (SCALE_END - SCALE_START)) * 100}%`;
const width = (from: number, to: number) => `${((to - from) / (SCALE_END - SCALE_START)) * 100}%`;
const clock = (h: number) => (h === 12 ? 'Noon' : h < 12 ? `${h} AM` : `${h - 12} PM`);

const HoursChart: React.FC = () => (
  <figure className="rounded-3xl border border-border bg-background p-5 md:p-8">
    <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted mb-6">
      <span className="inline-flex items-center gap-2"><span className="h-2.5 w-6 rounded-full bg-cyan-500" aria-hidden />Your clinic day (local time)</span>
      <span className="inline-flex items-center gap-2"><span className="h-2.5 w-6 rounded-full border-2 border-cyan-500" aria-hidden />Same hours in Manila</span>
    </div>
    <ul className="space-y-7">
      {CLINIC_HOURS.map(row => (
        <li key={row.place}>
          <p className="text-sm font-semibold text-text">{row.place}</p>
          <div className="relative mt-3 h-3 rounded-full bg-text/5">
            <span className="absolute inset-y-0 rounded-full bg-cyan-500" style={{ left: pct(row.clinic[0]), width: width(row.clinic[0], row.clinic[1]) }} />
          </div>
          <div className="relative mt-2 h-3 rounded-full bg-text/5">
            <span className="absolute inset-y-0 rounded-full border-2 border-cyan-500" style={{ left: pct(row.manila[0]), width: width(row.manila[0], row.manila[1]) }} />
          </div>
          <p className="mt-2 text-xs text-muted">
            Clinic {clock(row.clinic[0])} to {clock(row.clinic[1])} · Manila {clock(row.manila[0])} to {clock(row.manila[1])}
          </p>
        </li>
      ))}
    </ul>
    <div className="relative mt-6 h-4 text-[11px] text-muted tabular-nums" aria-hidden>
      {[4, 8, 12, 16, 20].map(h => (
        <span key={h} className="absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full" style={{ left: pct(h) }}>{clock(h)}</span>
      ))}
    </div>
    <figcaption className="mt-5 text-xs text-muted">An 8 AM to 6 PM clinic day. Brisbane is the same as the Sydney winter row all year.</figcaption>
  </figure>
);

const ACCESS_STYLE = {
  yes: { Icon: Check, tone: 'text-cyan-700 dark:text-cyan-400 bg-cyan-500/10' },
  ask: { Icon: Lock, tone: 'text-amber-700 dark:text-amber-300 bg-amber-500/10' },
  no: { Icon: X, tone: 'text-red-700 dark:text-red-300 bg-red-500/10' },
} as const;

const AccessCard: React.FC = () => (
  <div className="rounded-3xl border border-border bg-background p-5 md:p-7">
    <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted">What your staff member can see</p>
    <ul className="mt-5 divide-y divide-border">
      {CLINIC_ACCESS.map(({ item, level, note }) => {
        const { Icon, tone } = ACCESS_STYLE[level];
        return (
          <li key={item} className="flex items-center gap-4 py-3.5">
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${tone}`}>
              <Icon className="h-4 w-4" aria-hidden />
            </span>
            <span className="flex-1 text-sm font-semibold text-text">{item}</span>
            <span className="text-xs text-muted text-right">{note}</span>
          </li>
        );
      })}
    </ul>
  </div>
);

const AuClinicsPage: React.FC = () => (
  <>
    <SEOHead
      title={CLINIC_TITLE}
      description={CLINIC_DESCRIPTION}
      canonical={PAGE_URL}
      hreflangs={{ en: PAGE_URL, 'en-AU': PAGE_URL, 'x-default': PAGE_URL }}
      schema={[
        buildServiceSchema({
          name: 'Reception and admin staff for Australian dental and skin clinics',
          serviceType: 'Offshore Staffing',
          description: CLINIC_DESCRIPTION,
          url: PAGE_URL,
          areaServed: ['Australia'],
          offerDescription: 'Send us one role and interview our shortlist. Nothing is agreed until you choose someone.',
        }),
        faqSchema(CLINIC_FAQS),
        breadcrumbSchema([
          { name: 'Home', url: SEO_CONFIG.siteUrl },
          { name: 'Services', url: `${SEO_CONFIG.siteUrl}/services` },
          { name: 'Reception and admin staff for Australian clinics', url: PAGE_URL },
        ]),
      ]}
    />

    {/* ===== HERO ===== */}
    <section aria-label="Introduction" className="hero-dark relative overflow-hidden px-4 sm:px-6 pt-24 pb-12 sm:pt-28 lg:pb-16" style={{ background: 'var(--te-gradient-hero)' }}>
      <div className="relative max-w-7xl mx-auto">
        <nav aria-label="Breadcrumb" className="mb-6">
          <ol className="flex flex-wrap items-center gap-2 text-xs text-white/60">
            <li><Link to="/" className="hover:text-white">Home</Link></li>
            <li aria-hidden>/</li>
            <li><Link to="/services" className="hover:text-white">Services</Link></li>
            <li aria-hidden>/</li>
            <li className="text-white/85">Dental and skin clinics, Australia</li>
          </ol>
        </nav>

        <div className="max-w-3xl">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-cyan-400">For dental and skin clinics in Australia</p>
          <h1 className="display-hero font-semibold te-gradient-text">Reception and admin staff for Australian dental and skin clinics</h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#B4BCBA] md:text-lg">
            When your front desk is with a patient, the phone still needs answering. We find experienced reception and admin staff in the Philippines who answer your calls, keep your appointment book full and follow up recalls, working inside your clinic hours.
            Start with one person. Nothing is agreed until you’ve interviewed them.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a href="#contact" className="group inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-cyan-400 px-5 py-3 font-bold text-black transition-colors hover:bg-cyan-300">
              Send us one role <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </a>
            <a href={BOOKING_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/35 px-5 py-3 font-bold text-white hover:bg-white/10">
              Book a 15-minute call <ArrowUpRight className="h-4 w-4" aria-hidden />
            </a>
          </div>
          <p className="mt-3 text-sm text-white/75">Free, with no obligation. Your message goes straight to our founder, Kevin Vaz.</p>
        </div>

        <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-white/10 pt-5 sm:grid-cols-4 max-w-4xl">
          {CLINIC_FACTS.map(f => (
            <div key={f.k}>
              <dt className="text-[11px] uppercase tracking-[0.2em] text-white/50">{f.k}</dt>
              <dd className="mt-1 text-sm font-semibold text-white">{f.v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>

    {/* ===== ROLES ===== */}
    <section aria-labelledby="roles-heading" className="section-shell px-4 md:px-6">
      <div className="max-w-7xl mx-auto">
        <SectionHead
          id="roles-heading"
          label="Roles"
          title="The work clinics hand over first"
          intro="Most clinics start with one person on the phones and the appointment book. If what you need is a mix, tell us what the person will actually do each week."
        />
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {CLINIC_ROLES.map((role, i) => {
            const Icon = ROLE_ICONS[i % ROLE_ICONS.length];
            return (
              <li key={role.title} className="rounded-3xl border border-border bg-background p-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-cyan-500/10 text-cyan-700 dark:text-cyan-400">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <h3 className="mt-4 text-lg font-semibold text-text">{role.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{role.work}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>

    {/* ===== DENTAL OR SKIN ===== */}
    <section aria-labelledby="types-heading" className="section-tint section-shell border-t border-border px-4 md:px-6">
      <div className="max-w-7xl mx-auto">
        <SectionHead
          id="types-heading"
          label="Your clinic"
          title="Dental or skin, the week looks different"
          intro="We brief each person on the kind of clinic they’re joining. These are the parts of the week that usually differ."
        />
        <div className="grid gap-4 md:grid-cols-2">
          {CLINIC_TYPES.map((type, i) => {
            const Icon = TYPE_ICONS[i % TYPE_ICONS.length];
            return (
              <div key={type.title} className="rounded-3xl border border-border bg-background p-6 md:p-8">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cyan-500/10 text-cyan-700 dark:text-cyan-400">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <h3 className="text-xl font-semibold text-text">{type.title}</h3>
                </div>
                <ul className="mt-6 space-y-3">
                  {type.points.map(point => (
                    <li key={point} className="flex gap-3 text-sm leading-relaxed text-muted">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-cyan-700 dark:text-cyan-400" aria-hidden />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>

    {/* ===== HOURS ===== */}
    <section aria-labelledby="hours-heading" className="section-shell border-t border-border px-4 md:px-6">
      <div className="max-w-7xl mx-auto">
        <SectionHead
          id="hours-heading"
          label="Time zones"
          title="On the phone during your clinic hours"
          intro="Manila is two hours behind Sydney and Melbourne in winter, three hours behind during daylight saving, two hours behind Brisbane all year, and on the same time as Perth. An 8 AM to 6 PM clinic day is an early-morning to mid-afternoon shift in Manila, so nobody is working nights. Staff in Sri Lanka suit work that doesn’t need live phones, such as bookkeeping and accounts."
        />
        <div className="lg:ml-[25%]">
          <HoursChart />
        </div>
      </div>
    </section>

    {/* ===== PATIENT DATA ===== */}
    <section aria-labelledby="data-heading" className="section-tint section-shell border-t border-border px-4 md:px-6">
      <div className="max-w-7xl mx-auto">
        <SectionHead
          id="data-heading"
          label="Patient data"
          title="Patient information stays under your control"
          intro="Under the Australian Privacy Act your clinic stays responsible for patient information, even when someone overseas handles it for you. So before anyone starts, we agree with you in writing how they will reach your systems and what they can see. This is how their work computer and access are set up."
        />
        <ul className="mb-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CLINIC_CONTROLS.map(control => {
            const Icon = CONTROL_ICONS[control.icon];
            return (
              <li key={control.title} className="rounded-2xl border border-border bg-background p-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-700 dark:text-cyan-400">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <h3 className="mt-4 text-base font-semibold text-text">{control.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{control.text}</p>
              </li>
            );
          })}
        </ul>
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <AccessCard />
          </div>
          <div className="lg:col-span-7">
            <ul className="space-y-5">
              {CLINIC_DATA_POINTS.map(point => (
                <li key={point.title} className="border-t border-border pt-5 first:border-t-0 first:pt-0">
                  <p className="text-sm leading-relaxed text-muted"><strong className="font-semibold text-text">{point.title}</strong> {point.text}</p>
                </li>
              ))}
            </ul>
            <p className="mt-8 text-sm text-muted">We’re not lawyers, so we suggest your own adviser or your indemnity insurer looks over the arrangement before you start.</p>
          </div>
        </div>
      </div>
    </section>

    {/* ===== HOW IT WORKS ===== */}
    <section aria-labelledby="how-heading" className="section-shell border-t border-border px-4 md:px-6">
      <div className="max-w-7xl mx-auto">
        <SectionHead
          id="how-heading"
          label="How it works"
          title="Send us one role. Interview our shortlist."
          intro="You don’t sign anything to see who we can find. Tell us about one role, meet the people, and decide then."
        />
        <ol className="grid md:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-12">
          {CLINIC_STEPS.map(step => (
            <li key={step.number} className="border-t border-text/80 pt-6">
              <span className="[font-family:var(--font-display)] text-5xl font-light text-cyan-700 dark:text-cyan-400 tabular-nums">{step.number}</span>
              <h3 className="mt-5 text-lg font-semibold text-text">{step.title}</h3>
              <p className="mt-3 text-sm text-muted leading-relaxed">{step.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>

    {/* ===== WHY US ===== */}
    <section aria-labelledby="why-heading" className="section-tint section-shell border-t border-border px-4 md:px-6">
      <div className="max-w-7xl mx-auto">
        <SectionHead
          id="why-heading"
          label="Why TrivianEdge"
          title="A small firm that takes one role seriously"
          intro="TrivianEdge is founder-led. Kevin Vaz has spent more than 20 years building and running offshore teams in banking, insurance, healthcare and tech. We work with small and mid-sized clinics, we take on one role at a time, and you deal with the person who runs the company."
        />
        <div className="mb-10 lg:ml-[25%]">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted">Healthcare work we’ve done</p>
          <ul className="mt-4 flex flex-wrap gap-2.5">
            {CLINIC_EXPERIENCE.map(item => (
              <li key={item} className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-4 py-2 text-sm font-semibold text-text">
                <HeartPulse className="h-4 w-4 text-cyan-700 dark:text-cyan-400" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        </div>
        <Link to="/about" className="inline-flex items-center gap-2 font-bold text-cyan-700 hover:underline dark:text-cyan-400 lg:ml-[25%]">
          About TrivianEdge <ArrowUpRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </section>

    {/* ===== FAQ ===== */}
    <section aria-labelledby="faq-heading" className="section-shell px-4 md:px-6 border-t border-border">
      <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-10">
        <div className="lg:col-span-4 lg:sticky lg:top-28 self-start">
          <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-cyan-700 dark:text-cyan-400">FAQ</p>
          <h2 id="faq-heading" className="display-section font-semibold text-text mt-4">Questions clinics ask</h2>
          <p className="mt-5 text-muted leading-relaxed">
            Want to see our other services? <Link to="/services/staff-augmentation" className="text-text underline underline-offset-4 hover:text-cyan-700">Offshore staffing</Link> and{' '}
            <Link to="/services/bpo" className="text-text underline underline-offset-4 hover:text-cyan-700">outsourcing</Link>.
            {' '}Related reading: <a href="/blog/virtual-receptionist-for-dental-clinics" className="text-text underline underline-offset-4 hover:text-cyan-700">how a virtual receptionist works for a dental clinic</a>.
          </p>
        </div>
        <div className="lg:col-span-8">
          <Accordion items={CLINIC_FAQS} />
        </div>
      </div>
    </section>

    {/* ===== CONTACT ===== */}
    <section id="contact" aria-labelledby="contact-heading" className="section-dark section-shell scroll-mt-24 px-4 md:px-6">
      <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-10 lg:gap-16">
        <div className="lg:col-span-5">
          <h2 id="contact-heading" className="display-section font-semibold text-white">Tell us about the role</h2>
          <p className="mt-6 text-lg text-white/60 leading-relaxed">
            What will the person do, which practice software do you use, and which hours do you need covered? Your message goes straight to Kevin, and we usually reply the same business day.
          </p>
          <ul className="mt-8 space-y-2.5 text-white/70">
            {['Free, with no obligation', 'Nothing agreed until you’ve met the candidates', 'No overseas company needed'].map(point => (
              <li key={point} className="flex gap-3">
                <span className="mt-3 h-px w-4 shrink-0 bg-cyan-400" aria-hidden />
                {point}
              </li>
            ))}
          </ul>
          <a href={BOOKING_URL} target="_blank" rel="noopener noreferrer" className="mt-10 flex items-center gap-2 font-bold text-cyan-400 hover:underline underline-offset-4">
            Book a 15-minute call <ArrowRight className="h-4 w-4" aria-hidden />
          </a>
        </div>
        <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-white/5 p-6 md:p-10">
          <InquiryForm service="staff-augmentation" source={CLINIC_PATH} />
        </div>
      </div>
    </section>
  </>
);

export default AuClinicsPage;
