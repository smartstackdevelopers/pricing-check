import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { env } from './config/env';
import { WorkerModule } from './worker/worker.module';
import { WorkersService } from './worker/workers.service';

/** Separate process for queue consumers (scale it independently from the API). */
async function bootstrap() {
  env();
  const app = await NestFactory.createApplicationContext(WorkerModule, { bufferLogs: false });
  app.enableShutdownHooks();
  await app.get(WorkersService).start();
  Logger.log('Worker running', 'Bootstrap');
}

void bootstrap();
