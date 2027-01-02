import React from 'react';

/** Field name the Worker checks (HONEYPOT_FIELD in src/formSafety.ts). */
export const HONEYPOT_NAME = 'company_website';

/**
 * A trap field for form-filling bots. It is moved off screen and hidden from
 * screen readers and the Tab order, so people never fill it. A submission with
 * a value here is quietly dropped by the Worker.
 */
const HoneypotField: React.FC<{ id: string; value: string; onChange: (value: string) => void }> = ({ id, value, onChange }) => (
  <div
    aria-hidden="true"
    style={{ position: 'absolute', left: '-10000px', top: 'auto', width: 1, height: 1, overflow: 'hidden' }}
  >
    <label htmlFor={id}>Company website (leave blank)</label>
    <input
      id={id}
      name={HONEYPOT_NAME}
      type="text"
      tabIndex={-1}
      autoComplete="off"
      value={value}
      onChange={e => onChange(e.target.value)}
    />
  </div>
);

export default HoneypotField;
