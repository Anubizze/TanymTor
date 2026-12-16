const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Client } = require('pg');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: require('node:path').join(__dirname, '../.env'), quiet: true });

test('PostgreSQL API: import, access, weekly reports and teacher decision lifecycle', async t => {
  const schema = 'test_tanymtor_' + randomUUID().replaceAll('-', '');
  const control = new Client({ connectionString: process.env.DATABASE_URL });
  await control.connect();
  await control.query(`CREATE SCHEMA ${schema}`);
  process.env.DATABASE_SCHEMA = schema;
  process.env.GRADE_SOURCE = 'db';
  process.env.JWT_SECRET = randomUUID() + randomUUID();
  const { pool, ensureSchema } = require('../dist/db/client');
  const { app } = require('../dist/app');
  const { runWeeklyAnalysis } = require('../dist/services/weekly-jobs');
  const { schoolDate, isoWeekStart, addWeeks, addDays } = require('@tanymtor/shared');
  let server;
  try {
    await ensureSchema();
    await ensureSchema();
    const hash = await bcrypt.hash('test-password', 4);
    for (const id of ['t1', 't2']) await pool.query("INSERT INTO teachers(id,email,name,password_hash) VALUES($1,$2,$1,$3)", [id, `${id}@test.local`, hash]);
    await pool.query("INSERT INTO classes(id,name,teacher_id) VALUES('c1','Class 1','t1'),('c2','Class 2','t2')");
    await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
    const base = `http://127.0.0.1:${server.address().port}`;
    const call = async (path, token, method = 'GET', body) => {
      const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
      return { status: res.status, data: await res.json() };
    };
    const login = await call('/api/auth/login', null, 'POST', { email: 't1@test.local', password: 'test-password' });
    assert.equal(login.status, 200); const token = login.data.token;
    const other = (await call('/api/auth/login', null, 'POST', { email: 't2@test.local', password: 'test-password' })).data.token;
    const current = isoWeekStart(schoolDate());
    const csvHeader = 'student;subject;date;value;type;max;id';
    const lines = [];
    for (let week = -6; week < 0; week++) for (let day = 0; day < 3; day++) lines.push(`Daniyar;Math;${addDays(addWeeks(current, week), day)};${week === -1 ? 5 : 8};FO;10;fo-${week}-${day}`);
    const csv = [csvHeader, ...lines, `Daniyar;Math;${addWeeks(current, -1)};18;SOR;20;sor-1`].join('\n');
    await t.test('health, strict atomic import, normalization and idempotency', async () => {
      assert.equal((await call('/api/health')).status, 200);
      assert.equal((await call('/api/classroom/import', other, 'POST', { classId: 'c1', csv })).status, 404);
      const invalid = await call('/api/classroom/import', token, 'POST', { classId: 'c1', csv: csv + '\nBad;Math;2026-02-31;7;FO;10;bad' });
      assert.equal(invalid.status, 400);
      assert.match(invalid.data.error, /Строка/);
      assert.equal((await pool.query('SELECT count(*)::int AS n FROM grades')).rows[0].n, 0);
      assert.equal((await pool.query('SELECT count(*)::int AS n FROM students')).rows[0].n, 0);
      const ambiguous = 'student;subject;date;value\nNew Student;Math;' + addWeeks(current, -1) + ';8\nNew  Student;Math;' + addWeeks(current, -1) + ';7';
      assert.equal((await call('/api/classroom/import', token, 'POST', { classId: 'c1', csv: ambiguous })).status, 400);
      assert.equal((await pool.query('SELECT count(*)::int AS n FROM students')).rows[0].n, 0, 'transaction rolls back newly created roster too');
      assert.equal((await call('/api/classroom/import', token, 'POST', { classId: 'c1', csv: 'invalid;headers\n1;2' })).status, 400);
      for (let i = 0; i < 2; i++) assert.equal((await call('/api/classroom/import', token, 'POST', { classId: 'c1', csv })).status, 200);
      assert.equal((await pool.query('SELECT count(*)::int AS n FROM grades')).rows[0].n, 19);
      const sor = (await pool.query("SELECT value,raw_value,max_value FROM grades WHERE assessment_type='SOR'")).rows[0];
      assert.deepEqual(sor, { value: 9, raw_value: 18, max_value: 20 });
    });
    let signal;
    await t.test('private AI preview is authenticated, scoped, nameless and not cached', async () => {
      assert.equal((await call('/api/analysis/ai-preview')).status, 401);
      const first = await call('/api/analysis/ai-preview', token);
      assert.equal(first.status, 200);
      assert.equal(first.data.policy.includesIndividualResults, false);
      assert.doesNotMatch(JSON.stringify(first.data.input), /Daniyar|Math|2026|studentName|teacher/);
      assert.equal(first.data.input.groups.length, 0, 'a single student is never sent as a group');
      assert.equal((await call('/api/analysis/ai-preview', other)).data.input.groups.length, 0);
      assert.equal((await call('/api/analysis/ai', null, 'POST', {})).status, 401);
      process.env.OPENAI_API_KEY = 'test-key';
      assert.equal((await call('/api/analysis/ai', token, 'POST', { assessmentType: 'FO' })).status, 422);
      const response = await fetch(base + '/api/signals', { headers: { Authorization: `Bearer ${token}` } });
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.match(JSON.stringify(await response.json()), /Daniyar/);
    });
    await t.test('separate streams and ownership', async () => {
      const result = await call('/api/signals', token);
      assert.equal(result.status, 200);
      signal = result.data.results.find(r => r.status === 'signal').signal;
      assert.equal(signal.current, 5);
      const sor = await call('/api/signals?assessmentType=SOR', token);
      assert.equal(sor.data.results[0].current, 9);
      assert.equal(sor.data.results[0].status, 'insufficient_data');
      assert.equal((await call('/api/signals?assessmentType=wrong', token)).status, 400);
      assert.equal((await call('/api/signals', other)).data.results.length, 0);
    });
    await t.test('scheduler persists reports once and catches up missing weeks', async () => {
      await Promise.all([runWeeklyAnalysis(), runWeeklyAnalysis()]);
      await runWeeklyAnalysis();
      assert.equal((await pool.query('SELECT count(*)::int AS n FROM weekly_reports')).rows[0].n, 8);
      await pool.query('UPDATE weekly_reports SET week_start=week_start-14');
      await runWeeklyAnalysis();
      assert.equal((await pool.query('SELECT count(*)::int AS n FROM weekly_reports')).rows[0].n, 24);
      const history = await call('/api/analysis/history', token);
      assert.equal(history.data.reports.length, 3);
      assert.ok(history.data.reports.every(r => r.payload.results.every(s => s.studentName === 'Daniyar')));
    });
    await t.test('concurrent decisions, due dates, recovery and frozen review', async () => {
      const request = { signalId: signal.id, action: 'Extra practice', reviewAfterWeeks: 3 };
      const created = await Promise.all([call('/api/interventions', token, 'POST', request), call('/api/interventions', token, 'POST', request)]);
      assert.deepEqual(created.map(r => r.status).sort(), [201, 409]);
      const id = created.find(r => r.status === 201).data.intervention.id;
      assert.equal((await call(`/api/interventions/${id}/review`, other)).status, 404);
      assert.equal((await call(`/api/interventions/${id}`, token, 'PATCH', { status: 'completed', completionNote: 'Done' })).status, 409);
      await pool.query('UPDATE interventions SET started_at=$1 WHERE id=$2', [addWeeks(current, -4), id]);
      await pool.query("UPDATE grades SET value=8 WHERE assessment_type='FO' AND date >= $1", [addWeeks(current, -3)]);
      const review = await call(`/api/interventions/${id}/review`, token);
      assert.equal(review.data.review.outcome, 'recovered');
      assert.equal((await call(`/api/interventions/${id}`, token, 'PATCH', { status: 'completed', completionNote: 'Progress confirmed' })).status, 200);
      await pool.query('UPDATE grades SET value=1');
      const frozen = await call(`/api/interventions/${id}/review`, token);
      assert.equal(frozen.data.review.outcome, 'recovered');
      assert.equal((await call(`/api/interventions/${id}`, token, 'PATCH', { status: 'cancelled', completionNote: 'Again' })).status, 409);
    });
    await t.test('revoked account and logout invalidate access immediately', async () => {
      await pool.query("UPDATE teachers SET status='rejected' WHERE id='t1'");
      assert.equal((await call('/api/signals', token)).status, 403);
      await pool.query("UPDATE teachers SET status='approved' WHERE id='t1'");
      assert.equal((await call('/api/auth/logout', token, 'POST')).status, 200);
      assert.equal((await call('/api/signals', token)).status, 401);
      const malformed = await fetch(base + '/api/signals', { headers: { Cookie: 'tanymtor_token=%ZZ' } });
      assert.equal(malformed.status, 401);
    });
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    await pool.end();
    // Only the random schema created by this test is removed; existing school data is untouched.
    if (!/^test_tanymtor_[a-f0-9]{32}$/.test(schema)) throw new Error('Invalid test schema');
    await control.query(`DROP SCHEMA ${schema} CASCADE`);
    await control.end();
  }
});
