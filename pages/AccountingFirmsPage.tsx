import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import SEOHead from '../components/SEOHead';
import Accordion from '../components/Accordion';
import InquiryForm from '../components/InquiryForm';
import { BOOKING_URL } from '../constants';
import {
  FIRMS_PATH,
  FIRMS_TITLE,
  FIRMS_DESCRIPTION,
  FIRMS_FACTS,
  FIRMS_ROLES,
  FIRMS_STEPS,
  FIRMS_FAQS,
} from '../constants/accountingFirms';
import { buildServiceSchema, faqSchema, breadcrumbSchema, SEO_CONFIG } from '../utils/seo';

const PAGE_URL = `${SEO_CONFIG.siteUrl}${FIRMS_PATH}`;

const SectionHead: React.FC<{ label: string; title: string; intro?: string; id?: string }> = ({ label, title, intro, id }) => (
  <div className="grid lg:grid-cols-12 gap-6 lg:gap-10 mb-10 md:mb-14">
    <p className="lg:col-span-3 text-[11px] font-bold uppercase tracking-[0.25em] pt-3 text-cyan-700 dark:text-cyan-400">{label}</p>
    <div className="lg:col-span-9">
      <h2 id={id} className="display-section font-semibold text-text">{title}</h2>
      {intro && <p className="mt-5 text-lg max-w-2xl leading-relaxed text-muted">{intro}</p>}
    </div>
  </div>
);

const AccountingFirmsPage: React.FC = () => (
  <>
    <SEOHead
      title={FIRMS_TITLE}
      description={FIRMS_DESCRIPTION}
      canonical={PAGE_URL}
      hreflangs={{ en: PAGE_URL, 'en-US': PAGE_URL, 'en-CA': PAGE_URL, 'x-default': PAGE_URL }}
      schema={[
        buildServiceSchema({
          name: 'Offshore accounting staff for US and Canadian firms',
          serviceType: 'Offshore Staffing',
          description: FIRMS_DESCRIPTION,
          url: PAGE_URL,
          areaServed: ['United States', 'Canada'],
          offerDescription: 'Send us one role and interview our shortlist. Nothing is agreed until you choose someone.',
        }),
        faqSchema(FIRMS_FAQS),
        breadcrumbSchema([
          { name: 'Home', url: SEO_CONFIG.siteUrl },
          { name: 'Services', url: `${SEO_CONFIG.siteUrl}/services` },
          { name: 'Offshore accounting staff for US and Canadian firms', url: PAGE_URL },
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
            <li className="text-white/85">Accounting firms, US and Canada</li>
          </ol>
        </nav>

        <div className="max-w-3xl">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-cyan-400">For accounting, bookkeeping and tax firms in the US and Canada</p>
          <h1 className="display-hero font-semibold te-gradient-text">Offshore bookkeepers and accounting staff for US and Canadian firms</h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#B4BCBA] md:text-lg">
            Busy season doesn’t wait for a local hire. We find experienced bookkeepers, payroll and tax prep staff in the Philippines and Sri Lanka who already work in QuickBooks and Xero, and they join your team on your hours.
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
          {FIRMS_FACTS.map(f => (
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
          title="The roles firms ask us for"
          intro="Most firms start with one of these. If what you need sits between two of them, tell us what the person will actually do each week."
        />
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FIRMS_ROLES.map(role => (
            <li key={role.title} className="rounded-3xl border border-border bg-background p-5">
              <h3 className="text-lg font-semibold text-text">{role.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{role.work}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>

    {/* ===== HOW IT WORKS ===== */}
    <section aria-labelledby="how-heading" className="section-tint section-shell border-t border-border px-4 md:px-6">
      <div className="max-w-7xl mx-auto">
        <SectionHead
          id="how-heading"
          label="How it works"
          title="Send us one role. Interview our shortlist."
          intro="You don’t sign anything to see who we can find. Tell us about one role, meet the people, and decide then."
        />
        <ol className="grid md:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-12">
          {FIRMS_STEPS.map(step => (
            <li key={step.number} className="border-t border-text/80 pt-6">
              <span className="[font-family:var(--font-display)] text-5xl font-light text-cyan-700 dark:text-cyan-400 tabular-nums">{step.number}</span>
              <h3 className="mt-5 text-lg font-semibold text-text">{step.title}</h3>
              <p className="mt-3 text-sm text-muted leading-relaxed">{step.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>

    {/* ===== HOURS ===== */}
    <section aria-labelledby="hours-heading" className="section-shell border-t border-border px-4 md:px-6">
      <div className="max-w-7xl mx-auto">
        <SectionHead
          id="hours-heading"
          label="Time zones"
          title="Working your hours"
          intro="Your offshore staff member works the shift that matches your business day, from Eastern to Pacific time. In the Philippines and Sri Lanka that means an evening or night shift, which is normal for outsourcing work there. We agree the hours with you before they start, so they are online when your team is."
        />
      </div>
    </section>

    {/* ===== YOUR CLIENTS' DATA ===== */}
    <section aria-labelledby="data-heading" className="section-tint section-shell border-t border-border px-4 md:px-6">
      <div className="max-w-7xl mx-auto">
        <SectionHead
          id="data-heading"
          label="Your clients"
          title="Your firm stays in charge of the work"
          intro="Your offshore staff member works under your supervision, the way a junior in your office does. They prepare the work; your preparer reviews it, signs and files. We go through how they will access your systems before they start, so you can explain it clearly to your clients and your insurer."
        />
      </div>
    </section>

    {/* ===== WHY US ===== */}
    <section aria-labelledby="why-heading" className="section-shell border-t border-border px-4 md:px-6">
      <div className="max-w-7xl mx-auto">
        <SectionHead
          id="why-heading"
          label="Why TrivianEdge"
          title="A small firm that takes one role seriously"
          intro="TrivianEdge Inc. is a Canadian company headquartered in Toronto, and it is founder-led. Kevin Vaz has spent more than 20 years building and running offshore teams in banking, insurance, healthcare and tech. We work with small and mid-sized firms, we take on one role at a time, and you deal with the person who runs the company."
        />
        <Link to="/about" className="inline-flex items-center gap-2 font-bold text-cyan-700 hover:underline dark:text-cyan-400 lg:ml-[25%]">
          About TrivianEdge <ArrowUpRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </section>

    {/* ===== FAQ ===== */}
    <section aria-labelledby="faq-heading" className="section-tint section-shell px-4 md:px-6 border-t border-border">
      <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-10">
        <div className="lg:col-span-4 lg:sticky lg:top-28 self-start">
          <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-cyan-700 dark:text-cyan-400">FAQ</p>
          <h2 id="faq-heading" className="display-section font-semibold text-text mt-4">Questions firms ask</h2>
          <p className="mt-5 text-muted leading-relaxed">
            Want to see our other services? <Link to="/services/staff-augmentation" className="text-text underline underline-offset-4 hover:text-cyan-700">Offshore staffing</Link> and{' '}
            <Link to="/services/bpo" className="text-text underline underline-offset-4 hover:text-cyan-700">outsourcing</Link>.
            {' '}Related reading: <a href="/blog/client-consent-for-offshore-bookkeeping" className="text-text underline underline-offset-4 hover:text-cyan-700">client consent for offshore bookkeeping</a>.
          </p>
        </div>
        <div className="lg:col-span-8">
          <Accordion items={FIRMS_FAQS} />
        </div>
      </div>
    </section>

    {/* ===== CONTACT ===== */}
    <section id="contact" aria-labelledby="contact-heading" className="section-dark section-shell scroll-mt-24 px-4 md:px-6">
      <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-10 lg:gap-16">
        <div className="lg:col-span-5">
          <h2 id="contact-heading" className="display-section font-semibold text-white">Tell us about the role</h2>
          <p className="mt-6 text-lg text-white/60 leading-relaxed">
            What will the person do, which software do you use, and what hours? Your message goes straight to Kevin, and we usually reply the same business day.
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
          <InquiryForm service="staff-augmentation" source={FIRMS_PATH} />
        </div>
      </div>
    </section>
  </>
);

export default AccountingFirmsPage;
