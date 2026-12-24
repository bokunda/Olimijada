import type { ErrorKey, Language } from './api';

const LANGUAGES: Record<string, Language> = { js: 'JS', py: 'PYTHON' };
export const MAX_CODE_LENGTH = 50_000;

export interface BotFile {
  name: string;
  language: Language;
  code: string;
}

/** Reads a chosen .js or .py file, or says what is wrong with it. */
export async function readBotFile(file: File): Promise<BotFile | ErrorKey> {
  const language = LANGUAGES[file.name.split('.').pop()!.toLowerCase()];
  if (!language) return 'UNSUPPORTED_FILE';
  if (!file.size || file.size > MAX_CODE_LENGTH) return 'BOT_CODE_LENGTH';
  return { name: file.name.replace(/\.\w+$/, '').slice(0, 30), language, code: await file.text() };
}
