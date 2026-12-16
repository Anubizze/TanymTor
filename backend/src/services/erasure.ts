import type { PoolClient } from 'pg';
import { pool } from '../db/client';

async function inTransaction(work: (client: PoolClient) => Promise<void>): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await work(client);
    await client.query('COMMIT');
  } catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}

/**
 * Foreign keys remove grades and consents. Decisions, archived reports and
 * finished lessons keep student data without a key, so they are cleaned here.
 */
async function eraseStudents(client: PoolClient, ids: string[]): Promise<void> {
  if (!ids.length) return;
  await client.query('DELETE FROM interventions WHERE student_id = ANY($1)', [ids]);
  for (const [table, field] of [['weekly_reports', 'results'], ['lessons', 'studentResults']]) {
    await client.query(`UPDATE ${table} SET payload = jsonb_set(payload, '{${field}}', COALESCE(
        (SELECT jsonb_agg(t.item ORDER BY t.pos) FROM jsonb_array_elements(payload->'${field}') WITH ORDINALITY AS t(item, pos)
          WHERE NOT (t.item->>'studentId' = ANY($1))), '[]'::jsonb))
      WHERE jsonb_path_exists(payload, '$.${field}[*] ? (@.studentId == $ids[*])', jsonb_build_object('ids', to_jsonb($1::text[])))`, [ids]);
  }
  await client.query('DELETE FROM students WHERE id = ANY($1)', [ids]);
}

export function eraseStudent(studentId: string): Promise<void> {
  return inTransaction(client => eraseStudents(client, [studentId]));
}

export function eraseClass(classId: string): Promise<void> {
  return inTransaction(async client => {
    const ids = (await client.query<{ id: string }>('SELECT id FROM students WHERE class_id=$1', [classId])).rows.map(row => row.id);
    await eraseStudents(client, ids);
    await client.query('DELETE FROM classes WHERE id=$1', [classId]);
  });
}
