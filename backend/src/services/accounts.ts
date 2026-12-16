import { randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { DEMO_ADMIN, DEMO_TEACHER } from '../data/classroom';
import { pool } from '../db/client';

const ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
// Compared when the email is unknown, so response time does not reveal registered accounts.
const dummyHash = bcrypt.hash('no-such-account', 10);

/** One-time password without characters that are easy to confuse when dictated. */
export function temporaryPassword(): string {
  return Array.from({ length: 14 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
}

export async function passwordMatches(password: string, hash: string | undefined): Promise<boolean> {
  const matches = await bcrypt.compare(password, hash ?? await dummyHash);
  return Boolean(hash) && matches;
}

/** Demo passwords are published in the repository: never accept them in production. */
export function isBlockedDemoLogin(userId: string, password: string): boolean {
  if (process.env.NODE_ENV !== 'production') return false;
  return [DEMO_TEACHER, DEMO_ADMIN].some(demo => demo.id === userId && demo.password === password);
}

/** Replaces the password and closes every open session of the account. */
export async function setPassword(userId: string, password: string, mustChange: boolean): Promise<void> {
  const hash = await bcrypt.hash(password, 10);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('UPDATE teachers SET password_hash=$1, must_change_password=$2 WHERE id=$3', [hash, mustChange, userId]);
    await client.query('DELETE FROM sessions WHERE teacher_id=$1', [userId]);
    await client.query('COMMIT');
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}
