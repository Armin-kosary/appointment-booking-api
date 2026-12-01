import type { Role } from '@prisma/client';

/** The authenticated principal attached to the request by the JWT strategy. */
export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
}
