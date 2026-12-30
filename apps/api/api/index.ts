import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { loadAppConfig } from '@justiceline/config';
import { AppModule } from '../dist/app.module';

type HttpHandler = (req: unknown, res: unknown) => unknown;

let cachedHandler: HttpHandler | null = null;
let initPromise: Promise<HttpHandler> | null = null;

async function bootstrapServerless(): Promise<HttpHandler> {
  if (cachedHandler) return cachedHandler;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const cfg = loadAppConfig();
    const app = await NestFactory.create(AppModule, {
      logger: ['error', 'warn', 'log'],
    });

    app.use(helmet());
    const allowedOrigins = (cfg.corsOrigins || []).map((o: string) => o.trim()).filter(Boolean);
    const allowVercelPreviews = process.env.ALLOW_VERCEL_PREVIEWS === 'true';

    app.enableCors({
      origin: (
        origin: string | undefined,
        callback: (err: Error | null, allow?: boolean) => void,
      ) => {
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
        'REST API for JusticeLine Africa — Multi-country legal assistance, verified legal sources, AI orchestration, child protection, citizen cases, lawyer referrals, and administrative hierarchy.',
      )
      .setVersion('1.0.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);

    await app.init();
    const instance = app.getHttpAdapter().getInstance() as HttpHandler;
    cachedHandler = instance;
    return instance;
  })();

  return initPromise;
}

export default async function handler(req: unknown, res: unknown) {
  const server = await bootstrapServerless();
  return server(req, res);
}
