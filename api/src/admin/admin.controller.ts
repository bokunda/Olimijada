import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { IsBoolean } from 'class-validator';
import { randomBytes } from 'node:crypto';
import { ApiError } from '../api-error.js';
import { hashPassword } from '../auth/password.js';
import { AdminGuard, SessionGuard } from '../auth/session.guard.js';
import { DbService } from '../db/db.service.js';

class BanDto {
  @IsBoolean()
  isBanned: boolean;
}

/** The built-in account has no password and is not listed. */
const realUsers = { passwordHash: { not: null } } as const;

@Controller('admin')
@UseGuards(SessionGuard, AdminGuard)
export class AdminController {
  constructor(private readonly db: DbService) {}

  @Get('users')
  async users() {
    const users = await this.db.user.findMany({
      where: realUsers,
      select: {
        id: true, username: true, isAdmin: true, isBanned: true, createdAt: true,
        _count: { select: { bots: { where: { deleted: false } } } },
      },
      orderBy: { username: 'asc' },
    });
    return users.map(({ _count, ...user }) => ({ ...user, botCount: _count.bots }));
  }

  @Post('users/:id/ban')
  @HttpCode(204)
  async ban(@Param('id', ParseIntPipe) id: number, @Body() { isBanned }: BanDto) {
    const { count } = await this.db.user.updateMany({ where: { id, isAdmin: false, ...realUsers }, data: { isBanned } });
    if (!count) throw new ApiError('USER_NOT_FOUND');
  }

  /** The new password is shown to the administrator once and ends all of the user's sessions. */
  @Post('users/:id/reset-password')
  @HttpCode(200)
  async resetPassword(@Param('id', ParseIntPipe) id: number) {
    const password = randomBytes(9).toString('base64url');
    const { count } = await this.db.user.updateMany({
      where: { id, isAdmin: false, ...realUsers },
      data: { passwordHash: await hashPassword(password), sessionVersion: { increment: 1 } },
    });
    if (!count) throw new ApiError('USER_NOT_FOUND');
    return { password };
  }
}
