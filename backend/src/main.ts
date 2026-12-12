import 'reflect-metadata';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { env, isProd } from './config/env';
import { WorkersService } from './worker/workers.service';

async function bootstrap() {
  const cfg = env(); // fail fast on bad configuration
  // rawBody keeps the exact bytes for Stripe signature verification.
  const app = await NestFactory.create<NestExpressApplication>(AppModule.register(), { rawBody: true, bufferLogs: true });

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cookieParser());
  app.useBodyParser('json', { limit: '5mb' });
  app.enableCors({
    origin: cfg.CORS_ORIGINS.split(',').map((o) => o.trim()),
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Organization-Id'],
    exposedHeaders: ['Content-Disposition'],
  });
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, transformOptions: { enableImplicitConversion: false } }));
  app.enableShutdownHooks();

  if (!isProd()) {
    const doc = new DocumentBuilder()
      .setTitle('Price Monitor API')
      .setDescription('Competitor price monitoring — REST API v1. Created by Smart Stack Developers.')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, doc));
  }

  if (cfg.RUN_WORKERS_IN_API) await app.get(WorkersService).start();

  await app.listen(cfg.PORT);
  Logger.log(`API on http://localhost:${cfg.PORT}/api/v1${isProd() ? '' : ` — docs at /api/docs`}`, 'Bootstrap');
}

void bootstrap();
