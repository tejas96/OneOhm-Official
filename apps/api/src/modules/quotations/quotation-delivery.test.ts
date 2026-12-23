import { describe, expect, it } from 'vitest';
import { deliveryOf, sendKey } from './quotation-delivery';

const row = (status: string, receipt: string | null = null, channel = 'whatsapp') =>
  deliveryOf({ channel, status, receipt });

describe('deliveryOf', () => {
  it('says sent only when it really went', () => {
    expect(row('sent')).toEqual({ channel: 'whatsapp', state: 'sent' });
    expect(row('pending')).toEqual({ channel: 'whatsapp', state: 'waiting' });
    expect(row('skipped')).toEqual({ channel: 'whatsapp', state: 'not_sent' });
    expect(row('failed')).toEqual({ channel: 'whatsapp', state: 'not_sent' });
    expect(row('sent', 'failed')).toEqual({ channel: 'whatsapp', state: 'not_sent' });
    expect(row('sent', null, 'sms')).toEqual({ channel: 'sms', state: 'sent' });
  });
});

describe('sendKey', () => {
  const now = new Date('2026-12-23T10:15:42Z');
  it('gives "Send again" its own key, one per minute', () => {
    expect(sendKey('q', false, now)).toBe('quotation_sent:q');
    expect(sendKey('q', true, now)).toBe('quotation_sent:q:again:2026-12-23T10:15');
    expect(sendKey('q', true, new Date('2026-12-23T10:15:59Z'))).toBe(sendKey('q', true, now));
  });
});
