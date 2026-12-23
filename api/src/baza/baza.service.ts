import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { podesavanja } from '../podesavanja.js';

@Injectable()
export class BazaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    super({ adapter: new PrismaPg({ connectionString: podesavanja.bazaUrl }) });
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
