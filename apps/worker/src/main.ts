import { Worker } from 'bullmq';
import IORedis from 'ioredis';
import { PrismaClient } from '@prisma/client';
import { loadAppConfig } from '@justiceline/config';

const cfg = loadAppConfig();
const prisma = new PrismaClient();

async function runMaintenanceTick() {
  const now = new Date();
  const expired = await prisma.callSession.updateMany({
    where: { status: { in: ['INITIATED', 'ACTIVE'] }, expiresAt: { lt: now } },
    data: { status: 'EXPIRED', endedAt: now },
  });
  if (expired.count > 0) {
    console.log(`[Worker] Expired ${expired.count} stale call session(s).`);
  }
}

async function start() {
  console.log('[JusticeLine Worker] Starting background processor...');

  const redis = new IORedis(cfg.redisUrl, {
    maxRetriesPerRequest: null,
    lazyConnect: true,
    retryStrategy: (times) => (times > 2 ? null : 500),
  });

  try {
    await redis.connect();
    await redis.ping();
    console.log('[JusticeLine Worker] Connected to Redis. Starting BullMQ worker...');

    const worker = new Worker(
      'justiceline-jobs',
      async (job) => {
        console.log(`[Worker] Processing job ${job.id} (${job.name})`);
        if (job.name === 'expire-call-sessions') {
          await runMaintenanceTick();
        }
        return { processedAt: new Date().toISOString() };
      },
      { connection: redis },
    );

    worker.on('failed', (job, err) => {
      console.error(`[Worker] Job ${job?.id} failed:`, err.message);
    });
  } catch {
    if (!cfg.redisOptionalInDev) {
      console.error('[JusticeLine Worker] Redis is required in this environment and unreachable.');
      process.exit(1);
    }
    console.warn(
      '[JusticeLine Worker] Redis is offline (REDIS_OPTIONAL_IN_DEV=true). Running in LOCAL_DEV_FALLBACK interval mode for session expiry maintenance. Start Redis or Docker Compose for full BullMQ queues.',
    );
  }

  await runMaintenanceTick();
  setInterval(() => {
    runMaintenanceTick().catch((err) => console.error('[Worker] Maintenance tick error:', err));
  }, 60_000);
}

start().catch((err) => {
  console.error('[JusticeLine Worker] Fatal error:', err);
  process.exit(1);
});
