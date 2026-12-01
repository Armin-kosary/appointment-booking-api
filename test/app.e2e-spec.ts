import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Role } from '@prisma/client';
import { DateTime } from 'luxon';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

interface AuthBody {
  accessToken: string;
  refreshToken: string;
  user: { id: string; email: string; role: Role };
}

interface BookingBody {
  id: string;
  startsAt: string;
  endsAt: string;
  status: string;
  service: { id: string; durationMin: number };
}

const PASSWORD = 'Password123!';
const TIMEZONE = 'Asia/Tehran';

describe('Nobat API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  let provider: AuthBody;
  let customer: AuthBody;
  let providerId: string;
  let serviceId: string;
  let date: string;

  let firstBooking: BookingBody;
  let firstSlot: string;

  const http = () => request(app.getHttpServer());

  async function register(
    role: Role,
    email: string,
    fullName: string,
  ): Promise<AuthBody> {
    const response = await http()
      .post('/api/auth/register')
      .send({ email, password: PASSWORD, fullName, role })
      .expect(201);

    return response.body as AuthBody;
  }

  async function getSlots(): Promise<
    { startsAt: string; endsAt: string }[]
  > {
    const response = await http()
      .get(`/api/providers/${providerId}/slots`)
      .query({ serviceId, date })
      .expect(200);

    return response.body.slots;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);

    // Safety net: a misconfigured environment must never wipe a real database.
    const [{ database }] = await prisma.$queryRaw<{ database: string }[]>`
      SELECT current_database() AS database
    `;

    if (!database.endsWith('_test')) {
      throw new Error(
        `Refusing to run e2e tests against "${database}": the database name must end with "_test"`,
      );
    }

    // Start from a clean database, in foreign-key order.
    await prisma.booking.deleteMany();
    await prisma.refreshToken.deleteMany();
    await prisma.workingHour.deleteMany();
    await prisma.service.deleteMany();
    await prisma.providerProfile.deleteMany();
    await prisma.user.deleteMany();

    date = DateTime.now().setZone(TIMEZONE).plus({ days: 1 }).toISODate()!;
  });

  afterAll(async () => {
    await app.close();
  });

  it('reports health and database connectivity', async () => {
    const response = await http().get('/api/health').expect(200);

    expect(response.body).toMatchObject({ status: 'ok', database: 'up' });
  });

  it('registers a provider and rejects the same email twice', async () => {
    provider = await register(
      Role.PROVIDER,
      'provider@example.com',
      'Provider One',
    );

    expect(provider.user.role).toBe(Role.PROVIDER);
    expect(provider.accessToken).toBeTruthy();

    await http()
      .post('/api/auth/register')
      .send({
        email: 'provider@example.com',
        password: PASSWORD,
        fullName: 'Provider One',
        role: Role.PROVIDER,
      })
      .expect(409);
  });

  it('validates the request body', async () => {
    await http()
      .post('/api/auth/register')
      .send({
        email: 'extra@example.com',
        password: PASSWORD,
        fullName: 'Extra Field',
        unexpected: 'nope',
      })
      .expect(400);
  });

  it('creates a service as the provider', async () => {
    const response = await http()
      .post('/api/providers/me/services')
      .set('Authorization', `Bearer ${provider.accessToken}`)
      .send({ title: 'Consultation', durationMin: 30, priceToman: 250_000 })
      .expect(201);

    serviceId = response.body.id;
    expect(response.body.isActive).toBe(true);
  });

  it('replaces the weekly schedule and rejects overlapping hours', async () => {
    const hours = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
      weekday,
      startMinute: 9 * 60,
      endMinute: 17 * 60,
    }));

    const response = await http()
      .put('/api/providers/me/schedule')
      .set('Authorization', `Bearer ${provider.accessToken}`)
      .send({ hours })
      .expect(200);

    expect(response.body).toHaveLength(7);

    await http()
      .put('/api/providers/me/schedule')
      .set('Authorization', `Bearer ${provider.accessToken}`)
      .send({
        hours: [
          { weekday: 1, startMinute: 540, endMinute: 720 },
          { weekday: 1, startMinute: 600, endMinute: 800 },
        ],
      })
      .expect(400);
  });

  it('exposes the provider publicly with services and working hours', async () => {
    const list = await http().get('/api/providers').expect(200);
    expect(list.body).toHaveLength(1);

    providerId = list.body[0].id;

    const detail = await http().get(`/api/providers/${providerId}`).expect(200);
    expect(detail.body.services).toHaveLength(1);
    expect(detail.body.workingHours).toHaveLength(7);
  });

  it('requires authentication to create a booking', async () => {
    await http().post('/api/bookings').send({ serviceId }).expect(401);
  });

  it('returns bookable slots in the provider timezone', async () => {
    customer = await register(
      Role.CUSTOMER,
      'customer@example.com',
      'Customer One',
    );

    const slots = await getSlots();
    expect(slots.length).toBeGreaterThan(0);

    // 09:00 in Tehran must be 05:30 UTC.
    expect(slots[0]?.startsAt.endsWith('T05:30:00.000Z')).toBe(true);
  });

  it('books a free slot and refuses a second booking for it', async () => {
    const slots = await getSlots();
    firstSlot = slots[0]!.startsAt;

    const response = await http()
      .post('/api/bookings')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ serviceId, startsAt: firstSlot, note: 'First visit' })
      .expect(201);

    firstBooking = response.body as BookingBody;
    expect(firstBooking.status).toBe('CONFIRMED');
    expect(new Date(firstBooking.endsAt).getTime()).toBe(
      new Date(firstBooking.startsAt).getTime() + 30 * 60 * 1000,
    );

    await http()
      .post('/api/bookings')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ serviceId, startsAt: firstSlot })
      .expect(409);
  });

  it('lets only one of two concurrent requests take a slot', async () => {
    const slots = await getSlots();
    const target = slots[0]!.startsAt;

    const [a, b] = await Promise.all([
      http()
        .post('/api/bookings')
        .set('Authorization', `Bearer ${customer.accessToken}`)
        .send({ serviceId, startsAt: target }),
      http()
        .post('/api/bookings')
        .set('Authorization', `Bearer ${customer.accessToken}`)
        .send({ serviceId, startsAt: target }),
    ]);

    expect([a.status, b.status].sort((x, y) => x - y)).toEqual([201, 409]);
  });

  it('blocks customers from provider-only routes', async () => {
    await http()
      .post('/api/providers/me/services')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ title: 'Nope', durationMin: 30, priceToman: 1 })
      .expect(403);
  });

  it('shows the bookings to the customer and to the provider', async () => {
    const mine = await http()
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .expect(200);

    expect(mine.body.items.length).toBeGreaterThanOrEqual(2);
    expect(mine.body.meta.total).toBe(mine.body.items.length);

    const incoming = await http()
      .get('/api/bookings/incoming')
      .set('Authorization', `Bearer ${provider.accessToken}`)
      .query({ date })
      .expect(200);

    expect(incoming.body.items.length).toBeGreaterThanOrEqual(2);
  });

  it('cancels a booking and frees the slot again', async () => {
    const cancelled = await http()
      .delete(`/api/bookings/${firstBooking.id}`)
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .expect(200);

    expect(cancelled.body.status).toBe('CANCELLED');

    // slotKey is NULL after cancellation, so the same start is bookable again.
    const rebooked = await http()
      .post('/api/bookings')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ serviceId, startsAt: firstSlot })
      .expect(201);

    expect(rebooked.body.id).not.toBe(firstBooking.id);
  });

  it('reschedules a booking to another free slot', async () => {
    const slots = await getSlots();
    const target = slots.at(-1)!.startsAt;

    const mine = await http()
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .query({ status: 'CONFIRMED' })
      .expect(200);

    const booking = mine.body.items[0];

    const moved = await http()
      .patch(`/api/bookings/${booking.id}/reschedule`)
      .set('Authorization', `Bearer ${customer.accessToken}`)
      .send({ startsAt: target })
      .expect(200);

    expect(moved.body.startsAt).toBe(target);
  });

  it('rotates refresh tokens and rejects reuse', async () => {
    const refreshed = await http()
      .post('/api/auth/refresh')
      .send({ refreshToken: customer.refreshToken })
      .expect(200);

    expect(refreshed.body.refreshToken).not.toBe(customer.refreshToken);

    await http()
      .post('/api/auth/refresh')
      .send({ refreshToken: customer.refreshToken })
      .expect(401);

    customer = refreshed.body as AuthBody;

    await http()
      .post('/api/auth/logout')
      .send({ refreshToken: customer.refreshToken })
      .expect(200);

    await http()
      .post('/api/auth/refresh')
      .send({ refreshToken: customer.refreshToken })
      .expect(401);
  });

  it('updates the current user profile', async () => {
    const me = await http()
      .get('/api/users/me')
      .set('Authorization', `Bearer ${provider.accessToken}`)
      .expect(200);

    expect(me.body.email).toBe('provider@example.com');

    const updated = await http()
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${provider.accessToken}`)
      .send({ fullName: 'Provider Renamed' })
      .expect(200);

    expect(updated.body.fullName).toBe('Provider Renamed');
  });
});
