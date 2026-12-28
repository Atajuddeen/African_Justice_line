import { execSync } from 'node:child_process';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

if (process.env.NODE_ENV === 'production' || process.env.ALLOW_DEV_SEED !== 'true') {
  console.error('[Reset] REFUSED: Dev database reset is disabled outside development.');
  process.exit(1);
}

if (!process.argv.includes('--confirm-dev-reset')) {
  console.error('[Reset] Safety guard: pass --confirm-dev-reset to reset the local development database.');
  process.exit(1);
}

console.log('[Reset] Resetting local development database and re-seeding...');
execSync('npx.cmd prisma db push --force-reset --schema=database/prisma/schema.prisma', {
  stdio: 'inherit',
});
execSync('npx.cmd tsx database/seeds/seed.ts', { stdio: 'inherit' });
console.log('[Reset] Development database reset and seeded cleanly.');
