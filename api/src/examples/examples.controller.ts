import { Controller, Get, Param, ParseEnumPipe, StreamableFile } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { EXAMPLES } from '../db/examples.service.js';
import { Game, Language } from '../generated/prisma/enums.js';

/** The built-in bots as files, to start a new bot from. */
@Controller('examples')
export class ExamplesController {
  @Get(':game/:language')
  async download(
    @Param('game', new ParseEnumPipe(Game)) game: Game,
    @Param('language', new ParseEnumPipe(Language)) language: Language,
  ) {
    const { file } = EXAMPLES.find((example) => example.game === game && example.language === language)!;
    return new StreamableFile(await readFile(file), {
      type: 'text/plain; charset=utf-8',
      disposition: `attachment; filename="${basename(file)}"`,
    });
  }
}
