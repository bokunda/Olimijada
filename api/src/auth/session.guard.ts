import { type CanActivate, createParamDecorator, type ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { ApiError } from '../api-error.js';
import { DbService } from '../db/db.service.js';

export const SESSION_COOKIE = 'olimijada';

export interface Session {
  id: number;
  username: string;
  isAdmin: boolean;
}

type SessionRequest = Request & { session?: Session };

/** The token holds only the id. Rights and blocking are read from the database, so changes apply at once. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly db: DbService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<SessionRequest>();
    const token = request.headers.cookie
      ?.split('; ')
      .find((part) => part.startsWith(`${SESSION_COOKIE}=`))
      ?.slice(SESSION_COOKIE.length + 1);
    const payload = await this.jwt.verifyAsync<{ id: number; version?: number }>(token ?? '').catch(() => null);
    const user =
      payload &&
      (await this.db.user.findUnique({
        where: { id: payload.id, isBanned: false, sessionVersion: payload.version ?? 0 },
        select: { id: true, username: true, isAdmin: true },
      }));
    if (!user) throw new ApiError('NOT_SIGNED_IN');
    request.session = user;
    return true;
  }
}

/** Use after SessionGuard. */
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (context.switchToHttp().getRequest<SessionRequest>().session?.isAdmin) return true;
    throw new ApiError('ADMIN_ONLY');
  }
}

export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<SessionRequest>().session!,
);
