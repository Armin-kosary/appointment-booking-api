import { BookingStatus, Role } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import {
  canAccessBooking,
  canChangeBooking,
  hasCancellationWindow,
  type BookingFacts,
} from './booking-policy.js';

const HOUR = 60 * 60 * 1000;
const now = new Date('2026-12-01T10:00:00.000Z');

const facts = (overrides: Partial<BookingFacts> = {}): BookingFacts => ({
  customerId: 'customer-1',
  providerUserId: 'provider-user-1',
  status: BookingStatus.CONFIRMED,
  startsAt: new Date(now.getTime() + 24 * HOUR),
  ...overrides,
});

const customer = { id: 'customer-1', role: Role.CUSTOMER };
const provider = { id: 'provider-user-1', role: Role.PROVIDER };
const admin = { id: 'admin-1', role: Role.ADMIN };
const stranger = { id: 'stranger-1', role: Role.CUSTOMER };

describe('booking policy', () => {
  it('lets the customer, the assigned provider, and admins access a booking', () => {
    expect(canAccessBooking(facts(), customer)).toBe(true);
    expect(canAccessBooking(facts(), provider)).toBe(true);
    expect(canAccessBooking(facts(), admin)).toBe(true);
    expect(canAccessBooking(facts(), stranger)).toBe(false);
  });

  it('lets a customer change a booking outside the cancellation window', () => {
    expect(canChangeBooking(facts(), customer, now, 2)).toBe(true);
  });

  it('blocks a customer inside the cancellation window', () => {
    const soon = facts({ startsAt: new Date(now.getTime() + HOUR) });
    expect(canChangeBooking(soon, customer, now, 2)).toBe(false);
  });

  it('treats the exact window boundary as allowed', () => {
    const boundary = facts({ startsAt: new Date(now.getTime() + 2 * HOUR) });
    expect(hasCancellationWindow(boundary, customer, now, 2)).toBe(true);
  });

  it('never applies the window to the provider or an admin', () => {
    const inOneMinute = facts({
      startsAt: new Date(now.getTime() + 60 * 1000),
    });
    expect(canChangeBooking(inOneMinute, provider, now, 2)).toBe(true);
    expect(canChangeBooking(inOneMinute, admin, now, 2)).toBe(true);
  });

  it('refuses changes to a booking that is not confirmed', () => {
    for (const status of [BookingStatus.CANCELLED, BookingStatus.COMPLETED]) {
      expect(canChangeBooking(facts({ status }), customer, now, 2)).toBe(
        false,
      );
      expect(canChangeBooking(facts({ status }), admin, now, 2)).toBe(false);
    }
  });

  it('refuses access to unrelated users', () => {
    expect(canChangeBooking(facts(), stranger, now, 2)).toBe(false);
  });
});
