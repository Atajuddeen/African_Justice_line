import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

function findPgBinary(binName) {
  const embeddedWin = path.resolve(
    process.cwd(),
    'node_modules/@embedded-postgres/windows-x64/native/bin',
    `${binName}.exe`,
  );
  if (fs.existsSync(embeddedWin)) return embeddedWin;
  return binName;
}

const backupFile = process.argv[2];
if (!backupFile || !fs.existsSync(backupFile)) {
  console.error('[Restore] Usage: node scripts/restore-db.mjs <path-to-backup.sql>');
  process.exit(1);
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('[Restore] Missing DATABASE_URL in .env');
  process.exit(1);
}

const psql = findPgBinary('psql');
console.log(`[Restore] Restoring ${backupFile} via ${psql}...`);
execFileSync(psql, ['--dbname', databaseUrl, '-v', 'ON_ERROR_STOP=1', '-f', backupFile], {
  stdio: 'inherit',
});
console.log('[Restore] Database restore completed successfully.');
