// Homepage content. Kept out of App.tsx so the page and its FAQPage schema
// (built in App.tsx getSEOProps) read from one source.
//
// Claims policy: Microsoft wording must match constants/microsoftPartner.ts
// (AI Cloud Partner Program member, not CSP). Google wording must match
// constants/googlePartner.ts (Partner Network member, no tier or resale).

export const HOME_TITLE =
  'Offshore Staff, Outsourcing & Software Teams | TrivianEdge';

export const HOME_DESCRIPTION =
  'Offshore staff, outsourcing, talent sourcing and bespoke software, AI, app and web development for growing businesses in Australia, the UK, Canada and Europe.';

export interface Pillar {
  id: string;
  kicker: string;
  title: string;
  /** One-sentence direct answer, written to be quotable by AI search. */
  answer: string;
  items: string[];
  href: string;
  cta: string;
}

// Order set by Kevin (Dec 2026): offshore staffing, outsourcing, development,
// talent sourcing. Cloud is shown last, in its own section on the page.
export const PILLARS: Pillar[] = [
  {
    id: 'offshore-staffing',
    kicker: '01 · Offshore staffing',
    title: 'Add one experienced person to your team',
    answer: 'A bookkeeper, an admin assistant, a support agent or a developer, hired for you and working as part of your team. We handle the contract, payroll and local rules.',
    items: ['Bookkeepers and accounts staff', 'Virtual assistants and admin', 'Customer support', 'Developers and QA'],
    href: '/services/staff-augmentation',
    cta: 'See offshore staffing',
  },
  {
    id: 'outsourcing',
    kicker: '02 · Outsourcing',
    title: 'Hand over a whole job, not just a person',
    answer: 'We run the work for you: bookkeeping, helpdesk, back-office admin or digital media. You agree what gets done and when, and we manage the people who do it.',
    items: ['Bookkeeping and accounting support', 'IT helpdesk', 'Back office and data entry', 'Digital media and content'],
    href: '/services/bpo',
    cta: 'See outsourcing services',
  },
  {
    id: 'development',
    kicker: '03 · Development',
    title: 'Bespoke software, AI, mobile apps and websites',
    answer: 'We design and build what your business runs on, from a new website or mobile app to an internal system or an AI tool that takes repetitive work off your team. You see progress every week, and you own all of the code.',
    items: ['Bespoke software', 'AI development', 'Mobile app development', 'Website development'],
    href: '/services/it-outsourcing',
    cta: 'See software development',
  },
  {
    id: 'talent-sourcing',
    kicker: '04 · Talent sourcing',
    title: 'We find the people, you hire them',
    answer: 'Need to hire, but don’t have the time to search? We source, screen and shortlist candidates for you, offshore or in your own country, and you make the final call.',
    items: ['One-off searches', 'Ongoing hiring support', 'Screening and shortlists'],
    href: '/services/rpo',
    cta: 'See talent sourcing',
  },
];

/** Plain facts shown on the page. Each must be verifiable. */
export const HERO_FACTS = [
  { k: 'Founder-led', v: '20+ years running offshore teams' },
  { k: 'Typical start', v: 'Around 30 days' },
  { k: 'Hours', v: 'Your time zone, wherever you are' },
  { k: 'Minimum', v: 'One person' },
];

export const HOME_FAQS = [
  {
    question: 'What does TrivianEdge do?',
    answer:
      'We provide offshore staff, outsourcing, talent sourcing, and bespoke software, AI, mobile app and website development for growing businesses. Our founder, Kevin Vaz, has more than 20 years in outsourcing, and our people are in six countries including the Philippines, Sri Lanka and Turkey.',
  },
  {
    question: 'What is the difference between offshore staffing and outsourcing?',
    answer:
      'With offshore staffing, the person works as part of your team and you direct their day. With outsourcing, you hand us a whole job, such as bookkeeping or helpdesk, and we manage the people and the results.',
  },
  {
    question: 'How much does an offshore staff member cost?',
    answer:
      'It depends on the role, experience and hours. After a 15-minute call we send you a written monthly price per role that includes salary, payroll, equipment and our fee.',
  },
  {
    question: 'Is there a minimum?',
    answer: 'No. You can start with one person or one small project.',
  },
  {
    question: 'Do I need a company overseas to hire through you?',
    answer:
      'No. We work with local employer-of-record and payroll partners, so you get one invoice from us and no foreign company to set up.',
  },
  {
    question: 'Will the person work my hours?',
    answer:
      'Yes. We match people to your time zone, whether that’s Australia, New Zealand, the UK, Canada or Europe.',
  },
  {
    question: 'How quickly can someone start?',
    answer:
      'Usually around 30 days from the first call, covering the search, interviews, contract and onboarding. Some roles move faster.',
  },
  {
    question: 'Who owns the code you write?',
    answer: 'You do, all of it.',
  },
  {
    question: 'Where is TrivianEdge based?',
    answer:
      'TrivianEdge Inc. is a Canadian company headquartered in Toronto, with people in the Philippines, Vietnam, Sri Lanka, Turkey, South Africa and Costa Rica.',
  },
  {
    question: 'Do you also provide Microsoft and Google cloud services?',
    answer:
      'Yes. We set up, move and look after Microsoft 365, Azure, Google Workspace and Google Cloud. TrivianEdge is a member of the Microsoft AI Cloud Partner Program (Partner ID 7154428) and the Google Partner Network.',
  },
];

/** Service schema entries for the homepage, one per service, cloud last. */
export const HOME_SERVICE_SCHEMAS = [
  { name: 'Offshore Staffing', path: '/services/staff-augmentation', serviceType: 'Offshore Staffing', description: 'Experienced offshore staff, such as bookkeepers, admin assistants, support agents and developers, hired and managed for small and mid-sized businesses and working their business hours.' },
  { name: 'Outsourcing', path: '/services/bpo', serviceType: 'Business Process Outsourcing', description: 'Managed outsourcing of whole jobs such as bookkeeping, IT helpdesk, back-office admin and digital media.' },
  { name: 'Bespoke Software Development', path: '/services/it-outsourcing', serviceType: 'Software Development', description: 'Custom web applications, internal tools and system integrations. The client owns all of the code.' },
  { name: 'AI Development', path: '/services/ai-development', serviceType: 'AI Development', description: 'Chatbots, document automation and AI features built into existing products and systems.' },
  { name: 'Mobile App Development', path: '/proof#websites', serviceType: 'Mobile App Development', description: 'Mobile apps for iPhone and Android, designed and built for growing businesses.' },
  { name: 'Website Development', path: '/proof#websites', serviceType: 'Website Development', description: 'Company websites, online stores and landing pages.' },
  { name: 'Talent Sourcing', path: '/services/rpo', serviceType: 'Recruitment Process Outsourcing', description: 'Sourcing, screening and shortlisting candidates, offshore or in the client’s own country, with the client making the final hire.' },
  { name: 'Microsoft and Google Cloud Services', path: '/services/cloud', serviceType: 'Cloud Services', description: 'Set-up, migration and management of Microsoft 365, Azure, Google Workspace and Google Cloud.' },
];
