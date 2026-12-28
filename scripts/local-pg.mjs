import EmbeddedPostgres from 'embedded-postgres';
import path from 'node:path';
import fs from 'node:fs';

const dataDir = path.resolve(process.cwd(), '.local-pg/data');
fs.mkdirSync(path.dirname(dataDir), { recursive: true });

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: 'justiceline',
  password: 'justiceline_dev_pw',
  port: 5432,
  persistent: true,
});

async function main() {
  if (!fs.existsSync(path.join(dataDir, 'PG_VERSION'))) {
    console.log('[Local PG] Initialising PostgreSQL data directory at', dataDir);
    await pg.initialise();
  }

  console.log('[Local PG] Starting local PostgreSQL on localhost:5432...');
  await pg.start();

  try {
    await pg.createDatabase('justiceline_dev');
    console.log('[Local PG] Created database "justiceline_dev".');
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('already exists')) {
      console.log('[Local PG] Database "justiceline_dev" already exists.');
    } else {
      console.log('[Local PG] Database check:', msg);
    }
  }

  console.log('[Local PG] PostgreSQL is READY at postgresql://justiceline:***@localhost:5432/justiceline_dev');
  console.log('[Local PG] Press Ctrl+C to stop cleanly.');

  const shutdown = async () => {
    console.log('\n[Local PG] Stopping PostgreSQL...');
    await pg.stop();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[Local PG] Failed to start:', err);
  process.exit(1);
});
