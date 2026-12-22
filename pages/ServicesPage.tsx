import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Users2, ShieldCheck, Cpu, Server, Cloud } from 'lucide-react';
import SEOHead from '../components/SEOHead';
import { useServiceInquiryLink } from '../hooks/useServiceInquiryLink';
import ServiceVideo from '../components/ServiceVideo';
import RelatedLinks from '../components/RelatedLinks';
import PremiumCloudShowcase from '../components/PremiumCloudShowcase';
import { MICROSOFT_PARTNER } from '../constants/microsoftPartner';
import { breadcrumbSchema, faqSchema } from '../utils/seo';
import { HOME_FAQS } from '../constants/home';
import PlainFaqs from '../components/PlainFaqs';
import { COMPANY_SHORT } from '../constants/company';
import { COMPARISONS } from '../constants/comparisons';
import { INDUSTRIES } from '../constants/industries';
import { BOOKING_URL } from '../constants';

// The two talent engagements this page has always led with. The homepage now
// has its own card set (constants/home.ts), so these live here.
const TALENT_ENGAGEMENTS = [
  {
    title: 'Add an offshore specialist',
    answer: 'We source offshore professionals to fill skills gaps on your existing team.',
    items: ['Software developers', 'QA engineers', 'Technical and operations specialists'],
    href: '/services/staff-augmentation',
  },
  {
    title: 'Build a dedicated offshore team',
    answer: 'We recruit, onboard and support an offshore team for ongoing engineering, customer support or back-office work.',
    items: ['Dedicated engineering teams', 'Customer support and back-office teams', 'Payroll and local compliance support'],
    href: '/services/dedicated-offshore-teams',
  },
];

const SERVICES_HUB = [
  ...TALENT_ENGAGEMENTS.map((service, index) => ({
    title: service.title,
    shortName: index === 0 ? 'Staff Augmentation' : 'Dedicated Teams',
    href: service.href,
    icon: Users2,
    accent: 'text-cyan-400',
    iconBg: 'from-cyan-400/20 to-cyan-400/5',
    iconBorder: 'border-cyan-400/25',
    glow: 'bg-cyan-400/8',
    badge: undefined,
    description: service.answer,
    engagement: index === 0 ? 'Your team directs the specialist’s work.' : 'We build and support a team for an ongoing function.',
    tags: service.items,
  })),
  {
    title: 'Bespoke Software Development',
    shortName: 'Bespoke',
    href: '/services/it-outsourcing',
    icon: Server,
    accent: 'text-cyan-400',
    iconBg: 'from-cyan-400/20 to-cyan-400/5',
    iconBorder: 'border-cyan-400/25',
    glow: 'bg-cyan-400/8',
    description: 'Commission a custom application, internal tool, or integration. TrivianEdge scopes and delivers the project, and you own the code.',
    engagement: 'We scope and deliver the agreed software project.',
    tags: ['Custom Development', 'Full-Stack Engineering', 'DevOps & Cloud', 'QA & Testing'],
  },
  {
    title: 'Business Process Outsourcing',
    shortName: 'BPO',
    href: '/services/bpo',
    icon: ShieldCheck,
    accent: 'text-cyan-400',
    iconBg: 'from-cyan-400/20 to-cyan-400/5',
    iconBorder: 'border-cyan-400/25',
    glow: 'bg-cyan-400/8',
    description: 'Offshore teams that handle your back-office, support, finance, and ops. Fully managed, live in around 30 days, no foreign entity needed.',
    tags: ['Back-Office', 'Customer Support', 'Finance & Accounting', 'HR Admin'],
  },
  {
    title: 'Recruitment Process Outsourcing',
    shortName: 'RPO',
    href: '/services/rpo',
    icon: Users2,
    accent: 'text-cyan-400',
    iconBg: 'from-cyan-400/20 to-cyan-400/5',
    iconBorder: 'border-cyan-400/25',
    glow: 'bg-cyan-400/8',
    description: 'We run your entire hiring process as an embedded part of your team: sourcing, screening, interviewing, and onboarding at scale.',
    tags: ['Full-Cycle Hiring', 'AI-Powered Screening', 'Executive Search', 'Volume Recruitment'],
  },
  {
    title: 'AI Development',
    shortName: 'AI Development',
    badge: 'A Bespoke Software Specialty',
    href: '/services/ai-development',
    icon: Cpu,
    accent: 'text-cyan-400',
    iconBg: 'from-cyan-400/20 to-cyan-400/5',
    iconBorder: 'border-cyan-400/25',
    glow: 'bg-cyan-400/8',
    description: 'Custom AI products, LLM integrations, and machine learning pipelines, our deepest specialty within bespoke software. You own 100% of the code.',
    tags: ['LLM Integration', 'Generative AI', 'ML Pipelines', 'AI Automation'],
  },
  {
    title: 'Microsoft & Google Cloud',
    shortName: 'Cloud',
    href: '/services/cloud',
    icon: Cloud,
    accent: 'text-cyan-400',
    iconBg: 'from-cyan-400/20 to-cyan-400/5',
    iconBorder: 'border-cyan-400/25',
    glow: 'bg-cyan-400/8',
    description: 'We plan, migrate, secure and manage Microsoft 365, Copilot, Azure, Google Workspace and Google Cloud, including moves between Microsoft and Google.',
    tags: ['Microsoft 365 & Copilot', 'Azure', 'Google Workspace', 'Google Cloud'],
  },
];

const ServicesPage: React.FC = () => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <>
      <SEOHead
        title="Offshore Outsourcing Services | TrivianEdge"
        description="Explore offshore staff augmentation, dedicated offshore teams, bespoke software development, business process outsourcing, and recruitment process outsourcing."
        keywords="TrivianEdge services, BPO RPO software development, outsourcing services Canada, offshore team services, AI development services, bespoke software development services"
        canonical="https://www.trivianedge.com/services"
        structuredData={[
          breadcrumbSchema([
            { name: 'Home', url: 'https://www.trivianedge.com' },
            { name: 'Services', url: 'https://www.trivianedge.com/services' },
          ]),
        ]}
      />

      <div className="bg-background min-h-screen text-text">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="max-w-7xl mx-auto px-4 sm:px-6 pt-24 pb-2">
          <ol className="flex items-center gap-2 text-xs text-muted">
            <li><Link to="/" className="hover:text-cyan-400 transition-colors">Home</Link></li>
            <li className="text-border">/</li>
            <li className="text-text font-medium">Services</li>
          </ol>
        </nav>

        {/* Hero */}
        <motion.section
          initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: shouldReduceMotion ? 0.01 : 0.6 }}
          className="relative pt-10 pb-16 px-4 md:px-6 text-center hero-mesh"
        >
          <div className="max-w-3xl mx-auto">
            <p className="text-xs font-mono tracking-widest uppercase text-cyan-400 mb-4">
              What we do
            </p>
            <h1 className="text-4xl md:text-6xl font-bold text-text mb-6 leading-tight">
              Offshore talent and{' '}
              <span className="text-cyan-400">bespoke software.</span>
            </h1>
            <p className="text-muted text-lg leading-relaxed max-w-2xl mx-auto mb-8">
              {COMPANY_SHORT}
            </p>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl font-bold text-base premium-button btn-magnetic micro-press-button"
            >
              Start the conversation
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </motion.section>

        {[
          { id: 'service-models', heading: 'Choose how you want to work with us', services: SERVICES_HUB.slice(0, 3), columns: 'lg:grid-cols-3' },
          { id: 'additional-services', heading: 'Other ways we can help', services: SERVICES_HUB.slice(3), columns: 'md:grid-cols-2' },
        ].map(group => (
          <section key={group.id} aria-labelledby={group.id} className="px-4 py-10 md:px-6">
            <div className="mx-auto max-w-7xl">
              <h2 id={group.id} className="mb-6 text-2xl font-bold text-text md:text-3xl">{group.heading}</h2>
              <div className={`grid gap-6 ${group.columns}`}>
                {group.services.map((service, idx) => {
                  const Icon = service.icon;
                  return (
                    <motion.div
                      key={service.shortName}
                      className="h-full"
                      initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 24 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: shouldReduceMotion ? 0.01 : 0.5, delay: shouldReduceMotion ? 0 : idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                    >
                      <Link
                        to={service.href}
                        className="flex h-full flex-col bg-background rounded-[1.75rem] p-6 md:p-8 border border-border relative overflow-hidden group hover:border-cyan-400/30 transition-all duration-300"
                        style={{ boxShadow: '0 2px 16px rgba(0,0,0,0.05)' }}
                      >
                        <div className={`absolute -top-8 -right-8 w-32 h-32 ${service.glow} blur-3xl pointer-events-none rounded-full`} />
                        <div className="flex items-start gap-4 mb-5">
                          <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${service.iconBg} border ${service.iconBorder} flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform duration-300`}>
                            <Icon className={`w-6 h-6 ${service.accent}`} />
                          </div>
                          <div className="min-w-0">
                            <span className={`text-[9px] font-bold uppercase tracking-widest px-2 py-1 rounded-full border ${service.iconBorder} ${service.accent} opacity-70`}>
                              {service.shortName}
                            </span>
                            {'badge' in service && service.badge && (
                              <span className="ml-2 text-[9px] font-bold uppercase tracking-widest text-muted">
                                {service.badge}
                              </span>
                            )}
                            <h3 className="text-xl font-bold text-text mt-2">{service.title}</h3>
                          </div>
                        </div>
                        <p className="text-text/60 text-sm leading-relaxed mb-5">{service.description}</p>
                        {'engagement' in service && (
                          <p className="mb-5 border-l-2 border-cyan-500/50 pl-3 text-sm font-semibold text-text">{service.engagement}</p>
                        )}
                        <div className="mt-auto flex flex-wrap gap-2 mb-6">
                          {service.tags.map(tag => (
                            <span key={tag} className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-surface border border-border text-muted">
                            {tag}
                          </span>
                      ))}
                    </div>
                    <div className={`flex items-center gap-1.5 text-sm font-bold ${service.accent} group-hover:gap-3 transition-all duration-200`}>
                      Learn more <ArrowRight className="w-4 h-4" />
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
          </div>
        </section>
        ))}

        <RelatedLinks
          title="Specialist recruitment and AI services"
          links={[
            { label: 'Full-cycle RPO', desc: 'A complete hiring function embedded in your team: sourcing, screening, interviews and onboarding.', to: '/services/rpo/full-cycle-rpo' },
            { label: 'Project-based RPO', desc: 'Time-boxed hiring sprints for a launch, funding round or seasonal peak.', to: '/services/rpo/project-based-rpo' },
            { label: 'AI-powered recruitment', desc: 'AI-driven sourcing and screening with human recruiters making the decisions.', to: '/services/rpo/ai-powered-recruitment' },
            { label: 'Generative AI', desc: 'RAG systems, AI copilots and content generation tools.', to: '/services/ai-development/generative-ai' },
            { label: 'LLM integration', desc: 'LLMs integrated and fine-tuned into your product.', to: '/services/ai-development/llm-integration' },
            { label: 'AI chatbots', desc: 'Support, sales and internal assistants grounded in your own data.', to: '/services/ai-development/ai-chatbot-development' },
            { label: 'AI automation', desc: 'Document intelligence, agentic workflows and system integrations.', to: '/services/ai-development/ai-automation' },
            { label: 'Machine learning', desc: 'Predictive models, forecasting and recommendation engines.', to: '/services/ai-development/machine-learning' },
            { label: 'MLOps', desc: 'Deployment, drift monitoring and cost control for production models.', to: '/services/ai-development/mlops' },
          ]}
        />

        <RelatedLinks
          title="Compare your options"
          links={COMPARISONS.map(c => ({ label: c.title, desc: c.subtitle, to: `/compare/${c.slug}` }))}
        />

        {MICROSOFT_PARTNER.enabled && <PremiumCloudShowcase />}

        <RelatedLinks
          title="Industries we serve"
          links={INDUSTRIES.map(i => ({ label: i.name, desc: i.tagline, to: `/industries/${i.slug}` }))}
        />

        <PlainFaqs
          title="Questions about our services"
          questions={['What does TrivianEdge do?', 'What is the difference between offshore staffing and outsourcing?', 'How much does an offshore staff member cost?', 'Is there a minimum?', 'Who owns the code you write?']}
        />

        {/* Bottom CTA */}
        <section className="py-20 px-4 md:px-6 text-center border-t border-border">
          <div className="max-w-xl mx-auto">
            <p className="text-muted text-base mb-2">Not sure which service fits?</p>
            <h2 className="text-2xl font-bold text-text mb-6">Tell us what you need. We'll figure it out.</h2>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-2xl font-bold text-base premium-button btn-magnetic"
            >
              Free consultation
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </div>
    </>
  );
};

const TALENT_SERVICES = {
  'staff-augmentation': {
    heading: 'Offshore staff augmentation',
    title: 'Offshore Staff Augmentation Services | TrivianEdge',
    action: 'Tell us the role',
    description: 'Add a TrivianEdge-sourced offshore professional to your existing team. You define the role and direct their day-to-day work.',
    fitHeading: 'Keep your team. Fill the skills gap.',
    fit: [
      ['Software development', 'Add a developer to an existing product team for a specific stack, backlog, or release.'],
      ['QA and testing', 'Bring in a QA engineer to expand test coverage or support a busy release cycle.'],
      ['Operations support', 'Add a specialist to an existing workflow where your team already owns priorities and performance.'],
    ],
    alternative: { label: 'Explore dedicated offshore teams', href: '/services/dedicated-offshore-teams' },
    steps: [
      ['Define the role', 'Tell us the skills, working hours and responsibilities you need.'],
      ['Review candidates', 'TrivianEdge sources and screens offshore professionals for you to interview.'],
      ['Add them to your team', 'We support onboarding while your team directs the work and sets priorities.'],
    ],
  },
  'dedicated-teams': {
    heading: 'Dedicated offshore teams',
    title: 'Dedicated Offshore Teams for Development and Support | TrivianEdge',
    action: 'Scope your offshore team',
    description: 'Build a dedicated offshore team for ongoing engineering, customer support or back-office work. TrivianEdge recruits, onboards and supports the team.',
    fitHeading: 'Build capacity for a function that needs ongoing support.',
    fit: [
      ['Engineering', 'Build a team around a product backlog, with roles and working hours agreed up front.'],
      ['Customer support', 'Staff an offshore team around your channels, coverage hours, and escalation process.'],
      ['Back-office operations', 'Build a team around repeatable workflows, with clear handoffs and reporting.'],
    ],
    alternative: { label: 'Explore offshore staff augmentation', href: '/services/staff-augmentation' },
    steps: [
      ['Scope the team', 'Agree on the function, roles, working hours and what a good handoff looks like.'],
      ['Recruit and onboard', 'We source and screen candidates and coordinate onboarding and local payroll through in-country partners.'],
      ['Run the engagement', 'Agree on day-to-day ownership and reporting. For a managed business function, explore our business process outsourcing service.'],
    ],
  },
} as const;

// The same answers as the homepage FAQ, shown on both talent pages so the
// questions buyers ask about offshore staff are answered where they land.
const TALENT_FAQ_QUESTIONS = [
  'What is the difference between offshore staffing and outsourcing?',
  'How much does an offshore staff member cost?',
  'Is there a minimum?',
  'Do I need a company overseas to hire through you?',
  'Will the person work my hours?',
  'How quickly can someone start?',
  'Who owns the code you write?',
  'Where is TrivianEdge based?',
];
const TALENT_FAQS = HOME_FAQS.filter(faq => TALENT_FAQ_QUESTIONS.includes(faq.question));

export function TalentServicePage() {
  const { pathname } = useLocation();
  const id = pathname === '/services/staff-augmentation' ? 'staff-augmentation' : 'dedicated-teams';
  const service = TALENT_SERVICES[id];
  const canonical = `https://www.trivianedge.com${pathname}`;
  const inquiry = useServiceInquiryLink(id, id === 'dedicated-teams' ? '/#need-team' : undefined);

  return (
    <>
      <SEOHead title={service.title} description={service.description} canonical={canonical} schema={faqSchema(TALENT_FAQS)} />
      <section className="hero-dark bg-[#081415] px-4 pb-20 pt-32 text-white md:px-6">
        <div className="mx-auto max-w-7xl">
          <Link to="/services" className="text-sm font-semibold text-cyan-400 hover:underline">All services</Link>
          <h1 className="display-hero mt-6 max-w-4xl font-semibold">{service.heading}</h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/75">{service.description}</p>
          <Link to={inquiry} className="mt-8 inline-flex items-center gap-2 rounded-full bg-cyan-400 px-6 py-3 font-bold text-black hover:bg-cyan-300">
            {service.action} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          {id === 'dedicated-teams' && (
            <a href="#service-video" className="mt-4 block font-semibold text-cyan-400 hover:underline sm:ml-5 sm:inline-block">
              Watch how offshore teams work
            </a>
          )}
        </div>
      </section>
      <section className="section-shell px-4 md:px-6" aria-labelledby="talent-fit-heading">
        <div className="mx-auto max-w-7xl">
          <p className="text-xs font-bold uppercase tracking-widest text-cyan-700 dark:text-cyan-400">Where this fits</p>
          <h2 id="talent-fit-heading" className="mt-3 max-w-3xl text-3xl font-semibold text-text md:text-4xl">{service.fitHeading}</h2>
          <ul className="mt-8 grid gap-4 md:grid-cols-3">
            {service.fit.map(([heading, description]) => (
              <li key={heading} className="rounded-3xl border border-border bg-surface p-6 md:p-8">
                <h3 className="text-xl font-semibold text-text">{heading}</h3>
                <p className="mt-3 leading-relaxed text-muted">{description}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      {id === 'dedicated-teams' && (
        <section className="px-4 md:px-6" aria-labelledby="keynotive-heading">
          <div className="mx-auto grid max-w-7xl gap-8 rounded-3xl bg-[#0d1b1c] p-6 text-white md:grid-cols-2 md:items-center md:p-10">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-cyan-400">Client work · Keynotive</p>
              <h2 id="keynotive-heading" className="mt-4 text-3xl font-semibold">Two offshore teams supporting one growth function</h2>
              <p className="mt-4 max-w-xl leading-relaxed text-white/75">TrivianEdge set up one team for outbound calling and another for email and sign-up generation. They worked in parallel as an extension of Keynotive’s existing growth function.</p>
              <Link to="/blog/keynotive-case-study" className="mt-6 inline-flex items-center gap-2 font-bold text-cyan-400 hover:underline">
                Read the Keynotive case study <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
            <img src="/portfolio/keynotive.jpg" alt="Keynotive website homepage" width={1200} height={750} loading="lazy" decoding="async" className="w-full rounded-xl border border-white/15" />
          </div>
        </section>
      )}
      {id === 'dedicated-teams' && (
        <div className="mx-auto mt-8 max-w-7xl px-4 md:px-6">
          <ServiceVideo
            videoId="40roayDeKlM"
            title="How dedicated offshore teams work"
            description="See how an offshore team can extend your operating hours and how TrivianEdge handles hiring, onboarding, payroll and local compliance."
            duration="1:15"
          />
        </div>
      )}
      <section className="section-shell px-4 md:px-6" aria-labelledby="engagement-heading">
        <div className="mx-auto max-w-7xl">
          <h2 id="engagement-heading" className="display-section font-semibold text-text">How the engagement works</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {service.steps.map(([heading, description], index) => (
              <li key={heading} className="rounded-3xl border border-border p-6 md:p-8">
                <span className="text-sm font-bold text-cyan-700 dark:text-cyan-400">0{index + 1}</span>
                <h3 className="mt-4 text-xl font-semibold text-text">{heading}</h3>
                <p className="mt-3 leading-relaxed text-muted">{description}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10 rounded-3xl border border-border bg-surface p-6 md:p-8">
            <h3 className="text-2xl font-semibold text-text">{id === 'staff-augmentation' ? 'Which role do you need to fill?' : 'What should the team take on?'}</h3>
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-4">
              <Link to={inquiry} className="inline-flex items-center gap-2 rounded-full px-6 py-3 font-bold premium-button">
                {service.action} <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <a href={BOOKING_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-text hover:underline">Book a 15-minute call</a>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3">
            <Link to={service.alternative.href} className="font-bold text-cyan-700 hover:underline dark:text-cyan-400">{service.alternative.label}</Link>
            {id === 'dedicated-teams' && <Link to="/services/bpo" className="font-bold text-text hover:underline">Explore managed BPO</Link>}
            <Link to="/proof" className="font-bold text-text hover:underline">See client work</Link>
          </div>
        </div>
      </section>
      <section className="section-shell px-4 md:px-6" aria-labelledby="talent-faq-heading">
        <div className="mx-auto max-w-4xl">
          <h2 id="talent-faq-heading" className="display-section font-semibold text-text">Questions about offshore staff</h2>
          <div className="mt-8 space-y-8">
            {TALENT_FAQS.map(faq => (
              <div key={faq.question}>
                <h3 className="text-xl font-semibold text-text">{faq.question}</h3>
                <p className="mt-2 leading-relaxed text-muted">{faq.answer}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

export default ServicesPage;
