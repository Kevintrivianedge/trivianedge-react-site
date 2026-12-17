import React from 'react';
import { m, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { TALENT_HUBS, STEPS, BOOKING_URL } from '../constants';
import { CASE_STUDIES, WEBSITE_PROJECTS } from '../constants/proof';
import { MICROSOFT_PARTNER, partnerBadgeLabel } from '../constants/microsoftPartner';
import { GOOGLE_PARTNER } from '../constants/googlePartner';
import { PILLARS, HERO_FACTS, HOME_FAQS } from '../constants/home';
import { TalentHub } from '../types';
import Accordion from '../components/Accordion';
import InquiryForm from '../components/InquiryForm';
import { YouTubePlayer } from '../components/ServiceVideo';

// Full write-ups for the case-study cards. Clients without one fall back to /proof.
const FEATURED_CLIENT = 'Cargo Login';
const FEATURED_WEBSITES = WEBSITE_PROJECTS.filter(project =>
  ['capricorn-college', 'cargo-login', 'melliebugs'].includes(project.id),
);

const CASE_STUDY_LINKS: Record<string, string> = {
  'Cargo Login': '/blog/cargo-login-case-study',
  Keynotive: '/blog/keynotive-case-study',
  'Hub-Flx': '/blog/hub-flx-case-study',
};

const EASE = [0.16, 1, 0.3, 1] as const;

const SectionHead: React.FC<{ label: string; title: React.ReactNode; intro?: string; dark?: boolean }> = ({ label, title, intro, dark }) => (
  <div className="grid lg:grid-cols-12 gap-6 lg:gap-10 mb-12 md:mb-16">
    <p className={`lg:col-span-3 text-[11px] font-bold uppercase tracking-[0.25em] pt-3 ${dark ? 'text-cyan-400' : 'text-cyan-700 dark:text-cyan-400'}`}>
      {label}
    </p>
    <div className="lg:col-span-9">
      <h2 className={`display-section font-semibold ${dark ? 'text-white' : 'text-text'}`}>{title}</h2>
      {intro && <p className={`mt-5 text-lg max-w-2xl leading-relaxed ${dark ? 'text-white/60' : 'text-muted'}`}>{intro}</p>}
    </div>
  </div>
);

const HomePage: React.FC<{ setSelectedHub: (hub: TalentHub | null) => void }> = ({ setSelectedHub }) => {
  const reduceMotion = useReducedMotion();
  const reveal = {
    initial: { opacity: 0, y: reduceMotion ? 0 : 24 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.2 },
    transition: { duration: 0.7, ease: EASE },
  };

  return (
    <>
      {/* ===== 1. HERO ===== */}
      <section aria-label="Introduction" className="home-hero hero-dark relative overflow-hidden px-4 sm:px-6 pt-24 pb-8 sm:pt-28 lg:py-16 lg:pt-28" style={{ background: 'var(--te-gradient-hero)' }}>
        {/* Hairline grid — reads as an engineering surface, fades out at the edges */}
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.07] pointer-events-none"
          style={{
            backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
            backgroundSize: '64px 64px',
            maskImage: 'radial-gradient(ellipse 70% 60% at 60% 40%, #000 30%, transparent 75%)',
            WebkitMaskImage: 'radial-gradient(ellipse 70% 60% at 60% 40%, #000 30%, transparent 75%)',
          }}
        />
        <div className="home-hero-layout relative max-w-7xl mx-auto grid lg:grid-cols-12 gap-6 lg:gap-10 items-center">
          <div className="lg:col-span-7">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-cyan-400">Offshore staffing · Outsourcing · Talent sourcing · Software, AI, app and web development</p>

            {/* The one gradient headline on the page (colour system rule 07). */}
            <h1 className="display-hero font-semibold te-gradient-text">
              Offshore staff and software teams for growing businesses
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#B4BCBA] md:text-lg">
              We find, hire and manage experienced people in the Philippines, Sri Lanka, Turkey and three other countries, working your business hours.
              Start with one role. There’s no minimum and no foreign company to set up.
            </p>

            <div className="home-hero-actions mt-6 flex flex-wrap items-center gap-3">
              <a
                href="#contact"
                className="group inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-cyan-400 px-5 py-3 font-bold text-black transition-colors hover:bg-cyan-300"
              >
                Send us one role <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </a>
              <a
                href={BOOKING_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/35 px-5 py-3 font-bold text-white hover:bg-white/10"
              >
                Book a 15-minute call <ArrowUpRight className="h-4 w-4" aria-hidden />
              </a>
            </div>
            <p className="mt-3 text-sm text-white/75">Free, no obligation. Your message goes straight to our founder, Kevin Vaz.</p>

            {/* Fact rail: plain, verifiable statements (also easy for AI search to quote) */}
            <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-white/10 pt-5 sm:grid-cols-4">
              {HERO_FACTS.map(f => (
                <div key={f.k}>
                  <dt className="text-[11px] uppercase tracking-[0.2em] text-white/50">{f.k}</dt>
                  <dd className="mt-1 text-sm font-semibold text-white">{f.v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="min-w-0 lg:col-span-5">
            <YouTubePlayer
              videoId="ckySD4dbeeY"
              title="TrivianEdge One World One Team"
              poster="https://i.ytimg.com/vi/ckySD4dbeeY/maxresdefault.jpg"
              priority
              className="border border-white/15"
            />
            <a
              href="https://www.youtube.com/watch?v=ckySD4dbeeY"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-white/85 hover:underline"
            >
              Watch on YouTube <ArrowUpRight className="h-4 w-4" aria-hidden />
            </a>
          </div>
        </div>
      </section>

      {/* ===== 2. CORE SERVICES ===== */}
      <section id="services" aria-labelledby="services-heading" className="px-4 py-8 md:px-6 md:py-12 scroll-mt-24">
        <div className="max-w-7xl mx-auto">
          <h2 id="services-heading" className="mb-5 text-2xl font-semibold text-text md:text-3xl">Four ways to work with us</h2>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {PILLARS.map(service => (
              <article key={service.id} className="flex flex-col rounded-3xl border border-border bg-background p-5">
                <p className="text-xs font-bold uppercase tracking-widest text-cyan-700 dark:text-cyan-400">{service.kicker}</p>
                <h3 className="mt-2 text-xl font-semibold text-text">{service.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{service.answer}</p>
                <ul className="mb-4 mt-3 space-y-1 text-sm text-text">
                  {service.items.map(item => (
                    <li key={item} className="flex gap-2">
                      <span className="mt-2.5 h-px w-3 shrink-0 bg-cyan-500" aria-hidden />
                      {item}
                    </li>
                  ))}
                </ul>
                <Link to={service.href} className="mt-auto inline-flex items-center gap-2 self-start font-bold text-cyan-700 hover:underline dark:text-cyan-400">
                  {service.cta} <ArrowUpRight className="h-4 w-4" aria-hidden />
                </Link>
              </article>
            ))}
          </div>

          {/* Hubs — the old map's job, done as a compact, clickable index */}
          <m.div {...reveal} className="mt-12 flex flex-col md:flex-row md:items-center gap-4 md:gap-8">
            <p className="text-sm text-muted shrink-0">Talent hubs:</p>
            <ul className="flex flex-wrap gap-2">
              {TALENT_HUBS.map(hub => (
                <li key={hub.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedHub(hub)}
                    className="rounded-full border border-border px-4 py-2 text-sm font-medium text-text transition-colors hover:border-cyan-400 hover:text-cyan-700 dark:hover:text-cyan-400"
                  >
                    {hub.country}
                  </button>
                </li>
              ))}
            </ul>
            <Link to="/savings-calculator" className="md:ml-auto text-sm font-bold text-cyan-700 dark:text-cyan-400 hover:underline underline-offset-4">
              Estimate your savings →
            </Link>
          </m.div>
        </div>
      </section>

      {/* ===== 3. HOW IT WORKS ===== */}
      <section id="how-it-works" aria-labelledby="how-heading" className="section-shell px-4 md:px-6">
        <div className="max-w-7xl mx-auto">
          <div id="how-heading">
            <SectionHead label="How it works" title="Send us one role. Interview our shortlist." intro="No long contract up front. Tell us about one role, and decide once you’ve met the people." />
          </div>
          <ol className="grid md:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-12">
            {STEPS.map(step => (
              <m.li key={step.number} {...reveal} className="border-t border-text/80 pt-6">
                <span className="[font-family:var(--font-display)] text-5xl font-light text-cyan-700 dark:text-cyan-400 tabular-nums">{step.number}</span>
                <h3 className="mt-5 text-lg font-semibold text-text">{step.title}</h3>
                <p className="mt-3 text-sm text-muted leading-relaxed">{step.description}</p>
              </m.li>
            ))}
          </ol>
          <m.div {...reveal} className="mt-14 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
            <a
              href="#contact"
              className="group inline-flex items-center justify-center gap-2 rounded-full bg-text px-7 py-4 font-bold text-background transition-opacity hover:opacity-90"
            >
              Send us one role
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </a>
            <p className="text-sm text-muted">Free, with no obligation.</p>
          </m.div>
        </div>
      </section>

      {/* ===== 4. YOUR HOURS ===== */}
      <section id="your-hours" aria-labelledby="hours-heading" className="section-shell border-t border-border px-4 md:px-6">
        <div className="max-w-7xl mx-auto">
          <div id="hours-heading">
            <SectionHead
              label="Time zones"
              title="Your hours, not ours"
              intro="Our people work across Asia, Europe, Africa and Latin America, so we can match your business day, whether you’re in Sydney, Auckland, London, Toronto or Berlin. For support work we can cover nights and weekends by handing over between time zones."
            />
          </div>
        </div>
      </section>

      {/* ===== 5. WHO WE WORK WITH ===== */}
      <section id="who-we-work-with" aria-labelledby="clients-heading" className="section-tint section-shell border-t border-border px-4 md:px-6">
        <div className="max-w-7xl mx-auto">
          <div id="clients-heading">
            <SectionHead
              label="Who we work with"
              title="Built for small and mid-sized businesses"
              intro="Most of our clients are growing companies that need one to ten good people, not a call centre. We work with:"
            />
          </div>
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {[
              ['Accounting and bookkeeping practices', 'Staff who know Xero, MYOB and QuickBooks.'],
              ['Software and tech companies', 'Developers, QA and support.'],
              ['Logistics and freight forwarders', 'Operations and documentation teams.'],
              ['Professional services and education', 'Admin, support and websites.'],
            ].map(([who, what]) => (
              <li key={who} className="rounded-3xl border border-border bg-background p-5">
                <h3 className="text-lg font-semibold text-text">{who}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{what}</p>
                {who === 'Accounting and bookkeeping practices' && (
                  <span className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                    <Link to="/offshore-accounting-staff-us-canada" className="inline-flex items-center gap-2 text-sm font-bold text-cyan-700 hover:underline dark:text-cyan-400">
                      For US and Canadian firms <ArrowUpRight className="h-4 w-4" aria-hidden />
                    </Link>
                    <Link to="/offshore-bookkeepers-australia" className="inline-flex items-center gap-2 text-sm font-bold text-cyan-700 hover:underline dark:text-cyan-400">
                      For Australian practices <ArrowUpRight className="h-4 w-4" aria-hidden />
                    </Link>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ===== 6. CLIENT WORK ===== */}
      <section id="proof" aria-labelledby="proof-heading" className="section-dark section-shell scroll-mt-24 px-4 md:px-6">
        <div className="max-w-7xl mx-auto">
          <div id="proof-heading">
            <SectionHead dark label="Client work" title="Work we’ve done" intro="Websites, software and teams we’ve delivered for clients in education, logistics and retail." />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {FEATURED_WEBSITES.map((project, index) => (
              <Link
                key={project.id}
                to={`/proof#${project.id}`}
                className={`group relative isolate block overflow-hidden rounded-3xl border border-white/15 bg-[#122425] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-400 ${index === 0 ? 'md:row-span-2' : ''}`}
              >
                <img
                  src={`/portfolio/${project.id}.jpg`}
                  alt=""
                  width={1200}
                  height={750}
                  loading="lazy"
                  decoding="async"
                  className={`w-full object-cover object-top motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-[1.03] ${index === 0 ? 'aspect-[8/5] md:h-full' : 'aspect-[2/1]'}`}
                />
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 bg-gradient-to-t from-black via-black/85 to-transparent px-5 pb-5 pt-16 md:px-7 md:pb-6">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-cyan-300">{project.category}</p>
                    <h3 className="mt-1 text-xl font-bold text-white md:text-2xl">{project.name}</h3>
                  </div>
                  <ArrowUpRight className="h-5 w-5 shrink-0 text-white" aria-hidden />
                </div>
              </Link>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-3">
            <Link to="/proof#websites" className="inline-flex items-center gap-2 font-bold text-cyan-400 hover:underline">
              View the full website portfolio <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link to="/contact?service=bespoke-software&amp;source=/%23proof" className="font-semibold text-white hover:underline">
              Discuss your website project
            </Link>
          </div>

        <div className="relative mx-auto max-w-7xl border-t border-white/10 py-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/65">Selected client work</p>
            <Link to="/proof#websites" className="inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-400 hover:underline">
              Explore the website portfolio <ArrowUpRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <ul className="grid grid-cols-4 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 lg:grid-cols-8" aria-label="Client website projects">
            {WEBSITE_PROJECTS.map(client => (
              <li key={client.id} className="min-w-0 bg-[#0b1415]">
                <Link to={`/proof#${client.id}`} aria-label={`View ${client.name} project`} className="flex h-20 items-center justify-center px-3 transition-colors hover:bg-[#183334] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-cyan-400 md:h-24">
                  {client.logo ? (
                    <img src={client.logo} alt={`${client.name} logo`} width={client.width} height={client.height} loading="lazy" className={`${client.crest ? 'h-9' : 'h-7'} w-auto max-w-full object-contain`} />
                  ) : (
                    <span className="text-center text-xs font-semibold leading-tight text-white sm:text-sm">{client.name}</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </div>
          <h2 className="mb-6 mt-16 text-2xl font-semibold text-white md:text-3xl">Client case studies</h2>
          <div className="grid lg:grid-cols-3 gap-px bg-white/10 border border-white/10 rounded-3xl overflow-hidden">
            {[...CASE_STUDIES].sort((first, second) => Number(second.client === FEATURED_CLIENT) - Number(first.client === FEATURED_CLIENT)).map(study => {
              const featured = study.client === 'Capricorn College';
              return (
                <m.article key={study.client} {...reveal} className={`bg-[#07090a] p-6 sm:p-8 ${featured ? 'lg:col-span-full grid gap-6 md:grid-cols-2 md:gap-8 md:items-center' : 'flex flex-col'}`}>
                  <div className="flex flex-1 flex-col">
                    <p className="text-[11px] uppercase tracking-[0.2em] text-cyan-400">{study.sector}</p>
                    <h3 className="mt-3 text-2xl font-semibold text-white">{study.client}</h3>
                    <p className="mt-4 text-white/75 leading-relaxed">{study.outcome}</p>
                    <ul className="mt-auto pt-5 flex flex-wrap gap-2">
                      {study.highlights.map(h => (
                        <li key={h} className="rounded-full border border-white/10 px-3 py-1 text-xs text-white/55">{h}</li>
                      ))}
                    </ul>
                    <Link
                      to={featured ? '/proof#capricorn-college' : CASE_STUDY_LINKS[study.client] ?? '/proof'}
                      reloadDocument={featured}
                      className="mt-5 inline-flex items-center gap-1.5 self-start text-sm font-bold text-cyan-400 hover:underline underline-offset-4"
                      aria-label={`Read the ${study.client} case study`}
                    >
                      Read the case study <ArrowRight className="h-4 w-4" aria-hidden />
                    </Link>
                  </div>
                  {featured && (
                    <img
                      src="/capricorn-college-website.webp"
                      alt="Capricorn College homepage with its main navigation and school climate panel"
                      width={1120}
                      height={700}
                      loading="lazy"
                      decoding="async"
                      className="w-full rounded-2xl border border-white/10"
                    />
                  )}
                </m.article>
              );
            })}
          </div>
          <div className="mt-12 flex flex-col md:flex-row md:items-center gap-6">
            <p className="text-lg text-white/80">Facing something similar? Let's talk it through.</p>
            <div className="md:ml-auto flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-8">
              <Link to="/proof" className="inline-flex items-center gap-1.5 text-sm font-bold text-white/70 hover:text-white hover:underline underline-offset-4">
                All case studies <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <a
                href={BOOKING_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center justify-center gap-2 rounded-full bg-cyan-400 px-6 py-3 font-bold text-black transition-colors hover:bg-cyan-300"
              >
                Book a 15-minute call
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ===== 7. CLOUD (last among services, by request) ===== */}
      <section className="section-shell border-t border-border px-4 md:px-6" aria-labelledby="cloud-heading">
        <div className="mx-auto max-w-7xl">
          <p className="text-xs font-bold uppercase tracking-widest text-cyan-700 dark:text-cyan-400">Also from TrivianEdge</p>
          <h2 id="cloud-heading" className="mt-3 text-3xl font-semibold text-text">Microsoft and Google cloud services</h2>
          <p className="mt-4 max-w-2xl text-muted">We also set up, move and look after Microsoft 365, Azure, Google Workspace and Google Cloud. TrivianEdge is a member of the Microsoft AI Cloud Partner Program and the Google Partner Network.</p>
          <Link to="/services/cloud" className="mt-5 inline-flex items-center gap-2 font-bold text-cyan-700 hover:underline dark:text-cyan-400">
            See cloud services <ArrowUpRight className="h-4 w-4" aria-hidden />
          </Link>
            {(MICROSOFT_PARTNER.enabled || GOOGLE_PARTNER.enabled) && (
              <div className="mt-5 flex flex-wrap gap-2.5">
                {MICROSOFT_PARTNER.enabled && (
                <Link
                  to={`/services#${MICROSOFT_PARTNER.anchor}`}
                  className="group inline-flex items-center gap-2.5 rounded-full border border-border px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-text backdrop-blur transition-colors hover:border-cyan-500"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" aria-hidden />
                  {partnerBadgeLabel()}
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
                )}
                {GOOGLE_PARTNER.enabled && (
                  <Link
                    to="/services/cloud"
                    className="group inline-flex items-center gap-2.5 rounded-full border border-border px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-text backdrop-blur transition-colors hover:border-cyan-500"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-[#4DBC9F]" aria-hidden />
                    {GOOGLE_PARTNER.badgeLabel}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </Link>
                )}
              </div>
            )}
        </div>
      </section>

      <section id="faq" aria-labelledby="faq-heading" className="section-tint section-shell px-4 md:px-6 border-t border-border">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4 lg:sticky lg:top-28 self-start">
            <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-cyan-700 dark:text-cyan-400">FAQ</p>
            <h2 id="faq-heading" className="display-section font-semibold text-text mt-4">Straight answers</h2>
            <p className="mt-5 text-muted leading-relaxed">
              Not covered here? <Link to="/contact" className="text-text underline underline-offset-4 hover:text-cyan-700">Ask us directly</Link>.
            </p>
          </div>
          <div className="lg:col-span-8">
            <Accordion items={HOME_FAQS} />
          </div>
        </div>
      </section>

      {/* ===== 9. CONTACT ===== */}
      <section id="contact" aria-labelledby="contact-heading" className="section-dark section-shell scroll-mt-24 px-4 md:px-6">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-10 lg:gap-16">
          <div className="lg:col-span-5">
            <h2 id="contact-heading" className="display-section font-semibold text-white">Tell us about the role you need</h2>
            <p className="mt-6 text-lg text-white/60 leading-relaxed">
              What will the person do, and what hours? Your message goes straight to our founder, Kevin Vaz,
              and we usually reply the same business day.
            </p>
            <ul className="mt-8 space-y-2.5 text-white/70">
              {['Free, with no obligation', 'Nothing agreed until you’ve met the candidates', 'No overseas company needed'].map(point => (
                <li key={point} className="flex gap-3">
                  <span className="mt-3 h-px w-4 shrink-0 bg-cyan-400" aria-hidden />
                  {point}
                </li>
              ))}
            </ul>
            <div className="mt-10 space-y-3 text-white/70">
              <a href={BOOKING_URL} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 font-bold text-cyan-400 hover:underline underline-offset-4">
                Book a 15-minute call <ArrowRight className="h-4 w-4" aria-hidden />
              </a>
              <p>
                <a href="mailto:kevin.v@trivianedge.com" className="hover:text-white">kevin.v@trivianedge.com</a>
                <span className="mx-2 text-white/30">·</span>
                <a href="tel:+18883472489" className="hover:text-white">+1 888-347-2489</a>
              </p>
            </div>
          </div>
          <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-white/5 p-6 md:p-10">
            <InquiryForm source="/#contact" />
          </div>
        </div>
      </section>
    </>
  );
};

export default HomePage;
