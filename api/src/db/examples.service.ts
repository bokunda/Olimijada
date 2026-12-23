import { Injectable, type OnModuleInit } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { DbService } from './db.service.js';

export const EXAMPLES = [
  { game: 'TIC_TAC_TOE', name: 'Random', language: 'JS', file: 'examples/tic_tac_toe_random.js' },
  { game: 'TIC_TAC_TOE', name: 'Careful', language: 'PYTHON', file: 'examples/tic_tac_toe_careful.py' },
  { game: 'CONNECT_FOUR', name: 'Random', language: 'JS', file: 'examples/connect_four_random.js' },
  { game: 'CONNECT_FOUR', name: 'Careful', language: 'PYTHON', file: 'examples/connect_four_careful.py' },
] as const;

/** Adds the built-in opponents. The "olimijada" account has no password, so nobody can sign in to it. */
@Injectable()
export class ExamplesService implements OnModuleInit {
  constructor(private readonly db: DbService) {}

  async onModuleInit() {
    const { id: ownerId } = await this.db.user.upsert({
      where: { username: 'olimijada' },
      create: { username: 'olimijada' },
      update: {},
    });
    for (const { game, name, language, file } of EXAMPLES) {
      const code = await readFile(file, 'utf8');
      const { count } = await this.db.bot.updateMany({ where: { ownerId, game, name }, data: { language, code } });
      if (!count) await this.db.bot.create({ data: { game, name, language, code, ownerId } });
    }
  }
}
