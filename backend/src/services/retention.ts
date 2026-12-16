import type { PoolClient } from 'pg';

const DAY_MS = 86_400_000;
let lastRun = 0;

function readInteger(name: string, min: number): number | null {
  const raw = process.env[name]?.trim();
  if (!raw) return null;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min) throw new Error(`${name}: целое число не меньше ${min}`);
  return value;
}

/** Study data is deleted only when the school sets a period; the access log is kept for a year by default. */
export function retentionPolicy() {
  return {
    // Shorter than a year would break the personal baseline and SOCH history.
    dataMonths: readInteger('DATA_RETENTION_MONTHS', 12),
    accessLogDays: readInteger('ACCESS_LOG_RETENTION_DAYS', 30) ?? 365,
  };
}

export async function applyRetention(client: PoolClient, force = false): Promise<void> {
  if (!force && Date.now() - lastRun < DAY_MS) return;
  const { dataMonths, accessLogDays } = retentionPolicy();
  await client.query("DELETE FROM access_log WHERE at < now() - $1::int * interval '1 day'", [accessLogDays]);
  if (dataMonths !== null) {
    const limit = "(now() - $1::int * interval '1 month')";
    await client.query('BEGIN');
    try {
      await client.query(`DELETE FROM grades WHERE date < ${limit}::date`, [dataMonths]);
      await client.query(`DELETE FROM lessons WHERE is_active = false AND date < ${limit}::date`, [dataMonths]);
      await client.query(`DELETE FROM weekly_reports WHERE week_start < ${limit}::date`, [dataMonths]);
      await client.query(`DELETE FROM interventions WHERE status IN ('completed','cancelled') AND COALESCE(closed_at, started_at) < ${limit}`, [dataMonths]);
      await client.query(`DELETE FROM import_batches WHERE created_at < ${limit}`, [dataMonths]);
      await client.query('COMMIT');
    } catch (error) { await client.query('ROLLBACK'); throw error; }
  }
  lastRun = Date.now();
}
