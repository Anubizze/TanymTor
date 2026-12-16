import { EMPTY_SCHOOL_SETTINGS, parseSchoolSettings, type SchoolSettings } from '@tanymtor/shared';
import { pool } from '../db/client';

export async function loadSchoolSettings(): Promise<SchoolSettings> {
  const row = (await pool.query("SELECT value FROM school_settings WHERE key='analysis'")).rows[0];
  return row ? parseSchoolSettings(row.value) : EMPTY_SCHOOL_SETTINGS;
}

export async function saveSchoolSettings(input: unknown, adminId: string): Promise<SchoolSettings> {
  let settings: SchoolSettings;
  try { settings = parseSchoolSettings(input); }
  catch (error) { throw Object.assign(error as Error, { status: 400 }); }
  await pool.query(`INSERT INTO school_settings(key,value,updated_by) VALUES('analysis',$1,$2)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_by=excluded.updated_by, updated_at=now()`, [JSON.stringify(settings), adminId]);
  return settings;
}
