import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Star, ExternalLink, ArrowRight } from 'lucide-react';
import SEOHead from '../components/SEOHead';
import RelatedLinks from '../components/RelatedLinks';
import { CASE_STUDIES, TESTIMONIALS, WEBSITE_PROJECTS } from '../constants/proof';
import { INDUSTRIES } from '../constants/industries';
import { breadcrumbSchema, SEO_CONFIG } from '../utils/seo';

// Same figures as the homepage stats showcase — kept in one place there would be
// ideal, but these numbers are operating-model constants restated for a reader
// landing directly on /proof without having seen the homepage first.
const PROOF_STATS = [
  { value: '30', unit: 'days', label: 'Avg. time to deploy', description: 'From intake to a working team' },
  { value: 'Up to 40', unit: '%', label: 'Cost savings', description: 'vs. equivalent North American hires' },
  { value: '6', unit: 'hubs', label: 'Talent hubs', description: 'Philippines, Vietnam, Sri Lanka, Turkey, South Africa, Costa Rica' },
  { value: '24/7', unit: '', label: 'Ops coverage', description: 'Global timezone alignment' },
];

const PORTFOLIO_PROJECTS = [
  ...WEBSITE_PROJECTS.map(project => ({ ...project, inDevelopment: false })),
  { id: 'trivianedge-global', name: 'Aether Logistics OS', category: 'Freight and customs software', href: 'https://www.trivianedgeglobal.com/', inDevelopment: true },
  { id: 'helpnest', name: 'HelpNest', category: 'Childcare and tutoring', href: 'https://www.helpnest.ca/', inDevelopment: false },
  { id: 'trivianedge-asia', name: 'TrivianEdge Asia', category: 'Sales and lead enrichment tools', href: 'https://trivianedge.asia/', inDevelopment: true },
];

const PROJECT_STORIES = [
  {
    id: 'capricorn-college',
    name: 'Capricorn College',
    challenge: 'Replace an outdated school website and give leadership a reliable way to verify teacher attendance.',
    build: 'TrivianEdge rebuilt the public site and delivered a secure faculty portal with GPS-based attendance verification.',
    outcome: 'Families can find school information on the public site, and leadership can check a live record of on-campus attendance.',
  },
  {
    id: 'trivianknot',
    name: 'TrivianKnot',
    challenge: 'Give Sri Lankans and their families a way to explore marriage proposals across languages and countries.',
    build: 'The platform supports English, Sinhala, and Tamil, along with profiles, proposal browsing, and private chat after mutual interest.',
    outcome: 'People can create a profile for themselves or a family member and explore proposals from Sri Lanka or abroad.',
  },
];

const TRIVIANKNOT_STEPS = [
  { label: 'Welcome', image: '/portfolio/trivianknot.jpg', caption: 'A public introduction for Sri Lankans at home and abroad.' },
  { label: 'Languages', image: '/portfolio/trivianknot-languages.jpg', caption: 'The public introduction is available in English, Sinhala, and Tamil.' },
  { label: 'Member journey', image: '/portfolio/trivianknot-journey.jpg', caption: 'The public guide explains how members create a profile, browse proposals, and chat when interest is mutual.' },
];

const ProofPage: React.FC = () => {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const [walkthroughStep, setWalkthroughStep] = useState(0);
  const walkthrough = TRIVIANKNOT_STEPS[walkthroughStep];

  useEffect(() => {
    const id = hash.slice(1);
    if (id !== 'capricorn-college' && id !== 'websites' && id !== 'story-tima-international' && !PORTFOLIO_PROJECTS.some(project => project.id === id) && !PROJECT_STORIES.some(project => `story-${project.id}` === id)) return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'instant' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [hash]);

  return (
    <>
      <SEOHead
        title="Website Portfolio and Client Case Studies | TrivianEdge"
        description="Explore TrivianEdge website projects and see client case studies across bespoke software, offshore teams, and outsourced operations."
        keywords="TrivianEdge case studies, outsourcing client testimonials, BPO case study, RPO case study, offshore software development case study"
        canonical={`${SEO_CONFIG.siteUrl}/proof`}
        schema={[
          breadcrumbSchema([
            { name: 'Home', url: SEO_CONFIG.siteUrl },
            { name: 'Proof', url: `${SEO_CONFIG.siteUrl}/proof` },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'CreativeWork',
            '@id': 'https://www.trivianedge.com/proof#story-tima-international',
            url: 'https://www.trivianedge.com/proof#story-tima-international',
            name: 'TIMA International website rebuild',
            description: 'TrivianEdge rebuilt TIMA International’s exhibition website with explicit AI crawler directives, clearer service metadata, organization structured data, and a 360-degree stall viewer linked to the quote form.',
            image: 'https://www.trivianedge.com/portfolio/tima-stall-viewer.jpg',
            creator: { '@type': 'Organization', name: 'TrivianEdge', url: SEO_CONFIG.siteUrl },
            about: { '@type': 'Organization', name: 'TIMA International', url: 'https://www.timaevents.lk/' },
            inLanguage: 'en',
          },
          // No Review markup: Google requires a reviewRating on every Review and
          // treats reviews a business publishes about itself as ineligible.
          // The quotes have no real score, so they stay as visible text only.
        ]}
      />

      <div className="bg-background min-h-screen text-text px-4 md:px-6 py-16 md:py-24">
        <div className="max-w-7xl mx-auto">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-muted hover:text-cyan-500 transition-colors mb-10"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="text-xs font-bold uppercase tracking-widest">Back</span>
          </button>

          <div className="max-w-3xl mb-14 reveal">
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-cyan-500/20 bg-cyan-500/5 text-cyan-700 dark:text-cyan-400 text-xs font-bold uppercase tracking-widest mb-6">
              <Star className="w-3 h-3" />
              Proof over promises
            </span>
            <h1 className="text-4xl md:text-6xl font-bold leading-tight mb-6">Client work and case studies</h1>
            <p className="text-muted text-lg md:text-xl leading-relaxed">
              These are the kinds of engagements TrivianEdge is built for: cross-border operations, faster hiring, lower overhead, and clearer execution.
            </p>
            <div id="methodology" className="mt-6 p-5 rounded-2xl border border-border bg-surface/60 scroll-mt-24">
              <p className="text-xs font-bold uppercase tracking-widest text-cyan-600 mb-2">Methodology note</p>
              <p className="text-muted/80 text-sm leading-relaxed">
                Team sizes and timelines above reflect TrivianEdge's standard engagement model for that kind of work. Percentage figures elsewhere on this site (e.g., "up to 40% cost savings") describe the typical range across our engagements (comparing fully loaded offshore cost, including compliance, payroll administration, and management overhead, against the equivalent fully loaded cost of a direct North American hire), not a single formal audited study. <Link to="/savings-calculator" className="text-cyan-600 hover:underline font-medium">Run your own roles through the savings calculator</Link> for a number specific to your situation.
              </p>
            </div>
          </div>

          <section id="websites" aria-labelledby="websites-heading" className="mb-20 scroll-mt-24">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-cyan-700 dark:text-cyan-400">Portfolio</p>
                <h2 id="websites-heading" className="mt-2 text-3xl font-bold md:text-4xl">Website portfolio</h2>
              </div>
              <Link to="/contact?service=bespoke-software&amp;source=/proof" className="inline-flex items-center gap-2 font-bold text-cyan-700 hover:underline dark:text-cyan-400">
                Discuss your website project <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {PORTFOLIO_PROJECTS.map(project => (
                <article key={project.id} id={project.id} className="group scroll-mt-28 overflow-hidden rounded-3xl border border-border bg-surface">
                  <div className="relative overflow-hidden bg-[#0d1b1c] p-3 pb-0">
                    <div className="flex gap-1.5 rounded-t-xl border border-white/15 bg-white/10 p-3" aria-hidden>
                      <span className="h-1.5 w-1.5 rounded-full bg-white/55" />
                      <span className="h-1.5 w-1.5 rounded-full bg-white/40" />
                      <span className="h-1.5 w-1.5 rounded-full bg-white/25" />
                    </div>
                    <div className="aspect-[8/5] overflow-hidden bg-[#152728]">
                      <img src={`/portfolio/${project.id}.jpg`} alt={`${project.name} homepage preview`} width={1200} height={750} loading="lazy" decoding="async" className="h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105" />
                    </div>
                  </div>
                  <div className="p-5">
                    <p className="text-xs font-bold uppercase tracking-widest text-muted">{project.category}</p>
                    {project.inDevelopment && (
                      <p className="mt-2 inline-flex rounded-full border border-cyan-500/30 px-2 py-1 text-xs font-semibold text-cyan-700 dark:text-cyan-400">In development by TrivianEdge</p>
                    )}
                    <h3 className="mt-2 text-xl font-bold">{project.name}</h3>
                    <a href={project.href} target="_blank" rel="noopener noreferrer" aria-label={`Visit ${project.name} (opens in a new tab)`} className="mt-4 inline-flex items-center gap-2 font-semibold text-cyan-700 hover:underline dark:text-cyan-400">
                      Visit live website <ExternalLink className="h-4 w-4" aria-hidden />
                    </a>
                    {(project.id === 'tima-international' || PROJECT_STORIES.some(story => story.id === project.id)) && (
                      <Link to={`/proof#story-${project.id}`} className="mt-3 block font-semibold text-text hover:underline">
                        View project story
                      </Link>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section id="story-tima-international" aria-labelledby="tima-story-heading" className="mb-20 scroll-mt-28 rounded-3xl border border-border bg-surface p-5 md:p-10">
            <p className="text-xs font-bold uppercase tracking-widest text-cyan-700 dark:text-cyan-400">Case study · TIMA International</p>
            <h2 id="tima-story-heading" className="mt-3 max-w-3xl text-3xl font-bold md:text-4xl">Making TIMA easier to discover and its stalls easier to explore</h2>
            <p className="mt-4 max-w-3xl leading-relaxed text-muted">TIMA International builds exhibition stalls and supports events in Sri Lanka. TrivianEdge rebuilt its website around the questions exhibitors ask before requesting a quote: which stall system suits the event, what size will fit, and what does that layout look like?</p>

            <div className="mt-7 rounded-2xl border border-border bg-background p-5 md:p-6">
              <h3 className="text-xl font-bold">What changed for AI discovery</h3>
              <dl className="mt-4 grid gap-5 md:grid-cols-2">
                <div>
                  <dt className="font-semibold text-text">Original site</dt>
                  <dd className="mt-2 text-sm leading-relaxed text-muted">The original site allows crawling and includes a sitemap and general page and website metadata. Its homepage title is “Home - timaevents.lk,” and its crawl rules contain no directives that name AI crawlers.</dd>
                </div>
                <div>
                  <dt className="font-semibold text-text">TrivianEdge rebuild</dt>
                  <dd className="mt-2 text-sm leading-relaxed text-muted">The rebuild names TIMA’s exhibition booth and stall rental services in the page title and description. It adds Organization structured data and explicitly allows GPTBot and PerplexityBot in robots.txt.</dd>
                </div>
              </dl>
              <p className="mt-4 text-sm leading-relaxed text-muted">These are features of the preview. Its main content loads through JavaScript. Search indexing and inclusion in AI answers have yet to be verified.</p>
            </div>

            <div className="mt-8 grid gap-5 md:grid-cols-2">
              <figure className="overflow-hidden rounded-2xl border border-border bg-background">
                <img src="/portfolio/tima-original.jpg" alt="Original TIMA Events homepage with an exhibition photo and Contact Us button" width={1265} height={712} loading="lazy" decoding="async" className="aspect-video w-full object-cover object-top" />
                <figcaption className="p-4">
                  <p className="font-semibold">Before · The original TIMA Events website</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted">The site introduced the company, listed services, and offered a gallery and a general contact path.</p>
                  <a href="https://www.timaevents.lk/" target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-cyan-700 hover:underline dark:text-cyan-400">Visit the original site <ExternalLink className="h-4 w-4" aria-hidden /></a>
                </figcaption>
              </figure>
              <figure className="overflow-hidden rounded-2xl border border-border bg-background">
                <img src="/portfolio/tima-international.jpg" alt="TIMA International rebuild with paths to projects, 3D stalls, and a quote request" width={1200} height={750} loading="lazy" decoding="async" className="aspect-video w-full object-cover object-top" />
                <figcaption className="p-4">
                  <p className="font-semibold">After · The TrivianEdge rebuild</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted">The new homepage gives exhibitors direct paths to projects, Octanorm and Maxima systems, an interactive stall viewer, and quote requests.</p>
                  <a href="https://tima-international.vercel.app/" target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-cyan-700 hover:underline dark:text-cyan-400">Open the new site preview <ExternalLink className="h-4 w-4" aria-hidden /></a>
                </figcaption>
              </figure>
            </div>

            <div className="mt-8 grid items-center gap-6 rounded-2xl border border-border bg-background p-5 md:grid-cols-2">
              <div>
                <h3 className="text-xl font-bold">A quote request that carries the stall specification</h3>
                <p className="mt-3 leading-relaxed text-muted">Exhibitors can rotate an illustrative 3D Octanorm stall and compare five footprints from 2 m × 1 m to 6 m × 6 m. Choosing a layout updates its dimensions and floor area.</p>
                <p className="mt-3 leading-relaxed text-muted">For example, choosing the 6 m × 6 m stall fills the quote form with its footprint, 36 m² floor area, and nominal 2.5 m height. The exhibitor can then add their event details and requirements.</p>
              </div>
              <img src="/portfolio/tima-stall-viewer.jpg" alt="TIMA’s interactive 3D stall viewer with five footprint options" width={1265} height={712} loading="lazy" decoding="async" className="w-full rounded-xl border border-border" />
            </div>
            <Link to={`/contact?${new URLSearchParams({ service: 'bespoke-software', source: '/proof#story-tima-international' })}`} className="mt-6 inline-flex items-center gap-2 font-bold text-cyan-700 hover:underline dark:text-cyan-400">
              Discuss a similar project <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </section>

          <section className="mb-20" aria-labelledby="project-stories-heading">
            <p className="text-xs font-bold uppercase tracking-widest text-cyan-700 dark:text-cyan-400">Behind the build</p>
            <h2 id="project-stories-heading" className="mt-2 text-3xl font-bold md:text-4xl">From requirements to working software</h2>
            <div className="mt-8 grid gap-6">
              {PROJECT_STORIES.map(story => (
                <article key={story.id} id={`story-${story.id}`} className="grid scroll-mt-28 gap-6 rounded-3xl border border-border bg-surface p-5 md:grid-cols-2 md:p-8">
                  <div>
                    <h3 className="text-2xl font-bold">{story.name}</h3>
                    <dl className="mt-5 space-y-4">
                      {[[ 'The brief', story.challenge ], [ 'What we built', story.build ], [ 'What it enables', story.outcome ]].map(([label, value]) => (
                        <div key={label}>
                          <dt className="font-semibold">{label}</dt>
                          <dd className="mt-1 text-sm leading-relaxed text-muted">{value}</dd>
                        </div>
                      ))}
                    </dl>
                    <Link to={`/contact?${new URLSearchParams({ service: 'bespoke-software', source: `/proof#story-${story.id}` })}`} className="mt-6 inline-flex items-center gap-2 font-bold text-cyan-700 hover:underline dark:text-cyan-400">
                      Discuss a similar project <ArrowRight className="h-4 w-4" aria-hidden />
                    </Link>
                  </div>
                  {story.id === 'trivianknot' ? (
                    <div className="min-w-0 rounded-2xl border border-border p-3">
                      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="TrivianKnot walkthrough steps">
                        {TRIVIANKNOT_STEPS.map((step, index) => (
                          <button key={step.label} type="button" aria-pressed={walkthroughStep === index} onClick={() => setWalkthroughStep(index)} className="rounded-full border border-border px-3 py-2 text-sm font-semibold aria-pressed:bg-cyan-400 aria-pressed:text-black">
                            {step.label}
                          </button>
                        ))}
                      </div>
                      <figure className="m-0" aria-live="polite">
                        <img key={walkthrough.image} src={walkthrough.image} alt={`TrivianKnot public website — ${walkthrough.label}`} loading="lazy" decoding="async" className="aspect-[8/5] w-full rounded-xl bg-background object-contain" />
                        <figcaption className="mt-3 text-sm leading-relaxed text-muted">{walkthrough.caption}</figcaption>
                      </figure>
                    </div>
                  ) : (
                    <img src="/portfolio/capricorn-college.jpg" alt="Capricorn College public website" width={1200} height={750} loading="lazy" decoding="async" className="w-full self-start rounded-2xl border border-border" />
                  )}
                </article>
              ))}
            </div>
          </section>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
            {PROOF_STATS.map((stat, i) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                whileHover={{ scale: 1.02 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.6, delay: i * 0.1, ease: [0.16, 1, 0.3, 1] }}
                className="rounded-2xl border border-cyan-400/20 bg-surface backdrop-blur-sm p-6 relative group hover:border-cyan-400/40 transition-colors duration-300"
                style={{ boxShadow: '0 8px 32px rgba(77, 188, 159, 0.06)' }}
              >
                <span className="text-[10px] uppercase tracking-widest text-muted font-semibold block mb-4">
                  {stat.label}
                </span>
                <div className="mb-2">
                  <span className="text-3xl md:text-4xl font-bold text-cyan-700 dark:text-cyan-400">
                    {stat.value}
                  </span>
                  <span className="text-lg md:text-xl text-text opacity-70 ml-2">{stat.unit}</span>
                </div>
                <p className="text-xs text-muted">{stat.description}</p>
              </motion.div>
            ))}
          </div>

          <div className="grid md:grid-cols-2 gap-6 mb-16">
            {CASE_STUDIES.map((study, idx) => (
              <article key={study.client} id={study.client === 'Capricorn College' ? 'capricorn-college' : `case-study-${study.client.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} style={{ transitionDelay: `${idx * 80}ms` }} className="glass p-6 sm:p-8 rounded-[2rem] border-border reveal flex flex-col scroll-mt-28">
                <p className="text-xs font-bold uppercase tracking-widest text-cyan-600 mb-3">{study.sector}</p>
                <h2 className="text-2xl font-bold mb-4">{study.client}</h2>
                <div className="space-y-4 text-muted leading-relaxed text-sm md:text-base">
                  <p><strong className="text-text">Challenge:</strong> {study.challenge}</p>
                  <p><strong className="text-text">Approach:</strong> {study.approach}</p>
                  <div className="grid sm:grid-cols-2 gap-3 py-1">
                    <p className="text-xs"><strong className="text-text block uppercase tracking-widest mb-1">Team</strong>{study.team}</p>
                    <p className="text-xs"><strong className="text-text block uppercase tracking-widest mb-1">Timeline</strong>{study.timeline}</p>
                  </div>
                  <p><strong className="text-text">Result:</strong> {study.outcome}</p>
                </div>
                <div className="flex flex-wrap gap-2 mt-auto pt-6">
                  {study.highlights.map((item) => (
                    <span key={item} className="px-3 py-1 rounded-full border border-border text-[10px] font-bold uppercase tracking-widest text-muted">
                      {item}
                    </span>
                  ))}
                </div>
                {study.writeUpPath && (
                  <Link to={study.writeUpPath} className="text-cyan-600 text-sm font-bold hover:underline mt-4 inline-flex items-center gap-1">
                    Read the full {study.client} case study <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
                {(() => {
                  const industry = INDUSTRIES.find(i => i.relatedCaseStudyClient === study.client);
                  return industry ? (
                    <Link to={`/industries/${industry.slug}`} className="text-cyan-600 text-xs font-bold hover:underline mt-4 inline-flex items-center gap-1">
                      More on {industry.name} <ArrowRight className="w-3 h-3" />
                    </Link>
                  ) : null;
                })()}
              </article>
            ))}
          </div>

          <div className="mb-16 reveal">
            <h2 className="text-3xl font-bold mb-6">Client feedback</h2>
            <div className="grid md:grid-cols-2 gap-6">
              {TESTIMONIALS.map((item, idx) => (
                <blockquote key={item.author + item.role} style={{ transitionDelay: `${idx * 80}ms` }} className="glass p-8 rounded-[2rem] border-border reveal">
                  <p className="text-lg leading-relaxed text-text mb-6">“{item.quote}”</p>
                  <footer className="text-sm text-muted">
                    <span className="font-semibold text-text">{item.author}</span>, {item.role}
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>

          <RelatedLinks
            title="Explore the services behind these results"
            links={[
              { label: 'BPO', desc: 'Outsourced operations teams like the one that unblocked Cargo Login.', to: '/services/bpo' },
              { label: 'RPO', desc: 'Embedded recruiting for direct hires across six talent hubs.', to: '/services/rpo' },
              { label: 'AI development', desc: 'Custom AI and LLM integration work built by offshore engineering teams.', to: '/services/ai-development' },
              { label: 'IT outsourcing', desc: 'Bespoke software development, like the Capricorn College platform rebuild.', to: '/services/it-outsourcing' },
            ]}
          />

          <div className="glass p-8 md:p-10 rounded-[2rem] border-border flex flex-col md:flex-row md:items-center md:justify-between gap-6 reveal">
            <div>
              <h2 className="text-2xl font-bold mb-2">Need the operating model, not just the story?</h2>
              <p className="text-muted">Review the trust page for security and compliance details, then send an inquiry when you are ready.</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <Link to="/trust" className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl font-bold premium-button">
                Trust page <ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/contact" className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl border border-border text-text font-bold premium-button-secondary">
                Contact us <ExternalLink className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default ProofPage;
