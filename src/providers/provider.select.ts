import { Prisma } from '@prisma/client';

export const providerSummarySelect = {
  id: true,
  title: true,
  bio: true,
  address: true,
  user: { select: { fullName: true } },
  services: {
    where: { isActive: true },
    select: { id: true, title: true, durationMin: true, priceToman: true },
    orderBy: { title: 'asc' },
  },
} satisfies Prisma.ProviderProfileSelect;

export const providerDetailSelect = {
  ...providerSummarySelect,
  workingHours: {
    select: { weekday: true, startMinute: true, endMinute: true },
    orderBy: [{ weekday: 'asc' }, { startMinute: 'asc' }],
  },
} satisfies Prisma.ProviderProfileSelect;

export const serviceSelect = {
  id: true,
  title: true,
  durationMin: true,
  priceToman: true,
  isActive: true,
  createdAt: true,
} satisfies Prisma.ServiceSelect;
