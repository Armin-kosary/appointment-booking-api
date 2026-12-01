import { Prisma } from '@prisma/client';

/** Fields that are safe to expose to any client. Never includes passwordHash. */
export const publicUserSelect = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export type PublicUser = Prisma.UserGetPayload<{
  select: typeof publicUserSelect;
}>;
