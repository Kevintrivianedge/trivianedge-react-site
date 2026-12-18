// Copy for /dental-skin-clinic-staff-australia, the page for Australian dental
// and skin clinics (clinic campaign, Dec 2026). DRAFT: not linked from the
// home page until Kevin approves the copy.
//
// Claims policy: only what TrivianEdge has confirmed. No client names, quotes,
// prices, savings percentages, certifications or partner badges. The patient
// data section describes how access is set up; it does not claim any
// compliance certification. Kevin confirmed (Dec 18): USB disabled, police
// clearance shared with the client, healthcare experience listed below,
// around 30 days to start. The other controls in CLINIC_CONTROLS are standard
// ones he still has to confirm.

export const CLINIC_PATH = '/dental-skin-clinic-staff-australia';

export const CLINIC_TITLE = 'Reception and Admin Staff for Australian Dental and Skin Clinics | TrivianEdge';

export const CLINIC_DESCRIPTION =
  'Offshore reception and admin staff for Australian dental and skin clinics: calls, bookings, recalls and accounts, during your clinic hours. Start with one person.';

export const CLINIC_FACTS = [
  { k: 'Hours', v: 'Your clinic day' },
  { k: 'Minimum', v: 'One person' },
  { k: 'Typical start', v: 'Around 30 days' },
  { k: 'Founder-led', v: '20+ years in outsourcing' },
];

export const CLINIC_ROLES: { title: string; work: string }[] = [
  {
    title: 'Virtual receptionist',
    work: 'Answers calls when the front desk is busy or at lunch, books, moves and confirms appointments in your practice software, and takes messages for your clinicians.',
  },
  {
    title: 'New patient enquiries',
    work: 'Replies to enquiries from your website, email, Facebook and Instagram using answers your clinic has approved, and books the first visit.',
  },
  {
    title: 'Recalls and the cancellation list',
    work: 'Sends check-up and review reminders, calls patients who are overdue, and fills gaps from your waiting list when someone cancels.',
  },
  {
    title: 'Treatment plan follow-up',
    work: 'Follows up patients who were given a treatment plan or quote but haven’t booked, and sends your forms and pre-visit instructions. Anything clinical goes back to your clinicians.',
  },
  {
    title: 'Accounts and billing admin',
    work: 'Outstanding accounts, payment plan reminders, end-of-day reconciliation and supplier invoices, done the way your practice manager works.',
  },
  {
    title: 'Clinic bookkeeping',
    work: 'Xero or MYOB bookkeeping, BAS preparation and payroll for the clinic itself, reviewed and lodged by your accountant.',
  },
];

export const CLINIC_TYPES: { title: string; points: string[] }[] = [
  {
    title: 'Dental clinics',
    points: [
      'Check-up and hygiene recalls, usually every six months',
      'Urgent calls, such as pain or swelling, handled with your own triage script',
      'Fee questions answered from your fee list, and health fund rebate questions passed to your front desk',
      'Follow-up on treatment plans for crowns, implants and aligners',
    ],
  },
  {
    title: 'Skin and cosmetic clinics',
    points: [
      'Most enquiries arrive by message and web form, often in the evening',
      'Consultations booked first wherever your booking rules say so',
      'Review and aftercare reminders sent from templates your clinicians approved',
      'Deposit and cancellation rules explained when a consultation is booked',
    ],
  },
];

// Clinic day 8 AM to 6 PM local time, shown against Manila time (UTC+8).
// Sydney/Melbourne: UTC+11 in daylight saving, UTC+10 otherwise. Perth: UTC+8.
export const CLINIC_HOURS: { place: string; clinic: [number, number]; manila: [number, number] }[] = [
  { place: 'Sydney or Melbourne, summer', clinic: [8, 18], manila: [5, 15] },
  { place: 'Sydney or Melbourne, winter', clinic: [8, 18], manila: [6, 16] },
  { place: 'Perth, all year', clinic: [8, 18], manila: [8, 18] },
];

export const CLINIC_ACCESS: { item: string; level: 'yes' | 'ask' | 'no'; note: string }[] = [
  { item: 'Appointment book', level: 'yes', note: 'Yes' },
  { item: 'Patient contact details', level: 'yes', note: 'Yes' },
  { item: 'Accounts and invoices', level: 'yes', note: 'Yes' },
  { item: 'Clinical notes and images', level: 'ask', note: 'Only if you allow it' },
  { item: 'Downloads, printing or local copies', level: 'no', note: 'No' },
];

// How the work computer and access are set up. Icons are matched by `icon`
// in the page component.
export const CLINIC_CONTROLS: { icon: 'login' | 'usb' | 'print' | 'save' | 'laptop' | 'off'; title: string; text: string }[] = [
  {
    icon: 'login',
    title: 'Their own login',
    text: 'Each person signs in to your practice software and inbox with a named account and two-step sign-in, never a shared one.',
  },
  {
    icon: 'usb',
    title: 'USB ports turned off',
    text: 'USB ports are disabled on their work computer, so files can’t be copied to a memory stick or an external drive.',
  },
  {
    icon: 'print',
    title: 'Printing turned off',
    text: 'Their work computer has no printer set up, so patient details can’t end up on paper.',
  },
  {
    icon: 'save',
    title: 'Nothing saved locally',
    text: 'Patient files stay in your systems. Downloading and saving them to the computer are blocked.',
  },
  {
    icon: 'laptop',
    title: 'A managed, encrypted laptop',
    text: 'We supply and manage the laptop. Its drive is encrypted and the screen locks itself when it’s left alone.',
  },
  {
    icon: 'off',
    title: 'Access off the same day',
    text: 'If someone leaves, or you ask, their access is switched off that day. You can also turn off their account in your own software at any time.',
  },
];

export const CLINIC_DATA_POINTS: { title: string; text: string }[] = [
  {
    title: 'Only what the job needs.',
    text: 'Reception and recalls need the appointment book, contact details and accounts. Most clinics keep clinical notes and images out of view, and that’s a setting in your software.',
  },
  {
    title: 'A written agreement.',
    text: 'Every clinic gets a written agreement that sets out how patient information is used and protected.',
  },
  {
    title: 'A police clearance you can see.',
    text: 'Before someone starts, we share their police clearance certificate with you.',
  },
  {
    title: 'Your privacy policy.',
    text: 'The Australian Privacy Principles expect your privacy policy to say whether patient information is likely to go overseas and, where practical, to which countries. We give you a short paragraph you can adapt.',
  },
];

// Healthcare work TrivianEdge teams have done (confirmed by Kevin, Dec 18).
// No client names.
export const CLINIC_EXPERIENCE = [
  'Revenue cycle management',
  'Medical prescription processing',
  'Insurance work',
  'Day-to-day clinic management',
  'Appointment setting for clinics',
];

export const CLINIC_STEPS = [
  {
    number: '01',
    title: 'Tell us the role',
    description: 'A 15-minute call or the form below. What the person will do, the practice software you use, and the hours you need covered.',
  },
  {
    number: '02',
    title: 'We shortlist',
    description: 'We screen candidates for phone manner and written English, look for people who have done clinic or patient admin and used your software, and send you the strongest few.',
  },
  {
    number: '03',
    title: 'You interview and choose',
    description: 'You talk to them yourself, and we share the police clearance certificate of the person you pick. Nothing is agreed and nothing is signed until you choose.',
  },
  {
    number: '04',
    title: 'They start, and we stay on it',
    description: 'We handle the contract, payroll, equipment and onboarding. You show them how your clinic works and direct their day, the way you would with anyone else on your team.',
  },
];

export const CLINIC_FAQS = [
  {
    question: 'How much does a virtual receptionist cost?',
    answer:
      'It depends on the role, experience and hours. After a 15-minute call we send you a written monthly price for the role. It includes salary, payroll, equipment and our fee, so there are no extra costs on top.',
  },
  {
    question: 'Which practice software can they use?',
    answer:
      'Tell us what you use, for example Dental4Windows, Exact, Praktika, Core Practice or Cliniko, and we look for people who have worked in it. If nobody on the shortlist has, we tell you before you interview, and they learn it during onboarding.',
  },
  {
    question: 'Can they give clinical advice?',
    answer:
      'No. They follow the script you give them, and anything clinical goes straight to your clinicians. For urgent calls, such as dental pain with swelling, they follow your clinic’s instructions on who to put the call through to.',
  },
  {
    question: 'Are we allowed to have patient information handled overseas?',
    answer:
      'Yes, if you take reasonable steps first. Australian Privacy Principle 8 lets a clinic share personal information with someone overseas once it has taken reasonable steps to make sure they handle it in line with the Principles, usually through a written contract. Your clinic stays accountable for what they do, which is why the access rules and the agreement are settled before anyone starts. Check the details with your own adviser.',
  },
  {
    question: 'Do our patients need to be told?',
    answer:
      'Your privacy policy should say whether patient information is likely to go overseas and, where practical, to which countries. Many clinics also add a line to their new patient form. We give you wording you can adapt.',
  },
  {
    question: 'How do you stop patient files being copied?',
    answer:
      'Their work computer has USB ports and printing turned off, and downloading or saving patient files is blocked, so the files stay in your systems. Each person has their own login with two-step sign-in, and their access is switched off the day they leave or the day you ask.',
  },
  {
    question: 'Do you check the people you place?',
    answer:
      'Yes. Before someone starts, we share their police clearance certificate with you, so you can see it for yourself.',
  },
  {
    question: 'Can they take payments?',
    answer:
      'Not at the counter. Payments on the day stay with your front desk and your terminal. Your offshore staff member looks after accounts after the visit, such as reminders, payment plans and reconciliation.',
  },
  {
    question: 'Is there a minimum?',
    answer: 'No. You can start with one person.',
  },
  {
    question: 'Do we need a company overseas?',
    answer:
      'No. We work with local employer-of-record and payroll partners, so you get one invoice from us and have nothing to set up overseas.',
  },
  {
    question: 'How quickly can someone start?',
    answer:
      'Usually around 30 days from the first call, covering the search, your interviews, the contract and onboarding.',
  },
];
