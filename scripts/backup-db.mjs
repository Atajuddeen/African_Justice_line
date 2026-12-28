import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('[Backup] Missing DATABASE_URL in .env');
  process.exit(1);
}

const backupDir = path.resolve(process.cwd(), 'backups');
fs.mkdirSync(backupDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');

// Try native pg_dump first (Docker / Linux / PostgreSQL CLI installed)
try {
  const outSql = path.join(backupDir, `justiceline_backup_${stamp}.sql`);
  execFileSync('pg_dump', ['--dbname', databaseUrl, '--no-owner', '--no-acl', '-f', outSql], {
    stdio: 'pipe',
  });
  const stats = fs.statSync(outSql);
  console.log(`[Backup] pg_dump SQL backup completed: ${outSql} (${stats.size} bytes)`);
  process.exit(0);
} catch {
  // Fallback: logical full-database JSON snapshot via Prisma
  const prisma = new PrismaClient();
  const outJson = path.join(backupDir, `justiceline_snapshot_${stamp}.json`);
  const tables = [
    'country',
    'administrativeLevelType',
    'administrativeDivision',
    'role',
    'permission',
    'rolePermission',
    'user',
    'userProfile',
    'userRoleAssignment',
    'territoryAssignment',
    'institution',
    'legalSource',
    'legalSourceVersion',
    'legalSourceSection',
    'legalSourceReview',
    'courtCase',
    'clientCase',
    'caseParticipant',
    'caseConsent',
    'caseEvent',
    'lawyer',
    'lawyerReferral',
    'message',
    'supportTicket',
    'safeguardingRecord',
    'auditLog',
    'providerIntegration',
  ];
  const snapshot = {
    createdAt: new Date().toISOString(),
    engine: 'postgresql-logical-snapshot',
    tables: {},
  };
  for (const t of tables) {
    snapshot.tables[t] = await prisma[t].findMany();
  }
  fs.writeFileSync(outJson, JSON.stringify(snapshot, null, 2));
  await prisma.$disconnect();
  const stats = fs.statSync(outJson);
  console.log(
    `[Backup] Logical PostgreSQL snapshot completed (pg_dump not on PATH): ${outJson} (${stats.size} bytes)`,
  );
}
