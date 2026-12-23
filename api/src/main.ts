import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { validationError } from './api-error.js';
import { AppModule } from './app.module.js';
import { config } from './config.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule);
app.set('trust proxy', config.trustedProxies);
app.setGlobalPrefix('api');
app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, exceptionFactory: validationError }));
app.enableShutdownHooks();
await app.listen(config.port, config.host);
