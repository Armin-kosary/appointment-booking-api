import { BookingStatus, Role } from '@prisma/client';

export interface BookingFacts {
  customerId: string;
  providerUserId: string;
  status: BookingStatus;
  startsAt: Date;
}

export interface BookingActor {
  id: string;
  role: Role;
}

export function isAdmin(actor: BookingActor): boolean {
  return actor.role === Role.ADMIN;
}

export function isProviderOf(
  facts: BookingFacts,
  actor: BookingActor,
): boolean {
  return facts.providerUserId === actor.id;
}

export function isCustomerOf(
  facts: BookingFacts,
  actor: BookingActor,
): boolean {
  return facts.customerId === actor.id;
}

/** Admins, the assigned provider, and the customer may see a booking. */
export function canAccessBooking(
  facts: BookingFacts,
  actor: BookingActor,
): boolean {
  return (
    isAdmin(actor) || isProviderOf(facts, actor) || isCustomerOf(facts, actor)
  );
}

/**
 * Providers and admins may always change a booking. Customers must leave the
 * configured safety margin so the provider has time to fill the slot.
 */
export function hasCancellationWindow(
  facts: BookingFacts,
  actor: BookingActor,
  now: Date,
  windowHours: number,
): boolean {
  if (isAdmin(actor) || isProviderOf(facts, actor)) {
    return true;
  }

  const millisecondsUntilStart = facts.startsAt.getTime() - now.getTime();
  return millisecondsUntilStart >= windowHours * 60 * 60 * 1000;
}

export function canChangeBooking(
  facts: BookingFacts,
  actor: BookingActor,
  now: Date,
  windowHours: number,
): boolean {
  if (facts.status !== BookingStatus.CONFIRMED) {
    return false;
  }

  return (
    canAccessBooking(facts, actor) &&
    hasCancellationWindow(facts, actor, now, windowHours)
  );
}
