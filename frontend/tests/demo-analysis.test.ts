import assert from "node:assert/strict";
import { test } from "node:test";
import { POST } from "../app/api/demo-analysis/route";
import { localApi } from "../lib/local-api";

const storage = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => { storage.set(key, value); },
  removeItem: (key: string) => { storage.delete(key); },
} });

const post = (body: string, headers: Record<string, string> = {}) => POST(new Request("http://demo.test/api/demo-analysis", {
  method: "POST", body, headers: { host: "demo.test", ...headers },
}));

test("demo AI analysis sends aggregates only and restores names in the browser", async () => {
  process.env.OPENAI_API_KEY = "test-key";
  const originalFetch = globalThis.fetch;
  let browserBody = "", openAiBody = "";
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    if (url === "/api/demo-analysis") { browserBody = String(init.body); return post(browserBody); }
    openAiBody = String(init.body);
    return Response.json({ output_text: "G1: стабильно" });
  }) as typeof fetch;
  try {
    const login = await localApi<{ token: string }>("/api/auth/login", { method: "POST", body: JSON.stringify({ email: "teacher@tanymtor.kz", password: "teacher123" }) });
    const result = await localApi<{ text: string }>("/api/analysis/ai", { method: "POST", body: JSON.stringify({ assessmentType: "FO" }) }, login.token);
    assert.match(result.text, / · .+: стабильно/);
    const data = JSON.parse([...storage.values()][0]);
    for (const group of data.classrooms["demo-teacher"].classes) for (const student of group.students) {
      assert.ok(!browserBody.includes(student.name) && !browserBody.includes(student.id) && !openAiBody.includes(student.name));
    }
    await assert.rejects(localApi("/api/analysis/ai", { method: "POST", body: "{}" }, "wrong"), { status: 401 });
  } finally { globalThis.fetch = originalFetch; }
});

test("demo AI route rejects free text, foreign origins and floods", async () => {
  const valid = JSON.stringify({ version: 2, assessmentType: "FO", groups: [] });
  assert.equal((await post("{}")).status, 400);
  assert.equal((await post(JSON.stringify({ version: 2, assessmentType: "FO", groups: [], prompt: "hi" }))).status, 400);
  assert.equal((await post(valid, { origin: "https://evil.test" })).status, 403);
  const statuses: number[] = [];
  for (let i = 0; i < 16; i++) statuses.push((await post(valid, { "x-forwarded-for": "1.2.3.4" })).status);
  assert.deepEqual([statuses[0], statuses.at(-1)], [422, 429]);
});
