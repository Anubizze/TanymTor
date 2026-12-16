const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Client } = require('pg');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: require('node:path').join(__dirname, '../.env'), quiet: true });

test('accounts, personal data and school settings', async t => {
  const schema = 'test_tanymtor_' + randomUUID().replaceAll('-', '');
  const control = new Client({ connectionString: process.env.DATABASE_URL });
  await control.connect();
  await control.query(`CREATE SCHEMA ${schema}`);
  Object.assign(process.env, { DATABASE_SCHEMA: schema, GRADE_SOURCE: 'db', JWT_SECRET: randomUUID() + randomUUID() });
  for (const name of ['DATA_RETENTION_MONTHS', 'ACCESS_LOG_RETENTION_DAYS', 'NODE_ENV']) delete process.env[name];
  const { pool, ensureSchema } = require('../dist/db/client');
  const { app } = require('../dist/app');
  const { runWeeklyAnalysis } = require('../dist/services/weekly-jobs');
  const { applyRetention, retentionPolicy } = require('../dist/services/retention');
  const { schoolDate, isoWeekStart, addWeeks, addDays } = require('@tanymtor/shared');
  let server;
  try {
    await ensureSchema();
    const add = async (id, email, role, password) => pool.query('INSERT INTO teachers(id,email,name,password_hash,role) VALUES($1,$2,$1,$3,$4)', [id, email, await bcrypt.hash(password, 4), role]);
    await add('t1', 't1@test.local', 'teacher', 'old-password-1');
    await add('t2', 't2@test.local', 'teacher', 'other-password');
    await add('a1', 'a1@test.local', 'admin', 'admin-password');
    await add('demo-teacher', 'demo@test.local', 'teacher', 'teacher123');
    await pool.query("INSERT INTO classes(id,name,teacher_id) VALUES('c1','7A','t1'),('c2','7B','t2')");
    await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
    const base = `http://127.0.0.1:${server.address().port}`;
    const call = async (path, token, method = 'GET', body) => {
      const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
      return { status: res.status, headers: res.headers, data: await res.json() };
    };
    const login = (email, password, admin = false) => call(admin ? '/api/auth/admin/login' : '/api/auth/login', null, 'POST', { email, password });
    const admin = (await login('a1@test.local', 'admin-password', true)).data.token;
    const other = (await login('t2@test.local', 'other-password')).data.token;
    let token = (await login('t1@test.local', 'old-password-1')).data.token;

    await t.test('password change closes other sessions and keeps the current page signed in', async () => {
      const second = (await login('t1@test.local', 'old-password-1')).data.token;
      const change = (currentPassword, newPassword) => call('/api/auth/password', token, 'POST', { currentPassword, newPassword });
      assert.equal((await change('wrong', 'new-password-1')).status, 400);
      assert.equal((await change('old-password-1', 'short')).status, 400);
      assert.equal((await change('old-password-1', 'old-password-1')).status, 400);
      const changed = await change('old-password-1', 'new-password-1');
      assert.equal(changed.status, 200);
      assert.equal((await call('/api/signals', second)).status, 401);
      assert.equal((await call('/api/signals', token)).status, 401);
      token = changed.data.token;
      assert.equal((await call('/api/signals', token)).status, 200);
      assert.equal((await login('t1@test.local', 'old-password-1')).status, 401);
    });

    await t.test('an administrator resets a password; the temporary one only allows changing it', async () => {
      assert.equal((await call('/api/admin/teachers/t1/reset-password', other, 'POST')).status, 403);
      assert.equal((await call('/api/admin/teachers/a1/reset-password', admin, 'POST')).status, 404);
      const { data } = await call('/api/admin/teachers/t1/reset-password', admin, 'POST');
      assert.equal((await call('/api/signals', token)).status, 401);
      const signed = await login('t1@test.local', data.temporaryPassword);
      assert.equal(signed.data.teacher.mustChangePassword, true);
      const blocked = await call('/api/classroom', signed.data.token);
      assert.equal(blocked.status, 403);
      assert.equal(blocked.data.code, 'PASSWORD_CHANGE_REQUIRED');
      assert.equal((await call('/api/auth/me', signed.data.token)).status, 200);
      const changed = await call('/api/auth/password', signed.data.token, 'POST', { currentPassword: data.temporaryPassword, newPassword: 'final-password-1' });
      token = changed.data.token;
      assert.equal((await call('/api/classroom', token)).status, 200);
    });

    await t.test('guessing is limited per account, including parallel requests', async () => {
      const results = await Promise.all(Array.from({ length: 12 }, () => login('t2@test.local', 'guess')));
      assert.equal(results.filter(r => r.status === 401).length, 5);
      assert.equal(results.filter(r => r.status === 429).length, 7);
      const correct = await login('t2@test.local', 'other-password');
      assert.equal(correct.status, 429);
      assert.ok(Number(correct.headers.get('retry-after')) > 0);
      assert.equal((await call('/api/signals', other)).status, 200, 'an open session keeps working');
      await call('/api/admin/teachers/t2/reset-password', admin, 'POST');
    });

    await t.test('weak registration passwords and demo passwords in production are refused', async () => {
      const register = password => call('/api/auth/register', null, 'POST', { name: 'New', email: 'new@test.local', password });
      assert.equal((await register('teacher123')).status, 400);
      assert.equal((await register('long-enough-1')).status, 201);
      assert.equal((await login('demo@test.local', 'teacher123')).status, 200);
      process.env.NODE_ENV = 'production';
      try { assert.equal((await login('demo@test.local', 'teacher123')).status, 403); } finally { delete process.env.NODE_ENV; }
    });

    const week = addWeeks(isoWeekStart(schoolDate()), -1);
    const names = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'];
    const idOf = async name => (await pool.query('SELECT id FROM students WHERE name=$1', [name])).rows[0]?.id;
    await t.test('a withdrawn consent removes the student from external AI data', async () => {
      const rows = names.flatMap(name => Array.from({ length: 5 }, (_, w) => w).flatMap(w => [0, 1, 2].map(day => `${name};Math;${addDays(addWeeks(week, w - 4), day)};${w === 4 ? 5 : 8};FO;10;${name}-${w}-${day}`)));
      assert.equal((await call('/api/classroom/import', token, 'POST', { classId: 'c1', csv: ['student;subject;date;value;type;max;id', ...rows].join('\n') })).status, 200);
      const preview = async () => (await call('/api/analysis/ai-preview', token)).data.input.groups.length;
      assert.equal(await preview(), 1);
      const path = `/api/privacy/students/${await idOf('Alpha')}/consent`;
      const record = (status, signedAt = schoolDate(), who = token) => call(path, who, 'POST', { status, signedAt, document: 'No 1' });
      const reset = (await call('/api/admin/teachers/t2/reset-password', admin, 'POST')).data.temporaryPassword;
      const temp = (await login('t2@test.local', reset)).data.token;
      const stranger = (await call('/api/auth/password', temp, 'POST', { currentPassword: reset, newPassword: 'stranger-pass-1' })).data.token;
      assert.equal((await record('granted', undefined, stranger)).status, 404);
      assert.equal((await call(path.replace('consent', 'export'), stranger)).status, 404);
      assert.equal((await call('/api/privacy/students', stranger)).data.students.length, 0);
      assert.equal((await record('granted', addDays(schoolDate(), 1))).status, 400);
      assert.equal((await record('granted', '2026-02-31')).status, 400);
      assert.equal((await record('granted')).status, 201);
      assert.equal(await preview(), 1);
      assert.equal((await record('withdrawn')).status, 201);
      assert.equal(await preview(), 0, 'four students are below the group minimum');
      const list = (await call('/api/privacy/students', token)).data.students;
      assert.equal(list.length, 5);
      assert.deepEqual(list.filter(s => s.status).map(s => [s.name, s.status]), [['Alpha', 'withdrawn']]);
    });

    await t.test('export contains one student; deletion leaves no trace in decisions, reports or lessons', async () => {
      const id = await idOf('Alpha');
      const signal = (await call('/api/signals', token)).data.results.find(r => r.studentId === id).signal;
      assert.equal((await call('/api/interventions', token, 'POST', { signalId: signal.id, action: 'Practice' })).status, 201);
      const subjectId = (await pool.query('SELECT id FROM subjects')).rows[0].id;
      const lesson = (await call('/api/classroom/lessons', token, 'POST', { title: 'L', classId: 'c1', subjectId })).data.lesson;
      await call(`/api/classroom/lessons/${lesson.id}/complete`, token, 'POST');
      await runWeeklyAnalysis();
      const exported = await call(`/api/privacy/students/${id}/export`, token);
      assert.equal(exported.status, 200);
      assert.equal(exported.data.grades.length, 15);
      assert.equal(exported.data.interventions.length, 1);
      assert.equal(exported.data.consents.length, 2);
      assert.equal(exported.data.lessons.length, 1);
      assert.ok(exported.data.weeklyReports.length > 0);
      assert.doesNotMatch(JSON.stringify(exported.data), /Bravo|Charlie/);
      assert.equal((await call(`/api/classroom/students/${id}`, token, 'DELETE')).status, 200);
      const traces = async needle => (await pool.query(`SELECT (SELECT count(*) FROM interventions i WHERE i::text LIKE $1)
        + (SELECT count(*) FROM weekly_reports r WHERE r.payload::text LIKE $1) + (SELECT count(*) FROM lessons l WHERE l.payload::text LIKE $1)
        + (SELECT count(*) FROM student_consents c WHERE c.student_id LIKE $1) + (SELECT count(*) FROM grades g WHERE g.student_id LIKE $1) AS n`, [`%${needle}%`])).rows[0].n;
      assert.equal(Number(await traces(id)), 0);
      assert.equal(Number(await traces('Alpha')), 0);
      assert.ok(Number(await traces('Bravo')) > 0, 'other students stay in the archive');
      assert.equal((await pool.query("SELECT jsonb_array_length(payload->'results') AS n FROM weekly_reports WHERE teacher_id='t1' AND assessment_type='FO'")).rows[0].n, 4);
    });

    await t.test('school settings change the analysis and skip vacation reports', async () => {
      assert.equal((await call('/api/admin/settings', token, 'PUT', { vacations: [], criteria: {} })).status, 403);
      assert.equal((await call('/api/admin/settings', admin, 'PUT', { vacations: [{ name: 'x', start: '2026-05-02', end: '2026-05-01' }], criteria: {} })).status, 400);
      const settings = { vacations: [{ name: 'Break', start: week, end: addDays(week, 6) }], criteria: { FO: { minGradesPerWeek: 2 } } };
      assert.equal((await call('/api/admin/settings', admin, 'PUT', settings)).status, 200);
      assert.deepEqual((await call('/api/admin/settings', admin)).data.settings, settings);
      const signals = (await call('/api/signals', token)).data;
      assert.equal(signals.weekStart, addWeeks(week, -1));
      assert.equal(signals.criteria.minGradesPerWeek, 2);
      await pool.query('DELETE FROM weekly_reports WHERE week_start=$1', [week]);
      await runWeeklyAnalysis();
      assert.equal((await pool.query('SELECT count(*)::int AS n FROM weekly_reports WHERE week_start=$1', [week])).rows[0].n, 0);
    });

    await t.test('access log records actions without personal content', async () => {
      await new Promise(resolve => setTimeout(resolve, 200));
      assert.equal((await call('/api/admin/access-log', token)).status, 403);
      const text = JSON.stringify((await pool.query('SELECT * FROM access_log')).rows);
      for (const action of ['login', 'password.change', 'teacher.reset-password', 'grades.import', 'consent.record', 'student.export', 'student.delete', 'settings.change']) assert.ok(text.includes(`"${action}"`), action);
      assert.doesNotMatch(text, /Alpha|Bravo|Practice|guess|password-1/);
      const { data } = await call('/api/admin/access-log', admin);
      assert.ok(data.entries.length > 0 && data.entries.length <= 50);
      const next = await call(`/api/admin/access-log?before=${data.entries.at(-1).id}`, admin);
      assert.ok(next.data.entries.every(e => BigInt(e.id) < BigInt(data.entries.at(-1).id)));
      assert.equal((await pool.query("SELECT count(*)::int AS n FROM access_log WHERE actor_id='t1' AND action='signals.view' AND status=200")).rows[0].n, 1, 'repeated views are stored once');
    });

    await t.test('retention deletes study data only when a period is configured', async () => {
      const count = async table => (await pool.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n;
      await pool.query("UPDATE grades SET date = date - 800 WHERE student_id=$1", [await idOf('Bravo')]);
      await pool.query("INSERT INTO access_log(at,action,status) VALUES(now() - interval '400 days','login',200)");
      const before = await count('grades');
      const client = await pool.connect();
      try {
        await applyRetention(client, true);
        assert.equal(await count('grades'), before);
        assert.equal((await pool.query("SELECT count(*)::int AS n FROM access_log WHERE at < now() - interval '365 days'")).rows[0].n, 0);
        process.env.DATA_RETENTION_MONTHS = '24';
        await applyRetention(client, true);
        assert.equal(await count('grades'), before - 15);
      } finally { client.release(); }
      process.env.DATA_RETENTION_MONTHS = '2';
      assert.throws(() => retentionPolicy(), /не меньше 12/);
      delete process.env.DATA_RETENTION_MONTHS;
    });
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    await pool.end();
    if (!/^test_tanymtor_[a-f0-9]{32}$/.test(schema)) throw new Error('Invalid test schema');
    await control.query(`DROP SCHEMA ${schema} CASCADE`);
    await control.end();
  }
});
