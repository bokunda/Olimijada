import { Body, Controller, Get, HttpCode, Post, Res, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import { IsString, Length, Matches } from 'class-validator';
import type { Response } from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import { ApiError } from '../api-error.js';
import { config } from '../config.js';
import { DbService } from '../db/db.service.js';
import { hashPassword, verifyPassword } from './password.js';
import { CurrentUser, type Session, SESSION_COOKIE, SessionGuard } from './session.guard.js';

class LoginDto {
  @Matches(/^[a-z0-9_]{3,20}$/, { message: 'USERNAME_FORMAT' })
  username: string;

  @Length(10, 100, { message: 'PASSWORD_LENGTH' })
  password: string;
}

class RegisterDto extends LoginDto {
  @IsString()
  @Length(1, 200)
  inviteCode: string;
}

class PasswordDto {
  @IsString()
  @Length(1, 100)
  currentPassword: string;

  @Length(10, 100, { message: 'PASSWORD_LENGTH' })
  newPassword: string;
}

const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const sha256 = (text: string) => createHash('sha256').update(text).digest();
// Compared even when the user does not exist, so response time does not reveal usernames.
const dummyHash = hashPassword('no such user');

@Controller('auth')
export class AuthController {
  constructor(
    private readonly db: DbService,
    private readonly jwt: JwtService,
  ) {}

  @Post('register')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async register(@Body() dto: RegisterDto, @Res({ passthrough: true }) response: Response) {
    if (!timingSafeEqual(sha256(dto.inviteCode), sha256(config.inviteCode))) throw new ApiError('WRONG_INVITE_CODE');
    const passwordHash = await hashPassword(dto.password);
    const user = await this.db.user.create({ data: { username: dto.username, passwordHash } }).catch((error) => {
      if (error.code === 'P2002') throw new ApiError('USERNAME_TAKEN');
      throw error;
    });
    return this.startSession(user, response);
  }

  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) response: Response) {
    const user = await this.db.user.findUnique({ where: { username: dto.username } });
    const valid = await verifyPassword(dto.password, user?.passwordHash ?? (await dummyHash));
    if (!user?.passwordHash || !valid) throw new ApiError('WRONG_CREDENTIALS');
    if (user.isBanned) throw new ApiError('ACCOUNT_BLOCKED');
    return this.startSession(user, response);
  }

  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) response: Response) {
    response.clearCookie(SESSION_COOKIE);
  }

  @Get('me')
  @UseGuards(SessionGuard)
  me(@CurrentUser() { username, isAdmin }: Session) {
    return { username, isAdmin };
  }

  /** Ends every other session and starts a new one here. */
  @Post('password')
  @HttpCode(200)
  @UseGuards(SessionGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async changePassword(
    @Body() dto: PasswordDto,
    @CurrentUser() { id }: Session,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { passwordHash } = await this.db.user.findUniqueOrThrow({ where: { id } });
    if (!passwordHash || !(await verifyPassword(dto.currentPassword, passwordHash))) {
      throw new ApiError('WRONG_CURRENT_PASSWORD');
    }
    const user = await this.db.user.update({
      where: { id },
      data: { passwordHash: await hashPassword(dto.newPassword), sessionVersion: { increment: 1 } },
    });
    return this.startSession(user, response);
  }

  private async startSession(
    { id, username, isAdmin, sessionVersion }: Session & { sessionVersion: number },
    response: Response,
  ) {
    response.cookie(SESSION_COOKIE, await this.jwt.signAsync({ id, version: sessionVersion }), {
      httpOnly: true,
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production',
      maxAge: SESSION_MS,
    });
    return { username, isAdmin };
  }
}
