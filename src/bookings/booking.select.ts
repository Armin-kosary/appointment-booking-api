import { Prisma } from '@prisma/client';

export const bookingSelect = {
  id: true,
  startsAt: true,
  endsAt: true,
  status: true,
  note: true,
  createdAt: true,
  cancelledAt: true,
  service: {
    select: { id: true, title: true, durationMin: true, priceToman: true },
  },
  provider: { select: { id: true, title: true } },
} satisfies Prisma.BookingSelect;
