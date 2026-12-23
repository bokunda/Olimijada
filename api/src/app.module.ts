import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth/auth.controller.js';
import { BazaService } from './baza/baza.service.js';
import { PrimeriService } from './baza/primeri.service.js';
import { BotoviController } from './botovi/botovi.controller.js';
import { IzvodjacService } from './mecevi/izvodjac.service.js';
import { MeceviController } from './mecevi/mecevi.controller.js';
import { podesavanja } from './podesavanja.js';

@Module({
  imports: [
    JwtModule.register({ secret: podesavanja.jwtTajna, signOptions: { expiresIn: '7d' } }),
    ThrottlerModule.forRoot([{ limit: 300, ttl: 60_000 }]),
  ],
  controllers: [AuthController, BotoviController, MeceviController],
  providers: [BazaService, PrimeriService, IzvodjacService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
