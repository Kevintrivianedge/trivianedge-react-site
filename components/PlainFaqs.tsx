import React from 'react';
import { HOME_FAQS } from '../constants/home';
import { STEPS } from '../constants';

/**
 * Answers from the homepage FAQ (and optionally its four steps), as plain
 * text with light markup. Used on pages that are mostly a form or a tool,
 * so crawlers and AI search still find the answers people ask about.
 */
export function pickFaqs(questions: string[]) {
  return HOME_FAQS.filter(faq => questions.includes(faq.question));
}

const PlainFaqs: React.FC<{
  questions?: string[];
  /** Page-specific questions, shown instead of homepage ones. */
  items?: { question: string; answer: string }[];
  title?: string;
  showSteps?: boolean;
}> = ({
  questions = [],
  items,
  title = 'Common questions',
  showSteps = false,
}) => (
  <section className="mx-auto max-w-4xl px-4 py-16 md:px-6 text-text" aria-labelledby="plain-faqs-heading">
    {showSteps && (
      <>
        <h2 className="text-3xl font-bold">What happens after you get in touch</h2>
        <ol className="mt-6 space-y-4 text-muted">
          {STEPS.map(step => (
            <li key={step.number}><strong className="text-text">{step.title}.</strong> {step.description}</li>
          ))}
        </ol>
      </>
    )}
    <h2 id="plain-faqs-heading" className={`text-3xl font-bold${showSteps ? ' mt-12' : ''}`}>{title}</h2>
    {(items ?? pickFaqs(questions)).map(faq => (
      <div key={faq.question} className="mt-6">
        <h3 className="text-xl font-semibold">{faq.question}</h3>
        <p className="mt-2 text-muted">{faq.answer}</p>
      </div>
    ))}
  </section>
);

export default PlainFaqs;
