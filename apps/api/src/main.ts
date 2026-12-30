import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { getSafeConfigSummary, loadAppConfig } from '@justiceline/config';
import { AppModule } from './app.module';

async function bootstrap() {
  const cfg = loadAppConfig();
  const app = await NestFactory.create(AppModule);

  app.use(helmet());
  const allowedOrigins = (cfg.corsOrigins || []).map((o: string) => o.trim()).filter(Boolean);
  const allowVercelPreviews = process.env.ALLOW_VERCEL_PREVIEWS === 'true';
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      // Allow server-to-server / curl / mobile webhook requests without Origin header
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      if (allowVercelPreviews && /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`), false);
    },
    credentials: true,
  });
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('JusticeLine Africa API')
    .setDescription(
      'REST API for JusticeLine Africa — Multi-country legal assistance, verified legal sources, AI orchestration, citizen cases, lawyer referrals, and administrative hierarchy.',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  const port = Number(process.env.PORT || cfg.apiPort || 4000);
  await app.listen(port, '0.0.0.0');
  console.log(`[JusticeLine API] Listening on port ${port} (${cfg.apiUrl}/api/v1)`);
  console.log(`[JusticeLine API] Swagger Docs at ${cfg.apiUrl}/api/docs`);
  console.log('[JusticeLine API] Safe Config:', JSON.stringify(getSafeConfigSummary(cfg)));
}

bootstrap().catch((err) => {
  console.error('[JusticeLine API] Startup failed:', err);
  process.exit(1);
});
