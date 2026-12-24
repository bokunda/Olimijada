import { BadRequestException, HttpException, HttpStatus, type ValidationError } from '@nestjs/common';

/** Errors carry a code instead of a sentence, so the client can show them in the user's language. */
const STATUS = {
  INVALID_REQUEST: HttpStatus.BAD_REQUEST,
  NOT_SIGNED_IN: HttpStatus.UNAUTHORIZED,
  WRONG_CREDENTIALS: HttpStatus.UNAUTHORIZED,
  WRONG_CURRENT_PASSWORD: HttpStatus.FORBIDDEN,
  WRONG_INVITE_CODE: HttpStatus.FORBIDDEN,
  ACCOUNT_BLOCKED: HttpStatus.FORBIDDEN,
  ADMIN_ONLY: HttpStatus.FORBIDDEN,
  USERNAME_TAKEN: HttpStatus.CONFLICT,
  USER_NOT_FOUND: HttpStatus.NOT_FOUND,
  BOT_NOT_FOUND: HttpStatus.NOT_FOUND,
  BOT_NOT_YOURS: HttpStatus.FORBIDDEN,
  BOT_IN_TOURNAMENT: HttpStatus.CONFLICT,
  TOO_MANY_BOTS: HttpStatus.BAD_REQUEST,
  TOO_MANY_VERSIONS: HttpStatus.BAD_REQUEST,
  VERSION_NOT_FOUND: HttpStatus.NOT_FOUND,
  TRIAL_NOT_FOUND: HttpStatus.NOT_FOUND,
  SAME_BOT: HttpStatus.BAD_REQUEST,
  SERIES_NOT_FOUND: HttpStatus.NOT_FOUND,
  DIFFERENT_GAMES: HttpStatus.BAD_REQUEST,
  MATCH_NOT_FOUND: HttpStatus.NOT_FOUND,
  NEEDS_OWN_BOT: HttpStatus.FORBIDDEN,
  QUEUE_FULL: HttpStatus.BAD_REQUEST,
  TOURNAMENT_NOT_FOUND: HttpStatus.NOT_FOUND,
  START_IN_PAST: HttpStatus.BAD_REQUEST,
  REGISTRATION_CLOSED: HttpStatus.CONFLICT,
  ALREADY_REGISTERED: HttpStatus.CONFLICT,
  TOURNAMENT_FULL: HttpStatus.CONFLICT,
  ENTRY_NOT_FOUND: HttpStatus.NOT_FOUND,
  NOT_ENOUGH_BOTS: HttpStatus.BAD_REQUEST,
  TOURNAMENT_NOT_ACTIVE: HttpStatus.CONFLICT,
  NOTHING_TO_RETRY: HttpStatus.CONFLICT,
} as const;

export class ApiError extends HttpException {
  constructor(code: keyof typeof STATUS) {
    super({ code }, STATUS[code]);
  }
}

/** DTO validators use a code as their message; anything else is a malformed request. */
export function validationError(errors: ValidationError[]) {
  const message = Object.values(errors[0]?.constraints ?? {})[0] ?? '';
  return new BadRequestException({ code: /^[A-Z_]+$/.test(message) ? message : 'INVALID_REQUEST' });
}
