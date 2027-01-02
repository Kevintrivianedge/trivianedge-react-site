import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import InquiryForm from '../../components/InquiryForm';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('InquiryForm bot protection', () => {
  it('hides the honeypot from people and sends it with the bot-check token field', async () => {
    const fetchMock = vi.fn(async () => Response.json({ success: true }));
    vi.stubGlobal('fetch', fetchMock);
    const { container } = render(<InquiryForm source="/contact" />);

    const trap = container.querySelector<HTMLInputElement>('input[name="company_website"]');
    expect(trap).not.toBeNull();
    expect(trap?.tabIndex).toBe(-1);
    expect(trap?.getAttribute('autocomplete')).toBe('off');
    expect(trap?.closest('[aria-hidden="true"]')).not.toBeNull();

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Jane Buyer' } });
    fireEvent.change(screen.getByLabelText('Company'), { target: { value: 'Acme' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'jane@acme.example' } });
    fireEvent.click(screen.getByRole('button', { name: /send inquiry/i }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({ name: 'Jane Buyer', company_website: '', turnstile_token: '' });
  });
});
